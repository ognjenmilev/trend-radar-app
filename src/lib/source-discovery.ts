import Parser from "rss-parser";
import type { Database } from "better-sqlite3";
import { complete } from "@/lib/ai";

const MAX_TOKENS = 2048;
const FETCH_TIMEOUT_MS = 10_000;
const MAX_FEED_AGE_MS = 180 * 24 * 60 * 60 * 1000; // 180 days
const VALIDATION_CONCURRENCY = 5;
const DISCOVERY_TIMEOUT_MS = 10 * 60 * 1000; // 10 min hard cap for the whole run
const KEYWORDS_PER_BATCH = 5;
const MAX_BATCHES = 2;            // cost + speed cap: at most 10 keywords sent to the LLM
const DISCOVERY_CONCURRENCY = 2;  // parallel LLM calls (rate-limit friendly)

const USER_AGENT = "Mozilla/5.0 (compatible; TrendRadar/1.0; +https://github.com/omilev-lang/trend-radar-UkisAI)";

export interface DiscoveredFeed {
  name: string;
  url: string;
  rationale?: string;
}

export interface DiscoveryResult {
  foundCount: number;
  addedCount: number;
  skipped: { url: string; reason: string }[];
}

function buildSystemPrompt(): string {
  return [
    "You are a research agent that finds high-quality RSS/Atom feeds for news topics.",
    "",
    "Use the web search results in your context plus your own knowledge of well-known publishers",
    "to identify 2–3 specific publisher feeds — a focused mix of major outlets, niche trade",
    "publications, authoritative blogs, and analyst/expert blogs covering this topic.",
    "Prefer feed URLs that the search results confirm exist",
    "(e.g., \"https://techcrunch.com/feed/\", \"https://feeds.arstechnica.com/...\", \"https://blog.example.com/feed/\").",
    "",
    "STRICT EXCLUSIONS — do NOT return:",
    "- Google News URLs (news.google.com)",
    "- Bing News URLs (bing.com/news)",
    "- Reddit URLs (reddit.com)",
    "- Social networks (twitter.com, x.com, facebook.com, linkedin.com, youtube.com)",
    "- Generic homepages without a feed path (e.g., https://example.com/ with no /rss or /feed)",
    "",
    "Output format: return ONLY a JSON array inside a ```json code block, nothing else.",
    "Each element: { \"name\": \"<publisher name>\", \"url\": \"<direct RSS/Atom URL>\", \"rationale\": \"<one short sentence>\" }",
    "If unsure about a URL, skip it rather than guessing — validation will fetch each one and drop the dead ones, so accuracy beats quantity. Aim for ~3 strong candidates per request.",
  ].join("\n");
}

function buildUserMessage(topicName: string, keywords: string): string {
  return [
    `Topic: ${topicName}`,
    `Keywords: ${keywords}`,
    "",
    "Find RSS/Atom feeds from specific publishers covering this topic. Return only the JSON array.",
  ].join("\n");
}

function extractJsonArray(text: string): DiscoveredFeed[] {
  const fenced = text.match(/```(?:json)?\s*\n([\s\S]*?)\n```/);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf("[");
  const end = candidate.lastIndexOf("]");
  if (start === -1 || end === -1 || end < start) return [];
  const slice = candidate.slice(start, end + 1);
  try {
    const parsed = JSON.parse(slice);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is DiscoveredFeed =>
        x && typeof x === "object" && typeof x.name === "string" && typeof x.url === "string"
    );
  } catch {
    return [];
  }
}

async function askLLMForFeeds(
  topicName: string,
  keywords: string,
  _signal: AbortSignal
): Promise<DiscoveredFeed[]> {
  const text = await complete({
    messages: [
      { role: "system", content: buildSystemPrompt() },
      { role: "user", content: buildUserMessage(topicName, keywords) },
    ],
    maxTokens: MAX_TOKENS,
    webSearch: true,
  });
  return extractJsonArray(text);
}

const rssParser = new Parser({
  timeout: FETCH_TIMEOUT_MS,
  headers: { "User-Agent": USER_AGENT },
});

const EXCLUDED_HOSTS = [
  "news.google.com",
  "bing.com",
  "www.bing.com",
  "reddit.com",
  "www.reddit.com",
  "twitter.com",
  "x.com",
  "facebook.com",
  "www.facebook.com",
  "linkedin.com",
  "www.linkedin.com",
  "youtube.com",
  "www.youtube.com",
];

function isExcluded(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return EXCLUDED_HOSTS.includes(host);
  } catch {
    return true;
  }
}

