import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { OrderDetailView } from "@/components/member/order-detail-view";
import type { OrderDetailDto } from "@/lib/order/order-detail-types";

const routerRefresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: routerRefresh }),
}));

vi.mock("next/image", () => ({
  default: function MockImage(props: { alt: string }) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img alt={props.alt} />;
  },
}));

function readyOrder(
  overrides: Partial<OrderDetailDto> = {},
): OrderDetailDto {
  return {
    ref: "order_ready_1",
    displayRef: "A1B2C3",
    status: "ready",
    statusLabel: "Ready for pickup",
    fulfillmentMethod: "pickup",
    paymentPreference: "cash",
    paymentLine: "Pay with cash at pickup",
    confirmedTotalLabel: "$12.00",
    memberNote: null,
    producerDisplayName: "Rosa's Farm",
    producerPhoneE164: "+15551230000",
    producerPhoneDisplay: "(555) 123-0000",
    pickup: null,
    delivery: null,
    paymentQrs: [],
    qrDisclaimer: null,
    showPaymentQrs: false,
    timeline: [{ key: "ready", label: "Ready", at: "2026-12-10T12:00:00.000Z" }],
    cancellable: false,
    editable: false,
    edit: null,
    canConfirmReceipt: true,
    trustRating: null,
    items: [
      {
        productId: "prod_1",
        name: "Eggs",
        sizeLine: "dozen",
        quantity: 1,
        linePriceLabel: "$12.00",
        imageUrl: null,
      },
    ],
    ...overrides,
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("OrderDetailView confirm receipt (UC-B-15 / T9.4)", () => {
  beforeEach(() => {
    routerRefresh.mockReset();
  });

  it("shows Confirm receipt when order is ready", () => {
    render(<OrderDetailView initial={readyOrder()} />);
    expect(
      screen.getByRole("button", { name: "Confirm receipt" }),
    ).toBeInTheDocument();
  });

  it("hides Confirm receipt when not eligible", () => {
    render(
      <OrderDetailView
        initial={readyOrder({
          canConfirmReceipt: false,
          cancellable: false,
          status: "picked_up",
          statusLabel: "Picked up",
        })}
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Confirm receipt" }),
    ).toBeNull();
  });

  it("posts to confirm-receipt API and refreshes order", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/confirm-receipt") && init?.method === "POST") {
        return new Response(JSON.stringify({ status: "picked_up" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/order_ready_1") && (!init || init.method === "GET")) {
        return new Response(
          JSON.stringify({
            order: readyOrder({
              status: "picked_up",
              statusLabel: "Picked up",
              canConfirmReceipt: false,
            }),
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("not found", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<OrderDetailView initial={readyOrder()} />);
    fireEvent.click(screen.getByRole("button", { name: "Confirm receipt" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/orders/order_ready_1/confirm-receipt",
        { method: "POST" },
      );
    });
    expect(routerRefresh).toHaveBeenCalled();
    await waitFor(() => {
      expect(screen.getByText("Receipt confirmed.")).toBeInTheDocument();
    });
  });
});