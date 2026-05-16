import Database from "better-sqlite3";
import { mkdirSync } from "fs";
import { dirname, join } from "path";

const DEFAULT_DAYS = 14;

export function run() {
  const days = Number(process.env.STALE_THRESHOLD_DAYS) || DEFAULT_DAYS;
  const cutoff = `-${days} days`;

  const DB_PATH = process.env.DB_PATH || join(__dirname, "..", "db", "trend-radar.db");
  mkdirSync(dirname(DB_PATH), { recursive: true });
  const db = new Database(DB_PATH);
  db.pragma("foreign_keys = OFF");

  try {
    const stale = db
      .prepare("SELECT id FROM raw_items WHERE published_at < datetime('now', ?)")
      .all(cutoff) as { id: number }[];
    const ids = stale.map((r) => r.id);

    console.log(`Cleanup: threshold ${days} days, ${ids.length} stale raw_items`);

    if (ids.length === 0) {
      console.log("Nothing to clean.");
      return;
    }

    const placeholders = ids.map(() => "?").join(",");

    const ci = db
      .prepare(`DELETE FROM cluster_items WHERE raw_item_id IN (${placeholders})`)
      .run(...ids);
    console.log(`  Cluster items removed: ${ci.changes}`);

    const orphanClusters = db
      .prepare(
        "DELETE FROM clusters WHERE id NOT IN (SELECT DISTINCT cluster_id FROM cluster_items)",
      )
      .run();
    console.log(`  Orphaned clusters removed: ${orphanClusters.changes}`);

    const orphanAlerts = db
      .prepare("DELETE FROM alerts WHERE cluster_id NOT IN (SELECT id FROM clusters)")
      .run();
    console.log(`  Orphaned alerts removed: ${orphanAlerts.changes}`);

    const ri = db
      .prepare(`DELETE FROM raw_items WHERE id IN (${placeholders})`)
      .run(...ids);
    console.log(`  Raw items removed: ${ri.changes}`);

    // Recompute source_count on surviving clusters (may have shrunk).
    db.prepare(
      `
      UPDATE clusters
      SET source_count = (
        SELECT COUNT(DISTINCT ri.source_id)
        FROM cluster_items ci
        JOIN raw_items ri ON ri.id = ci.raw_item_id
        WHERE ci.cluster_id = clusters.id
      )
    `,
    ).run();

    // Recompute velocity using the same formula as scripts/cluster.ts:227-234.
    db.prepare(
      `
      UPDATE clusters
      SET velocity = CAST(source_count AS REAL) / MAX(
        (julianday('now') - julianday(first_seen_at)) * 24.0,
        0.5
      )
    `,
    ).run();

    console.log("  Cluster source_count + velocity recomputed.");
  } finally {
    db.close();
  }
}

if (require.main === module) run();
