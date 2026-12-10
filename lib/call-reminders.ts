import { buildTelUrl } from "@/lib/touchpoints";

export interface CallReminder {
  leadId: string;
  businessName: string;
  contactName: string;
  phoneE164: string | null;
  dueDate: string; // YYYY-MM-DD (IST)
  dueTime: string; // HH:mm (24h IST)
  fired?: boolean;
}

export const CALL_REMINDERS_STORAGE_KEY = "bdm-call-reminders";
export const CALL_REMINDERS_EVENT = "bdm-call-reminders-changed";
const STALE_CUTOFF_MS = 24 * 60 * 60 * 1000;

export function toIstEpochMs(dateStr: string, timeStr: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return Number.NaN;
  if (!/^\d{2}:\d{2}$/.test(timeStr)) return Number.NaN;
  return Date.parse(`${dateStr}T${timeStr}:00+05:30`);
}

export function formatTime12h(timeStr: string): string {
  const parts = timeStr.split(":");
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return timeStr;
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${period}`;
}

export function findDueAndNextReminder(
  reminders: CallReminder[],
  nowMs = Date.now()
): { due: CallReminder[]; nextDelayMs: number | null } {
  const due: CallReminder[] = [];
  let minFutureDelay: number | null = null;

  for (const r of reminders) {
    if (r.fired) continue;
    const targetMs = toIstEpochMs(r.dueDate, r.dueTime);
    if (!Number.isFinite(targetMs)) continue;

    if (targetMs <= nowMs) {
      if (nowMs - targetMs <= STALE_CUTOFF_MS) {
        due.push(r);
      }
    } else {
      const delay = targetMs - nowMs;
      if (minFutureDelay === null || delay < minFutureDelay) {
        minFutureDelay = delay;
      }
    }
  }

  return { due, nextDelayMs: minFutureDelay };
}

function readMap(): Record<string, CallReminder> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(CALL_REMINDERS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Record<string, CallReminder>;
  } catch {
    return {};
  }
}

function writeMap(map: Record<string, CallReminder>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      CALL_REMINDERS_STORAGE_KEY,
      JSON.stringify(map)
    );
    window.dispatchEvent(new Event(CALL_REMINDERS_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

export function getCallReminders(): CallReminder[] {
  return Object.values(readMap());
}

export function getCallReminder(leadId: string): CallReminder | null {
  return readMap()[leadId] ?? null;
}

export function setCallReminder(reminder: CallReminder) {
  const map = readMap();
  map[reminder.leadId] = { ...reminder, fired: false };
  writeMap(map);
}

export function removeCallReminder(leadId: string) {
  const map = readMap();
  if (!(leadId in map)) return;
  delete map[leadId];
  writeMap(map);
}

export function markCallReminderFired(leadId: string) {
  const map = readMap();
  const existing = map[leadId];
  if (!existing || existing.fired) return;
  map[leadId] = { ...existing, fired: true };
  writeMap(map);
}

export function saveLeadCallReminder(
  leadId: string,
  params: {
    businessName: string;
    contactName: string;
    phoneE164: string | null;
    dueDate: string | null;
    dueTime: string;
  }
) {
  if (!params.dueDate || !params.dueTime) {
    removeCallReminder(leadId);
    return;
  }

  setCallReminder({
    leadId,
    businessName: params.businessName,
    contactName: params.contactName,
    phoneE164: params.phoneE164,
    dueDate: params.dueDate,
    dueTime: params.dueTime,
  });

  if (
    typeof window !== "undefined" &&
    "Notification" in window &&
    Notification.permission === "default"
  ) {
    void Notification.requestPermission();
  }
}

export function getReminderTelUrl(phoneE164: string | null): string | null {
  return buildTelUrl(phoneE164);
}
