import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const requireSession = vi.fn();
const requireAdmin = vi.fn();
const requireFounder = vi.fn();
const requireProducerAccess = vi.fn();
const patchMemberFeedback = vi.fn();
const addMemberFeedbackVote = vi.fn();
const demoteAdminUser = vi.fn();
const removeAdminUser = vi.fn();
const loadMemberBidDetail = vi.fn();
const loadMemberOrderDetail = vi.fn();
const loadProducerOrderDetail = vi.fn();
const updateFounderSystemConfig = vi.fn();
const patchProduct = vi.fn();
const duplicateProduct = vi.fn();
const updateSkillWanted = vi.fn();
const confirmBuyerOrderReceipt = vi.fn();
const confirmAuctionWinWithNotify = vi.fn();
const markProducerOrderPickedUp = vi.fn();
const listAdminUsers = vi.fn();

vi.mock("@/lib/api/session-auth", () => ({
  requireSession: (...args: unknown[]) => requireSession(...args),
}));

vi.mock("@/lib/api/admin-auth", () => ({
  requireAdmin: (...args: unknown[]) => requireAdmin(...args),
  requireFounder: (...args: unknown[]) => requireFounder(...args),
}));

vi.mock("@/lib/api/producer-auth", () => ({
  requireProducerAccess: (...args: unknown[]) => requireProducerAccess(...args),
}));

vi.mock("@/lib/feedback/service", () => ({
  patchMemberFeedback: (...args: unknown[]) => patchMemberFeedback(...args),
  addMemberFeedbackVote: (...args: unknown[]) => addMemberFeedbackVote(...args),
  deleteMemberFeedback: vi.fn(),
  removeMemberFeedbackVote: vi.fn(),
  getMemberFeedbackBoard: vi.fn(),
  createMemberFeedback: vi.fn(),
}));

vi.mock("@/lib/bid/service", () => ({
  loadMemberBidDetail: (...args: unknown[]) => loadMemberBidDetail(...args),
}));

vi.mock("@/lib/order/producer-order-service", () => ({
  loadProducerOrderDetail: (...args: unknown[]) => loadProducerOrderDetail(...args),
}));

vi.mock("@/lib/order/order-detail-service", () => ({
  loadMemberOrderDetail: (...args: unknown[]) => loadMemberOrderDetail(...args),
}));

vi.mock("@/lib/product/service", () => ({
  patchProduct: (...args: unknown[]) => patchProduct(...args),
  duplicateProduct: (...args: unknown[]) => duplicateProduct(...args),
  getProducerProduct: vi.fn(),
  deleteProduct: vi.fn(),
}));

vi.mock("@/lib/skill-wanted/service", () => ({
  updateSkillWanted: (...args: unknown[]) => updateSkillWanted(...args),
  softDeleteSkillWanted: vi.fn(),
}));

vi.mock("@/lib/order/confirm-order-receipt", () => ({
  confirmBuyerOrderReceipt: (...args: unknown[]) =>
    confirmBuyerOrderReceipt(...args),
}));

vi.mock("@/lib/auction/confirm-win", () => ({
  confirmAuctionWinWithNotify: (...args: unknown[]) =>
    confirmAuctionWinWithNotify(...args),
}));

vi.mock("@/lib/order/mark-order-picked-up", () => ({
  markProducerOrderPickedUp: (...args: unknown[]) =>
    markProducerOrderPickedUp(...args),
}));

vi.mock("@/lib/admin/user-management/service", () => ({
  demoteAdminUser: (...args: unknown[]) => demoteAdminUser(...args),
  removeAdminUser: (...args: unknown[]) => removeAdminUser(...args),
  transferFounderRole: vi.fn(),
  listAdminUsers: (...args: unknown[]) => listAdminUsers(...args),
}));

vi.mock("@/lib/system-config/service", () => ({
  founderSystemConfigSchema: {
    safeParse: (value: unknown) => ({ success: true, data: value }),
  },
  loadFounderSystemConfig: vi.fn().mockResolvedValue({}),
  updateFounderSystemConfig: (...args: unknown[]) =>
    updateFounderSystemConfig(...args),
}));

