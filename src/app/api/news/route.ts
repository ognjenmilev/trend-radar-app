import { auth } from "@clerk/nextjs/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

type ClusterRow = {
  cluster_id: number;
  headline: string;
  velocity: number;
  source_count: number;
  first_seen_at: string;
};

type TopSource = { name: string; url: string };

export type Trend = {
  id: string;
  headline: string;
  velocity: number;
  source_count: number;
  first_seen_at: string;
  top_sources: TopSource[];
  topic_names: string[];
};

// Velocity = source_count / max(hours_since_first_seen, 0.5).
// Calibrated to observed magnitudes — a cluster at 0.5/hr means ~3 sources
// converging within 6 hours, which is genuinely "hot" signal in this system.
const HOT_THRESHOLD = 0.5;
const RISING_THRESHOLD = 0.15;

const LIMITS = { hot: 5, rising: 10, cooling: 10 };

export async function GET(req: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();

  const window = new URL(req.url).searchParams.get("window");
  const within24h = window !== "all";
  const timeClause = within24h ? "c.first_seen_at >= datetime('now', '-24 hours') AND" : "";

  const clusters = db
    .prepare(
      `
      SELECT
        c.id AS cluster_id,
        c.canonical_headline AS headline,
        c.velocity AS velocity,
        c.source_count AS source_count,
        c.first_seen_at AS first_seen_at
      FROM clusters c
      WHERE ${timeClause} c.source_count >= 1
      ORDER BY c.velocity DESC
      `
    )
    .all() as ClusterRow[];

  const topSourcesStmt = db.prepare(
    `
    SELECT s.name AS name, ri.url AS url
    FROM cluster_items ci
    JOIN raw_items ri ON ri.id = ci.raw_item_id
    JOIN sources s ON s.id = ri.source_id
    WHERE ci.cluster_id = ?
    ORDER BY COALESCE(ri.published_at, ri.ingested_at) ASC
    LIMIT 3
    `
  );

  const topics = db
    .prepare("SELECT id, name, keywords FROM topics WHERE user_id = ? ORDER BY id")
    .all(userId) as { id: number; name: string; keywords: string }[];

  const topicKw = topics.map((t) => ({
    name: t.name,
    keywords: t.keywords.split(",").map((k) => k.trim().toLowerCase()).filter(Boolean),
  }));

  function matchTopics(headline: string): string[] {
    const hay = headline.toLowerCase();
    return topicKw.filter((t) => t.keywords.some((k) => hay.includes(k))).map((t) => t.name);
  }

  const buckets = { hot: [] as Trend[], rising: [] as Trend[], cooling: [] as Trend[] };

  // Personalize: if the user has topics, only include clusters whose headline
  // matches at least one of their topic keywords. New users with zero topics
  // see the global pool so the dashboard isn't empty before they onboard.
  const personalize = topicKw.length > 0;

  for (const c of clusters) {
    const matchedTopicNames = matchTopics(c.headline);
    if (personalize && matchedTopicNames.length === 0) continue;
    const top_sources = topSourcesStmt.all(c.cluster_id) as TopSource[];
    const trend: Trend = {
      id: `c${c.cluster_id}`,
      headline: c.headline,
      velocity: c.velocity,
      source_count: c.source_count,
      first_seen_at: c.first_seen_at,
      top_sources,
      topic_names: matchedTopicNames,
    };
    if (c.velocity >= HOT_THRESHOLD) {
      if (buckets.hot.length < LIMITS.hot) buckets.hot.push(trend);
    } else if (c.velocity >= RISING_THRESHOLD) {
      if (buckets.rising.length < LIMITS.rising) buckets.rising.push(trend);
    } else {
      if (buckets.cooling.length < LIMITS.cooling) buckets.cooling.push(trend);
    }
  }

  const lastSyncRow = db
    .prepare("SELECT MAX(ingested_at) AS lastSyncAt FROM raw_items")
    .get() as { lastSyncAt: string | null };

  return Response.json({
    hot: buckets.hot,
    rising: buckets.rising,
    cooling: buckets.cooling,
    lastSyncAt: lastSyncRow.lastSyncAt,
  });
}
