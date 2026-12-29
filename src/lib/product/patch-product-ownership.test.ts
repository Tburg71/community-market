import { beforeEach, describe, expect, it, vi } from "vitest";

const findFirst = vi.fn();
const productUpdate = vi.fn();

vi.mock("@/lib/db", () => ({
  prisma: {
    $transaction: vi.fn(
      async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          product: {
            findFirst,
            update: productUpdate,
            findUniqueOrThrow: vi.fn(),
          },
          batch: { updateMany: vi.fn() },
        }),
    ),
  },
}));

import { patchProduct } from "./service";

describe("patchProduct ownership (UC-SC-80)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not update another producer's product (scoped lookup)", async () => {
    findFirst.mockResolvedValue(null);

    const result = await patchProduct("producer_a", "product_other", {
      name: "Stolen rename",
    });

    expect(result).toBeNull();
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "product_other", producerId: "producer_a" },
      }),
    );
    expect(productUpdate).not.toHaveBeenCalled();
  });
});