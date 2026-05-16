import { auth } from "@clerk/nextjs/server";
import { getDb } from "@/lib/db";
import { syncAggregators } from "@/lib/topic-sources";
import { enqueueDiscovery } from "@/lib/discovery-runner";

export const dynamic = "force-dynamic";

export async function GET() {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const topics = db
    .prepare(
      `
      SELECT
        t.id,
        t.name,
        t.keywords,
        t.alert_level,
        t.discovery_status,
        t.discovery_last_run_at,
        (
          SELECT COUNT(*)
          FROM alerts a
          WHERE a.topic_id = t.id
            AND (a.sent_at = 'pending' OR a.sent_at >= datetime('now', '-24 hours'))
        ) AS alerts_24h,
        EXISTS (
          SELECT 1 FROM sources s
          WHERE s.topic_id = t.id AND s.type = 'google-news'
        ) AS has_google_news
      FROM topics t
      WHERE t.user_id = ?
      ORDER BY t.id
      `
    )
    .all(userId) as { id: number }[];

  // Bulk-load channel links for all of this user's topics in one query.
  const links = db
    .prepare(
      `SELECT tc.topic_id, tc.channel_id
       FROM topic_channels tc
       JOIN topics t ON t.id = tc.topic_id
       WHERE t.user_id = ?`
    )
    .all(userId) as { topic_id: number; channel_id: number }[];
  const channelIdsByTopic = new Map<number, number[]>();
  for (const link of links) {
    const list = channelIdsByTopic.get(link.topic_id) ?? [];
    list.push(link.channel_id);
    channelIdsByTopic.set(link.topic_id, list);
  }

  return Response.json(
    topics.map((t) => ({ ...t, channel_ids: channelIdsByTopic.get(t.id) ?? [] }))
  );
}

export async function POST(request: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const body = await request.json();
  const { name, keywords } = body;

  if (!name || !keywords) {
    return Response.json({ error: "name and keywords required" }, { status: 400 });
  }

  const rawLevel = Number(body.alert_level);
  const level = Number.isInteger(rawLevel) && rawLevel >= 1 && rawLevel <= 5 ? rawLevel : 3;
  const channelIds = Array.isArray(body.channel_ids)
    ? body.channel_ids.filter((n: unknown) => Number.isFinite(Number(n))).map((n: unknown) => Number(n))
    : [];

  // Idempotent by name within a user's scope: same name from different users creates separate topics.
  const existing = db
    .prepare("SELECT id FROM topics WHERE name = ? AND user_id = ?")
    .get(name, userId) as { id: number } | undefined;

  let topicId: number;
  if (existing) {
    db.prepare(
      "UPDATE topics SET keywords = ?, alert_level = ? WHERE id = ?"
    ).run(keywords, level, existing.id);
    topicId = existing.id;
  } else {
    // Per-user topic cap: prevents runaway discovery costs from abuse.
    const MAX_TOPICS_PER_USER = 10;
    const count = db
      .prepare("SELECT COUNT(*) AS n FROM topics WHERE user_id = ?")
      .get(userId) as { n: number };
    if (count.n >= MAX_TOPICS_PER_USER) {
      return Response.json(
        {
          error: `You've hit the ${MAX_TOPICS_PER_USER}-topic limit. Delete one to add a new one.`,
        },
        { status: 429 }
      );
    }
    const result = db
      .prepare("INSERT INTO topics (user_id, name, keywords, alert_level) VALUES (?, ?, ?, ?)")
      .run(userId, name, keywords, level);
    topicId = Number(result.lastInsertRowid);
  }

  // Replace topic_channels links — only persist links to channels the user owns.
  const linkChannels = db.transaction((tid: number, ids: number[]) => {
    db.prepare("DELETE FROM topic_channels WHERE topic_id = ?").run(tid);
    const insert = db.prepare(
      `INSERT INTO topic_channels (topic_id, channel_id)
       SELECT ?, id FROM content_channels WHERE id = ? AND user_id = ?`
    );
    for (const cid of ids) insert.run(tid, cid, userId);
  });
  linkChannels(topicId, channelIds);

  syncAggregators(db, topicId, name, keywords, userId);

  try {
    enqueueDiscovery(db, topicId);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[discovery] failed to enqueue for topic ${topicId}: ${message.split("\n")[0]}`);
  }

  return Response.json(
    { id: topicId, name, keywords, alert_level: level },
    { status: existing ? 200 : 201 }
  );
}
