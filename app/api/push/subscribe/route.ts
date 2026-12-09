import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { pushSubscriptionSchema } from "@/lib/schemas";
import type { Json } from "@/lib/database.types";

async function getActiveUserId(): Promise<string | NextResponse> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.is_active) {
    return NextResponse.json({ error: "Account inactive" }, { status: 403 });
  }

  return user.id;
}

export async function POST(request: Request) {
  const userOrErr = await getActiveUserId();
  if (userOrErr instanceof NextResponse) return userOrErr;
  const userId = userOrErr;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = pushSubscriptionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid subscription" },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("push_subscriptions")
    .select("id, subscription")
    .eq("user_id", userId);

  const duplicate = (existing ?? []).find(
    (row) =>
      typeof row.subscription === "object" &&
      row.subscription !== null &&
      "endpoint" in row.subscription &&
      row.subscription.endpoint === parsed.data.endpoint
  );

  if (duplicate) {
    return NextResponse.json({ ok: true, id: duplicate.id });
  }

  const { data: inserted, error } = await supabase
    .from("push_subscriptions")
    .insert({
      user_id: userId,
      subscription: parsed.data as unknown as NonNullable<Json>,
    })
    .select("id")
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Failed to save push subscription" },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, id: inserted.id }, { status: 201 });
}

const deleteSchema = z.object({
  endpoint: z.string().url().optional(),
});

export async function DELETE(request: Request) {
  const userOrErr = await getActiveUserId();
  if (userOrErr instanceof NextResponse) return userOrErr;
  const userId = userOrErr;

  let endpoint: string | undefined;
  try {
    const rawBody = (await request.json()) as unknown;
    const parsed = deleteSchema.safeParse(rawBody);
    if (parsed.success) {
      endpoint = parsed.data.endpoint;
    }
  } catch {
    // Empty body means remove all subscriptions for current user (e.g. on logout).
  }

  const supabase = await createClient();

  if (endpoint) {
    const { data: subs } = await supabase
      .from("push_subscriptions")
      .select("id, subscription")
      .eq("user_id", userId);

    const matchIds = (subs ?? [])
      .filter(
        (row) =>
          typeof row.subscription === "object" &&
          row.subscription !== null &&
          "endpoint" in row.subscription &&
          row.subscription.endpoint === endpoint
      )
      .map((row) => row.id);

    if (matchIds.length > 0) {
      await supabase.from("push_subscriptions").delete().in("id", matchIds);
    }
  } else {
    await supabase.from("push_subscriptions").delete().eq("user_id", userId);
  }

  return NextResponse.json({ ok: true });
}
