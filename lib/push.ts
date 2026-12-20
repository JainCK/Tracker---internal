import "server-only";
import webpush, { type PushSubscription } from "web-push";
import type { createAdminClient } from "@/lib/supabase/admin";
import { getNotificationUrl } from "@/lib/notification-links";

type AdminClient = ReturnType<typeof createAdminClient>;

let vapidConfigured = false;

function ensureVapid(): boolean {
  if (vapidConfigured) return true;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject =
    process.env.VAPID_SUBJECT?.trim() || "mailto:admin@example.com";

  if (!publicKey || !privateKey) {
    return false;
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
  return true;
}

export { getNotificationUrl };

export interface PushSendResult {
  sent: number;
  removed: number;
  failed: number;
  lastError: string | null;
}

export async function sendPushToUser(params: {
  adminClient: AdminClient;
  userId: string;
  title: string;
  body: string;
  url: string;
}): Promise<PushSendResult> {
  if (!ensureVapid()) {
    return {
      sent: 0,
      removed: 0,
      failed: 0,
      lastError: "VAPID keys are not configured",
    };
  }

  const { data: subs, error } = await params.adminClient
    .from("push_subscriptions")
    .select("id, subscription")
    .eq("user_id", params.userId);

  if (error || !subs || subs.length === 0) {
    return { sent: 0, removed: 0, failed: 0, lastError: null };
  }

  const payload = JSON.stringify({
    title: params.title,
    body: params.body,
    url: params.url,
  });

  let sent = 0;
  let failed = 0;
  let lastError: string | null = null;
  const staleIds: string[] = [];

  const results = await Promise.allSettled(
    subs.map((row) =>
      webpush.sendNotification(
        row.subscription as unknown as PushSubscription,
        payload
      )
    )
  );

  results.forEach((result, idx) => {
    const row = subs[idx];
    if (!row) return;
    if (result.status === "fulfilled") {
      sent += 1;
      return;
    }

    const err = result.reason;
    const statusCode =
      typeof err === "object" && err !== null && "statusCode" in err
        ? Number((err as { statusCode: unknown }).statusCode)
        : 0;
    if (statusCode === 404 || statusCode === 410) {
      staleIds.push(row.id);
    } else {
      failed += 1;
      lastError =
        err instanceof Error
          ? `${statusCode ? `HTTP ${statusCode}: ` : ""}${err.message}`
          : `Push delivery failed${statusCode ? ` (HTTP ${statusCode})` : ""}`;
      console.error("[push] Delivery failed:", lastError);
    }
  });

  if (staleIds.length > 0) {
    await params.adminClient
      .from("push_subscriptions")
      .delete()
      .in("id", staleIds);
  }

  return { sent, removed: staleIds.length, failed, lastError };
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

  const settled = await Promise.allSettled(
    pending.map(async (notif) => {
      const res = await sendPushToUser({
        adminClient,
        userId: notif.user_id,
        title: "BDM Tracker",
        body: notif.message,
        url: getNotificationUrl(notif.kind, notif.ref_id),
      });
      return { notifId: notif.id, res };
    })
  );

  for (const entry of settled) {
    if (entry.status !== "fulfilled") continue;
    const { notifId, res } = entry.value;
    totalSent += res.sent;
    totalRemoved += res.removed;
    if (res.sent > 0 || res.failed === 0) {
      processedIds.push(notifId);
    }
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
