import { type NextRequest } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const topic = request.nextUrl.searchParams.get("topic");

  const query = `
    SELECT
      a.id,
      a.acted_on,
      a.sent_at,
      c.canonical_headline AS headline,
      c.source_count,
      c.first_seen_at,
      t.name AS topic_name
    FROM alerts a
    JOIN clusters c ON c.id = a.cluster_id
    JOIN topics t ON t.id = a.topic_id
    WHERE a.user_id = ?
      AND (a.sent_at >= datetime('now', '-30 days') OR a.sent_at = 'pending')
    ${topic ? "AND t.name = ?" : ""}
    ORDER BY c.first_seen_at DESC
  `;

  const alerts = topic
    ? db.prepare(query).all(userId, topic)
    : db.prepare(query).all(userId);

  // Get top 3 source links per alert
  const getLinks = db.prepare(`
    SELECT ri.url, ri.headline
    FROM raw_items ri
    JOIN cluster_items ci ON ci.raw_item_id = ri.id
    JOIN alerts a ON a.cluster_id = ci.cluster_id
    WHERE a.id = ?
    ORDER BY ri.published_at ASC
    LIMIT 3
  `);

  const result = (alerts as Record<string, unknown>[]).map((a) => ({
    ...a,
    links: getLinks.all(a.id),
  }));

  return Response.json(result);
}
