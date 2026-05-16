import Database from "better-sqlite3";
import { mkdirSync } from "fs";
import { dirname, join } from "path";

const DB_PATH = process.env.DB_PATH || join(__dirname, "trend-radar.db");
mkdirSync(dirname(DB_PATH), { recursive: true });
const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

const SUBREDDITS = [
  { name: "r/artificial", url: "https://www.reddit.com/r/artificial", category: "AI" },
  { name: "r/MachineLearning", url: "https://www.reddit.com/r/MachineLearning", category: "AI" },
  { name: "r/SaaS", url: "https://www.reddit.com/r/SaaS", category: "B2B SaaS" },
  { name: "r/startups", url: "https://www.reddit.com/r/startups", category: "B2B SaaS" },
  { name: "r/marketing", url: "https://www.reddit.com/r/marketing", category: "Marketing" },
  { name: "r/digital_marketing", url: "https://www.reddit.com/r/digital_marketing", category: "Marketing" },
  { name: "r/compliance", url: "https://www.reddit.com/r/compliance", category: "Compliance" },
  { name: "r/cybersecurity", url: "https://www.reddit.com/r/cybersecurity", category: "Compliance" },
  { name: "r/fintech", url: "https://www.reddit.com/r/fintech", category: "Fintech" },
  { name: "r/cryptocurrency", url: "https://www.reddit.com/r/cryptocurrency", category: "Fintech" },
  { name: "r/technology", url: "https://www.reddit.com/r/technology", category: "AI" },
  { name: "r/programming", url: "https://www.reddit.com/r/programming", category: "B2B SaaS" },
];

const insert = db.prepare(`
  INSERT OR IGNORE INTO sources (name, url, type, category, active)
  VALUES (@name, @url, 'reddit', @category, 1)
`);

const seed = db.transaction(() => {
  let inserted = 0;
  for (const sub of SUBREDDITS) {
    const result = insert.run(sub);
    if (result.changes > 0) inserted++;
  }
  return inserted;
});

const inserted = seed();
const total = (
  db.prepare("SELECT COUNT(*) as n FROM sources WHERE type = 'reddit'").get() as { n: number }
).n;

console.log(`✓ Inserted ${inserted} new Reddit sources (${total} total Reddit sources)`);

const cats = db.prepare(
  "SELECT category, COUNT(*) as n FROM sources WHERE type = 'reddit' AND active = 1 GROUP BY category"
).all() as { category: string; n: number }[];

for (const row of cats) {
  console.log(`  - ${row.category}: ${row.n}`);
}

db.close();
