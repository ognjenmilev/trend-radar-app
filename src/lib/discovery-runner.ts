import type { Database } from "better-sqlite3";
import { getDb } from "@/lib/db";
import { discoverSourcesForTopic } from "@/lib/source-discovery";
import { ingest as ingestRss } from "../../scripts/ingest-rss";
import { main as cluster } from "../../scripts/cluster";
import { main as detect } from "../../scripts/detect";

export function enqueueDiscovery(db: Database, topicId: number): number {
  const jobResult = db
    .prepare(
      "INSERT INTO source_discovery_jobs (topic_id, status) VALUES (?, 'pending')"
    )
    .run(topicId);
  const jobId = Number(jobResult.lastInsertRowid);
  db.prepare("UPDATE topics SET discovery_status = 'pending' WHERE id = ?").run(topicId);
  setImmediate(() => {
    runJob(jobId).catch((err) => {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[discovery] job ${jobId} unhandled error: ${message}`);
    });
  });
  return jobId;
}

export async function runJob(jobId: number): Promise<void> {
  const db = getDb();
  const job = db
    .prepare("SELECT id, topic_id, status FROM source_discovery_jobs WHERE id = ?")
    .get(jobId) as { id: number; topic_id: number; status: string } | undefined;
  if (!job) {
    console.error(`[discovery] job ${jobId} not found`);
    return;
  }
  const topic = db
    .prepare("SELECT id, user_id, name, keywords FROM topics WHERE id = ?")
    .get(job.topic_id) as { id: number; user_id: string; name: string; keywords: string } | undefined;
  if (!topic) {
    db.prepare(
      "UPDATE source_discovery_jobs SET status = 'failed', error = ?, finished_at = datetime('now') WHERE id = ?"
    ).run("topic deleted before job started", jobId);
    return;
  }

  db.prepare(
    "UPDATE source_discovery_jobs SET status = 'running', started_at = datetime('now') WHERE id = ?"
  ).run(jobId);
  db.prepare("UPDATE topics SET discovery_status = 'running' WHERE id = ?").run(topic.id);

  try {
    const result = await discoverSourcesForTopic(db, topic.id, topic.name, topic.keywords, topic.user_id);
    db.prepare(
      "UPDATE source_discovery_jobs SET status = 'done', feeds_found = ?, feeds_added = ?, finished_at = datetime('now') WHERE id = ?"
    ).run(result.foundCount, result.addedCount, jobId);
    db.prepare(
      "UPDATE topics SET discovery_status = 'done', discovery_last_run_at = datetime('now') WHERE id = ?"
    ).run(topic.id);
    const skippedNote = result.skipped.length > 0 ? ` (skipped ${result.skipped.length})` : "";
    console.log(
      `[discovery] job ${jobId} done for topic "${topic.name}" — ${result.addedCount}/${result.foundCount} feeds added${skippedNote}`
    );

    // First-time UX fix: a brand-new user just discovered their first sources,
    // but the cron pipeline only ticks every 15 min. Without this, the dashboard
    // sits empty until the next tick. Kick off ingest+cluster+detect inline so
    // alerts appear within ~30-60s of discovery completing.
    if (result.addedCount > 0) {
      setImmediate(() => {
        triggerPipelineForFreshSources(jobId).catch((err) => {
          const message = err instanceof Error ? err.message : String(err);
          console.error(`[discovery] post-discovery pipeline kick failed for job ${jobId}: ${message.split("\n")[0]}`);
        });
      });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    db.prepare(
      "UPDATE source_discovery_jobs SET status = 'failed', error = ?, finished_at = datetime('now') WHERE id = ?"
    ).run(message.slice(0, 1000), jobId);
    db.prepare("UPDATE topics SET discovery_status = 'failed' WHERE id = ?").run(topic.id);
    console.error(`[discovery] job ${jobId} failed: ${message.split("\n")[0]}`);
  }
}

// Run a slim pipeline (ingest + cluster + detect) just after a discovery job
// completes. Skipped scripts compared to the full cron pipeline:
// - ingest-reddit (Reddit was already part of the global ingest from the last
//   cron tick; nothing changed there)
// - send-alerts (next cron tick will deliver email/Slack — running it inline
//   would block on per-user post generation and isn't worth the latency)
//
// Module-level lock: ingest-rss reads ALL active sources globally, so when
// many users finish discovery near-simultaneously (demo scenario: 40 sign-ups
// at once), running this inline 40 times would hammer every RSS feed 40x in
// parallel and likely trigger rate limits. First completion runs it; the rest
// piggyback on the same fresh ingest and skip.
let postDiscoveryRunning = false;

async function triggerPipelineForFreshSources(jobId: number): Promise<void> {
  if (postDiscoveryRunning) {
    console.log(`[discovery] job ${jobId} post-discovery pipeline already running — skipping (will piggyback on the in-flight run)`);
    return;
  }
  postDiscoveryRunning = true;
  console.log(`[discovery] job ${jobId} kicking off post-discovery ingest+cluster+detect`);
  try {
    await ingestRss();
    cluster();
    detect();
    console.log(`[discovery] job ${jobId} post-discovery pipeline finished`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[discovery] job ${jobId} post-discovery pipeline error: ${message.split("\n")[0]}`);
  } finally {
    postDiscoveryRunning = false;
  }
}

export async function resumeStuckJobs(): Promise<void> {
  const db = getDb();
  // Auto-recover jobs killed mid-flight (e.g. by a Railway redeploy). 10 min
  // is the safe threshold: comfortably past worst-case live discovery time
  // (LLM stalls + slow validation can push to 3-5 min on rare topics), so we
  // never race a legitimate in-flight job and create duplicate sources.
  const stuck = db
    .prepare(
      `SELECT id FROM source_discovery_jobs
       WHERE status = 'running'
         AND (started_at IS NULL OR started_at < datetime('now','-10 minutes'))`
    )
    .all() as { id: number }[];
  if (stuck.length === 0) return;
  const ids = stuck.map((r) => r.id);
  const placeholders = ids.map(() => "?").join(",");
  db.prepare(
    `UPDATE source_discovery_jobs SET status = 'pending' WHERE id IN (${placeholders})`
  ).run(...ids);
  console.log(`[discovery] resuming ${ids.length} stuck job(s): ${ids.join(", ")}`);
  for (const id of ids) {
    await runJob(id);
  }
}
