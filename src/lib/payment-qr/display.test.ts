import { describe, expect, it } from "vitest";

import { formatPaymentAcceptsLine } from "./display";
import { primaryQrImageUrl } from "./qr-image-url";

describe("payment qr display helpers", () => {
  it("formats accepts line from unique platforms", () => {
    expect(
      formatPaymentAcceptsLine(["venmo", "venmo", "cashapp"]),
    ).toBe("Accepts: Venmo, Cash App");
    expect(formatPaymentAcceptsLine([])).toBeNull();
  });

  it("picks hero url from processed json", () => {
    const processed = JSON.stringify({
      thumb: "https://example.test/t.webp",
      card: "https://example.test/c.webp",
      hero: "https://example.test/h.webp",
      avif: {
        thumb: "https://example.test/t.avif",
        card: "https://example.test/c.avif",
        hero: "https://example.test/h.avif",
      },
    });
    expect(primaryQrImageUrl(processed, "https://example.test/source.webp")).toBe(
      "https://example.test/h.webp",
    );
  });
});