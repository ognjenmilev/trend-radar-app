import Database from "better-sqlite3";
import * as fuzz from "fuzzball";
import { mkdirSync } from "fs";
import { dirname, join } from "path";

const SIMILARITY_THRESHOLD = 80; // fuzzball token_sort_ratio, 0–100 scale → "0.8"
const DICE_THRESHOLD = 0.5; // 2·|A∩B| / (|A|+|B|)
const MIN_INTERSECTION = 3; // require 3+ shared significant tokens to avoid coincidental-word merges

const STOPWORDS = new Set([
  // function/filler words that pass the length filter
  "what", "should", "have", "been", "that", "this", "those", "with", "from",
  "will", "would", "could", "about", "their", "there", "where", "which", "when",
  "your", "just", "some", "other", "more", "into", "also", "like", "than",
  "very", "only", "does", "how",
  // news-headline filler
  "says", "said", "after", "loss", "new", "first", "last", "back", "over",
  "make", "take", "gets", "got", "may", "big", "top", "amid", "report",
  "claims", "reveals", "sources", "according",
]);

const HEADLINE_BLACKLIST = [
  "removed by reddit",
  "i need help",
  "daily discussion",
  "megathread",
];

function isLowQualityHeadline(headline: string): boolean {
  const trimmed = headline.trim();
  if (trimmed.length < 15) return true;
  const lower = trimmed.toLowerCase();
  return HEADLINE_BLACKLIST.some((p) => lower.includes(p));
}

function normalize(headline: string): string {
  let s = headline.toLowerCase();

  // Strip trailing outlet tag: " - The Verge", " | Bloomberg", etc.
  // Last ≤40-char segment after final " - " or " | " — catches the typical RSS pattern
  // without eating headlines that naturally contain dashes earlier in the text.
  s = s.replace(/\s+[-|]\s+[^-|]{1,40}$/, "");

  // Strip common article prefixes (breaking, exclusive, report, etc.).
  s = s.replace(/^(breaking|exclusive|opinion|analysis|report|update|watch|listen|video)[:\s-]+\s*/i, "");

  // Strip all punctuation, collapse whitespace.
  s = s.replace(/[^\w\s]/g, "").replace(/\s+/g, " ").trim();

  return s;
}

function significantTokens(normalized: string): Set<string> {
  return new Set(
    normalized.split(" ").filter((w) => w.length > 3 && !STOPWORDS.has(w))
  );
}

function diceCoefficient(a: Set<string>, b: Set<string>): { intersection: number; dice: number } {
  if (a.size === 0 || b.size === 0) return { intersection: 0, dice: 0 };
  let intersection = 0;
  for (const t of a) if (b.has(t)) intersection++;
  return { intersection, dice: (2 * intersection) / (a.size + b.size) };
}

