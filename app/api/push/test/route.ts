import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPushToUser } from "@/lib/push";

export async function POST() {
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

  const adminClient = createAdminClient();
  const res = await sendPushToUser({
    adminClient,
    userId: user.id,
    title: "BDM Tracker",
    body: "Push notifications are working on this device.",
    url: "/notifications",
  });

  return NextResponse.json({
    ok: res.sent > 0,
    sent: res.sent,
    removed: res.removed,
    failed: res.failed,
    error: res.lastError,
  });
}
