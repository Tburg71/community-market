import {
  disconnectDemoSeedClient,
  seedDemoEnvironment,
} from "./demo-seed";

seedDemoEnvironment()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => disconnectDemoSeedClient());