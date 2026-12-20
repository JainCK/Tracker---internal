import { describe, expect, it } from "vitest";
import { groupTodayLeads } from "@/lib/today-grouping";
import type { LeadRow } from "@/hooks/useLeads";
import type { OptionRow } from "@/hooks/useOptions";

function makeOption(
  id: string,
  key: string,
  label: string,
  sortOrder: number
): OptionRow {
  return {
    id,
    category: "lead_status",
    key,
    label,
    color: "#3B82F6",
    behavior: key === "interested" || key === "working" ? "warm" : "cold",
    sort_order: sortOrder,
    is_active: true,
  };
}

function makeLead(overrides: Partial<LeadRow>): LeadRow {
  return {
    id: "lead-1",
    business_id: "b-1",
    business_name: "Biz",
    city: null,
    industry_id: null,
    industry_other: null,
    contact_id: "c-1",
    contact_name: "Contact",
    phone_e164: null,
    email: null,
    contact_role: null,
    status_id: null,
    call_stage_id: null,
    whatsapp_status_id: null,
    assigned_to: null,
    cold_attempts: 0,
    next_followup_date: "2026-12-20",
    next_followup_channel: "call",
    last_touch_at: null,
    updated_at: null,
    is_closed: false,
    latest_note: null,
    ...overrides,
  };
}

describe("groupTodayLeads", () => {
  it("orders Scheduled Time priority first, then Interested, Working With, Cold Follow-up, New", () => {
    const opts = [
      makeOption("s-new", "new", "New", 1),
      makeOption("s-fu", "cold_followup", "Cold Follow-up", 2),
      makeOption("s-int", "interested", "Interested", 3),
      makeOption("s-wrk", "working", "Working With", 4),
    ];
    const optionById = new Map(opts.map((o) => [o.id, o]));

    const leads = [
      makeLead({ id: "l-new", business_name: "New Biz", status_id: "s-new" }),
      makeLead({
        id: "l-fu",
        business_name: "Followup Biz",
        status_id: "s-fu",
      }),
      makeLead({
        id: "l-wrk",
        business_name: "Working Biz",
        status_id: "s-wrk",
      }),
      makeLead({
        id: "l-int",
        business_name: "Interested Biz",
        status_id: "s-int",
      }),
      makeLead({
        id: "l-timed-late",
        business_name: "Late Call Biz",
        status_id: "s-new",
      }),
      makeLead({
        id: "l-timed-early",
        business_name: "Early Call Biz",
        status_id: "s-fu",
      }),
    ];

    const sections = groupTodayLeads({
      overdueRows: [],
      todayRows: leads,
      optionById,
      remindersByLeadId: {
        "l-timed-late": {
          leadId: "l-timed-late",
          businessName: "Late Call Biz",
          contactName: "Contact",
          phoneE164: null,
          dueDate: "2026-12-20",
          dueTime: "16:30",
        },
        "l-timed-early": {
          leadId: "l-timed-early",
          businessName: "Early Call Biz",
          contactName: "Contact",
          phoneE164: null,
          dueDate: "2026-12-20",
          dueTime: "10:15",
        },
      },
    });

    expect(sections.map((s) => s.label)).toEqual([
      "Scheduled Call Time (Priority)",
      "Interested",
      "Working With",
      "Cold Follow-up",
      "New",
    ]);
    expect(sections[0]?.items.map((i) => i.lead.id)).toEqual([
      "l-timed-early",
      "l-timed-late",
    ]);
  });
});
