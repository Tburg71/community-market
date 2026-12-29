import { runTriageSignalsJob } from "../src/lib/admin/triage-signals-job";

async function main() {
  const result = await runTriageSignalsJob();
  console.log(JSON.stringify(result, null, 2));
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});