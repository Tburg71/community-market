import { describe, expect, it } from "vitest";

import { DEMO_PRODUCER_SLUG } from "../../../prisma/demo-seed-constants";
import { DEMO_CREDENTIALS } from "../../../prisma/demo-seed";

describe("demo seed defaults (T10.4)", () => {
  it("exposes stable local preview credentials", () => {
    expect(DEMO_CREDENTIALS.founder.email).toContain("@");
    expect(DEMO_CREDENTIALS.producer.email).toMatch(/demo-producer/);
    expect(DEMO_CREDENTIALS.member.email).toMatch(/demo-member/);
    expect(DEMO_PRODUCER_SLUG).toBe("demo-farm");
  });
});