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

  const alert = db
    .prepare("SELECT acted_on FROM alerts WHERE id = ? AND user_id = ?")
    .get(id, userId) as { acted_on: number } | undefined;

  if (!alert) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const newValue = alert.acted_on ? 0 : 1;
  db.prepare("UPDATE alerts SET acted_on = ? WHERE id = ?").run(newValue, id);

  return Response.json({ id: Number(id), acted_on: newValue });
}
