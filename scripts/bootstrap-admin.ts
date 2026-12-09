import { createClient } from "@supabase/supabase-js";
import { requireEnv } from "./_env";

async function main() {
  const env = requireEnv([
    "NEXT_PUBLIC_SUPABASE_URL",
    "SUPABASE_SERVICE_ROLE_KEY",
    "ADMIN_BOOTSTRAP_EMAIL",
    "ADMIN_BOOTSTRAP_PASSWORD",
    "ADMIN_BOOTSTRAP_NAME",
  ]);

  if (env.ADMIN_BOOTSTRAP_PASSWORD.length < 12) {
    console.error("ADMIN_BOOTSTRAP_PASSWORD must be at least 12 characters.");
    process.exit(1);
  }

  const email = env.ADMIN_BOOTSTRAP_EMAIL.toLowerCase();
  const fullName = env.ADMIN_BOOTSTRAP_NAME;

  const supabase = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  const { data: listData, error: listErr } =
    await supabase.auth.admin.listUsers({
      page: 1,
      perPage: 100,
    });
  if (listErr) throw listErr;

  const existingUser = listData.users.find(
    (u) => u.email?.toLowerCase() === email
  );

  let userId: string;

  if (!existingUser) {
    const { data: created, error: createErr } =
      await supabase.auth.admin.createUser({
        email,
        password: env.ADMIN_BOOTSTRAP_PASSWORD,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });
    if (createErr || !created.user) {
      throw createErr ?? new Error("Failed to create bootstrap admin user");
    }
    userId = created.user.id;
    console.log("Created bootstrap admin auth user.");
  } else {
    userId = existingUser.id;
    console.log("Bootstrap admin auth user already exists.");
  }

  const { error: profileErr } = await supabase.from("profiles").upsert(
    {
      id: userId,
      full_name: fullName,
      role: "admin",
      is_active: true,
    },
    { onConflict: "id" }
  );
  if (profileErr) throw profileErr;

  console.log("Bootstrap admin profile ensured (role=admin, is_active=true).");
}

main().catch((err: unknown) => {
  const msg =
    err instanceof Error
      ? err.message
      : typeof err === "object" && err !== null && "message" in err
        ? String((err as { message: unknown }).message)
        : "Unknown error";
  console.error("admin:bootstrap failed:", msg);
  process.exit(1);
});
