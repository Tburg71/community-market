import { beforeEach, describe, expect, it, vi } from "vitest";

import type { MemberBidDetailDto } from "./member-bid-detail-types";
import type { ProductDetailOpenAuction } from "@/lib/member/product-detail-service";
import { loadMemberBidDetail } from "./service";

/** Keys that must never appear on member-facing bid surfaces (other bidders' identity). */
const MEMBER_BID_FORBIDDEN_KEYS = [
  "memberId",
  "bids",
  "bidderDisplayName",
  "bidderName",
] as const;

function assertNoOtherBidderIdentity(dto: Record<string, unknown>): void {
  for (const key of MEMBER_BID_FORBIDDEN_KEYS) {
    expect(dto).not.toHaveProperty(key);
  }
}

const bidFindFirst = vi.fn();
const personFindUnique = vi.fn();
const systemConfigFindUnique = vi.fn();

vi.mock("@/lib/db", () => ({
  prisma: {
    bid: { findFirst: (...args: unknown[]) => bidFindFirst(...args) },
    person: { findUnique: (...args: unknown[]) => personFindUnique(...args) },
    systemConfig: {
      findUnique: (...args: unknown[]) => systemConfigFindUnique(...args),
    },
  },
}));

describe("member bid detail privacy", () => {
  it("MemberBidDetailDto shape omits other-bidder identity fields", () => {
    const keys: (keyof MemberBidDetailDto)[] = [
      "ref",
      "auctionId",
      "productId",
      "productName",
      "producerName",
      "statusLabel",
      "endsAt",
      "auctionStatus",
      "confirmWindowHours",
      "yourBidCents",
      "yourBidLabel",
      "currentHighCents",
      "currentHighDisplayLine",
      "lotLine",
      "minimumBidCents",
      "minimumBidLabel",
      "canRebid",
      "showBidForm",
      "isWinning",
      "bidStatus",
      "canConfirmWin",
      "confirmDeadlineAt",
      "deliveryEligible",
      "orderRef",
      "confirmTotalLabel",
    ];
    for (const forbidden of MEMBER_BID_FORBIDDEN_KEYS) {
      expect(keys).not.toContain(forbidden);
    }
  });

  it("ProductDetailOpenAuction omits bidder display names", () => {
    const keys: (keyof ProductDetailOpenAuction)[] = [
      "auctionId",
      "endsAt",
      "currentHighCents",
      "minimumBidCents",
      "memberHasActiveBid",
      "memberBidRef",
    ];
    for (const forbidden of [...MEMBER_BID_FORBIDDEN_KEYS, "displayName"]) {
      expect(keys).not.toContain(forbidden);
    }
  });

  beforeEach(() => {
    vi.clearAllMocks();
    systemConfigFindUnique.mockResolvedValue({ auctionBidMinimumCents: 100 });
    personFindUnique.mockResolvedValue({ postalCode: "62704" });

    const endsAt = new Date(Date.now() + 86_400_000);
    bidFindFirst.mockImplementation(
      async (args: {
        where?: { id?: string; memberId?: string; auctionId?: string };
      }) => {
        if (args.where?.id) {
          return {
            id: "bid_viewer",
            memberId: "member_viewer",
            amountCents: 1500,
            status: "active",
            auctionId: "auc_1",
            ordersWon: [],
            auction: {
              id: "auc_1",
              status: "open",
              endsAt,
              reserveCents: 500,
              confirmWindowHours: 24,
              closedAt: null,
              winningBidId: null,
              batch: {
                effectivePickupWindow: {
                  start_ts: new Date(
                    Date.now() + 3 * 86_400_000,
                  ).toISOString(),
                },
                product: {
                  id: "prod_1",
                  name: "Eggs",
                  sizeValue: { toString: () => "1" },
                  sizeUnit: "dozen",
                  sizeUnitNote: null,
                  deliveryAvailable: false,
                  deliveryRadiusZipsOverride: null,
                  deliveryFeeCentsOverride: null,
                  producer: {
                    displayName: "Farm Co",
                    producerDeliveryConfig: null,
                  },
                },
              },
            },
          };
        }
        if (args.where?.auctionId) {
          return { id: "bid_other", amountCents: 2000 };
        }
        return null;
      },
    );
  });

  it("loadMemberBidDetail does not expose other bidders' real names or ids", async () => {
    const detail = await loadMemberBidDetail("member_viewer", "bid_viewer");
    expect(detail).not.toBeNull();
    assertNoOtherBidderIdentity(detail as unknown as Record<string, unknown>);
    expect(detail?.producerName).toBe("Farm Co");
    expect(detail?.currentHighDisplayLine).toContain("(outbid)");
    expect(JSON.stringify(detail)).not.toContain("bid_other");
  });
});