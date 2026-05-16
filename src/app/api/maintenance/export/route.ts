import { auth } from "@clerk/nextjs/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();

  const topics = db.prepare("SELECT * FROM topics WHERE user_id = ? ORDER BY id").all(userId);
  const sources = db.prepare("SELECT * FROM sources ORDER BY id").all();
  const settings = db.prepare("SELECT * FROM user_settings WHERE user_id = ?").get(userId);

  const payload = {
    exported_at: new Date().toISOString(),
    topics,
    sources,
    settings,
  };

  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="trend-radar-export-${new Date()
        .toISOString()
        .slice(0, 10)}.json"`,
    },
  });
}
