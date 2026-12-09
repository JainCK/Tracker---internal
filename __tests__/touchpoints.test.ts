import { describe, expect, it } from "vitest";
import { logTouchpointSchema } from "@/lib/schemas";
import {
  buildMailtoUrl,
  buildTelUrl,
  buildWhatsAppUrl,
  CHANNEL_OUTCOMES,
} from "@/lib/touchpoints";

describe("touchpoint quick action URLs", () => {
  it("builds safe encoded tel, wa.me, and mailto URLs", () => {
    expect(buildTelUrl("+919876543210")).toBe("tel:%2B919876543210");
    expect(buildTelUrl(null)).toBeNull();

    const wa = buildWhatsAppUrl({
      phoneE164: "+919876543210",
      contactName: "Ravi Kumar",
      businessName: "Acme & Co",
    });
    expect(wa).toContain("https://wa.me/919876543210?text=");
    expect(wa).toContain("Acme%20%26%20Co");

    const mail = buildMailtoUrl({
      email: "ravi@acme.in",
      contactName: "Ravi Kumar",
      businessName: "Acme & Co",
    });
    expect(mail).toContain("mailto:ravi%40acme.in?subject=");
    expect(mail).toContain("Acme%20%26%20Co");
  });
});

describe("logTouchpointSchema", () => {
  const leadId = "550e8400-e29b-41d4-a716-446655440000";

  it("enforces valid outcomes per channel", () => {
    for (const outcome of CHANNEL_OUTCOMES.call) {
      expect(
        logTouchpointSchema.safeParse({
          leadId,
          channel: "call",
          outcome,
          nextDate: "2026-12-11",
          nextChannel: "call",
        }).success
      ).toBe(true);
    }

    // 'bounced' is valid for email, invalid for call
    expect(
      logTouchpointSchema.safeParse({
        leadId,
        channel: "call",
        outcome: "bounced",
        nextDate: null,
        nextChannel: null,
      }).success
    ).toBe(false);

    expect(
      logTouchpointSchema.safeParse({
        leadId,
        channel: "email",
        outcome: "bounced",
        nextDate: null,
        nextChannel: null,
      }).success
    ).toBe(true);
  });
});
