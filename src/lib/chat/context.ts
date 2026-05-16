import { getDb } from "@/lib/db";
import { timeAgo } from "@/lib/time";

export const WINDOW_HOURS = [24, 48, 24 * 7, 24 * 14] as const;
export type WindowHours = (typeof WINDOW_HOURS)[number];

// Stratified buckets across the 14-day retention window. A single
// `ORDER BY velocity * source_count DESC LIMIT N` would be a de-facto
// recency filter (velocity decays as source_count / age_hours), so we
// take top-N per time slice to guarantee the model sees older stories.
export const FRESH_BUCKET_LIMIT = 40; // < 24h
export const RECENT_BUCKET_LIMIT = 25; // 24h – 7d
export const OLDER_BUCKET_LIMIT = 15; // 7d – 14d
export const MAX_CLUSTERS = FRESH_BUCKET_LIMIT + RECENT_BUCKET_LIMIT + OLDER_BUCKET_LIMIT;

// DB retention is 14 days (scripts/cleanup-stale.ts DEFAULT_DAYS),
// so this is the widest slice the chat can ever see.
export const DATA_WINDOW_HOURS = 24 * 14;

export interface ClusterCard {
  id: number;
  headline: string;
  velocity: number;
  source_count: number;
  first_seen_at: string;
  age: string;
  top_snippet: string | null;
  primary_url: string;
  source_names: string[];
}

export interface NewsContext {
  windowHours: number;
  windowLabel: string;
  focusWindowHours: number;
  focusWindowLabel: string;
  clusterCount: number;
  totalClustersInWindow: number;
  clusters: ClusterCard[];
}

type ClusterRow = {
  cluster_id: number;
  headline: string;
  velocity: number;
  source_count: number;
  first_seen_at: string;
};

type ItemRow = {
  headline: string;
  url: string;
  snippet: string | null;
  source_name: string;
  published_at: string | null;
  ingested_at: string;
};

export function windowLabel(hours: number): string {
  if (hours < 24) return `${hours}h`;
  const days = Math.round(hours / 24);
  return days === 1 ? "24h" : `${days}d`;
}

export function buildNewsContext(focusWindowHours: number): NewsContext {
  const db = getDb();

  // Always load the full retention window; the UI selection is just a focus hint.
  const dataWindowHours = DATA_WINDOW_HOURS;

  const totalRow = db
    .prepare(
      `SELECT COUNT(*) AS n FROM clusters
       WHERE first_seen_at >= datetime('now', ?)`
    )
    .get(`-${dataWindowHours} hours`) as { n: number };

  const bucketStmt = db.prepare(
    `SELECT
      c.id AS cluster_id,
      c.canonical_headline AS headline,
      c.velocity AS velocity,
      c.source_count AS source_count,
      c.first_seen_at AS first_seen_at
    FROM clusters c
    WHERE c.first_seen_at >= datetime('now', ?)
      AND c.first_seen_at <  datetime('now', ?)
      AND c.source_count >= 1
    ORDER BY (c.velocity * c.source_count) DESC, c.first_seen_at DESC
    LIMIT ?`
  );

  const freshRows = bucketStmt.all("-24 hours", "+0 hours", FRESH_BUCKET_LIMIT) as ClusterRow[];
  const recentRows = bucketStmt.all("-168 hours", "-24 hours", RECENT_BUCKET_LIMIT) as ClusterRow[];
  const olderRows = bucketStmt.all("-336 hours", "-168 hours", OLDER_BUCKET_LIMIT) as ClusterRow[];
  const rows = [...freshRows, ...recentRows, ...olderRows];

  const itemsStmt = db.prepare(
    `SELECT
      ri.headline AS headline,
      ri.url AS url,
      ri.snippet AS snippet,
      s.name AS source_name,
      ri.published_at AS published_at,
      ri.ingested_at AS ingested_at
    FROM cluster_items ci
    JOIN raw_items ri ON ri.id = ci.raw_item_id
    JOIN sources s ON s.id = ri.source_id
    WHERE ci.cluster_id = ?
    ORDER BY COALESCE(ri.published_at, ri.ingested_at) ASC
    LIMIT 5`
  );

  const clusters: ClusterCard[] = rows.map((row) => {
    const items = itemsStmt.all(row.cluster_id) as ItemRow[];
    const topSnippetItem = items.find((i) => i.snippet && i.snippet.trim().length > 0);
    const primary = items[0];
    const sourceNames = Array.from(new Set(items.map((i) => i.source_name)));
    return {
      id: row.cluster_id,
      headline: row.headline,
      velocity: row.velocity,
      source_count: row.source_count,
      first_seen_at: row.first_seen_at,
      age: timeAgo(row.first_seen_at),
      top_snippet: topSnippetItem?.snippet ?? null,
      primary_url: primary?.url ?? "",
      source_names: sourceNames,
    };
  });

  return {
    windowHours: dataWindowHours,
    windowLabel: windowLabel(dataWindowHours),
    focusWindowHours,
    focusWindowLabel: windowLabel(focusWindowHours),
    clusterCount: clusters.length,
    totalClustersInWindow: totalRow.n,
    clusters,
  };
}

export function formatClusterCard(c: ClusterCard): string {
  const snippet = c.top_snippet ? c.top_snippet.replace(/\s+/g, " ").trim() : "(no snippet)";
  const sources = c.source_names.slice(0, 6).join(", ");
  const extra = c.source_names.length > 6 ? ` +${c.source_names.length - 6} more` : "";
  return [
    `[cluster #${c.id} · ${c.source_count} source(s) · velocity ${c.velocity.toFixed(2)}/hr · first seen ${c.age}]`,
    `Headline: ${c.headline}`,
    `Snippet: ${snippet}`,
    `Sources: ${sources}${extra}`,
    `Primary URL: ${c.primary_url || "(none)"}`,
  ].join("\n");
}
