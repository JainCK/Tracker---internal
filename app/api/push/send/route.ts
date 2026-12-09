import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getNotificationUrl, sendPushToUser } from "@/lib/push";
import { pushSendTaskSchema } from "@/lib/schemas";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_active, role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.is_active) {
    return NextResponse.json({ error: "Account inactive" }, { status: 403 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = pushSendTaskSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request" },
      { status: 400 }
    );
  }

  const adminClient = createAdminClient();
  const { data: task } = await adminClient
    .from("tasks")
    .select("id, assigned_to, assigned_by, state")
    .eq("id", parsed.data.taskId)
    .maybeSingle();

  if (!task) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  const isParticipant =
    profile.role === "admin" ||
    task.assigned_to === user.id ||
    task.assigned_by === user.id;

  if (!isParticipant) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data: notif } = await adminClient
    .from("notifications")
    .select("id, user_id, kind, ref_id, message")
    .eq("ref_id", task.id)
    .is("pushed_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!notif) {
    return NextResponse.json({ ok: true, sent: 0 });
  }

  const res = await sendPushToUser({
    adminClient,
    userId: notif.user_id,
    title: "BDM Tracker",
    body: notif.message,
    url: getNotificationUrl(notif.kind, notif.ref_id),
  });

  await adminClient
    .from("notifications")
    .update({ pushed_at: new Date().toISOString() })
    .eq("id", notif.id);

  return NextResponse.json({ ok: true, ...res });
}
