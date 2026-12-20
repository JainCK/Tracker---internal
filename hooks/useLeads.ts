"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { addDaysIst, todayIst } from "@/lib/dates";
import { normalizePhoneToE164 } from "@/lib/phone";
import type { AddLeadInput } from "@/lib/schemas";
import { OPTIONS_QUERY_KEY, type OptionRow } from "@/hooks/useOptions";
import type { Database, Tables, TablesUpdate } from "@/lib/database.types";

export type LeadRow = Tables<"lead_rows">;
export type LeadChannel = Database["public"]["Enums"]["channel"];
export type LeadTab = "today" | "overdue" | "upcoming" | "all" | "closed";

export type LeadSortColumn =
  | "business_name"
  | "contact_name"
  | "contact_role"
  | "city"
  | "next_followup_date"
  | "cold_attempts"
  | "last_touch_at"
  | "updated_at";

export interface LeadsFilterState {
  tab: LeadTab;
  search: string;
  statusId: string | null;
  industryId: string | null;
  assignedTo: string | null;
  channel: LeadChannel | null;
  dateFrom: string | null;
  dateTo: string | null;
  sortBy: LeadSortColumn;
  sortDir: "asc" | "desc";
}

export const DEFAULT_LEADS_FILTER: LeadsFilterState = {
  tab: "today",
  search: "",
  statusId: null,
  industryId: null,
  assignedTo: null,
  channel: null,
  dateFrom: null,
  dateTo: null,
  sortBy: "next_followup_date",
  sortDir: "asc",
};

export const PAGE_SIZE = 200;

export interface LeadRowPage {
  rows: LeadRow[];
  nextOffset: number | null;
}

export interface LeadTabCounts {
  today: number;
  overdue: number;
  upcoming: number;
  all: number;
  closed: number;
}

function sanitizeSearch(raw: string): string {
  return raw.replace(/[%_,()]/g, " ").trim();
}

function createRowQuery(tab: LeadTab) {
  const supabase = createClient();
  const today = todayIst();
  const upcomingEnd = addDaysIst(7, today);
  const base = supabase.from("lead_rows").select("*");

  switch (tab) {
    case "today":
      return base.eq("is_closed", false).eq("next_followup_date", today);
    case "overdue":
      return base.eq("is_closed", false).lt("next_followup_date", today);
    case "upcoming":
      return base
        .eq("is_closed", false)
        .gt("next_followup_date", today)
        .lte("next_followup_date", upcomingEnd);
    case "closed":
      return base.eq("is_closed", true);
    case "all":
      return base;
  }
}

