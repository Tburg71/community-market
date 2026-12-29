import { describe, expect, it } from "vitest";

import { parseComplianceKeyword } from "@/lib/sms/compliance";

describe("parseComplianceKeyword", () => {
  it("recognizes STOP and aliases", () => {
    expect(parseComplianceKeyword("stop")).toBe("STOP");
    expect(parseComplianceKeyword("STOPALL")).toBe("STOP");
    expect(parseComplianceKeyword(" unsubscribe ")).toBe("STOP");
  });

  it("recognizes HELP", () => {
    expect(parseComplianceKeyword("help")).toBe("HELP");
    expect(parseComplianceKeyword("INFO")).toBe("HELP");
  });

  it("recognizes START", () => {
    expect(parseComplianceKeyword("start")).toBe("START");
    expect(parseComplianceKeyword("unstop")).toBe("START");
  });

  it("ignores other messages", () => {
    expect(parseComplianceKeyword("milk batch open")).toBeNull();
  });
});