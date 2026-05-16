import Database from "better-sqlite3";
import { Resend } from "resend";
import { config } from "dotenv";
import { mkdirSync } from "fs";
import { dirname, join } from "path";
import { generatePost } from "../src/lib/llm";
import { isInQuietWindow } from "../src/lib/time";

type ChannelPost = { channelName: string; post: string };

function formatAge(firstSeenAt: string): string {
  const ms = Date.now() - new Date(firstSeenAt + "Z").getTime();
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `${minutes} minutes ago`;
  const hours = (minutes / 60).toFixed(1);
  return `${hours} hours ago`;
}

export async function run() {
  config({ path: join(__dirname, "..", ".env.local") });
  config({ path: join(__dirname, "..", ".env") });

  const RESEND_API_KEY = process.env.RESEND_API_KEY;
  const ENV_ALERT_EMAIL = process.env.ALERT_EMAIL;
  const ENV_SLACK_WEBHOOK = process.env.SLACK_WEBHOOK_URL;

  // Email needs the global Resend key. Without it, no email is possible.
  // Slack works per-user (each user's webhook in their settings) OR via global env.
  // If neither pathway is possible, exit early.
  if (!RESEND_API_KEY && !ENV_SLACK_WEBHOOK) {
    return;
  }

  const DB_PATH = process.env.DB_PATH || join(__dirname, "..", "db", "trend-radar.db");
  mkdirSync(dirname(DB_PATH), { recursive: true });
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 30000");

  const resend = RESEND_API_KEY ? new Resend(RESEND_API_KEY) : null;

  // Pending alerts joined with the recipient's per-user delivery overrides.
  // user_settings is per-user (PK = user_id) since the multi-tenancy migration.
  const pendingAlerts = db.prepare(`
    SELECT
      a.id AS alert_id,
      a.user_id,
      a.topic_id,
      t.name AS topic_name,
      c.id AS cluster_id,
      c.canonical_headline,
      c.source_count,
      c.first_seen_at,
      us.email AS user_email,
      us.slack_webhook_url AS user_slack_webhook,
      us.paused AS user_paused,
      us.timezone AS user_timezone,
      us.quiet_from AS user_quiet_from,
      us.quiet_to AS user_quiet_to
    FROM alerts a
    JOIN clusters c ON c.id = a.cluster_id
    JOIN topics t ON t.id = a.topic_id
    LEFT JOIN user_settings us ON us.user_id = a.user_id
    WHERE a.sent_at = 'pending'
  `).all() as {
    alert_id: number;
    user_id: string;
    topic_id: number;
    topic_name: string;
    cluster_id: number;
    canonical_headline: string;
    source_count: number;
    first_seen_at: string;
    user_email: string | null;
    user_slack_webhook: string | null;
    user_paused: number | null;
    user_timezone: string | null;
    user_quiet_from: string | null;
    user_quiet_to: string | null;
  }[];

  const getTopSources = db.prepare(`
    SELECT ri.url, ri.headline
    FROM raw_items ri
    JOIN cluster_items ci ON ci.raw_item_id = ri.id
    WHERE ci.cluster_id = ?
    ORDER BY ri.published_at ASC
    LIMIT 3
  `);

  const markSent = db.prepare(
    "UPDATE alerts SET sent_at = datetime('now') WHERE id = ?"
  );

  function formatPostsText(posts: ChannelPost[]): string {
    if (posts.length === 0) return "";
    const blocks = posts
      .map((p) => `--- ${p.channelName} ---\n${p.post}`)
      .join("\n\n");
    return `\n\nSuggested posts:\n\n${blocks}`;
  }

  function formatPostsSlack(posts: ChannelPost[]): string {
    if (posts.length === 0) return "";
    const blocks = posts.map((p) => `*${p.channelName}*\n${p.post}`).join("\n\n");
    return `\n\n*Suggested posts:*\n\n${blocks}`;
  }

  async function sendEmail(
    to: string,
    headline: string,
    topicName: string,
    sourceCount: number,
    age: string,
    sources: { url: string; headline: string }[],
    posts: ChannelPost[]
  ) {
    if (!resend) return;

    const sourceLines = sources
      .map((s, i) => `${i + 1}. ${s.headline}\n   ${s.url}`)
      .join("\n\n");

    const text =
      `Trend Radar Alert\n\n` +
      `Topic: ${topicName}\n` +
      `Headline: ${headline}\n` +
      `Sources: ${sourceCount} · First seen ${age}\n\n` +
      `Top sources:\n${sourceLines}` +
      formatPostsText(posts);

    await resend.emails.send({
      from: "Trend Radar <onboarding@resend.dev>",
      to,
      subject: `[${topicName}] ${headline}`,
      text,
    });
  }

  async function sendSlack(
    webhookUrl: string,
    headline: string,
    topicName: string,
    sourceCount: number,
    age: string,
    sources: { url: string; headline: string }[],
    posts: ChannelPost[]
  ) {
    const sourceLines = sources
      .map((s, i) => `${i + 1}. <${s.url}|${s.headline}>`)
      .join("\n");

    const text =
      `*🔔 Trend Radar Alert*\n\n` +
      `*Topic:* ${topicName}\n` +
      `*Headline:* ${headline}\n` +
      `*Sources:* ${sourceCount} · First seen ${age}\n\n` +
      `*Top sources:*\n${sourceLines}` +
      formatPostsSlack(posts);

    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (!res.ok) {
      throw new Error(`Slack responded ${res.status}: ${await res.text()}`);
    }
  }

  // Per-user content channels: a channel fires for an alert if EITHER
  //   1. it is explicitly linked to the alert's topic via topic_channels, OR
  //   2. include_in_alerts = 1 (channel is a global wildcard for all topics).
  // Channels owned by other users are filtered out via user_id.
  const getUserAlertChannels = db.prepare(`
    SELECT DISTINCT c.id, c.name, c.instructions
    FROM content_channels c
    LEFT JOIN topic_channels tc ON tc.channel_id = c.id AND tc.topic_id = ?
    WHERE c.user_id = ?
      AND (c.include_in_alerts = 1 OR tc.topic_id IS NOT NULL)
  `);
  const getChannelSkills = db.prepare(`
    SELECT s.name AS name, s.body AS body
    FROM content_skills s
    JOIN content_channel_skills j ON j.skill_id = s.id
    WHERE j.channel_id = ?
    ORDER BY s.id
  `);

  const canGenerate = !!process.env.OPENROUTER_API_KEY;

  async function generatePostsFor(
    userId: string,
    topicId: number,
    headline: string,
    sources: { url: string; headline: string }[]
  ): Promise<ChannelPost[]> {
    if (!canGenerate) return [];
    const channels = getUserAlertChannels.all(topicId, userId) as {
      id: number;
      name: string;
      instructions: string;
    }[];
    if (channels.length === 0) return [];

    const results = await Promise.allSettled(
      channels.map((ch) => {
        const skills = getChannelSkills.all(ch.id) as { name: string; body: string }[];
        return generatePost(
          { headline, sources },
          { name: ch.name, instructions: ch.instructions },
          skills
        ).then((post) => ({ channelName: ch.name, post }));
      })
    );

    const posts: ChannelPost[] = [];
    for (let i = 0; i < results.length; i++) {
      const r = results[i];
      if (r.status === "fulfilled") {
        posts.push(r.value);
      } else {
        const msg = r.reason instanceof Error ? r.reason.message : String(r.reason);
        console.log(`  ⚠ Post generation failed for "${channels[i].name}": ${msg.split("\n")[0]}`);
      }
    }
    return posts;
  }

  console.log(`\nPending alerts: ${pendingAlerts.length}\n`);

  let sent = 0;
  let errors = 0;
  let skippedPaused = 0;
  let skippedQuiet = 0;
  const now = new Date();

  for (const alert of pendingAlerts) {
    if (alert.user_paused === 1) {
      skippedPaused++;
      continue;
    }

    // Honor per-user quiet hours. Alert stays pending so the next run after
    // the window ends will pick it up.
    if (
      isInQuietWindow(
        now,
        alert.user_timezone ?? "UTC",
        alert.user_quiet_from,
        alert.user_quiet_to
      )
    ) {
      skippedQuiet++;
      continue;
    }

    // Per-alert resolution: user's own override first, then env fallback.
    const emailTo = (alert.user_email?.trim() || ENV_ALERT_EMAIL || "").trim();
    const slackTo = (alert.user_slack_webhook?.trim() || ENV_SLACK_WEBHOOK || "").trim();
    const canSendEmail = !!resend && emailTo.length > 0;
    const canSendSlack = slackTo.length > 0;

    if (!canSendEmail && !canSendSlack) {
      // Nothing to deliver for this user — mark as sent so we don't re-process.
      markSent.run(alert.alert_id);
      continue;
    }

    const sources = getTopSources.all(alert.cluster_id) as {
      url: string;
      headline: string;
    }[];
    const age = formatAge(alert.first_seen_at);
    const posts = await generatePostsFor(alert.user_id, alert.topic_id, alert.canonical_headline, sources);

    try {
      if (canSendEmail) {
        await sendEmail(
          emailTo,
          alert.canonical_headline,
          alert.topic_name,
          alert.source_count,
          age,
          sources,
          posts
        );
      }
      if (canSendSlack) {
        await sendSlack(
          slackTo,
          alert.canonical_headline,
          alert.topic_name,
          alert.source_count,
          age,
          sources,
          posts
        );
      }

      markSent.run(alert.alert_id);
      sent++;

      const channels = [canSendEmail && "email", canSendSlack && "slack"].filter(Boolean).join("+");
      console.log(
        `  ✓ Sent (${channels}) → user ${alert.user_id.slice(0, 8)}…: [${alert.topic_name}] "${alert.canonical_headline}"`
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.log(`  ✗ Failed: "${alert.canonical_headline}" — ${message}`);
      errors++;
    }
  }

  console.log(`\n--- Summary ---`);
  console.log(`Alerts sent: ${sent}`);
  if (skippedPaused > 0) console.log(`Skipped (user paused): ${skippedPaused}`);
  if (skippedQuiet > 0) console.log(`Skipped (quiet hours): ${skippedQuiet}`);
  if (errors > 0) console.log(`Errors: ${errors}`);

  db.close();
}

if (require.main === module) run();