async function fetchLeadsPage(
  filters: LeadsFilterState,
  offset: number
): Promise<LeadRowPage> {
  let query = createRowQuery(filters.tab)
    .order(filters.sortBy, {
      ascending: filters.sortDir === "asc",
      nullsFirst: false,
    })
    .order("id", { ascending: true })
    .range(offset, offset + PAGE_SIZE - 1);

  const search = sanitizeSearch(filters.search);
  if (search.length > 0) {
    query = query.or(
      `business_name.ilike.%${search}%,contact_name.ilike.%${search}%,phone_e164.ilike.%${search}%,email.ilike.%${search}%`
    );
  }

  if (filters.statusId) query = query.eq("status_id", filters.statusId);
  if (filters.industryId) query = query.eq("industry_id", filters.industryId);
  if (filters.assignedTo) query = query.eq("assigned_to", filters.assignedTo);
  if (filters.channel) {
    query = query.eq("next_followup_channel", filters.channel);
  }
  if (filters.dateFrom) {
    query = query.gte("next_followup_date", filters.dateFrom);
  }
  if (filters.dateTo) {
    query = query.lte("next_followup_date", filters.dateTo);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  const rows = data ?? [];
  return {
    rows,
    nextOffset: rows.length === PAGE_SIZE ? offset + PAGE_SIZE : null,
  };
}

export function useLeads(filters: LeadsFilterState) {
  return useInfiniteQuery({
    queryKey: ["leads", filters],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => fetchLeadsPage(filters, pageParam),
    getNextPageParam: (lastPage) => lastPage.nextOffset,
  });
}

export function useLeadTabCounts() {
  return useQuery<LeadTabCounts>({
    queryKey: ["lead-counts"],
    queryFn: async () => {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("lead_tab_counts");
      if (error) throw new Error(error.message);
      const row = data?.[0];
      return {
        today: row?.today_count ?? 0,
        overdue: row?.overdue_count ?? 0,
        upcoming: row?.upcoming_count ?? 0,
        all: row?.all_count ?? 0,
        closed: row?.closed_count ?? 0,
      };
    },
    staleTime: 2 * 60 * 1000,
  });
}

export type LeadPatch = Partial<
  Pick<
    LeadRow,
    | "business_name"
    | "city"
    | "industry_id"
    | "industry_other"
    | "contact_name"
    | "phone_e164"
    | "email"
    | "contact_role"
    | "status_id"
    | "call_stage_id"
    | "whatsapp_status_id"
    | "assigned_to"
    | "next_followup_date"
    | "next_followup_channel"
  >
>;

export interface UpdateLeadCellVariables {
  row: LeadRow;
  patch: LeadPatch;
  cellKey?: string;
}

async function persistLeadPatch(row: LeadRow, patch: LeadPatch): Promise<void> {
  if (!row.id || !row.business_id || !row.contact_id) {
    throw new Error("Invalid lead identifier");
  }

  const supabase = createClient();

  const businessPatch: TablesUpdate<"businesses"> = {};
  if (patch.business_name !== undefined) {
    const trimmed = patch.business_name?.trim() ?? "";
    if (!trimmed) throw new Error("Business name cannot be empty");
    businessPatch.name = trimmed;
  }
  if (patch.city !== undefined) businessPatch.city = patch.city?.trim() || null;
  if (patch.industry_id !== undefined) {
    businessPatch.industry_id = patch.industry_id;
  }
  if (patch.industry_other !== undefined) {
    businessPatch.industry_other = patch.industry_other?.trim() || null;
  }

  const contactPatch: TablesUpdate<"contacts"> = {};
  if (patch.contact_name !== undefined) {
    const trimmed = patch.contact_name?.trim() ?? "";
    if (!trimmed) throw new Error("Contact name cannot be empty");
    contactPatch.full_name = trimmed;
  }
  if (patch.phone_e164 !== undefined) {
    contactPatch.phone_e164 = patch.phone_e164?.trim() || null;
  }
  if (patch.email !== undefined) {
    contactPatch.email = patch.email?.trim().toLowerCase() || null;
  }

  const leadPatch: TablesUpdate<"leads"> = {};
  if (patch.contact_role !== undefined) {
    leadPatch.contact_role = patch.contact_role?.trim() || null;
  }
  if (patch.status_id !== undefined) leadPatch.status_id = patch.status_id;
  if (patch.call_stage_id !== undefined) {
    leadPatch.call_stage_id = patch.call_stage_id;
  }
  if (patch.whatsapp_status_id !== undefined) {
    leadPatch.whatsapp_status_id = patch.whatsapp_status_id;
  }
  if (patch.assigned_to !== undefined) {
    leadPatch.assigned_to = patch.assigned_to;
  }

  if (Object.keys(businessPatch).length > 0) {
    const { error } = await supabase
      .from("businesses")
      .update(businessPatch)
      .eq("id", row.business_id);
    if (error) throw new Error(error.message);
  }

  if (Object.keys(contactPatch).length > 0) {
    const { error } = await supabase
      .from("contacts")
      .update(contactPatch)
      .eq("id", row.contact_id);
    if (error) throw new Error(error.message);
  }

  if (Object.keys(leadPatch).length > 0) {
    const { error } = await supabase
      .from("leads")
      .update(leadPatch)
      .eq("id", row.id);
    if (error) throw new Error(error.message);
  }

  const hasFollowupDate = patch.next_followup_date !== undefined;
  const hasFollowupChannel = patch.next_followup_channel !== undefined;
  if (hasFollowupDate || hasFollowupChannel) {
    const targetDate = hasFollowupDate
      ? patch.next_followup_date
      : row.next_followup_date;
    const targetChannel = hasFollowupChannel
      ? patch.next_followup_channel
      : row.next_followup_channel;

    if (!targetDate) {
      const { error } = await supabase
        .from("followups")
        .update({ state: "skipped" })
        .eq("lead_id", row.id)
        .eq("state", "pending");
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabase.rpc("set_next_followup", {
        p_lead: row.id,
        p_date: targetDate,
        p_channel: targetChannel ?? undefined,
      });
      if (error) throw new Error(error.message);
    }
  }
}

export function useUpdateLeadCell() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ row, patch }: UpdateLeadCellVariables) =>
      persistLeadPatch(row, patch),
    onMutate: async ({ row, patch }) => {
      await queryClient.cancelQueries({ queryKey: ["leads"] });

      const previous = queryClient.getQueriesData<InfiniteData<LeadRowPage>>({
        queryKey: ["leads"],
      });

      queryClient.setQueriesData<InfiniteData<LeadRowPage>>(
        { queryKey: ["leads"] },
        (old) => {
          if (!old) return old;
          return {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              rows: page.rows.map((r) =>
                r.id === row.id ? { ...r, ...patch } : r
              ),
            })),
          };
        }
      );

      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (!context) return;
      for (const [key, data] of context.previous) {
        queryClient.setQueryData(key, data);
      }
    },
    onSettled: (_data, _err, vars) => {
      void queryClient.invalidateQueries({ queryKey: ["leads"] });
      if ("status_id" in vars.patch || "next_followup_date" in vars.patch) {
        void queryClient.invalidateQueries({ queryKey: ["lead-counts"] });
      }
    },
  });
}

