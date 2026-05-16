import { auth } from "@clerk/nextjs/server";
import { getDb } from "@/lib/db";
import { syncAggregators } from "@/lib/topic-sources";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const db = getDb();

  const owns = db
    .prepare("SELECT 1 FROM topics WHERE id = ? AND user_id = ?")
    .get(id, userId);
  if (!owns) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const cascadeDelete = db.transaction((topicId: string) => {
    db.prepare(
      `DELETE FROM cluster_items
       WHERE raw_item_id IN (
         SELECT id FROM raw_items
         WHERE source_id IN (SELECT id FROM sources WHERE topic_id = ?)
       )`
    ).run(topicId);
    db.prepare(
      `DELETE FROM raw_items
       WHERE source_id IN (SELECT id FROM sources WHERE topic_id = ?)`
    ).run(topicId);
    db.prepare("DELETE FROM sources WHERE topic_id = ?").run(topicId);
    db.prepare("DELETE FROM alerts WHERE topic_id = ?").run(topicId);
    db.prepare("DELETE FROM source_discovery_jobs WHERE topic_id = ?").run(topicId);
    db.prepare("DELETE FROM topic_channels WHERE topic_id = ?").run(topicId);
    return db.prepare("DELETE FROM topics WHERE id = ?").run(topicId);
  });

  const result = cascadeDelete(id);

  if (result.changes === 0) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  return Response.json({ deleted: true });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const db = getDb();

  const owns = db
    .prepare("SELECT 1 FROM topics WHERE id = ? AND user_id = ?")
    .get(id, userId);
  if (!owns) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json();

  const fields: string[] = [];
  const values: unknown[] = [];

  if (body.name !== undefined) {
    fields.push("name = ?");
    values.push(body.name);
  }
  if (body.keywords !== undefined) {
    fields.push("keywords = ?");
    values.push(body.keywords);
  }
  if (body.alert_level !== undefined) {
    const lvl = Number(body.alert_level);
    if (!Number.isInteger(lvl) || lvl < 1 || lvl > 5) {
      return Response.json({ error: "alert_level must be an integer 1..5" }, { status: 400 });
    }
    fields.push("alert_level = ?");
    values.push(lvl);
  }

  const channelIdsProvided = Array.isArray(body.channel_ids);
  const channelIds = channelIdsProvided
    ? body.channel_ids.filter((n: unknown) => Number.isFinite(Number(n))).map((n: unknown) => Number(n))
    : [];

  if (fields.length === 0 && !channelIdsProvided) {
    return Response.json({ error: "Nothing to update" }, { status: 400 });
  }

  if (fields.length > 0) {
    values.push(id);
    db.prepare(`UPDATE topics SET ${fields.join(", ")} WHERE id = ?`).run(...values);
  }

  if (channelIdsProvided) {
    const linkChannels = db.transaction((tid: number, ids: number[]) => {
      db.prepare("DELETE FROM topic_channels WHERE topic_id = ?").run(tid);
      const insert = db.prepare(
        `INSERT INTO topic_channels (topic_id, channel_id)
         SELECT ?, id FROM content_channels WHERE id = ? AND user_id = ?`
      );
      for (const cid of ids) insert.run(tid, cid, userId);
    });
    linkChannels(Number(id), channelIds);
  }

  // If keywords or name changed, resync all auto-created aggregator sources.
  if (body.keywords !== undefined || body.name !== undefined) {
    const topic = db
      .prepare("SELECT name, keywords FROM topics WHERE id = ?")
      .get(id) as { name: string; keywords: string };
    syncAggregators(db, Number(id), topic.name, topic.keywords, userId);
  }

  const topic = db
    .prepare("SELECT id, name, keywords, alert_level FROM topics WHERE id = ?")
    .get(id) as Record<string, unknown>;
  const links = db
    .prepare("SELECT channel_id FROM topic_channels WHERE topic_id = ?")
    .all(id) as { channel_id: number }[];
  return Response.json({ ...topic, channel_ids: links.map((l) => l.channel_id) });
}
