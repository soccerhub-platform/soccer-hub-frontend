import { describe, expect, it } from "vitest";
import { safeKaspiUrl } from "./online-payments.api";
describe("Kaspi payment links", () => {
  it("accepts only HTTPS links on the two Kaspi payment hosts", () => {
    expect(safeKaspiUrl("https://pay.kaspi.kz/pay/123")).toBe("https://pay.kaspi.kz/pay/123");
    expect(safeKaspiUrl("https://qr.kaspi.kz/123")).toBe("https://qr.kaspi.kz/123");
    for (const value of [
      null,
      "",
      "javascript:alert(1)",
      "http://pay.kaspi.kz/pay/123",
      "https://pay.kaspi.kz.evil.example/pay/123",
      "https://evil.example/?next=pay.kaspi.kz",
      "https://user:password@pay.kaspi.kz/pay/123",
      "https://pay.kaspi.kz:8443/pay/123",
    ]) {
      expect(safeKaspiUrl(value)).toBeNull();
    }
  });
});
