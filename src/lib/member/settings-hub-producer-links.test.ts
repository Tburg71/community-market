import { describe, expect, it } from "vitest";

import {
  MEMBER_PRODUCER_HUB_LINKS,
  memberProducerHubLinksForRoles,
} from "./settings-hub-producer-links";

describe("memberProducerHubLinksForRoles", () => {
  it("returns producer hub links when the member has producer access", () => {
    expect(memberProducerHubLinksForRoles(["member", "producer"])).toEqual(
      MEMBER_PRODUCER_HUB_LINKS,
    );
    expect(memberProducerHubLinksForRoles(["producer"])).toEqual(
      MEMBER_PRODUCER_HUB_LINKS,
    );
  });

  it("returns no links for members without producer access", () => {
    expect(memberProducerHubLinksForRoles(["member"])).toEqual([]);
    expect(memberProducerHubLinksForRoles(undefined)).toEqual([]);
  });

  it("includes dashboard, products, and producer settings routes", () => {
    const hrefs = MEMBER_PRODUCER_HUB_LINKS.map((row) => row.href);
    expect(hrefs).toContain("/producer");
    expect(hrefs).toContain("/producer/products");
    expect(hrefs).toContain("/producer/settings");
  });
});