import { POST as postFounderTransfer } from "@/app/api/admin/founder-transfer/route";
import { PATCH as patchAdminSettings } from "@/app/api/admin/settings/route";
import { GET as getAdminUsers } from "@/app/api/admin/users/route";
import { POST as postDemoteAdmin } from "@/app/api/admin/users/[id]/demote/route";
import { POST as postRemoveAdmin } from "@/app/api/admin/users/[id]/remove/route";
import { POST as postAuctionConfirm } from "@/app/api/auctions/[id]/confirm/route";
import { GET as getBidDetail } from "@/app/api/bids/[ref]/route";
import { PATCH as patchFeedback } from "@/app/api/feedback/[id]/route";
import { POST as postFeedbackVote } from "@/app/api/feedback/[id]/vote/route";
import { POST as postConfirmReceipt } from "@/app/api/orders/[ref]/confirm-receipt/route";
import { POST as postMarkPickedUp } from "@/app/api/orders/[ref]/mark-picked-up/route";
import { GET as getMemberOrder } from "@/app/api/orders/[ref]/route";
import { PATCH as patchProducerProduct } from "@/app/api/products/[id]/route";
import { POST as postDuplicateProduct } from "@/app/api/products/[id]/duplicate/route";
import { GET as getProducerOrder } from "@/app/api/producer/orders/[ref]/route";
import { PATCH as patchSkillWanted } from "@/app/api/skills-wanted/[id]/route";
import { AuctionServiceError } from "@/lib/auction/errors";
import { OrderServiceError } from "@/lib/order/order-errors";
import { ORDER_NOT_OWNED_MESSAGE } from "@/lib/order/order-transitions";
import { SkillWantedServiceError } from "@/lib/skill-wanted/errors";
import { BID_CONFIRM_NOT_WINNER_MESSAGE } from "@/lib/auction/types";

type IdorMatrixCase = {
  id: string;
  label: string;
  expectedStatus: number;
  run: () => Promise<Response>;
};

const memberSession = {
  ok: true as const,
  userId: "member_a",
};

const adminSession = {
  ok: true as const,
  adminId: "admin_a",
  roles: ["admin", "member"],
};

async function runIdorMatrixCase(row: IdorMatrixCase): Promise<void> {
  const response = await row.run();
  expect(response.status, row.label).toBe(row.expectedStatus);
}

