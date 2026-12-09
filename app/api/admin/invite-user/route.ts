import { NextResponse } from "next/server";
import { inviteUserSchema } from "@/lib/schemas";
import { requireAdmin } from "@/lib/supabase/require-admin";

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = inviteUserSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const { email, fullName, role, mode, tempPassword } = parsed.data;
  const normalizedEmail = email.toLowerCase();
  const { adminClient } = auth;

  const appUrl = (process.env.APP_URL ?? new URL(request.url).origin).replace(
    /\/+$/,
    ""
  );

  let createdUserId: string;

  if (mode === "invite") {
    const { data, error } = await adminClient.auth.admin.inviteUserByEmail(
      normalizedEmail,
      {
        data: { full_name: fullName },
        redirectTo: `${appUrl}/auth/callback?next=/set-password`,
      }
    );

    if (error || !data.user) {
      return NextResponse.json(
        { error: error?.message ?? "Failed to send invite" },
        { status: 400 }
      );
    }
    createdUserId = data.user.id;
  } else {
    const { data, error } = await adminClient.auth.admin.createUser({
      email: normalizedEmail,
      password: tempPassword!,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });

    if (error || !data.user) {
      return NextResponse.json(
        { error: error?.message ?? "Failed to create user" },
        { status: 400 }
      );
    }
    createdUserId = data.user.id;
  }

  const { error: profileErr } = await adminClient.from("profiles").upsert(
    {
      id: createdUserId,
      full_name: fullName,
      role,
      is_active: true,
    },
    { onConflict: "id" }
  );

  if (profileErr) {
    return NextResponse.json(
      { error: "User created but failed to update profile" },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      user: {
        id: createdUserId,
        email: normalizedEmail,
        fullName,
        role,
        isActive: true,
      },
    },
    { status: 201 }
  );
}
