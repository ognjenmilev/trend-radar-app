import { auth } from "@clerk/nextjs/server";
import { getDb } from "@/lib/db";
import { enqueueDiscovery } from "@/lib/discovery-runner";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const topicId = Number(id);
  if (!Number.isFinite(topicId)) {
    return Response.json({ error: "invalid id" }, { status: 400 });
  }

  const db = getDb();
  const topic = db
    .prepare(
      "SELECT id, discovery_status, discovery_last_run_at FROM topics WHERE id = ? AND user_id = ?"
    )
    .get(topicId, userId) as
    | { id: number; discovery_status: string; discovery_last_run_at: string | null }
    | undefined;

  if (!topic) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  if (topic.discovery_status === "pending" || topic.discovery_status === "running") {
    return Response.json(
      { error: "discovery already in progress", status: topic.discovery_status },
      { status: 409 }
    );
  }

  // Per-topic cooldown: at most one rediscover per hour. No reason to spam
  // the same topic faster than that — if discovery returned weak results,
  // the user should tweak keywords first, not click the same button.
  const COOLDOWN_MS = 60 * 60 * 1000;
  if (topic.discovery_last_run_at) {
    const last = new Date(topic.discovery_last_run_at + "Z").getTime();
    const since = Date.now() - last;
    if (Number.isFinite(last) && since < COOLDOWN_MS) {
      const minutesLeft = Math.ceil((COOLDOWN_MS - since) / 60_000);
      return Response.json(
        {
          error: `Discovery cooldown active — try again in ${minutesLeft} min.`,
          retryAfterMinutes: minutesLeft,
        },
        { status: 429 }
      );
    }
  }

  const jobId = enqueueDiscovery(db, topicId);
  return Response.json({ jobId, status: "pending" }, { status: 202 });
}
