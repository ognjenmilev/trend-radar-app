import { auth } from "@clerk/nextjs/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(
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

  const lastJob = db
    .prepare(
      `SELECT id, status, feeds_found, feeds_added, error, started_at, finished_at
       FROM source_discovery_jobs
       WHERE topic_id = ?
       ORDER BY id DESC
       LIMIT 1`
    )
    .get(topicId) as
    | {
        id: number;
        status: string;
        feeds_found: number;
        feeds_added: number;
        error: string | null;
        started_at: string | null;
        finished_at: string | null;
      }
    | undefined;

  return Response.json({
    status: topic.discovery_status,
    last_run_at: topic.discovery_last_run_at,
    last_job: lastJob ?? null,
  });
}
