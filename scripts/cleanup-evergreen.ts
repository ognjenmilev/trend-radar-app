import Database from "better-sqlite3";
import { join } from "path";

const db = new Database(join(__dirname, "..", "db", "trend-radar.db"));
db.pragma("foreign_keys = OFF");

// Get all Google News source IDs
const gnSourceIds = db.prepare("SELECT id FROM sources WHERE type = 'google-news'")
  .all() as { id: number }[];
const ids = gnSourceIds.map((s) => s.id);

if (ids.length === 0) {
  console.log("No Google News sources found.");
  db.close();
  process.exit(0);
}

const placeholders = ids.map(() => "?").join(",");

// Find raw_items from Google News sources
const rawItemIds = db.prepare(
  `SELECT id FROM raw_items WHERE source_id IN (${placeholders})`
).all(...ids) as { id: number }[];
const itemIds = rawItemIds.map((r) => r.id);

console.log(`Google News sources: ${ids.length}`);
console.log(`Raw items to remove: ${itemIds.length}`);

if (itemIds.length > 0) {
  const itemPlaceholders = itemIds.map(() => "?").join(",");

  // Delete cluster_items linked to these raw_items
  const ci = db.prepare(
    `DELETE FROM cluster_items WHERE raw_item_id IN (${itemPlaceholders})`
  ).run(...itemIds);
  console.log(`Cluster items removed: ${ci.changes}`);

  // Delete orphaned clusters (no remaining cluster_items)
  const orphaned = db.prepare(`
    DELETE FROM clusters WHERE id NOT IN (SELECT DISTINCT cluster_id FROM cluster_items)
  `).run();
  console.log(`Orphaned clusters removed: ${orphaned.changes}`);

  // Delete alerts linked to removed clusters
  const alerts = db.prepare(`
    DELETE FROM alerts WHERE cluster_id NOT IN (SELECT id FROM clusters)
  `).run();
  console.log(`Orphaned alerts removed: ${alerts.changes}`);

  // Delete the raw_items
  const ri = db.prepare(
    `DELETE FROM raw_items WHERE id IN (${itemPlaceholders})`
  ).run(...itemIds);
  console.log(`Raw items removed: ${ri.changes}`);
}

console.log("Done — Google News data wiped clean.");
db.close();