async function validateFeed(
  url: string,
  parentSignal: AbortSignal
): Promise<{ ok: true; name: string | null } | { ok: false; reason: string }> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.any([parentSignal, AbortSignal.timeout(FETCH_TIMEOUT_MS)]),
      headers: { "User-Agent": USER_AGENT },
    });
    if (!res.ok) return { ok: false, reason: `HTTP ${res.status}` };
    const xml = await res.text();
    const feed = await rssParser.parseString(xml);
    const items = feed.items ?? [];
    if (items.length === 0) return { ok: false, reason: "empty feed" };
    const now = Date.now();
    const hasRecent = items.some((item) => {
      const iso = item.isoDate || item.pubDate;
      if (!iso) return false;
      const ts = new Date(iso).getTime();
      if (Number.isNaN(ts)) return false;
      return now - ts <= MAX_FEED_AGE_MS;
    });
    if (!hasRecent) return { ok: false, reason: "no items in last 180 days" };
    return { ok: true, name: feed.title?.trim() || null };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, reason: message };
  }
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const i = cursor++;
      if (i >= items.length) return;
      results[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return results;
}

export async function discoverSourcesForTopic(
  db: Database,
  topicId: number,
  topicName: string,
  keywords: string,
  userId: string
): Promise<DiscoveryResult> {
  const controller = new AbortController();
  const timer = setTimeout(
    () =>
      controller.abort(
        new Error(`discovery timed out after ${Math.round(DISCOVERY_TIMEOUT_MS / 60_000)} minutes`)
      ),
    DISCOVERY_TIMEOUT_MS
  );

  try {
    const allKw = keywords
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);
    const groups = chunk(allKw, KEYWORDS_PER_BATCH).slice(0, MAX_BATCHES);
    const batchInputs = groups.length > 0 ? groups.map((g) => g.join(", ")) : [""];

    const batchResults = await mapLimit(batchInputs, DISCOVERY_CONCURRENCY, async (kws) => {
      try {
        return {
          ok: true as const,
          candidates: await askLLMForFeeds(topicName, kws, controller.signal),
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return { ok: false as const, error: message };
      }
    });

    const failures = batchResults.filter((r) => !r.ok);
    if (failures.length === batchResults.length) {
      const reasons = failures
        .map((f) => (f as { ok: false; error: string }).error.split("\n")[0])
        .join("; ");
      throw new Error(`all ${batchResults.length} discovery batches failed: ${reasons}`);
    }

    const candidates: DiscoveredFeed[] = [];
    const seenUrls = new Set<string>();
    for (const r of batchResults) {
      if (!r.ok) continue;
      for (const c of r.candidates) {
        if (!c.url || typeof c.url !== "string" || seenUrls.has(c.url)) continue;
        seenUrls.add(c.url);
        candidates.push(c);
      }
    }

    console.log(
      `[discovery] topic "${topicName}": ${batchResults.length} batch(es), ` +
        `${batchResults.length - failures.length} ok, ${failures.length} failed, ` +
        `${candidates.length} unique candidates`
    );

    const skipped: { url: string; reason: string }[] = [];

    const existingRows = db
      .prepare("SELECT url FROM sources WHERE topic_id = ?")
      .all(topicId) as { url: string }[];
    const existingUrls = new Set(existingRows.map((r) => r.url));

    const toValidate: DiscoveredFeed[] = [];
    for (const c of candidates) {
      if (isExcluded(c.url)) {
        skipped.push({ url: c.url, reason: "excluded host (aggregator/social)" });
        continue;
      }
      if (existingUrls.has(c.url)) {
        skipped.push({ url: c.url, reason: "duplicate" });
        continue;
      }
      toValidate.push(c);
    }

    const validations = await mapLimit(toValidate, VALIDATION_CONCURRENCY, async (c) => ({
      candidate: c,
      result: await validateFeed(c.url, controller.signal),
    }));

    const insert = db.prepare(
      "INSERT INTO sources (user_id, name, url, type, category, topic_id, active) VALUES (?, ?, ?, 'rss', ?, ?, 1)"
    );
    let addedCount = 0;
    for (const { candidate, result } of validations) {
      if (!result.ok) {
        skipped.push({ url: candidate.url, reason: result.reason });
        continue;
      }
      const name = candidate.name?.trim() || result.name || new URL(candidate.url).hostname;
      insert.run(userId, name, candidate.url, topicName, topicId);
      addedCount++;
    }

    return {
      foundCount: candidates.length,
      addedCount,
      skipped,
    };
  } catch (err) {
    if (controller.signal.aborted) {
      const reason = controller.signal.reason;
      throw reason instanceof Error ? reason : new Error(String(reason));
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
