import { createClient } from "@supabase/supabase-js";
import { requireEnv } from "./_env";

interface SeedOption {
  category: "lead_status" | "call_stage" | "whatsapp_status" | "industry";
  key: string;
  label: string;
  color: string | null;
  behavior: "cold" | "warm" | "closed" | null;
  sort_order: number;
}

const DEFAULT_OPTIONS: SeedOption[] = [
  // Lead status
  {
    category: "lead_status",
    key: "new",
    label: "New",
    color: "#64748B",
    behavior: "cold",
    sort_order: 1,
  },
  {
    category: "lead_status",
    key: "cold_followup",
    label: "Cold Follow-up",
    color: "#3B82F6",
    behavior: "cold",
    sort_order: 2,
  },
  {
    category: "lead_status",
    key: "interested",
    label: "Interested",
    color: "#F59E0B",
    behavior: "warm",
    sort_order: 3,
  },
  {
    category: "lead_status",
    key: "working",
    label: "Working With",
    color: "#8B5CF6",
    behavior: "warm",
    sort_order: 4,
  },
  {
    category: "lead_status",
    key: "won",
    label: "Won",
    color: "#16A34A",
    behavior: "closed",
    sort_order: 5,
  },
  {
    category: "lead_status",
    key: "lost",
    label: "Lost",
    color: "#DC2626",
    behavior: "closed",
    sort_order: 6,
  },
  {
    category: "lead_status",
    key: "inactive",
    label: "Inactive",
    color: "#9CA3AF",
    behavior: "closed",
    sort_order: 7,
  },

  // Call stage
  {
    category: "call_stage",
    key: "not_called",
    label: "Not Called",
    color: "#64748B",
    behavior: null,
    sort_order: 1,
  },
  {
    category: "call_stage",
    key: "no_answer",
    label: "No Answer",
    color: "#F59E0B",
    behavior: null,
    sort_order: 2,
  },
  {
    category: "call_stage",
    key: "connected",
    label: "Connected",
    color: "#16A34A",
    behavior: null,
    sort_order: 3,
  },
  {
    category: "call_stage",
    key: "callback",
    label: "Callback",
    color: "#3B82F6",
    behavior: null,
    sort_order: 4,
  },
  {
    category: "call_stage",
    key: "done",
    label: "Done",
    color: "#6B7280",
    behavior: null,
    sort_order: 5,
  },

  // WhatsApp status
  {
    category: "whatsapp_status",
    key: "not_sent",
    label: "Not Sent",
    color: "#64748B",
    behavior: null,
    sort_order: 1,
  },
  {
    category: "whatsapp_status",
    key: "sent",
    label: "Sent",
    color: "#3B82F6",
    behavior: null,
    sort_order: 2,
  },
  {
    category: "whatsapp_status",
    key: "delivered",
    label: "Delivered",
    color: "#8B5CF6",
    behavior: null,
    sort_order: 3,
  },
  {
    category: "whatsapp_status",
    key: "replied",
    label: "Replied",
    color: "#16A34A",
    behavior: null,
    sort_order: 4,
  },
  {
    category: "whatsapp_status",
    key: "no_response",
    label: "No Response",
    color: "#F59E0B",
    behavior: null,
    sort_order: 5,
  },

  // Industry
  {
    category: "industry",
    key: "it_services",
    label: "IT Services",
    color: null,
    behavior: null,
    sort_order: 1,
  },
  {
    category: "industry",
    key: "manufacturing",
    label: "Manufacturing",
    color: null,
    behavior: null,
    sort_order: 2,
  },
  {
    category: "industry",
    key: "healthcare",
    label: "Healthcare",
    color: null,
    behavior: null,
    sort_order: 3,
  },
  {
    category: "industry",
    key: "education",
    label: "Education",
    color: null,
    behavior: null,
    sort_order: 4,
  },
  {
    category: "industry",
    key: "real_estate",
    label: "Real Estate",
    color: null,
    behavior: null,
    sort_order: 5,
  },
  {
    category: "industry",
    key: "retail",
    label: "Retail",
    color: null,
    behavior: null,
    sort_order: 6,
  },
  {
    category: "industry",
    key: "finance",
    label: "Finance",
    color: null,
    behavior: null,
    sort_order: 7,
  },
  {
    category: "industry",
    key: "hospitality",
    label: "Hospitality",
    color: null,
    behavior: null,
    sort_order: 8,
  },
  {
    category: "industry",
    key: "logistics",
    label: "Logistics",
    color: null,
    behavior: null,
    sort_order: 9,
  },
  {
    category: "industry",
    key: "construction",
    label: "Construction",
    color: null,
    behavior: null,
    sort_order: 10,
  },
  {
    category: "industry",
    key: "other",
    label: "Other",
    color: null,
    behavior: null,
    sort_order: 11,
  },
];

const DEFAULT_SETTINGS = [
  { key: "cold_max_attempts", value: 3 },
  { key: "cold_gap_days", value: 3 },
];

async function main() {
  const env = requireEnv([
    "NEXT_PUBLIC_SUPABASE_URL",
    "SUPABASE_SERVICE_ROLE_KEY",
  ]);

  const supabase = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  const { data: existingOptions, error: fetchOptErr } = await supabase
    .from("options")
    .select("category, key");
  if (fetchOptErr) throw fetchOptErr;

  const existingOptKeys = new Set(
    (existingOptions ?? []).map((o) => `${o.category}:${o.key ?? ""}`)
  );

  const optionsToInsert = DEFAULT_OPTIONS.filter(
    (o) => !existingOptKeys.has(`${o.category}:${o.key}`)
  );

  if (optionsToInsert.length > 0) {
    const { error: insertOptErr } = await supabase
      .from("options")
      .insert(optionsToInsert);
    if (insertOptErr) throw insertOptErr;
  }

  const { data: existingSettings, error: fetchSetErr } = await supabase
    .from("app_settings")
    .select("key");
  if (fetchSetErr) throw fetchSetErr;

  const existingSetKeys = new Set((existingSettings ?? []).map((s) => s.key));
  const settingsToInsert = DEFAULT_SETTINGS.filter(
    (s) => !existingSetKeys.has(s.key)
  );

  if (settingsToInsert.length > 0) {
    const { error: insertSetErr } = await supabase
      .from("app_settings")
      .insert(settingsToInsert);
    if (insertSetErr) throw insertSetErr;
  }

  console.log(
    `Seed complete. Inserted ${optionsToInsert.length} options and ${settingsToInsert.length} settings.`
  );
}

main().catch((err: unknown) => {
  const msg =
    err instanceof Error
      ? err.message
      : typeof err === "object" && err !== null && "message" in err
        ? String((err as { message: unknown }).message)
        : "Unknown error";
  console.error("db:seed failed:", msg);
  process.exit(1);
});
