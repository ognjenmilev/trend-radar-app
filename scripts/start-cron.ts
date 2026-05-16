import cron from "node-cron";
import { runPipeline } from "./pipeline";
import { run as sendDigest } from "./send-digest";
import { run as cleanupStale } from "./cleanup-stale";
import { resumeStuckJobs } from "../src/lib/discovery-runner";

let pipelineRunning = false;

async function run() {
  const now = new Date().toLocaleTimeString();
  if (pipelineRunning) {
    console.log(`\n[${now}] Previous pipeline still running — skipping this tick.`);
    return;
  }
  pipelineRunning = true;
  console.log(`\n[${now}] Running pipeline...`);
  try {
    await runPipeline();
    console.log(`[${new Date().toLocaleTimeString()}] Pipeline finished.`);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[${new Date().toLocaleTimeString()}] Pipeline error: ${message.split("\n")[0]}`);
  } finally {
    pipelineRunning = false;
  }
}

async function runDigest() {
  const now = new Date().toISOString();
  console.log(`\n[${now}] Running daily digest...`);
  try {
    await sendDigest();
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[${new Date().toISOString()}] Digest error: ${message.split("\n")[0]}`);
  }
}

function runCleanup() {
  const now = new Date().toISOString();
  console.log(`\n[${now}] Running stale-data cleanup...`);
  try {
    cleanupStale();
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[${new Date().toISOString()}] Cleanup error: ${message.split("\n")[0]}`);
  }
}

async function runDiscoveryRecovery() {
  try {
    await resumeStuckJobs();
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[${new Date().toISOString()}] Discovery recovery error: ${message.split("\n")[0]}`);
  }
}

console.log("Trend Radar cron started.");
console.log("  · Pipeline: every 15 minutes");
console.log("  · Stale-data cleanup: 02:00 UTC");
console.log("  · Daily digest: 07:00 UTC");
console.log("  · Discovery job recovery: every 5 minutes");
console.log("Press Ctrl+C to stop.\n");

// Run pipeline once immediately on start
run();

// Pipeline every 15 minutes
cron.schedule("*/15 * * * *", run);

// Daily cleanup of items older than 14 days at 02:00 UTC
cron.schedule("0 2 * * *", runCleanup, { timezone: "UTC" });

// Daily digest at 07:00 UTC
cron.schedule("0 7 * * *", runDigest, { timezone: "UTC" });

// Resume any source-discovery jobs stuck in 'running' for more than 10 minutes
cron.schedule("*/5 * * * *", runDiscoveryRecovery);
