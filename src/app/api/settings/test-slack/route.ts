import { auth } from "@clerk/nextjs/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST() {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const row = db
    .prepare("SELECT slack_webhook_url FROM user_settings WHERE user_id = ?")
    .get(userId) as { slack_webhook_url: string | null } | undefined;

  const url = row?.slack_webhook_url?.trim();
  if (!url) {
    return Response.json({ error: "No Slack webhook configured" }, { status: 400 });
  }

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "🛰️ Trend Radar — test ping from Settings." }),
    });
    if (!res.ok) {
      return Response.json(
        { error: `Slack responded ${res.status}` },
        { status: 502 }
      );
    }
    return Response.json({ ok: true });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "Slack request failed" },
      { status: 502 }
    );
  }
}
