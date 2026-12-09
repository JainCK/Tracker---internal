"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface AdminUserRow {
  id: string;
  fullName: string;
  email: string;
  role: "admin" | "user";
  isActive: boolean;
  createdAt: string;
  lastSignInAt: string | null;
}

async function fetchAdminUsers(): Promise<AdminUserRow[]> {
  const res = await fetch("/api/admin/users");
  const json = (await res.json()) as { users?: AdminUserRow[]; error?: string };
  if (!res.ok) throw new Error(json.error ?? "Failed to load users");
  return json.users ?? [];
}

async function postJson(url: string, body: unknown): Promise<void> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as { error?: string };
  if (!res.ok) throw new Error(json.error ?? "Request failed");
}

export function UsersManager({ currentUserId }: { currentUserId: string }) {
  const queryClient = useQueryClient();
  const [showInvite, setShowInvite] = useState(false);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<"user" | "admin">("user");
  const [mode, setMode] = useState<"invite" | "temp_password">("invite");
  const [tempPassword, setTempPassword] = useState("");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const {
    data: users = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ["admin", "users"],
    queryFn: fetchAdminUsers,
  });

  const inviteMutation = useMutation({
    mutationFn: () =>
      postJson("/api/admin/invite-user", {
        email,
        fullName,
        role,
        mode,
        tempPassword: mode === "temp_password" ? tempPassword : undefined,
      }),
    onSuccess: () => {
      setFeedback({
        type: "success",
        text:
          mode === "invite"
            ? `Invite email sent to ${email}.`
            : `Account created for ${email}.`,
      });
      setEmail("");
      setFullName("");
      setRole("user");
      setTempPassword("");
      setShowInvite(false);
      void queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
    },
    onError: (err: Error) => {
      setFeedback({ type: "error", text: err.message });
    },
  });

  const roleMutation = useMutation({
    mutationFn: (vars: { userId: string; role: "admin" | "user" }) =>
      postJson("/api/admin/set-role", vars),
    onSuccess: () => {
      setFeedback({ type: "success", text: "User role updated." });
      void queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
    },
    onError: (err: Error) => {
      setFeedback({ type: "error", text: err.message });
    },
  });

  const activeMutation = useMutation({
    mutationFn: (vars: { userId: string; isActive: boolean }) =>
      postJson("/api/admin/set-active", vars),
    onSuccess: () => {
      setFeedback({ type: "success", text: "User status updated." });
      void queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
    },
    onError: (err: Error) => {
      setFeedback({ type: "error", text: err.message });
    },
  });

  function handleInviteSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFeedback(null);
    inviteMutation.mutate();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Users</h2>
          <p className="text-sm text-slate-500">
            Invite team members, manage roles, or deactivate access.
          </p>
        </div>
        <Button
          type="button"
          className="min-h-[44px] w-full sm:w-auto"
          onClick={() => {
            setFeedback(null);
            setShowInvite((s) => !s);
          }}
        >
          <UserPlus className="h-4 w-4" />
          <span>{showInvite ? "Close form" : "Invite user"}</span>
        </Button>
      </div>

      {feedback && (
        <div
          role="status"
          className={
            feedback.type === "error"
              ? "rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              : "rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700"
          }
        >
          {feedback.text}
        </div>
      )}

      {showInvite && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Add team member</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleInviteSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="invite-name">Full name</Label>
                  <Input
                    id="invite-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ravi Kumar"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="invite-email">Email</Label>
                  <Input
                    id="invite-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ravi@company.com"
                    required
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="invite-role">Role</Label>
                  <select
                    id="invite-role"
                    value={role}
                    onChange={(e) =>
                      setRole(e.target.value as "user" | "admin")
                    }
                    className="flex h-11 w-full rounded-lg border border-input bg-white px-3 text-base text-slate-900 md:h-10 md:text-sm"
                  >
                    <option value="user">User (BDM)</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="invite-mode">Onboarding method</Label>
                  <select
                    id="invite-mode"
                    value={mode}
                    onChange={(e) =>
                      setMode(e.target.value as "invite" | "temp_password")
                    }
                    className="flex h-11 w-full rounded-lg border border-input bg-white px-3 text-base text-slate-900 md:h-10 md:text-sm"
                  >
                    <option value="invite">Send invite email</option>
                    <option value="temp_password">
                      Set temporary password
                    </option>
                  </select>
                </div>
              </div>

              {mode === "temp_password" && (
                <div className="space-y-1.5">
                  <Label htmlFor="invite-temp-password">
                    Temporary password (min 12 chars)
                  </Label>
                  <Input
                    id="invite-temp-password"
                    type="password"
                    value={tempPassword}
                    onChange={(e) => setTempPassword(e.target.value)}
                    placeholder="At least 12 characters"
                    required
                  />
                </div>
              )}

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-[44px]"
                  onClick={() => setShowInvite(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="min-h-[44px]"
                  disabled={inviteMutation.isPending}
                >
                  {inviteMutation.isPending
                    ? "Saving…"
                    : mode === "invite"
                      ? "Send invite"
                      : "Create user"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="rounded-lg border border-border bg-white p-6 text-sm text-slate-500">
          Loading users…
        </div>
      ) : error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error.message}
        </div>
      ) : (
        <>
          {/* Mobile cards (< 768px) */}
          <div className="space-y-3 md:hidden">
            {users.map((u) => {
              const isSelf = u.id === currentUserId;
              return (
                <Card key={u.id}>
                  <CardContent className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-medium text-slate-900">
                          {u.fullName}{" "}
                          {isSelf && (
                            <span className="text-xs text-slate-400">
                              (You)
                            </span>
                          )}
                        </p>
                        <p className="text-sm text-slate-500">{u.email}</p>
                      </div>
                      <span
                        className={
                          u.isActive
                            ? "rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700"
                            : "rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500"
                        }
                      >
                        {u.isActive ? "Active" : "Inactive"}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <select
                        aria-label={`Role for ${u.fullName}`}
                        value={u.role}
                        disabled={isSelf || roleMutation.isPending}
                        onChange={(e) =>
                          roleMutation.mutate({
                            userId: u.id,
                            role: e.target.value as "admin" | "user",
                          })
                        }
                        className="h-11 rounded-lg border border-input bg-white px-3 text-base text-slate-900 disabled:opacity-50"
                      >
                        <option value="user">User</option>
                        <option value="admin">Admin</option>
                      </select>

                      <Button
                        type="button"
                        variant={u.isActive ? "outline" : "default"}
                        className="min-h-[44px]"
                        disabled={isSelf || activeMutation.isPending}
                        onClick={() =>
                          activeMutation.mutate({
                            userId: u.id,
                            isActive: !u.isActive,
                          })
                        }
                      >
                        {u.isActive ? "Deactivate" : "Activate"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Desktop table (>= 768px) */}
          <div className="hidden overflow-hidden rounded-lg border border-border bg-white md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-slate-50 text-xs font-medium uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {users.map((u) => {
                  const isSelf = u.id === currentUserId;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {u.fullName}
                        {isSelf && (
                          <span className="ml-1.5 text-xs text-slate-400">
                            (You)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{u.email}</td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Role for ${u.fullName}`}
                          value={u.role}
                          disabled={isSelf || roleMutation.isPending}
                          onChange={(e) =>
                            roleMutation.mutate({
                              userId: u.id,
                              role: e.target.value as "admin" | "user",
                            })
                          }
                          className="h-9 rounded-md border border-input bg-white px-2 text-sm text-slate-900 disabled:opacity-50"
                        >
                          <option value="user">User</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={
                            u.isActive
                              ? "rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700"
                              : "rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500"
                          }
                        >
                          {u.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant={u.isActive ? "outline" : "default"}
                          disabled={isSelf || activeMutation.isPending}
                          onClick={() =>
                            activeMutation.mutate({
                              userId: u.id,
                              isActive: !u.isActive,
                            })
                          }
                        >
                          {u.isActive ? "Deactivate" : "Activate"}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
