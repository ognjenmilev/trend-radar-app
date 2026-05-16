import Database from "better-sqlite3";
import { mkdirSync } from "fs";
import { dirname, join } from "path";

const ALERTS_PER_TOPIC_PER_DAY = 30;

type Threshold = { sources: number; minutes: number };

// Alert levels (1..5) → threshold. Index 0/1 are null: 1 = Mute, never alerts.
const THRESHOLDS: Array<Threshold | null> = [
  null,
  null,
  { sources: 4, minutes: 240 },
  { sources: 3, minutes: 180 },
  { sources: 2, minutes: 120 },
  { sources: 1, minutes: Number.POSITIVE_INFINITY },
];

function resolveThreshold(level: number): Threshold | null {
  return THRESHOLDS[level] ?? null;
}

export function main() {
  const DB_PATH = process.env.DB_PATH || join(__dirname, "..", "db", "trend-radar.db");
  mkdirSync(dirname(DB_PATH), { recursive: true });
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 30000");

  // Clusters from last 24h with >= 2 DISTINCT sources (computed via join; stored source_count is unreliable)
  const clusters = db.prepare(`
    SELECT c.id,
           c.canonical_headline,
           c.first_seen_at,
           COUNT(DISTINCT ri.source_id) AS source_count
    FROM clusters c
    JOIN cluster_items ci ON ci.cluster_id = c.id
    JOIN raw_items ri ON ri.id = ci.raw_item_id
    WHERE c.first_seen_at >= datetime('now', '-24 hours')
    GROUP BY c.id
    HAVING COUNT(DISTINCT ri.source_id) >= 1
  `).all() as {
    id: number;
    canonical_headline: string;
    source_count: number;
    first_seen_at: string;
  }[];

  // All topics with keywords (user_id needed so the inserted alert inherits scope)
  const topics = db.prepare(
    "SELECT id, user_id, name, keywords, alert_level FROM topics"
  ).all() as {
    id: number;
    user_id: string;
    name: string;
    keywords: string;
    alert_level: number;
  }[];

  // Prepare: get all headlines in a cluster
  const getClusterHeadlines = db.prepare(`
    SELECT ri.headline FROM raw_items ri
    JOIN cluster_items ci ON ci.raw_item_id = ri.id
    WHERE ci.cluster_id = ?
  `);

  // Check if alert already exists for this cluster+topic
  const alertExists = db.prepare(
    "SELECT 1 FROM alerts WHERE cluster_id = ? AND topic_id = ?"
  );

  const insertAlert = db.prepare(
    "INSERT INTO alerts (user_id, cluster_id, topic_id, sent_at, channel, acted_on) VALUES (?, ?, ?, 'pending', NULL, 0)"
  );

  // Count alerts for a topic within the last 24h. `sent_at` is either the literal
  // string 'pending' (queued by detect) or an ISO timestamp (updated by send-alerts),
  // so we count both: pending + recently sent.
  const countRecentAlerts = db.prepare(
    "SELECT COUNT(*) AS n FROM alerts WHERE topic_id = ? AND (sent_at = 'pending' OR sent_at >= datetime('now', '-24 hours'))"
  );

  let matchedTopics = 0;
  let passedVelocity = 0;
  let newAlerts = 0;
  let capSkips = 0;

  for (const cluster of clusters) {
    // Gather all headlines for keyword matching
    const headlines = [
      cluster.canonical_headline,
      ...(getClusterHeadlines.all(cluster.id) as { headline: string }[]).map((r) => r.headline),
    ];
    const allText = headlines.join(" ").toLowerCase();

    // Find matching topics
    for (const topic of topics) {
      const keywords = topic.keywords.split(",").map((k) => k.trim().toLowerCase());
      const matched = keywords.some((kw) => allText.includes(kw));
      if (!matched) continue;

      matchedTopics++;

      // Velocity check; level 1 (Mute) → null threshold → topic never alerts.
      const threshold = resolveThreshold(topic.alert_level);
      if (!threshold) continue;

      const ageMs = Date.now() - new Date(cluster.first_seen_at + "Z").getTime();
      const ageMinutes = ageMs / 60_000;

      if (cluster.source_count < threshold.sources || ageMinutes > threshold.minutes) {
        continue;
      }

      passedVelocity++;

      // Check if already alerted
      if (alertExists.get(cluster.id, topic.id)) continue;

      // Per-topic daily cap
      const recent = countRecentAlerts.get(topic.id) as { n: number };
      if (recent.n >= ALERTS_PER_TOPIC_PER_DAY) {
        console.log(`  ⊘ Alert cap reached for topic ${topic.name}, skipping cluster ${cluster.id}`);
        capSkips++;
        continue;
      }

      insertAlert.run(topic.user_id, cluster.id, topic.id);
      newAlerts++;

      const agePretty = ageMinutes < 60
        ? `${Math.round(ageMinutes)}min`
        : `${(ageMinutes / 60).toFixed(1)}h`;

      console.log(
        `  🔔 ALERT READY: "${cluster.canonical_headline}"\n` +
        `     Topic: ${topic.name} [level ${topic.alert_level}] · ${cluster.source_count} sources · ${agePretty} old`
      );
    }
  }

  console.log(`\n--- Summary ---`);
  console.log(`Clusters checked: ${clusters.length}`);
  console.log(`Topic matches: ${matchedTopics}`);
  console.log(`Passed velocity: ${passedVelocity}`);
  console.log(`Cap skips: ${capSkips}`);
  console.log(`New alerts queued: ${newAlerts}`);

  db.close();
}

if (require.main === module) main();