export function main() {
  const DB_PATH = process.env.DB_PATH || join(__dirname, "..", "db", "trend-radar.db");
  mkdirSync(dirname(DB_PATH), { recursive: true });
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 30000");

  // ── Pass 1: fuzzy assign unclustered raw_items to existing clusters or make new ones ──

  const unclustered = db.prepare(`
    SELECT ri.id, ri.headline
    FROM raw_items ri
    LEFT JOIN cluster_items ci ON ci.raw_item_id = ri.id
    WHERE ci.raw_item_id IS NULL
      AND ri.ingested_at >= datetime('now', '-24 hours')
  `).all() as { id: number; headline: string }[];

  const recentClusters = db.prepare(`
    SELECT id, canonical_headline, source_count
    FROM clusters
    WHERE first_seen_at >= datetime('now', '-24 hours')
  `).all() as { id: number; canonical_headline: string; source_count: number }[];

  const clusterNorms = recentClusters.map((c) => ({
    ...c,
    normalized: normalize(c.canonical_headline),
  }));

  const insertCluster = db.prepare(
    "INSERT INTO clusters (canonical_headline, source_count) VALUES (?, 1)"
  );
  const insertClusterItem = db.prepare(
    "INSERT OR IGNORE INTO cluster_items (cluster_id, raw_item_id) VALUES (?, ?)"
  );
  const updateSourceCount = db.prepare(
    "UPDATE clusters SET source_count = ? WHERE id = ?"
  );

  let addedToExisting = 0;
  let newClusters = 0;
  let skippedLowQuality = 0;

  const runPass1 = db.transaction(() => {
    for (const item of unclustered) {
      if (isLowQualityHeadline(item.headline)) {
        skippedLowQuality++;
        continue;
      }
      const norm = normalize(item.headline);

      let bestMatch: (typeof clusterNorms)[number] | null = null;
      let bestScore = 0;

      for (const cluster of clusterNorms) {
        const score = fuzz.token_sort_ratio(norm, cluster.normalized);
        if (score > bestScore) {
          bestScore = score;
          bestMatch = cluster;
        }
      }

      if (bestMatch && bestScore > SIMILARITY_THRESHOLD) {
        insertClusterItem.run(bestMatch.id, item.id);
        bestMatch.source_count++;
        updateSourceCount.run(bestMatch.source_count, bestMatch.id);
        addedToExisting++;
      } else {
        const result = insertCluster.run(item.headline);
        const clusterId = Number(result.lastInsertRowid);
        insertClusterItem.run(clusterId, item.id);
        clusterNorms.push({
          id: clusterId,
          canonical_headline: item.headline,
          normalized: norm,
          source_count: 1,
        });
        newClusters++;
      }
    }
  });

  runPass1();

  console.log(`--- Clustering ---`);
  console.log(`Items processed: ${unclustered.length}`);
  console.log(`Skipped (low-quality headlines): ${skippedLowQuality}`);
  console.log(`Added to existing clusters: ${addedToExisting}`);
  console.log(`New clusters created: ${newClusters}`);

  // ── Pass 2: merge clusters whose canonical headlines share ≥50% significant tokens ──
  // Catches stories where outlets write entirely different headlines about the same
  // event but reuse the key nouns (e.g. "vercel", "breach", "context.ai").

  const allRecent = db.prepare(`
    SELECT id, canonical_headline FROM clusters
    WHERE first_seen_at >= datetime('now', '-24 hours')
    ORDER BY id ASC
  `).all() as { id: number; canonical_headline: string }[];

  const tokenMap = new Map<number, Set<string>>();
  for (const c of allRecent) {
    tokenMap.set(c.id, significantTokens(normalize(c.canonical_headline)));
  }

  const mergeTargetItems = db.prepare(`
    INSERT OR IGNORE INTO cluster_items (cluster_id, raw_item_id)
    SELECT ?, raw_item_id FROM cluster_items WHERE cluster_id = ?
  `);
  const deleteSourceItems = db.prepare(`DELETE FROM cluster_items WHERE cluster_id = ?`);
  const redirectAlerts = db.prepare(`UPDATE alerts SET cluster_id = ? WHERE cluster_id = ?`);
  const deleteCluster = db.prepare(`DELETE FROM clusters WHERE id = ?`);

  const mergePair = db.transaction((targetId: number, sourceId: number) => {
    mergeTargetItems.run(targetId, sourceId);
    deleteSourceItems.run(sourceId);
    redirectAlerts.run(targetId, sourceId);
    deleteCluster.run(sourceId);
  });

  const merged = new Set<number>();
  const mergeExamples: { target: string; source: string; score: number }[] = [];
  let mergeCount = 0;

  for (let i = 0; i < allRecent.length; i++) {
    const a = allRecent[i];
    if (merged.has(a.id)) continue;
    for (let j = i + 1; j < allRecent.length; j++) {
      const b = allRecent[j];
      if (merged.has(b.id)) continue;
      const aTokens = tokenMap.get(a.id)!;
      const bTokens = tokenMap.get(b.id)!;
      const { intersection, dice } = diceCoefficient(aTokens, bTokens);
      if (dice >= DICE_THRESHOLD && intersection >= MIN_INTERSECTION) {
        mergePair(a.id, b.id);
        for (const t of bTokens) aTokens.add(t); // grow target's token set
        merged.add(b.id);
        mergeCount++;
        if (mergeExamples.length < 5) {
          mergeExamples.push({
            target: a.canonical_headline,
            source: b.canonical_headline,
            score: dice,
          });
        }
      }
    }
  }

  // Recompute source_count for all recent clusters post-merge (authoritative = DISTINCT sources).
  db.prepare(`
    UPDATE clusters
    SET source_count = (
      SELECT COUNT(DISTINCT ri.source_id)
      FROM cluster_items ci
      JOIN raw_items ri ON ri.id = ci.raw_item_id
      WHERE ci.cluster_id = clusters.id
    )
    WHERE first_seen_at >= datetime('now', '-24 hours')
  `).run();

  // Recompute velocity = source_count / max(hours_since_first_seen, 0.5).
  // Floor of 0.5h prevents brand-new clusters from showing infinite velocity.
  // Persisted so /api/news can sort without recomputing on every request.
  db.prepare(`
    UPDATE clusters
    SET velocity = CAST(source_count AS REAL) / MAX(
      (julianday('now') - julianday(first_seen_at)) * 24.0,
      0.5
    )
    WHERE first_seen_at >= datetime('now', '-24 hours')
  `).run();

  console.log(`\n--- Second pass (Dice merge) ---`);
  console.log(`Clusters merged: ${mergeCount}`);
  for (const ex of mergeExamples) {
    console.log(`  · ${Math.round(ex.score * 100)}% Dice:`);
    console.log(`      kept: "${ex.target}"`);
    console.log(`      into: "${ex.source}"`);
  }

  // ── Report ──

  const top = db.prepare(`
    SELECT canonical_headline, source_count
    FROM clusters
    WHERE first_seen_at >= datetime('now', '-3 hours')
    ORDER BY source_count DESC
    LIMIT 10
  `).all() as { canonical_headline: string; source_count: number }[];

  console.log(`\n--- Top 10 clusters (last 3h) ---`);
  for (const c of top) {
    console.log(`  [${c.source_count} sources] ${c.canonical_headline}`);
  }

  const totalClusters = (db.prepare("SELECT COUNT(*) as n FROM clusters").get() as { n: number }).n;
  console.log(`\nTotal clusters: ${totalClusters}`);

  db.close();
}

if (require.main === module) main();