export async function fetchLeadRowById(id: string): Promise<LeadRow | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("lead_rows")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export type BusinessOption = Pick<
  Tables<"businesses">,
  "id" | "name" | "city" | "industry_id" | "industry_other"
>;

export type ContactOption = Pick<
  Tables<"contacts">,
  "id" | "full_name" | "phone_e164" | "email"
>;

export async function searchBusinesses(
  term: string
): Promise<BusinessOption[]> {
  const q = sanitizeSearch(term);
  if (q.length < 2) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from("businesses")
    .select("id, name, city, industry_id, industry_other")
    .is("deleted_at", null)
    .ilike("name", `%${q}%`)
    .order("name", { ascending: true })
    .limit(6);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function searchContacts(term: string): Promise<ContactOption[]> {
  const q = sanitizeSearch(term);
  if (q.length < 2) return [];
  const supabase = createClient();
  const e164 = normalizePhoneToE164(q);
  const orParts = [`full_name.ilike.%${q}%`, `email.ilike.%${q}%`];
  if (e164) {
    orParts.push(`phone_e164.eq.${e164}`);
  } else {
    orParts.push(`phone_e164.ilike.%${q}%`);
  }
  const { data, error } = await supabase
    .from("contacts")
    .select("id, full_name, phone_e164, email")
    .is("deleted_at", null)
    .or(orParts.join(","))
    .order("full_name", { ascending: true })
    .limit(6);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export interface DuplicateMatch {
  lead_id: string;
  business_name: string;
  contact_name: string;
  reason: string;
  score: number;
}

export function useDuplicateCheck(params: {
  phone: string;
  email: string;
  business: string;
  enabled: boolean;
}) {
  const normalizedPhone = params.phone.trim()
    ? normalizePhoneToE164(params.phone)
    : null;
  const trimmedEmail = params.email.trim().toLowerCase() || null;
  const trimmedBiz = params.business.trim() || null;

  const hasQuery = Boolean(
    normalizedPhone ||
    (trimmedEmail && trimmedEmail.includes("@")) ||
    (trimmedBiz && trimmedBiz.length >= 3)
  );

  return useQuery<DuplicateMatch[]>({
    queryKey: ["find-duplicates", normalizedPhone, trimmedEmail, trimmedBiz],
    enabled: params.enabled && hasQuery,
    queryFn: async () => {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("find_duplicates", {
        p_phone: normalizedPhone ?? undefined,
        p_email: trimmedEmail ?? undefined,
        p_business: trimmedBiz ?? undefined,
      });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
    staleTime: 10 * 1000,
  });
}

export function useCreateLead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: AddLeadInput): Promise<string> => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const userId = user?.id ?? null;

      let businessId = input.businessId;
      if (!businessId) {
        const { data: biz, error: bizErr } = await supabase
          .from("businesses")
          .insert({
            name: input.businessName.trim(),
            city: input.city?.trim() || null,
            website: input.website?.trim() || null,
            industry_id: input.industryId,
            industry_other: input.industryOther?.trim() || null,
            created_by: userId,
          })
          .select("id")
          .single();
        if (bizErr || !biz) {
          throw new Error(bizErr?.message ?? "Failed to create business");
        }
        businessId = biz.id;
      }

      let contactId = input.contactId;
      if (!contactId) {
        const phoneE164 = input.phone.trim()
          ? normalizePhoneToE164(input.phone)
          : null;
        const email = input.email.trim().toLowerCase() || null;

        const { data: contact, error: conErr } = await supabase
          .from("contacts")
          .insert({
            full_name: input.contactName.trim(),
            phone_e164: phoneE164,
            email,
            created_by: userId,
          })
          .select("id")
          .single();

        if (conErr || !contact) {
          if (conErr?.code === "23505") {
            throw new Error(
              "A contact with this phone number already exists. Select that existing contact to link them to this business."
            );
          }
          throw new Error(conErr?.message ?? "Failed to create contact");
        }
        contactId = contact.id;
      }

      let cachedOptions =
        queryClient.getQueryData<OptionRow[]>(OPTIONS_QUERY_KEY);
      if (!cachedOptions) {
        const { data: opts } = await supabase
          .from("options")
          .select("*")
          .in("category", ["call_stage", "whatsapp_status"])
          .in("key", ["not_called", "not_sent"]);
        cachedOptions = opts ?? [];
      }
      const defaultCallStageId =
        cachedOptions.find(
          (o) => o.category === "call_stage" && o.key === "not_called"
        )?.id ?? null;
      const defaultWaStatusId =
        cachedOptions.find(
          (o) => o.category === "whatsapp_status" && o.key === "not_sent"
        )?.id ?? null;

      const { data: lead, error: leadErr } = await supabase
        .from("leads")
        .insert({
          business_id: businessId,
          contact_id: contactId,
          contact_role: input.contactRole?.trim() || null,
          status_id: input.statusId,
          call_stage_id: defaultCallStageId,
          whatsapp_status_id: defaultWaStatusId,
          assigned_to: input.assignedTo ?? userId,
          created_by: userId,
        })
        .select("id")
        .single();

      if (leadErr || !lead) {
        if (leadErr?.code === "23505") {
          throw new Error(
            "A lead for this business and contact already exists."
          );
        }
        throw new Error(leadErr?.message ?? "Failed to create lead");
      }

      if (input.nextFollowupDate) {
        const { error: fuErr } = await supabase.rpc("set_next_followup", {
          p_lead: lead.id,
          p_date: input.nextFollowupDate,
          p_channel: input.nextFollowupChannel ?? "call",
        });
        if (fuErr) throw new Error(fuErr.message);
      }

      return lead.id;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["leads"] });
      void queryClient.invalidateQueries({ queryKey: ["lead-counts"] });
    },
  });
}

