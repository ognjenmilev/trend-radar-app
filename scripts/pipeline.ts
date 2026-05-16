import { ingest as ingestRss } from "./ingest-rss";
import { ingest as ingestReddit } from "./ingest-reddit";
import { main as cluster } from "./cluster";
import { main as detect } from "./detect";
import { run as sendAlerts } from "./send-alerts";

const STEPS = [
  { name: "Ingest RSS", fn: ingestRss },
  { name: "Ingest Reddit", fn: ingestReddit },
  { name: "Cluster", fn: cluster },
  { name: "Detect", fn: detect },
  { name: "Send Alerts", fn: sendAlerts },
];

export async function runPipeline() {
  for (const step of STEPS) {
    console.log(`\n${"=".repeat(50)}`);
    console.log(`▶ ${step.name}`);
    console.log("=".repeat(50));

    try {
      await step.fn();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`\n✗ ${step.name} failed: ${message.split("\n")[0]}`);
    }
  }

  console.log(`\n${"=".repeat(50)}`);
  console.log("✓ Pipeline complete");
  console.log("=".repeat(50));
}

if (require.main === module) runPipeline();
