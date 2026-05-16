import { auth } from "@clerk/nextjs/server";
import { getDb } from "@/lib/db";
import { generatePost } from "@/lib/llm";
import { checkAndIncrement, rateLimitResponse } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const limit = checkAndIncrement(userId);
  if (!limit.ok) return rateLimitResponse(limit);

  const body = (await request.json()) as {
    clusterId?: number;
    channelId?: number;
  };

  const clusterId = Number(body.clusterId);
  const channelId = Number(body.channelId);

  if (!Number.isFinite(clusterId) || !Number.isFinite(channelId)) {
    return Response.json(
      { error: "clusterId and channelId required" },
      { status: 400 }
    );
  }

  const db = getDb();

  const cluster = db
    .prepare("SELECT canonical_headline AS headline FROM clusters WHERE id = ?")
    .get(clusterId) as { headline: string } | undefined;

  if (!cluster) {
    return Response.json({ error: "Cluster not found" }, { status: 404 });
  }

  const channel = db
    .prepare("SELECT name, instructions FROM content_channels WHERE id = ? AND user_id = ?")
    .get(channelId, userId) as { name: string; instructions: string } | undefined;

  if (!channel) {
    return Response.json({ error: "Channel not found" }, { status: 404 });
  }

  const skills = db
    .prepare(
      `
      SELECT s.name AS name, s.body AS body
      FROM content_skills s
      JOIN content_channel_skills j ON j.skill_id = s.id
      WHERE j.channel_id = ?
      ORDER BY s.id
      `
    )
    .all(channelId) as { name: string; body: string }[];

  const sources = db
    .prepare(
      `
      SELECT ri.headline AS headline, ri.url AS url
      FROM cluster_items ci
      JOIN raw_items ri ON ri.id = ci.raw_item_id
      WHERE ci.cluster_id = ?
      ORDER BY COALESCE(ri.published_at, ri.ingested_at) ASC
      LIMIT 3
      `
    )
    .all(clusterId) as { headline: string; url: string }[];

  try {
    const post = await generatePost(
      { headline: cluster.headline, sources },
      { name: channel.name, instructions: channel.instructions },
      skills
    );
    return Response.json({ post });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[generate-post] LLM error:", message);
    return Response.json({ error: message }, { status: 500 });
  }
}
