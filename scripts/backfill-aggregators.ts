import Database from "better-sqlite3";
import { join } from "path";
import { syncAggregators } from "../src/lib/topic-sources";

const db = new Database(join(__dirname, "..", "db", "trend-radar.db"));
db.pragma("foreign_keys = ON");

const topics = db
  .prepare("SELECT id, user_id, name, keywords FROM topics ORDER BY id")
  .all() as {
  id: number;
  user_id: string;
  name: string;
  keywords: string;
}[];

console.log(`Backfilling aggregators for ${topics.length} topics…\n`);

const beforeCount = db
  .prepare(
    "SELECT COUNT(*) AS n FROM sources WHERE type IN ('google-news','bing-news','reddit-search')"
  )
  .get() as { n: number };

for (const topic of topics) {
  syncAggregators(db, topic.id, topic.name, topic.keywords, topic.user_id);
  console.log(`  · ${topic.name}`);
}

const afterCount = db
  .prepare(
    "SELECT COUNT(*) AS n FROM sources WHERE type IN ('google-news','bing-news','reddit-search')"
  )
  .get() as { n: number };

console.log(
  `\nAggregator sources: ${beforeCount.n} → ${afterCount.n} (added ${afterCount.n - beforeCount.n})`
);

db.close();
