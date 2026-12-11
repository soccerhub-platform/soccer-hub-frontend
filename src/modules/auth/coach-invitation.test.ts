import { describe, expect, it } from "vitest";
import { invitationPasswordError, invitationErrorMessage, INVITATION_UNAVAILABLE } from "./coach-invitation";
import { ApiError } from "../../shared/api";

describe("coach invitation password", () => {
  it("requires both a sufficiently long password and matching confirmation", () => {
    expect(invitationPasswordError("short", "short")).toContain("8 символов");
    expect(invitationPasswordError("        ", "        ")).toContain("8 символов");
    expect(invitationPasswordError("long-enough", "different")).toContain("не совпадают");
    expect(invitationPasswordError("long-enough", "long-enough")).toBeNull();
  });
  it("checks BCrypt's 72-byte limit for multibyte passwords", () => {
    expect(invitationPasswordError("я".repeat(36), "я".repeat(36))).toBeNull();
    expect(invitationPasswordError("я".repeat(37), "я".repeat(37))).toContain("слишком длинный");
  });
  it.each([400, 404, 410])("does not expose token details for unavailable links (%s)", status => {
    expect(invitationErrorMessage(new ApiError("internal token details", status))).toBe(INVITATION_UNAVAILABLE);
  });
  it("allows a retry for temporary service or network failures", () => {
    expect(invitationErrorMessage(new TypeError("Failed to fetch"))).toContain("соединения");
    expect(invitationErrorMessage(new ApiError("internal", 503))).toContain("временно недоступен");
  });
});
