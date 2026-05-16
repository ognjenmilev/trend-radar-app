import Database from "better-sqlite3";
import { Resend } from "resend";
import { config } from "dotenv";
import { mkdirSync } from "fs";
import { dirname, join } from "path";
import { isInQuietWindow } from "../src/lib/time";

type Row = {
  cluster_id: number | null;
  headline: string;
  snippet: string | null;
  url: string;
  source_name: string;
  ts: string;
  source_count: number;
};

type Topic = { id: number; name: string; keywords: string };

type Bucket = { name: string; items: Row[] };

function escape(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildHtml(buckets: Bucket[], total: number, dateLabel: string): string {
  const topicSections = buckets
    .map((b) => {
      const items = b.items
        .map((item) => {
          const sourceLine =
            item.source_count > 1
              ? `${escape(item.source_name)} · ${item.source_count} sources`
              : escape(item.source_name);
          return `
            <li style="margin-bottom:14px;list-style:none;padding-left:0">
              <a href="${escape(item.url)}" style="color:#111;text-decoration:none;font-weight:500;font-size:15px;line-height:1.35">${escape(item.headline)}</a>
              <div style="color:#888;font-size:12px;margin-top:3px">${sourceLine}</div>
            </li>`;
        })
        .join("");
      return `
        <h2 style="font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#888;margin:28px 0 10px 0;border-top:1px solid #eee;padding-top:20px">
          ${escape(b.name)} <span style="color:#bbb;font-weight:400;text-transform:none;letter-spacing:0">(${b.items.length})</span>
        </h2>
        <ul style="padding:0;margin:0">${items}</ul>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html>
  <body style="margin:0;padding:24px;background:#fafafa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111">
    <div style="max-width:620px;margin:0 auto;background:#fff;border:1px solid #eee;border-radius:8px;padding:28px">
      <h1 style="font-size:20px;font-weight:600;margin:0 0 4px 0;color:#111">Trend Radar — Daily Digest</h1>
      <p style="color:#888;font-size:13px;margin:0">${escape(dateLabel)} · ${total} items from the last 24 hours</p>
      ${topicSections}
      <p style="color:#bbb;font-size:11px;margin:32px 0 0 0;border-top:1px solid #eee;padding-top:16px">
        Velocity alerts arrive separately for breaking stories. This digest is a once-a-day overview.
      </p>
    </div>
  </body>
</html>`;
}

const SLACK_MAX_CHARS = 3500;

function buildSlackText(buckets: Bucket[], total: number, dateLabel: string): string {
  const header =
    `*Trend Radar — Daily Digest*\n` +
    `_${dateLabel} · ${total} items from the last 24 hours_`;

  type Line = { text: string; isItem: boolean };
  const lines: Line[] = [];
  for (const b of buckets) {
    lines.push({ text: `*${b.name}* (${b.items.length})`, isItem: false });
    for (const item of b.items) {
      const sourceLabel =
        item.source_count > 1
          ? `${item.source_name} (${item.source_count} sources)`
          : item.source_name;
      lines.push({
        text: `• ${item.headline} — ${sourceLabel}\n${item.url}`,
        isItem: true,
      });
    }
  }

  const truncationLine = (n: number) => `\n\n…and ${n} more — see email for full digest.`;
  const budget = SLACK_MAX_CHARS - header.length - truncationLine(total).length;

  let used = 0;
  let included = 0;
  for (const line of lines) {
    const cost = 2 + line.text.length; // "\n\n" separator between header/lines and between lines
    if (used + cost > budget) break;
    used += cost;
    included++;
  }

  const picked = lines.slice(0, included);
  const omittedItems = lines.slice(included).filter((l) => l.isItem).length;
  const body = picked.length === 0 ? "" : "\n\n" + picked.map((l) => l.text).join("\n\n");
  const tail = omittedItems > 0 ? truncationLine(omittedItems) : "";
  return header + body + tail;
}

export async function run() {
  config({ path: join(__dirname, "..", ".env.local") });
  config({ path: join(__dirname, "..", ".env") });

  const RESEND_API_KEY = process.env.RESEND_API_KEY;
  const ENV_ALERT_EMAIL = process.env.ALERT_EMAIL;
  const ENV_SLACK_WEBHOOK = process.env.SLACK_WEBHOOK_URL;

  // Email needs Resend key globally. Slack can use per-user webhook OR env.
  // If neither path is possible, exit.
  if (!RESEND_API_KEY && !ENV_SLACK_WEBHOOK) {
    return;
  }

  const DB_PATH = process.env.DB_PATH || join(__dirname, "..", "db", "trend-radar.db");
  mkdirSync(dirname(DB_PATH), { recursive: true });
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  const resend = RESEND_API_KEY ? new Resend(RESEND_API_KEY) : null;

  // Per-user digest: iterate distinct users with topics, build a digest of
  // last-24h items matching each user's topic keywords, send to their email
  // and/or Slack (per-user override OR env fallback). Honor digest_enabled,
  // paused, and quiet hours per user.
  const users = db
    .prepare(
      `SELECT DISTINCT t.user_id AS user_id,
              us.email,
              us.slack_webhook_url,
              us.timezone,
              us.quiet_from,
              us.quiet_to,
              us.paused,
              us.digest_enabled
       FROM topics t
       LEFT JOIN user_settings us ON us.user_id = t.user_id`
    )
    .all() as {
      user_id: string;
      email: string | null;
      slack_webhook_url: string | null;
      timezone: string | null;
      quiet_from: string | null;
      quiet_to: string | null;
      paused: number | null;
      digest_enabled: number | null;
    }[];

  const itemsQuery = db.prepare(
    `WITH cluster_repr AS (
      SELECT
        c.id AS cluster_id,
        c.canonical_headline AS headline,
        ri.snippet AS snippet,
        ri.url AS url,
        s.name AS source_name,
        COALESCE(ri.published_at, ri.ingested_at) AS ts,
        (SELECT COUNT(DISTINCT ri2.source_id)
           FROM cluster_items ci2
           JOIN raw_items ri2 ON ri2.id = ci2.raw_item_id
           WHERE ci2.cluster_id = c.id) AS source_count,
        ROW_NUMBER() OVER (
          PARTITION BY c.id
          ORDER BY COALESCE(ri.published_at, ri.ingested_at) DESC
        ) AS rn
      FROM clusters c
      JOIN cluster_items ci ON ci.cluster_id = c.id
      JOIN raw_items ri ON ri.id = ci.raw_item_id
      JOIN sources s ON s.id = ri.source_id
      WHERE ri.ingested_at >= datetime('now', '-24 hours')
    )
    SELECT cluster_id, headline, snippet, url, source_name, ts, source_count
    FROM cluster_repr
    WHERE rn = 1

    UNION ALL

    SELECT NULL AS cluster_id, ri.headline, ri.snippet, ri.url,
           s.name AS source_name,
           COALESCE(ri.published_at, ri.ingested_at) AS ts,
           1 AS source_count
    FROM raw_items ri
    JOIN sources s ON s.id = ri.source_id
    LEFT JOIN cluster_items ci ON ci.raw_item_id = ri.id
    WHERE ci.raw_item_id IS NULL
      AND ri.ingested_at >= datetime('now', '-24 hours')

    ORDER BY ts DESC
    LIMIT 200`
  );
  const allItems = itemsQuery.all() as Row[];

  const userTopicsQuery = db.prepare(
    "SELECT name, keywords FROM topics WHERE user_id = ?"
  );

  const dateLabel = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });

  const now = new Date();
  let sentToUsers = 0;
  let skippedDisabled = 0;
  let skippedPaused = 0;
  let skippedQuiet = 0;
  let skippedEmpty = 0;

  for (const user of users) {
    if (user.digest_enabled === 0) {
      skippedDisabled++;
      continue;
    }
    if (user.paused === 1) {
      skippedPaused++;
      continue;
    }
    if (
      isInQuietWindow(now, user.timezone ?? "UTC", user.quiet_from, user.quiet_to)
    ) {
      skippedQuiet++;
      continue;
    }

    const topics = userTopicsQuery.all(user.user_id) as Topic[];
    if (topics.length === 0) continue;
    const topicKeywords = topics.map((t) => ({
      name: t.name,
      keywords: t.keywords
        .split(",")
        .map((k) => k.trim().toLowerCase())
        .filter(Boolean),
    }));

    // Bucket only items matching at least one of THIS user's topic keywords.
    const buckets = new Map<string, Row[]>();
    for (const t of topicKeywords) buckets.set(t.name, []);

    for (const row of allItems) {
      const haystack = (row.headline + " " + (row.snippet ?? "")).toLowerCase();
      const match = topicKeywords.find((t) =>
        t.keywords.some((k) => haystack.includes(k))
      );
      if (!match) continue;
      buckets.get(match.name)!.push(row);
    }

    const ordered: Bucket[] = Array.from(buckets.entries())
      .filter(([, items]) => items.length > 0)
      .map(([name, items]) => ({ name, items: items.slice(0, 30) }));

    const totalItems = ordered.reduce((sum, b) => sum + b.items.length, 0);
    if (totalItems === 0) {
      skippedEmpty++;
      continue;
    }

    const html = buildHtml(ordered, totalItems, dateLabel);
    const slackText = buildSlackText(ordered, totalItems, dateLabel);
    const subject = `Trend Radar Daily Digest — ${dateLabel} (${totalItems} items)`;

    const emailTo = (user.email?.trim() || ENV_ALERT_EMAIL || "").trim();
    const slackTo = (user.slack_webhook_url?.trim() || ENV_SLACK_WEBHOOK || "").trim();
    const willEmail = !!resend && emailTo.length > 0;
    const willSlack = slackTo.length > 0;
    const delivered: string[] = [];

    if (willEmail) {
      try {
        await resend!.emails.send({
          from: "Trend Radar Digest <onboarding@resend.dev>",
          to: emailTo,
          subject,
          html,
        });
        delivered.push("email");
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`✗ Digest email failed for user ${user.user_id.slice(0, 8)}…: ${message.split("\n")[0]}`);
      }
    }
    if (willSlack) {
      try {
        const res = await fetch(slackTo, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: slackText }),
        });
        if (!res.ok) throw new Error(`Slack responded ${res.status}`);
        delivered.push("slack");
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`✗ Digest Slack failed for user ${user.user_id.slice(0, 8)}…: ${message.split("\n")[0]}`);
      }
    }
    if (delivered.length > 0) {
      sentToUsers++;
      console.log(
        `✓ Digest (${delivered.join("+")}) → user ${user.user_id.slice(0, 8)}…: ${totalItems} items, ${ordered.length} topics`
      );
    }
  }

  console.log(`\n--- Digest summary ---`);
  console.log(`Users processed: ${users.length}`);
  console.log(`Sent: ${sentToUsers}`);
  if (skippedDisabled > 0) console.log(`Skipped (digest disabled): ${skippedDisabled}`);
  if (skippedPaused > 0) console.log(`Skipped (paused): ${skippedPaused}`);
  if (skippedQuiet > 0) console.log(`Skipped (quiet hours): ${skippedQuiet}`);
  if (skippedEmpty > 0) console.log(`Skipped (no matching items): ${skippedEmpty}`);

  db.close();
}

if (require.main === module) run();
