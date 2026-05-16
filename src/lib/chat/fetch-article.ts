const FETCH_TIMEOUT_MS = 10_000;
const MAX_BODY_CHARS = 8_000;
const UA = "Mozilla/5.0 (compatible; TrendRadar/1.0; +https://github.com/omilev-lang/trend-radar-UkisAI)";

export class FetchCache {
  private cache = new Map<string, string>();

  has(url: string): boolean {
    return this.cache.has(url);
  }

  get(url: string): string | undefined {
    return this.cache.get(url);
  }

  set(url: string, value: string): void {
    this.cache.set(url, value);
  }
}

export function stripHtml(html: string): string {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<\/(p|div|section|article|li|h[1-6]|br|tr)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*\n+/g, "\n\n")
    .trim();
}

export async function fetchArticle(url: string, cache?: FetchCache): Promise<string> {
  if (cache?.has(url)) return cache.get(url)!;

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    const msg = `[fetch_article failed] invalid URL: ${url}`;
    cache?.set(url, msg);
    return msg;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    const msg = `[fetch_article failed] unsupported protocol: ${parsed.protocol}`;
    cache?.set(url, msg);
    return msg;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent": UA,
        Accept: "text/html,application/xhtml+xml",
      },
    });
    if (!res.ok) {
      const msg = `[fetch_article failed] HTTP ${res.status} for ${url}`;
      cache?.set(url, msg);
      return msg;
    }
    const contentType = res.headers.get("content-type") ?? "";
    if (!contentType.includes("html") && !contentType.includes("text/")) {
      const msg = `[fetch_article failed] unsupported content-type ${contentType} for ${url}`;
      cache?.set(url, msg);
      return msg;
    }
    const html = await res.text();
    const text = stripHtml(html);
    const capped = text.length > MAX_BODY_CHARS ? text.slice(0, MAX_BODY_CHARS) + "\n\n[… truncated …]" : text;
    const result = capped.length > 0 ? capped : `[fetch_article warning] empty body for ${url}`;
    cache?.set(url, result);
    return result;
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    const msg = `[fetch_article failed] ${reason} for ${url}`;
    cache?.set(url, msg);
    return msg;
  } finally {
    clearTimeout(timer);
  }
}