export function useSoftDeleteLead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (leadId: string) => {
      const supabase = createClient();
      const { error } = await supabase
        .from("leads")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", leadId);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["leads"] });
      void queryClient.invalidateQueries({ queryKey: ["lead-counts"] });
      void queryClient.invalidateQueries({ queryKey: ["deleted-leads"] });
    },
  });
}

export interface DeletedLeadItem {
  id: string;
  deleted_at: string | null;
  contact_role: string | null;
  business: { id: string; name: string; city: string | null } | null;
  contact: {
    id: string;
    full_name: string;
    phone_e164: string | null;
    email: string | null;
  } | null;
}

export function useDeletedLeads() {
  return useQuery<DeletedLeadItem[]>({
    queryKey: ["deleted-leads"],
    queryFn: async () => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("leads")
        .select(
          "id, deleted_at, contact_role, business:businesses(id, name, city), contact:contacts(id, full_name, phone_e164, email)"
        )
        .not("deleted_at", "is", null)
        .order("deleted_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as DeletedLeadItem[];
    },
  });
}

export function useRestoreLead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (leadId: string) => {
      const supabase = createClient();
      const { error } = await supabase
        .from("leads")
        .update({ deleted_at: null })
        .eq("id", leadId);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["deleted-leads"] });
      void queryClient.invalidateQueries({ queryKey: ["leads"] });
      void queryClient.invalidateQueries({ queryKey: ["lead-counts"] });
    },
  });
}

export function useHardDeleteLead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (leadId: string) => {
      const supabase = createClient();
      const { error } = await supabase.from("leads").delete().eq("id", leadId);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["deleted-leads"] });
      void queryClient.invalidateQueries({ queryKey: ["leads"] });
      void queryClient.invalidateQueries({ queryKey: ["lead-counts"] });
    },
  });
}
