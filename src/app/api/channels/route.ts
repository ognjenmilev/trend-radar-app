import { auth } from "@clerk/nextjs/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

type ChannelRow = {
  id: number;
  name: string;
  instructions: string;
  include_in_alerts: number;
  created_at: string;
  updated_at: string;
};

function serialize(row: ChannelRow, skillIds: number[]) {
  return {
    id: row.id,
    name: row.name,
    instructions: row.instructions,
    include_in_alerts: row.include_in_alerts === 1,
    skill_ids: skillIds,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function GET() {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM content_channels WHERE user_id = ? ORDER BY id")
    .all(userId) as ChannelRow[];

  const links = db
    .prepare(
      `SELECT cs.channel_id, cs.skill_id
       FROM content_channel_skills cs
       JOIN content_channels c ON c.id = cs.channel_id
       WHERE c.user_id = ?`
    )
    .all(userId) as { channel_id: number; skill_id: number }[];

  const byChannel = new Map<number, number[]>();
  for (const link of links) {
    const list = byChannel.get(link.channel_id) ?? [];
    list.push(link.skill_id);
    byChannel.set(link.channel_id, list);
  }

  return Response.json(rows.map((r) => serialize(r, byChannel.get(r.id) ?? [])));
}

export async function POST(request: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const body = (await request.json()) as {
    name?: string;
    instructions?: string;
    include_in_alerts?: boolean;
    skill_ids?: number[];
  };

  const name = body.name?.trim();
  const instructions = body.instructions?.trim();

  if (!name || !instructions) {
    return Response.json(
      { error: "name and instructions required" },
      { status: 400 }
    );
  }

  const skillIds = Array.isArray(body.skill_ids)
    ? body.skill_ids.filter((n) => Number.isFinite(n))
    : [];

  const insertChannel = db.prepare(
    "INSERT INTO content_channels (user_id, name, instructions, include_in_alerts) VALUES (?, ?, ?, ?)"
  );
  const insertLink = db.prepare(
    "INSERT INTO content_channel_skills (channel_id, skill_id) VALUES (?, ?)"
  );

  const channelId = db.transaction(() => {
    const result = insertChannel.run(
      userId,
      name,
      instructions,
      body.include_in_alerts ? 1 : 0
    );
    const id = Number(result.lastInsertRowid);
    for (const skillId of skillIds) {
      insertLink.run(id, skillId);
    }
    return id;
  })();

  const row = db
    .prepare("SELECT * FROM content_channels WHERE id = ?")
    .get(channelId) as ChannelRow;

  const attached = db
    .prepare("SELECT skill_id FROM content_channel_skills WHERE channel_id = ?")
    .all(channelId) as { skill_id: number }[];

  return Response.json(
    serialize(
      row,
      attached.map((a) => a.skill_id)
    ),
    { status: 201 }
  );
}
