import { auth } from "@clerk/nextjs/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const sources = db
    .prepare(
      `
      SELECT
        s.id,
        s.name,
        s.url,
        s.type,
        s.category,
        s.active,
        s.topic_id,
        (
          SELECT COUNT(*)
          FROM raw_items ri
          WHERE ri.source_id = s.id
            AND ri.ingested_at >= datetime('now', '-24 hours')
        ) AS items_24h
      FROM sources s
      WHERE s.user_id = ?
      ORDER BY s.type, s.name
      `
    )
    .all(userId);
  return Response.json(sources);
}

export async function POST(request: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const body = await request.json();
  const { name, url, type, category } = body;

  if (!name || !url || !type) {
    return Response.json({ error: "name, url, and type required" }, { status: 400 });
  }

  if (!["rss", "reddit"].includes(type)) {
    return Response.json(
      { error: "type must be rss or reddit (google-news sources are created via topics)" },
      { status: 400 }
    );
  }

  const result = db
    .prepare(
      "INSERT INTO sources (user_id, name, url, type, category, active) VALUES (?, ?, ?, ?, ?, 1)"
    )
    .run(userId, name, url, type, category ?? null);

  return Response.json(
    { id: Number(result.lastInsertRowid), name, url, type, category, active: 1, items_24h: 0 },
    { status: 201 }
  );
}
