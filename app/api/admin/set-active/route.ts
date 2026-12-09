import { NextResponse } from "next/server";
import { setActiveSchema } from "@/lib/schemas";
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

  const parsed = setActiveSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  if (parsed.data.userId === auth.user.id && !parsed.data.isActive) {
    return NextResponse.json(
      { error: "Cannot deactivate your own account" },
      { status: 400 }
    );
  }

  const { error } = await auth.adminClient
    .from("profiles")
    .update({ is_active: parsed.data.isActive })
    .eq("id", parsed.data.userId);

  if (error) {
    return NextResponse.json(
      { error: "Failed to update active status" },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
