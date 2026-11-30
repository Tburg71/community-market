import { cleanupOrphanedMediaUploads } from "../src/lib/media/orphan-cleanup";

async function main() {
  const result = await cleanupOrphanedMediaUploads();
  console.log(`Orphaned media cleaned: ${result.cleaned}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});