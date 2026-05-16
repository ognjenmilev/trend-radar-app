import { auth } from "@clerk/nextjs/server";
import { getDb } from "@/lib/db";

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

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const db = getDb();
  const body = (await request.json()) as {
    name?: string;
    instructions?: string;
    include_in_alerts?: boolean;
    skill_ids?: number[];
  };

  const fields: string[] = [];
  const values: unknown[] = [];

  if (body.name !== undefined) {
    const trimmed = body.name.trim();
    if (!trimmed) {
      return Response.json({ error: "name cannot be empty" }, { status: 400 });
    }
    fields.push("name = ?");
    values.push(trimmed);
  }
  if (body.instructions !== undefined) {
    const trimmed = body.instructions.trim();
    if (!trimmed) {
      return Response.json(
        { error: "instructions cannot be empty" },
        { status: 400 }
      );
    }
    fields.push("instructions = ?");
    values.push(trimmed);
  }
  if (body.include_in_alerts !== undefined) {
    fields.push("include_in_alerts = ?");
    values.push(body.include_in_alerts ? 1 : 0);
  }

  const skillIdsProvided = Array.isArray(body.skill_ids);
  const skillIds = skillIdsProvided
    ? body.skill_ids!.filter((n) => Number.isFinite(n))
    : [];

  if (fields.length === 0 && !skillIdsProvided) {
    return Response.json({ error: "Nothing to update" }, { status: 400 });
  }

  const exists = db
    .prepare("SELECT 1 FROM content_channels WHERE id = ? AND user_id = ?")
    .get(id, userId);
  if (!exists) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const updateChannel =
    fields.length > 0
      ? db.prepare(
          `UPDATE content_channels SET ${[
            ...fields,
            "updated_at = datetime('now')",
          ].join(", ")} WHERE id = ?`
        )
      : null;
  const deleteLinks = db.prepare(
    "DELETE FROM content_channel_skills WHERE channel_id = ?"
  );
  const insertLink = db.prepare(
    "INSERT INTO content_channel_skills (channel_id, skill_id) VALUES (?, ?)"
  );

  db.transaction(() => {
    if (updateChannel) {
      updateChannel.run(...values, id);
    }
    if (skillIdsProvided) {
      deleteLinks.run(id);
      for (const skillId of skillIds) {
        insertLink.run(id, skillId);
      }
    }
  })();

  const row = db
    .prepare("SELECT * FROM content_channels WHERE id = ?")
    .get(id) as ChannelRow;
  const attached = db
    .prepare("SELECT skill_id FROM content_channel_skills WHERE channel_id = ?")
    .all(id) as { skill_id: number }[];

  return Response.json(
    serialize(
      row,
      attached.map((a) => a.skill_id)
    )
  );
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const db = getDb();
  const result = db
    .prepare("DELETE FROM content_channels WHERE id = ? AND user_id = ?")
    .run(id, userId);
  if (result.changes === 0) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  return Response.json({ deleted: true });
}
