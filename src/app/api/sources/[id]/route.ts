import { auth } from "@clerk/nextjs/server";
import { getDb } from "@/lib/db";

export async function PATCH(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const db = getDb();

  const source = db
    .prepare("SELECT active FROM sources WHERE id = ? AND user_id = ?")
    .get(id, userId) as { active: number } | undefined;

  if (!source) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const newValue = source.active ? 0 : 1;
  db.prepare("UPDATE sources SET active = ? WHERE id = ?").run(newValue, id);

  return Response.json({ id: Number(id), active: newValue });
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
    .prepare("DELETE FROM sources WHERE id = ? AND user_id = ?")
    .run(id, userId);

  if (result.changes === 0) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  return Response.json({ deleted: true });
}
