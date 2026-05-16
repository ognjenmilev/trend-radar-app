import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = getDb();
  const row = db
    .prepare("SELECT MAX(ingested_at) AS lastSyncAt FROM raw_items")
    .get() as { lastSyncAt: string | null };

  return Response.json({ lastSyncAt: row.lastSyncAt });
}
