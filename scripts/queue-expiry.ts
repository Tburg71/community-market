import { runQueueExpiryJob } from "../src/lib/queue/expiry";

async function main() {
  const result = await runQueueExpiryJob();
  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});