import type { CallReminder } from "@/lib/call-reminders";
import type { LeadRow } from "@/hooks/useLeads";
import type { OptionRow } from "@/hooks/useOptions";

export interface TodayLeadEntry {
  lead: LeadRow;
  variant: "overdue" | "today";
  reminderTime: string | null;
}

export interface TodayLeadSection {
  id: string;
  label: string;
  kind: "priority" | "status";
  color: string | null;
  items: TodayLeadEntry[];
}

const STATUS_PRIORITY_ORDER: Record<string, number> = {
  interested: 1,
  working: 2,
  cold_followup: 3,
  new: 4,
};

function compareEntries(a: TodayLeadEntry, b: TodayLeadEntry): number {
  if (a.reminderTime && b.reminderTime) {
    const tCmp = a.reminderTime.localeCompare(b.reminderTime);
    if (tCmp !== 0) return tCmp;
  }
  if (a.variant !== b.variant) {
    return a.variant === "overdue" ? -1 : 1;
  }
  if (a.variant === "overdue") {
    const dCmp = (a.lead.next_followup_date ?? "").localeCompare(
      b.lead.next_followup_date ?? ""
    );
    if (dCmp !== 0) return dCmp;
  }
  return (a.lead.business_name ?? "").localeCompare(b.lead.business_name ?? "");
}

export function groupTodayLeads(params: {
  overdueRows: LeadRow[];
  todayRows: LeadRow[];
  optionById: Map<string, OptionRow>;
  remindersByLeadId: Record<string, CallReminder>;
}): TodayLeadSection[] {
  const { overdueRows, todayRows, optionById, remindersByLeadId } = params;
  const seenIds = new Set<string>();
  const combined: Array<{ lead: LeadRow; variant: "overdue" | "today" }> = [];

  for (const lead of overdueRows) {
    if (lead.id && !seenIds.has(lead.id)) {
      seenIds.add(lead.id);
      combined.push({ lead, variant: "overdue" });
    }
  }
  for (const lead of todayRows) {
    if (lead.id && !seenIds.has(lead.id)) {
      seenIds.add(lead.id);
      combined.push({ lead, variant: "today" });
    }
  }

  const priorityItems: TodayLeadEntry[] = [];
  const statusBuckets = new Map<
    string,
    {
      id: string;
      label: string;
      priority: number;
      sortOrder: number;
      color: string | null;
      items: TodayLeadEntry[];
    }
  >();

  for (const { lead, variant } of combined) {
    const reminder = lead.id ? remindersByLeadId[lead.id] : undefined;
    const hasScheduledTime = Boolean(
      reminder &&
      reminder.dueTime &&
      reminder.dueDate === lead.next_followup_date
    );

    if (hasScheduledTime && reminder) {
      priorityItems.push({
        lead,
        variant,
        reminderTime: reminder.dueTime,
      });
      continue;
    }

    const opt = lead.status_id ? optionById.get(lead.status_id) : undefined;
    const statusKey = opt?.key ?? "";
    const bucketId = opt?.id ?? "unset";
    const bucket = statusBuckets.get(bucketId) ?? {
      id: `status:${bucketId}`,
      label: opt?.label ?? "Other",
      priority: STATUS_PRIORITY_ORDER[statusKey] ?? 99,
      sortOrder: opt?.sort_order ?? 999,
      color: opt?.color ?? null,
      items: [],
    };
    bucket.items.push({ lead, variant, reminderTime: null });
    statusBuckets.set(bucketId, bucket);
  }

  const sections: TodayLeadSection[] = [];

  if (priorityItems.length > 0) {
    priorityItems.sort(compareEntries);
    sections.push({
      id: "priority-timed",
      label: "Scheduled Call Time (Priority)",
      kind: "priority",
      color: "#4F46E5",
      items: priorityItems,
    });
  }

  const orderedStatusBuckets = Array.from(statusBuckets.values()).sort(
    (a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return a.label.localeCompare(b.label);
    }
  );

  for (const bucket of orderedStatusBuckets) {
    bucket.items.sort(compareEntries);
    sections.push({
      id: bucket.id,
      label: bucket.label,
      kind: "status",
      color: bucket.color,
      items: bucket.items,
    });
  }

  return sections;
}
