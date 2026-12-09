import { describe, expect, it, vi } from "vitest";
import {
  appSettingsSchema,
  createTaskSchema,
  inviteUserSchema,
  loginSchema,
  optionCreateSchema,
  pushSubscriptionSchema,
  setActiveSchema,
  setPasswordSchema,
  setRoleSchema,
} from "@/lib/schemas";
import { getNotificationUrl } from "@/lib/notification-links";

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(() => ({})),
}));

vi.mock("@/lib/push", () => ({
  dispatchPendingNotificationPushes: vi.fn(async () => ({
    processed: 0,
    sent: 0,
    removed: 0,
  })),
}));

import { POST as cronPushPost } from "@/app/api/cron/push/route";

describe("loginSchema", () => {
  it("accepts valid email and password", () => {
    const res = loginSchema.safeParse({
      email: "  user@example.com ",
      password: "super-secret-password",
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.email).toBe("user@example.com");
    }
  });

  it("rejects invalid email or empty password", () => {
    expect(
      loginSchema.safeParse({ email: "bad", password: "123" }).success
    ).toBe(false);
    expect(
      loginSchema.safeParse({ email: "a@b.com", password: "" }).success
    ).toBe(false);
  });
});

describe("Phase 2 admin & auth schemas", () => {
  it("enforces 12+ character passwords and matching confirmation", () => {
    expect(
      setPasswordSchema.safeParse({
        password: "short",
        confirm: "short",
      }).success
    ).toBe(false);
    expect(
      setPasswordSchema.safeParse({
        password: "long-secure-password",
        confirm: "different-password",
      }).success
    ).toBe(false);
    expect(
      setPasswordSchema.safeParse({
        password: "long-secure-password",
        confirm: "long-secure-password",
      }).success
    ).toBe(true);
  });

  it("validates inviteUserSchema for invite and temp_password modes", () => {
    expect(
      inviteUserSchema.safeParse({
        email: "bdm@example.com",
        fullName: "Ravi Kumar",
        role: "user",
        mode: "invite",
      }).success
    ).toBe(true);

    expect(
      inviteUserSchema.safeParse({
        email: "bdm@example.com",
        fullName: "Ravi Kumar",
        role: "user",
        mode: "temp_password",
        tempPassword: "too-short",
      }).success
    ).toBe(false);

    expect(
      inviteUserSchema.safeParse({
        email: "bdm@example.com",
        fullName: "Ravi Kumar",
        role: "admin",
        mode: "temp_password",
        tempPassword: "valid-temp-password-123",
      }).success
    ).toBe(true);
  });

  it("validates role, active, option, and settings schemas", () => {
    const uuid = "550e8400-e29b-41d4-a716-446655440000";
    expect(
      setRoleSchema.safeParse({ userId: uuid, role: "admin" }).success
    ).toBe(true);
    expect(
      setActiveSchema.safeParse({ userId: uuid, isActive: false }).success
    ).toBe(true);
    expect(
      optionCreateSchema.safeParse({
        category: "lead_status",
        label: "Hot",
        color: "#F59E0B",
        behavior: "warm",
      }).success
    ).toBe(true);
    expect(
      optionCreateSchema.safeParse({
        category: "lead_status",
        label: "BadColor",
        color: "red",
      }).success
    ).toBe(false);
    expect(
      appSettingsSchema.safeParse({ coldGapDays: "3", coldMaxAttempts: "3" })
        .success
    ).toBe(true);
    expect(
      appSettingsSchema.safeParse({ coldGapDays: 0, coldMaxAttempts: 20 })
        .success
    ).toBe(false);
  });
});

describe("/api/cron/push", () => {
  it("rejects requests without valid CRON_SECRET", async () => {
    process.env.CRON_SECRET = "expected-test-secret";
    const resNoAuth = await cronPushPost(
      new Request("http://localhost/api/cron/push", { method: "POST" })
    );
    expect(resNoAuth.status).toBe(401);

    const resWrong = await cronPushPost(
      new Request("http://localhost/api/cron/push", {
        method: "POST",
        headers: { Authorization: "Bearer wrong" },
      })
    );
    expect(resWrong.status).toBe(401);

    const resOk = await cronPushPost(
      new Request("http://localhost/api/cron/push", {
        method: "POST",
        headers: { Authorization: "Bearer expected-test-secret" },
      })
    );
    expect(resOk.status).toBe(200);
  });
});

describe("pushSubscriptionSchema & notification deep links", () => {
  it("requires HTTPS push endpoints and keys", () => {
    expect(
      pushSubscriptionSchema.safeParse({
        endpoint: "http://insecure.example/sub",
        keys: { p256dh: "abc", auth: "def" },
      }).success
    ).toBe(false);

    expect(
      pushSubscriptionSchema.safeParse({
        endpoint: "https://fcm.googleapis.com/fcm/send/abc",
        keys: { p256dh: "abc", auth: "def" },
      }).success
    ).toBe(true);
  });

  it("maps notification kinds to expected routes", () => {
    expect(getNotificationUrl("followup_due", null)).toBe("/today");
    expect(getNotificationUrl("overdue", null)).toBe("/leads?tab=overdue");
    expect(getNotificationUrl("task_assigned", "123")).toBe("/tasks?task=123");
  });
});

describe("createTaskSchema", () => {
  const uuid = "550e8400-e29b-41d4-a716-446655440000";

  it("validates task title, priority range, and optional lead", () => {
    expect(
      createTaskSchema.safeParse({
        title: "Follow up on quote",
        description: "Ask for PO",
        assignedTo: uuid,
        dueDate: "2026-12-12",
        priority: "1",
        leadId: null,
      }).success
    ).toBe(true);

    expect(
      createTaskSchema.safeParse({
        title: "",
        assignedTo: uuid,
        dueDate: null,
        priority: 2,
        leadId: null,
      }).success
    ).toBe(false);

    expect(
      createTaskSchema.safeParse({
        title: "Call client",
        assignedTo: uuid,
        dueDate: null,
        priority: 5,
        leadId: null,
      }).success
    ).toBe(false);
  });
});
