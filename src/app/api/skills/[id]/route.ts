import { auth } from "@clerk/nextjs/server";
import { getDb } from "@/lib/db";

type SkillRow = {
  id: number;
  name: string;
  body: string;
  created_at: string;
  updated_at: string;
};

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const db = getDb();
  const body = (await request.json()) as { name?: string; body?: string };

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
  if (body.body !== undefined) {
    const trimmed = body.body.trim();
    if (!trimmed) {
      return Response.json({ error: "body cannot be empty" }, { status: 400 });
    }
    fields.push("body = ?");
    values.push(trimmed);
  }

  if (fields.length === 0) {
    return Response.json({ error: "Nothing to update" }, { status: 400 });
  }

  fields.push("updated_at = datetime('now')");
  values.push(id);
  values.push(userId);

  const result = db
    .prepare(`UPDATE content_skills SET ${fields.join(", ")} WHERE id = ? AND user_id = ?`)
    .run(...values);

  if (result.changes === 0) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const row = db
    .prepare("SELECT * FROM content_skills WHERE id = ?")
    .get(id) as SkillRow;
  return Response.json(row);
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
    .prepare("DELETE FROM content_skills WHERE id = ? AND user_id = ?")
    .run(id, userId);
  if (result.changes === 0) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  return Response.json({ deleted: true });
}
