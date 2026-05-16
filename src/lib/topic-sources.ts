import type { Database } from "better-sqlite3";

export type AggregatorType = "google-news" | "bing-news" | "reddit-search";

export type AggregatorUrls = Record<AggregatorType, string>;

const AGGREGATOR_LABELS: Record<AggregatorType, string> = {
  "google-news": "Google News",
  "bing-news": "Bing News",
  "reddit-search": "Reddit Search",
};

function parseKeywords(keywords: string): string[] {
  return keywords
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
}

function encodeOr(kws: string[]): string {
  return kws.map(encodeURIComponent).join("+OR+");
}

export function buildAggregatorUrls(keywords: string): AggregatorUrls {
  const kws = parseKeywords(keywords);
  const orQuery = encodeOr(kws);
  // Bing News RSS silently returns 0 items for any OR query (tested live —
  // Bing's RSS endpoint doesn't honor boolean syntax). Use the first keyword
  // as a single phrase; still typically returns 10–12 items per feed.
  const bingQuery = encodeURIComponent(kws[0] ?? "");
  return {
    "google-news": `https://news.google.com/rss/search?q=${orQuery}`,
    "bing-news": `https://www.bing.com/news/search?q=${bingQuery}&format=RSS`,
    "reddit-search": `https://www.reddit.com/search.rss?q=${orQuery}&sort=relevance&t=week`,
  };
}

export function syncAggregators(
  db: Database,
  topicId: number,
  topicName: string,
  keywords: string,
  userId: string
): void {
  const urls = buildAggregatorUrls(keywords);

  const findExisting = db.prepare(
    "SELECT id, url, name FROM sources WHERE topic_id = ? AND type = ?"
  );
  const insert = db.prepare(
    "INSERT INTO sources (user_id, name, url, type, category, topic_id) VALUES (?, ?, ?, ?, ?, ?)"
  );
  const update = db.prepare(
    "UPDATE sources SET url = ?, name = ?, category = ? WHERE id = ?"
  );

  for (const [type, url] of Object.entries(urls) as [AggregatorType, string][]) {
    const label = AGGREGATOR_LABELS[type];
    const name = `${label} — ${topicName}`;
    const existing = findExisting.get(topicId, type) as
      | { id: number; url: string; name: string }
      | undefined;

    if (existing) {
      if (existing.url !== url || existing.name !== name) {
        update.run(url, name, topicName, existing.id);
      }
    } else {
      insert.run(userId, name, url, type, topicName, topicId);
    }
  }
}
