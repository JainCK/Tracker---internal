import { LeadsWorkspace } from "@/components/leads/leads-workspace";
import type { LeadTab } from "@/hooks/useLeads";

const VALID_TABS = new Set<LeadTab>([
  "today",
  "overdue",
  "upcoming",
  "all",
  "closed",
]);

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const initialTab =
    params.tab && VALID_TABS.has(params.tab as LeadTab)
      ? (params.tab as LeadTab)
      : "today";

  return <LeadsWorkspace initialTab={initialTab} />;
}
