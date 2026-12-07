import { runAuctionConfirmExpiryJob } from "../src/lib/auction/confirm-expiry-job";

async function main() {
  const result = await runAuctionConfirmExpiryJob();
  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});