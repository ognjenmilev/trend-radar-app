import Database from "better-sqlite3";
import Parser from "rss-parser";
import { mkdirSync } from "fs";
import { dirname, join } from "path";

export async function ingest() {
  const DB_PATH = process.env.DB_PATH || join(__dirname, "..", "db", "trend-radar.db");
  mkdirSync(dirname(DB_PATH), { recursive: true });
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 30000");

  // Reddit blocks rss-parser's requests even with a permissive UA — the lib
  // adds accept-encoding headers that trigger bot detection. Native fetch with
  // a minimal header set works, so Reddit Search goes through fetch +
  // parseString. Other hosts use the default parser with a browser-like UA.
  const MOZILLA_UA =
    "Mozilla/5.0 (compatible; TrendRadar/1.0; +https://github.com/omilev-lang/trend-radar-UkisAI)";
  const REDDIT_UA = "TrendRadar/1.0 (trending topic monitor)";

  const parser = new Parser({
    timeout: 10_000,
    headers: { "User-Agent": MOZILLA_UA },
  });

  async function fetchFeed(url: string, type: string) {
    if (type === "reddit-search") {
      const res = await fetch(url, { headers: { "User-Agent": REDDIT_UA } });
      if (!res.ok) throw new Error(`status code ${res.status}`);
      const xml = await res.text();
      return parser.parseString(xml);
    }
    return parser.parseURL(url);
  }

  const getSources = db.prepare("SELECT id, name, url, type, category, topic_id FROM sources WHERE active = 1 AND type IN ('rss', 'google-news', 'bing-news', 'reddit-search')");

  const deactivate = db.prepare("UPDATE sources SET active = 0 WHERE id = ?");

  const insertItem = db.prepare(`
    INSERT OR IGNORE INTO raw_items (source_id, headline, url, snippet, published_at)
    VALUES (@source_id, @headline, @url, @snippet, @published_at)
  `);
  const sources = getSources.all() as {
    id: number;
    name: string;
    url: string;
    type: string;
    category: string;
    topic_id: number | null;
  }[];

  // Aggregator sources (Reddit search / Google News / Bing News) return noisy
  // results that only loosely match the topic's keywords. Require items to
  // actually contain a topic keyword in headline+snippet before storing.
  // Mirrors the digest's bucketing logic in scripts/send-digest.ts.
  const topicKeywords = new Map<number, string[]>();
  const topicRows = db.prepare("SELECT id, keywords FROM topics").all() as {
    id: number;
    keywords: string;
  }[];
  for (const t of topicRows) {
    topicKeywords.set(
      t.id,
      t.keywords.split(",").map((k) => k.trim().toLowerCase()).filter(Boolean)
    );
  }
  const AGGREGATOR_TYPES = new Set(["reddit-search", "google-news", "bing-news"]);

  const MAX_AGE_MS_AGGREGATOR = 48 * 60 * 60 * 1000; // 48 hours for Google/Bing/Reddit search
  const MAX_AGE_MS_RSS = 14 * 24 * 60 * 60 * 1000; // 14 days for curated RSS

  console.log(`Fetching ${sources.length} active RSS sources...\n`);

  let totalNew = 0;
  let totalSkipped = 0;
  let totalFiltered = 0;
  let totalErrors = 0;

  for (const source of sources) {
    try {
      const feed = await fetchFeed(source.url, source.type);
      const items = feed.items || [];
      let newCount = 0;
      let skipCount = 0;
      let filteredCount = 0;

      const needsKeywordFilter =
        AGGREGATOR_TYPES.has(source.type) &&
        source.topic_id !== null &&
        (topicKeywords.get(source.topic_id)?.length ?? 0) > 0;
      const keywords = needsKeywordFilter ? topicKeywords.get(source.topic_id!)! : null;

      for (const item of items) {
        const headline = item.title?.trim();
        const url = item.link?.trim();
        if (!headline || !url) continue;

        // Cap before the HTML-strip regex: some feeds ship multi-MB <content:encoded>
        // blobs and forcing V8 to flatten that ConsString for the regex blew the heap.
        const snippet = (item.contentSnippet || item.content || "")
          .slice(0, 2000)
          .replace(/<[^>]*>/g, "")
          .slice(0, 200)
          .trim() || null;

        const published_at = item.isoDate || item.pubDate || null;

        const maxAge =
          source.type === "rss" ? MAX_AGE_MS_RSS :
          (source.type === "google-news" || source.type === "bing-news" || source.type === "reddit-search") ? MAX_AGE_MS_AGGREGATOR :
          null;

        if (maxAge !== null) {
          if (!published_at) continue;
          const age = Date.now() - new Date(published_at).getTime();
          if (age > maxAge) continue;
        }

        if (keywords) {
          const haystack = (headline + " " + (snippet ?? "")).toLowerCase();
          if (!keywords.some((k) => haystack.includes(k))) {
            filteredCount++;
            continue;
          }
        }

        const result = insertItem.run({
          source_id: source.id,
          headline,
          url,
          snippet,
          published_at,
        });

        if (result.changes > 0) {
          newCount++;
        } else {
          skipCount++;
        }
      }

      const filteredPart = filteredCount > 0 ? `, ${filteredCount} filtered` : "";
      console.log(
        `  ✓ ${source.name} — ${newCount} new, ${skipCount} dupes${filteredPart} (${items.length} total)`
      );
      totalNew += newCount;
      totalSkipped += skipCount;
      totalFiltered += filteredCount;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const code = (err as NodeJS.ErrnoException)?.code ?? "";

      const isPermanent =
        /status code\s*4(0[0-9]|1[0-8])/i.test(message) ||
        /status code\s*410/i.test(message) ||
        code === "ENOTFOUND" ||
        code === "ECONNREFUSED";

      if (isPermanent) {
        deactivate.run(source.id);
        console.log(`  ✗ ${source.name} — PERMANENT (${message}); deactivated`);
      } else {
        console.log(`  ✗ ${source.name} — transient: ${message}`);
      }
      totalErrors++;
    }
  }

  console.log(`\n--- Summary ---`);
  console.log(`Sources fetched: ${sources.length - totalErrors}/${sources.length}`);
  console.log(`New items inserted: ${totalNew}`);
  console.log(`Duplicates skipped: ${totalSkipped}`);
  if (totalFiltered > 0) console.log(`Off-topic filtered: ${totalFiltered}`);
  if (totalErrors > 0) console.log(`Errors: ${totalErrors}`);

  const itemCount = (db.prepare("SELECT COUNT(*) as n FROM raw_items").get() as { n: number }).n;
  console.log(`Total items in database: ${itemCount}`);

  db.close();
}

if (require.main === module) ingest();
