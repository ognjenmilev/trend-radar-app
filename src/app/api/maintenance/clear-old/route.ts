import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST() {
  const db = getDb();

  // Delete clusters older than 30 days and everything that dangles off them.
  const result = db.transaction(() => {
    db.prepare(
      `DELETE FROM cluster_items
         WHERE cluster_id IN (
           SELECT id FROM clusters WHERE first_seen_at < datetime('now', '-30 days')
         )`
    ).run();
    db.prepare(
      `DELETE FROM alerts
         WHERE cluster_id IN (
           SELECT id FROM clusters WHERE first_seen_at < datetime('now', '-30 days')
         )`
    ).run();
    const { changes } = db
      .prepare("DELETE FROM clusters WHERE first_seen_at < datetime('now', '-30 days')")
      .run();
    return changes;
  })();

  return Response.json({ cleared_clusters: result });
}
