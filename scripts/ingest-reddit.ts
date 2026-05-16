import Database from "better-sqlite3";
import { mkdirSync } from "fs";
import { dirname, join } from "path";

function subredditFromUrl(sourceUrl: string): string {
  // "https://www.reddit.com/r/artificial" → "artificial"
  return sourceUrl.split("/r/")[1];
}

export async function ingest() {
  const DB_PATH = process.env.DB_PATH || join(__dirname, "..", "db", "trend-radar.db");
  mkdirSync(dirname(DB_PATH), { recursive: true });
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 30000");

  const getSources = db.prepare(
    "SELECT id, name, url FROM sources WHERE type = 'reddit' AND active = 1"
  );

  const insertItem = db.prepare(`
    INSERT OR IGNORE INTO raw_items (source_id, headline, url, snippet, published_at)
    VALUES (@source_id, @headline, @url, @snippet, @published_at)
  `);
  const sources = getSources.all() as {
    id: number;
    name: string;
    url: string;
  }[];

  console.log(`Fetching ${sources.length} active Reddit sources...\n`);

  let totalNew = 0;
  let totalSkipped = 0;
  let totalErrors = 0;

  for (const source of sources) {
    const subreddit = subredditFromUrl(source.url);
    const apiUrl = `https://www.reddit.com/r/${subreddit}/hot.json?limit=25`;

    try {
      const res = await fetch(apiUrl, {
        headers: {
          "User-Agent": "TrendRadar/1.0 (trending topic monitor)",
        },
      });

      if (!res.ok) {
        throw new Error(`Status ${res.status}`);
      }

      const json = await res.json();
      const posts = json?.data?.children || [];
      let newCount = 0;
      let skipCount = 0;

      for (const post of posts) {
        const d = post.data;
        if (!d || d.stickied) continue;

        const headline = d.title?.trim();
        const url = d.url?.trim();
        if (!headline || !url) continue;

        const snippet = (d.selftext || "").slice(0, 200).trim() || null;
        const published_at = d.created_utc
          ? new Date(d.created_utc * 1000).toISOString()
          : null;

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

      console.log(
        `  ✓ ${source.name} — ${newCount} new, ${skipCount} dupes (${posts.length} posts)`
      );
      totalNew += newCount;
      totalSkipped += skipCount;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.log(`  ✗ ${source.name} — failed: ${message}`);
      totalErrors++;
    }
  }

  console.log(`\n--- Summary ---`);
  console.log(`Sources fetched: ${sources.length - totalErrors}/${sources.length}`);
  console.log(`New items inserted: ${totalNew}`);
  console.log(`Duplicates skipped: ${totalSkipped}`);
  if (totalErrors > 0) console.log(`Errors: ${totalErrors}`);

  const itemCount = (
    db.prepare("SELECT COUNT(*) as n FROM raw_items").get() as { n: number }
  ).n;
  console.log(`Total items in database: ${itemCount}`);

  db.close();
}

if (require.main === module) ingest();
