import "server-only";
import webpush, { type PushSubscription } from "web-push";
import type { createAdminClient } from "@/lib/supabase/admin";
import { getNotificationUrl } from "@/lib/notification-links";

type AdminClient = ReturnType<typeof createAdminClient>;

let vapidConfigured = false;

function ensureVapid(): boolean {
  if (vapidConfigured) return true;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:admin@example.com";

  if (!publicKey || !privateKey) {
    return false;
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
  return true;
}

export { getNotificationUrl };

export async function sendPushToUser(params: {
  adminClient: AdminClient;
  userId: string;
  title: string;
  body: string;
  url: string;
}): Promise<{ sent: number; removed: number }> {
  if (!ensureVapid()) {
    return { sent: 0, removed: 0 };
  }

  const { data: subs, error } = await params.adminClient
    .from("push_subscriptions")
    .select("id, subscription")
    .eq("user_id", params.userId);

  if (error || !subs || subs.length === 0) {
    return { sent: 0, removed: 0 };
  }

  const payload = JSON.stringify({
    title: params.title,
    body: params.body,
    url: params.url,
  });

  let sent = 0;
  const staleIds: string[] = [];

  for (const row of subs) {
    try {
      await webpush.sendNotification(
        row.subscription as unknown as PushSubscription,
        payload
      );
      sent += 1;
    } catch (err) {
      const statusCode =
        typeof err === "object" && err !== null && "statusCode" in err
          ? Number((err as { statusCode: unknown }).statusCode)
          : 0;
      if (statusCode === 404 || statusCode === 410) {
        staleIds.push(row.id);
      }
    }
  }

  if (staleIds.length > 0) {
    await params.adminClient
      .from("push_subscriptions")
      .delete()
      .in("id", staleIds);
  }

  return { sent, removed: staleIds.length };
}

export async function dispatchPendingNotificationPushes(
  adminClient: AdminClient
): Promise<{ processed: number; sent: number; removed: number }> {
  if (!ensureVapid()) {
    return { processed: 0, sent: 0, removed: 0 };
  }

  const { data: pending, error } = await adminClient
    .from("notifications")
    .select("id, user_id, kind, ref_id, message")
    .is("pushed_at", null)
    .order("created_at", { ascending: true })
    .limit(100);

  if (error || !pending || pending.length === 0) {
    return { processed: 0, sent: 0, removed: 0 };
  }

  let totalSent = 0;
  let totalRemoved = 0;
  const processedIds: string[] = [];

  for (const notif of pending) {
    const res = await sendPushToUser({
      adminClient,
      userId: notif.user_id,
      title: "BDM Tracker",
      body: notif.message,
      url: getNotificationUrl(notif.kind, notif.ref_id),
    });
    totalSent += res.sent;
    totalRemoved += res.removed;
    processedIds.push(notif.id);
  }

  if (processedIds.length > 0) {
    await adminClient
      .from("notifications")
      .update({ pushed_at: new Date().toISOString() })
      .in("id", processedIds);
  }

  return {
    processed: processedIds.length,
    sent: totalSent,
    removed: totalRemoved,
  };
}
