import { addDays, format, parseISO } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";

export const IST_TZ = "Asia/Kolkata";

export function todayIst(now = new Date()): string {
  return formatInTimeZone(now, IST_TZ, "yyyy-MM-dd");
}

export function addDaysIst(days: number, fromDateStr?: string): string {
  const baseStr = fromDateStr ?? todayIst();
  const baseDate = parseISO(`${baseStr}T12:00:00Z`);
  return format(addDays(baseDate, days), "yyyy-MM-dd");
}

export function formatFollowupDate(
  dateStr: string | null,
  referenceNow = new Date()
): string {
  if (!dateStr) return "";
  const parsed = parseISO(dateStr);
  const currentYear = formatInTimeZone(referenceNow, IST_TZ, "yyyy");
  const dateYear = format(parsed, "yyyy");
  return dateYear === currentYear
    ? format(parsed, "d MMM")
    : format(parsed, "d MMM yyyy");
}

export function formatRelativeTime(
  isoTimestamp: string | null,
  now = new Date()
): string {
  if (!isoTimestamp) return "—";
  const diffMs = Math.max(0, now.getTime() - new Date(isoTimestamp).getTime());
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d`;
  const months = Math.floor(days / 30);
  return `${months}mo`;
}

export function formatDateTimeIst(isoTimestamp: string): string {
  return formatInTimeZone(new Date(isoTimestamp), IST_TZ, "d MMM yyyy, h:mm a");
}
