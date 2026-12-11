import { runPickupReminderJob } from "../src/lib/batch/pickup-reminder-job";

async function main() {
  const result = await runPickupReminderJob();
  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});