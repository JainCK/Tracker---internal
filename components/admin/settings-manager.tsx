"use client";

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { APP_SETTINGS_QUERY_KEY, useAppSettings } from "@/hooks/useAppSettings";
import { appSettingsSchema } from "@/lib/schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function SettingsManager() {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useAppSettings();

  const [coldGapDays, setColdGapDays] = useState("3");
  const [coldMaxAttempts, setColdMaxAttempts] = useState("3");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (data) {
      setColdGapDays(String(data.coldGapDays));
      setColdMaxAttempts(String(data.coldMaxAttempts));
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const parsed = appSettingsSchema.safeParse({
        coldGapDays,
        coldMaxAttempts,
      });
      if (!parsed.success) {
        throw new Error(parsed.error.issues[0]?.message ?? "Invalid settings");
      }

      const supabase = createClient();
      const { error: upsertErr } = await supabase.from("app_settings").upsert(
        [
          { key: "cold_gap_days", value: parsed.data.coldGapDays },
          { key: "cold_max_attempts", value: parsed.data.coldMaxAttempts },
        ],
        { onConflict: "key" }
      );
      if (upsertErr) throw new Error(upsertErr.message);
    },
    onSuccess: () => {
      setFeedback({ type: "success", text: "Settings saved." });
      void queryClient.invalidateQueries({ queryKey: APP_SETTINGS_QUERY_KEY });
    },
    onError: (err: Error) => {
      setFeedback({ type: "error", text: err.message });
    },
  });

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFeedback(null);
    saveMutation.mutate();
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Settings</h2>
        <p className="text-sm text-slate-500">
          Configure automatic follow-up rules for cold leads.
        </p>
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

      {isLoading ? (
        <div className="rounded-lg border border-border bg-white p-6 text-sm text-slate-500">
          Loading settings…
        </div>
      ) : error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error.message}
        </div>
      ) : (
        <Card className="max-w-lg">
          <CardHeader>
            <CardTitle className="text-base">Cold follow-up rules</CardTitle>
            <CardDescription>
              Used when logging a failed touchpoint on a cold lead.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="cold-gap-days">
                  Days between cold attempts
                </Label>
                <Input
                  id="cold-gap-days"
                  type="number"
                  min={1}
                  max={30}
                  value={coldGapDays}
                  onChange={(e) => setColdGapDays(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cold-max-attempts">Max cold attempts</Label>
                <Input
                  id="cold-max-attempts"
                  type="number"
                  min={1}
                  max={10}
                  value={coldMaxAttempts}
                  onChange={(e) => setColdMaxAttempts(e.target.value)}
                  required
                />
              </div>

              <Button
                type="submit"
                className="min-h-[44px] w-full sm:w-auto"
                disabled={saveMutation.isPending}
              >
                {saveMutation.isPending ? "Saving…" : "Save settings"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
