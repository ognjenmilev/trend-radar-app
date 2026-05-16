import { auth } from "@clerk/nextjs/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

type SkillRow = {
  id: number;
  name: string;
  body: string;
  created_at: string;
  updated_at: string;
};

export async function GET() {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM content_skills WHERE user_id = ? ORDER BY id")
    .all(userId) as SkillRow[];
  return Response.json(rows);
}

export async function POST(request: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const body = (await request.json()) as { name?: string; body?: string };

  const name = body.name?.trim();
  const skillBody = body.body?.trim();

  if (!name || !skillBody) {
    return Response.json(
      { error: "name and body required" },
      { status: 400 }
    );
  }

  const result = db
    .prepare("INSERT INTO content_skills (user_id, name, body) VALUES (?, ?, ?)")
    .run(userId, name, skillBody);

  const row = db
    .prepare("SELECT * FROM content_skills WHERE id = ?")
    .get(result.lastInsertRowid) as SkillRow;

  return Response.json(row, { status: 201 });
}
