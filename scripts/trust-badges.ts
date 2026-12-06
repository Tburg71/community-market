import { recomputeTrustBadgeTiers } from "../src/lib/trust/recompute-trust-badges";

async function main() {
  const result = await recomputeTrustBadgeTiers();
  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});