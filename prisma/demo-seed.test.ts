import { describe, expect, it } from "vitest";

import {
  assertDemoSeedInvariants,
  disconnectDemoSeedClient,
  seedDemoEnvironment,
} from "./demo-seed";

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe("demo seed (T10.4)", () => {
  it.skipIf(!hasDatabase)("seeds and satisfies acceptance inventory", async () => {
    await seedDemoEnvironment();
    await expect(assertDemoSeedInvariants()).resolves.toBeUndefined();
    await disconnectDemoSeedClient();
  });
});