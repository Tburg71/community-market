import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BatchCreateForm } from "@/components/batch/batch-create-form";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

const locations = [
  {
    id: "loc1",
    label: "Farm stand",
    city: "Springfield",
    hoursLabel: "Sat 9–12",
    usState: "IL",
    pickupHours: [
      { day_of_week: "saturday" as const, start_time: "09:00", end_time: "12:00" },
    ],
  },
];

const foodReadyProduct = {
  id: "prod_food",
  name: "Eggs",
  grouping: "food" as const,
  foodFulfillmentKind: "ready_now" as const,
  defaultBatchQuantity: 12,
};

afterEach(() => {
  cleanup();
});

describe("BatchCreateForm food fulfillment", () => {
  it("shows fulfillment style instead of batch mode for food", () => {
    render(
      <BatchCreateForm
        products={[foodReadyProduct]}
        locations={locations}
        initialProductId="prod_food"
      />,
    );

    expect(screen.getByText("Fulfillment style")).toBeTruthy();
    expect(screen.queryByText("Batch mode")).toBeNull();
    expect(screen.getByLabelText(/Ready now/i)).toBeTruthy();
  });

  it("presets ready-now quantity from default_batch_quantity", async () => {
    render(
      <BatchCreateForm
        products={[foodReadyProduct]}
        locations={locations}
        initialProductId="prod_food"
      />,
    );

    const qty = screen.getByLabelText(/Quantity/) as HTMLInputElement;
    await waitFor(() => {
      expect(qty.value).toBe("12");
    });
  });

  it("keeps livestock batch mode radio", () => {
    render(
      <BatchCreateForm
        products={[
          {
            id: "prod_ls",
            name: "Goat",
            grouping: "livestock",
            foodFulfillmentKind: null,
            defaultBatchQuantity: null,
          },
        ]}
        locations={locations}
        initialProductId="prod_ls"
      />,
    );

    expect(screen.getByText("Batch mode")).toBeTruthy();
    expect(screen.queryByText("Fulfillment style")).toBeNull();
  });
});