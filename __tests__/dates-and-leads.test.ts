import { describe, expect, it } from "vitest";
import {
  addDaysIst,
  formatDateTimeIst,
  formatFollowupDate,
  formatRelativeTime,
  todayIst,
} from "@/lib/dates";
import { formatPhoneDisplay, normalizePhoneToE164 } from "@/lib/phone";
import {
  addLeadSchema,
  leadDetailsSchema,
  leadNoteSchema,
} from "@/lib/schemas";

describe("dates (Asia/Kolkata)", () => {
  it("computes IST date even around UTC midnight boundary", () => {
    // 2026-12-08T19:00:00Z is 2026-12-09 00:30 IST
    const utcEvening = new Date("2026-12-08T19:00:00Z");
    expect(todayIst(utcEvening)).toBe("2026-12-09");
  });

  it("adds days cleanly in YYYY-MM-DD format", () => {
    expect(addDaysIst(3, "2026-12-29")).toBe("2027-01-01");
  });

  it("formats short follow-up dates and relative timestamps", () => {
    const ref = new Date("2026-12-08T10:00:00Z");
    expect(formatFollowupDate("2026-12-10", ref)).toBe("10 Dec");
    expect(formatFollowupDate("2027-01-05", ref)).toBe("5 Jan 2027");
    expect(formatRelativeTime("2026-12-06T10:00:00Z", ref)).toBe("2d");
  });
});

describe("leadDetailsSchema", () => {
  it("validates E.164 phone and email when provided", () => {
    const ok = leadDetailsSchema.safeParse({
      businessName: "Acme Ltd",
      contactName: "Ravi Kumar",
      contactRole: "Owner",
      phoneE164: "+919876543210",
      email: "ravi@acme.in",
      city: "Bengaluru",
      industryId: null,
      industryOther: "",
      statusId: null,
      callStageId: null,
      whatsappStatusId: null,
      assignedTo: null,
      nextFollowupDate: "2026-12-12",
      nextFollowupChannel: "call",
    });
    expect(ok.success).toBe(true);

    const badPhone = leadDetailsSchema.safeParse({
      businessName: "Acme Ltd",
      contactName: "Ravi Kumar",
      phoneE164: "123",
      email: "",
      industryId: null,
      statusId: null,
      callStageId: null,
      whatsappStatusId: null,
      assignedTo: null,
      nextFollowupDate: null,
      nextFollowupChannel: null,
    });
    expect(badPhone.success).toBe(false);

    const localIndianPhone = leadDetailsSchema.safeParse({
      businessName: "Acme Ltd",
      contactName: "Ravi Kumar",
      phoneE164: "9876543210",
      email: "Ravi@Acme.IN",
      industryId: null,
      statusId: null,
      callStageId: null,
      whatsappStatusId: null,
      assignedTo: null,
      nextFollowupDate: null,
      nextFollowupChannel: null,
    });
    expect(localIndianPhone.success).toBe(true);
    if (localIndianPhone.success) {
      expect(localIndianPhone.data.phoneE164).toBe("+919876543210");
      expect(localIndianPhone.data.email).toBe("ravi@acme.in");
    }
  });
});

describe("phone normalization (default IN)", () => {
  it("normalizes Indian 10-digit and formatted numbers to E.164", () => {
    expect(normalizePhoneToE164("98765 43210")).toBe("+919876543210");
    expect(normalizePhoneToE164("09876543210")).toBe("+919876543210");
    expect(normalizePhoneToE164("+1 415 555 2671")).toBe("+14155552671");
    expect(normalizePhoneToE164("")).toBeNull();
    expect(normalizePhoneToE164("not-a-phone")).toBeNull();
    expect(formatPhoneDisplay("+919876543210")).toContain("+91");
  });
});

describe("addLeadSchema", () => {
  const uuid = "550e8400-e29b-41d4-a716-446655440000";

  it("allows linking existing businessId and contactId without raw names", () => {
    const res = addLeadSchema.safeParse({
      businessId: uuid,
      businessName: "",
      website: "https://acme.in",
      industryId: null,
      contactId: uuid,
      contactName: "",
      phone: "",
      email: "",
      statusId: uuid,
      assignedTo: null,
      nextFollowupDate: "2026-12-10",
      nextFollowupChannel: "call",
    });
    expect(res.success).toBe(true);
  });

  it("rejects non-http(s) website protocols", () => {
    const res = addLeadSchema.safeParse({
      businessId: null,
      businessName: "Acme Ltd",
      website: "javascript:alert(1)",
      industryId: null,
      contactId: null,
      contactName: "Ravi",
      phone: "9876543210",
      email: "",
      statusId: null,
      assignedTo: null,
      nextFollowupDate: null,
      nextFollowupChannel: null,
    });
    expect(res.success).toBe(false);
  });
});

describe("notes & IST datetime", () => {
  it("validates note body length and trims whitespace", () => {
    expect(leadNoteSchema.safeParse({ body: "   " }).success).toBe(false);
    const ok = leadNoteSchema.safeParse({ body: "  Called back later  " });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.body).toBe("Called back later");
    }
  });

  it("formats timestamps in Asia/Kolkata IST", () => {
    const formatted = formatDateTimeIst("2026-12-08T14:30:00Z");
    expect(formatted).toContain("8 Dec 2026");
    expect(formatted).toContain("8:00 PM");
  });
});
