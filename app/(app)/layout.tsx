import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Providers } from "@/components/providers";
import { AppShell } from "@/components/app-shell";

export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.is_active) {
    redirect("/login?inactive=1");
  }

  return (
    <Providers>
      <AppShell
        user={{
          id: user.id,
          fullName: profile.full_name,
          role: profile.role,
        }}
      >
        {children}
      </AppShell>
    </Providers>
  );
}
