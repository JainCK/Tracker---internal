export function getNotificationUrl(kind: string, refId: string | null): string {
  switch (kind) {
    case "followup_due":
      return "/today";
    case "overdue":
      return "/leads?tab=overdue";
    case "team_overdue":
      return "/today";
    case "task_assigned":
    case "task_done":
      return refId ? `/tasks?task=${refId}` : "/tasks";
    default:
      return "/notifications";
  }
}
