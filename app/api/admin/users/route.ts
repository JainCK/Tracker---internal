import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/require-admin";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { adminClient } = auth;

  const [profilesRes, usersRes] = await Promise.all([
    adminClient
      .from("profiles")
      .select("id, full_name, role, is_active, created_at")
      .order("created_at", { ascending: true }),
    adminClient.auth.admin.listUsers({ page: 1, perPage: 100 }),
  ]);

  if (profilesRes.error) {
    return NextResponse.json(
      { error: "Failed to load profiles" },
      { status: 500 }
    );
  }
  if (usersRes.error) {
    return NextResponse.json(
      { error: "Failed to load auth users" },
      { status: 500 }
    );
  }

  const emailById = new Map<
    string,
    { email: string; lastSignInAt: string | null }
  >();
  for (const u of usersRes.data.users) {
    emailById.set(u.id, {
      email: u.email ?? "",
      lastSignInAt: u.last_sign_in_at ?? null,
    });
  }

  const users = (profilesRes.data ?? []).map((p) => {
    const authInfo = emailById.get(p.id);
    return {
      id: p.id,
      fullName: p.full_name,
      email: authInfo?.email ?? "",
      role: p.role,
      isActive: p.is_active,
      createdAt: p.created_at,
      lastSignInAt: authInfo?.lastSignInAt ?? null,
    };
  });

  return NextResponse.json({ users });
}