const idorMatrix: IdorMatrixCase[] = [
  {
    id: "UC-SC-79",
    label: "GET /api/orders/{ref} hides another member's order",
    expectedStatus: 404,
    run: async () => {
      loadMemberOrderDetail.mockResolvedValueOnce(null);
      return getMemberOrder(
        new Request("https://example.test/api/orders/ord_other"),
        { params: Promise.resolve({ ref: "ord_other" }) },
      );
    },
  },
  {
    id: "UC-SC-80",
    label: "PATCH /api/products/{id} hides another producer's product",
    expectedStatus: 404,
    run: async () => {
      patchProduct.mockResolvedValueOnce(null);
      return patchProducerProduct(
        new Request("https://example.test/api/products/prod_other", {
          method: "PATCH",
          body: JSON.stringify({ name: "Nope" }),
        }),
        { params: Promise.resolve({ id: "prod_other" }) },
      );
    },
  },
  {
    id: "UC-P-27",
    label: "POST /api/products/{id}/duplicate hides another producer's product",
    expectedStatus: 404,
    run: async () => {
      duplicateProduct.mockResolvedValueOnce(null);
      return postDuplicateProduct(
        new Request("https://example.test/api/products/prod_other/duplicate", {
          method: "POST",
        }),
        { params: Promise.resolve({ id: "prod_other" }) },
      );
    },
  },
  {
    id: "UC-SC-81",
    label: "PATCH /api/feedback/{id} rejects non-owner",
    expectedStatus: 403,
    run: async () => {
      patchMemberFeedback.mockResolvedValueOnce({
        ok: false,
        status: 403,
        error: "Forbidden",
      });
      return patchFeedback(
        new Request("https://example.test/api/feedback/f1", {
          method: "PATCH",
          body: JSON.stringify({ title: "Nope" }),
        }),
        { params: Promise.resolve({ id: "f1" }) },
      );
    },
  },
  {
    id: "UC-SC-82",
    label: "PATCH /api/admin/settings rejects non-founder admin",
    expectedStatus: 403,
    run: async () =>
      patchAdminSettings(
        new Request("https://example.test/api/admin/settings", {
          method: "PATCH",
          body: JSON.stringify({ feedbackVoteDailyLimit: 25 }),
        }),
      ),
  },
  {
    id: "UC-SC-83",
    label: "GET /api/admin/users rejects non-admin session",
    expectedStatus: 403,
    run: async () =>
      getAdminUsers(new Request("https://example.test/api/admin/users")),
  },
  {
    id: "UC-SC-84",
    label: "POST /api/admin/users/{id}/demote rejects last admin",
    expectedStatus: 422,
    run: async () => {
      demoteAdminUser.mockResolvedValueOnce({
        ok: false,
        status: 422,
        error: "Cannot demote the last admin.",
      });
      return postDemoteAdmin(
        new Request("https://example.test/api/admin/users/a1/demote", {
          method: "POST",
          body: JSON.stringify({ reason: "last admin demote attempt" }),
        }),
        { params: Promise.resolve({ id: "a1" }) },
      );
    },
  },
  {
    id: "UC-SC-85",
    label: "POST /api/admin/users/{id}/demote rejects founder target",
    expectedStatus: 422,
    run: async () => {
      demoteAdminUser.mockResolvedValueOnce({
        ok: false,
        status: 422,
        error: "The founder cannot be demoted.",
      });
      return postDemoteAdmin(
        new Request("https://example.test/api/admin/users/f1/demote", {
          method: "POST",
          body: JSON.stringify({ reason: "demote founder attempt" }),
        }),
        { params: Promise.resolve({ id: "f1" }) },
      );
    },
  },
  {
    id: "UC-SC-86",
    label: "POST /api/admin/users/{id}/remove rejects founder self-removal",
    expectedStatus: 422,
    run: async () => {
      removeAdminUser.mockResolvedValueOnce({
        ok: false,
        status: 422,
        error:
          "Transfer the founder role to another admin before removing your account.",
      });
      return postRemoveAdmin(
        new Request("https://example.test/api/admin/users/f1/remove", {
          method: "POST",
          body: JSON.stringify({ reason: "founder self remove attempt" }),
        }),
        { params: Promise.resolve({ id: "f1" }) },
      );
    },
  },
  {
    id: "UC-SC-87",
    label: "POST /api/admin/users/{id}/remove rejects non-admin session",
    expectedStatus: 403,
    run: async () =>
      postRemoveAdmin(
        new Request("https://example.test/api/admin/users/u1/remove", {
          method: "POST",
          body: JSON.stringify({ reason: "non-admin remove attempt" }),
        }),
        { params: Promise.resolve({ id: "u1" }) },
      ),
  },
  {
    id: "UC-SC-88",
    label: "PATCH /api/skills-wanted/{id} rejects another producer's entry",
    expectedStatus: 403,
    run: async () => {
      updateSkillWanted.mockRejectedValueOnce(
        new SkillWantedServiceError("Forbidden", 403),
      );
      return patchSkillWanted(
        new Request("https://example.test/api/skills-wanted/sw_other", {
          method: "PATCH",
          body: JSON.stringify({ skill: "Nope" }),
        }),
        { params: Promise.resolve({ id: "sw_other" }) },
      );
    },
  },
  {
    id: "UC-SC-89",
    label: "POST /api/feedback/{id}/vote rejects duplicate vote",
    expectedStatus: 409,
    run: async () => {
      addMemberFeedbackVote.mockResolvedValueOnce({
        ok: false,
        status: 409,
        error: "You already voted on this item.",
      });
      return postFeedbackVote(
        new Request("https://example.test/api/feedback/f1/vote", {
          method: "POST",
        }),
        { params: Promise.resolve({ id: "f1" }) },
      );
    },
  },
  {
    id: "UC-SC-90",
    label: "POST /api/orders/{ref}/confirm-receipt rejects non-owner",
    expectedStatus: 403,
    run: async () => {
      confirmBuyerOrderReceipt.mockRejectedValueOnce(
        new OrderServiceError(ORDER_NOT_OWNED_MESSAGE, 403),
      );
      return postConfirmReceipt(
        new Request("https://example.test/api/orders/ord_other/confirm-receipt", {
          method: "POST",
        }),
        { params: Promise.resolve({ ref: "ord_other" }) },
      );
    },
  },
  {
    id: "UC-SC-91",
    label: "POST /api/auctions/{id}/confirm rejects non-winner",
    expectedStatus: 403,
    run: async () => {
      confirmAuctionWinWithNotify.mockRejectedValueOnce(
        new AuctionServiceError(BID_CONFIRM_NOT_WINNER_MESSAGE, 403),
      );
      return postAuctionConfirm(
        new Request("https://example.test/api/auctions/a1/confirm", {
          method: "POST",
          body: JSON.stringify({ fulfillmentMethod: "pickup" }),
        }),
        { params: Promise.resolve({ id: "a1" }) },
      );
    },
  },
  {
    id: "UC-SC-92",
    label: "GET /api/producer/orders/{ref} hides another producer's order",
    expectedStatus: 404,
    run: async () => {
      loadProducerOrderDetail.mockResolvedValueOnce(null);
      return getProducerOrder(
        new Request("https://example.test/api/producer/orders/ord_other"),
        { params: Promise.resolve({ ref: "ord_other" }) },
      );
    },
  },
  {
    id: "UC-SC-93",
    label: "POST /api/orders/{ref}/mark-picked-up hides another producer's order",
    expectedStatus: 404,
    run: async () => {
      markProducerOrderPickedUp.mockRejectedValueOnce(
        new OrderServiceError("Not found", 404),
      );
      return postMarkPickedUp(
        new Request("https://example.test/api/orders/ord_other/mark-picked-up", {
          method: "POST",
          body: JSON.stringify({ mode: "as_confirmed" }),
        }),
        { params: Promise.resolve({ ref: "ord_other" }) },
      );
    },
  },
  {
    id: "UC-SC-94",
    label: "GET /api/bids/{ref} hides another member's bid",
    expectedStatus: 404,
    run: async () => {
      loadMemberBidDetail.mockResolvedValueOnce(null);
      return getBidDetail(
        new Request("https://example.test/api/bids/bid_other"),
        { params: Promise.resolve({ ref: "bid_other" }) },
      );
    },
  },
  {
    id: "UC-SC-95",
    label: "POST /api/admin/founder-transfer rejects admin without founder role",
    expectedStatus: 403,
    run: async () =>
      postFounderTransfer(
        new Request("https://example.test/api/admin/founder-transfer", {
          method: "POST",
          body: JSON.stringify({
            targetPersonId: "admin_b",
            reason: "admin attempts founder transfer",
            confirmed: true,
          }),
        }),
      ),
  },
];

const forbiddenAdminAuth = {
  ok: false as const,
  response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
};

describe("T10.3 IDOR authorization matrix", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    requireSession.mockResolvedValue(memberSession);
    requireAdmin.mockResolvedValue(adminSession);
    requireFounder.mockResolvedValue(forbiddenAdminAuth);
    requireProducerAccess.mockResolvedValue({
      ok: true,
      userId: "producer_a",
    });
  });

  it.each(idorMatrix)("$id: $label", async (row) => {
    if (row.id === "UC-SC-83" || row.id === "UC-SC-87") {
      requireAdmin.mockResolvedValueOnce(forbiddenAdminAuth);
    }

    await runIdorMatrixCase(row);
  });
});