import { requireEnv } from "./_env";

async function main() {
  const env = requireEnv([
    "SUPABASE_ACCESS_TOKEN",
    "SUPABASE_PROJECT_REF",
    "APP_URL",
  ]);

  const baseUrl = env.APP_URL.replace(/\/+$/, "");
  const redirectAllowList = `${baseUrl}/**`;

  const response = await fetch(
    `https://api.supabase.com/v1/projects/${env.SUPABASE_PROJECT_REF}/config/auth`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        disable_signup: true,
        site_url: baseUrl,
        uri_allow_list: redirectAllowList,
        password_min_length: 12,
      }),
    }
  );

  if (!response.ok) {
    const text = await response.text();
    console.error(
      `Supabase Management API auth config failed (${response.status}): ${text}`
    );
    process.exit(1);
  }

  console.log(
    "Supabase Auth configured: signups disabled, password_min_length=12, site_url and redirect allow-list updated."
  );
}

main().catch((err: unknown) => {
  console.error(
    "db:auth failed:",
    err instanceof Error ? err.message : "Unknown error"
  );
  process.exit(1);
});
