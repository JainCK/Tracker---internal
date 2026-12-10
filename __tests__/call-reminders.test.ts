import { describe, expect, it } from "vitest";
import {
  findDueAndNextReminder,
  formatTime12h,
  toIstEpochMs,
  type CallReminder,
} from "@/lib/call-reminders";

describe("call-reminders helpers", () => {
  it("converts IST date + time to exact UTC epoch ms (+05:30)", () => {
    // 2026-12-10 15:30 IST == 2026-12-10 10:00:00Z
    expect(toIstEpochMs("2026-12-10", "15:30")).toBe(
      Date.parse("2026-12-10T10:00:00.000Z")
    );
    expect(Number.isNaN(toIstEpochMs("bad", "15:30"))).toBe(true);
  });

  it("formats 24h time strings into readable 12h labels", () => {
    expect(formatTime12h("00:05")).toBe("12:05 AM");
    expect(formatTime12h("09:30")).toBe("9:30 AM");
    expect(formatTime12h("12:00")).toBe("12:00 PM");
    expect(formatTime12h("16:45")).toBe("4:45 PM");
  });

  it("identifies due reminders and computes next delay accurately", () => {
    const now = Date.parse("2026-12-10T10:00:00.000Z"); // 15:30 IST
    const reminders: CallReminder[] = [
      {
        leadId: "due-now",
        businessName: "Acme",
        contactName: "Ravi",
        phoneE164: "+919876543210",
        dueDate: "2026-12-10",
        dueTime: "15:25",
      },
      {
        leadId: "already-fired",
        businessName: "Beta",
        contactName: "Anita",
        phoneE164: null,
        dueDate: "2026-12-10",
        dueTime: "15:20",
        fired: true,
      },
      {
        leadId: "too-old",
        businessName: "Old",
        contactName: "Old",
        phoneE164: null,
        dueDate: "2026-12-08",
        dueTime: "10:00",
      },
      {
        leadId: "upcoming",
        businessName: "Next",
        contactName: "Sita",
        phoneE164: null,
        dueDate: "2026-12-10",
        dueTime: "15:45",
      },
    ];

    const res = findDueAndNextReminder(reminders, now);
    expect(res.due.map((r) => r.leadId)).toEqual(["due-now"]);
    expect(res.nextDelayMs).toBe(15 * 60 * 1000);
  });
});
