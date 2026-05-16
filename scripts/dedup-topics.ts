import Database from "better-sqlite3";
import { join } from "path";

const db = new Database(join(__dirname, "..", "db", "trend-radar.db"));
db.pragma("foreign_keys = OFF");

// Keep the lowest id per topic name, remove the rest
const dupes = db.prepare(`
  SELECT id, name FROM topics
  WHERE id NOT IN (SELECT MIN(id) FROM topics GROUP BY name)
`).all() as { id: number; name: string }[];

if (dupes.length === 0) {
  console.log("No duplicates found.");
} else {
  for (const d of dupes) {
    db.prepare("DELETE FROM sources WHERE topic_id = ?").run(d.id);
    db.prepare("DELETE FROM alerts WHERE topic_id = ?").run(d.id);
    db.prepare("DELETE FROM topics WHERE id = ?").run(d.id);
    console.log(`Removed duplicate: topic ${d.id} "${d.name}"`);
  }
}

console.log("\nRemaining topics:");
const topics = db.prepare("SELECT id, name FROM topics").all() as { id: number; name: string }[];
for (const t of topics) console.log(`  ${t.id} ${t.name}`);

console.log("\nGoogle News sources:");
const gn = db.prepare("SELECT id, name, topic_id FROM sources WHERE type = 'google-news'").all() as { id: number; name: string; topic_id: number }[];
for (const s of gn) console.log(`  ${s.id} ${s.name} → topic ${s.topic_id}`);

db.close();
