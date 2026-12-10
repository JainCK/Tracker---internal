"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import {
  useUpdateLeadCell,
  type LeadChannel,
  type LeadRow,
} from "@/hooks/useLeads";
import type { OptionRow } from "@/hooks/useOptions";
import { useAppSettings } from "@/hooks/useAppSettings";
import {
  useLogTouchpoint,
  type LogTouchpointResult,
} from "@/hooks/useTouchpoint";
import { addDaysIst, formatFollowupDate, todayIst } from "@/lib/dates";
import { saveLeadCallReminder } from "@/lib/call-reminders";
import { logTouchpointSchema } from "@/lib/schemas";
import {
  CHANNEL_OUTCOMES,
  CHANNELS,
  OUTCOME_LABELS,
  type TouchpointOutcome,
} from "@/lib/touchpoints";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/status-badge";
import { cn } from "@/lib/utils";

interface LogTouchpointDialogProps {
  lead: LeadRow | null;
  initialChannel?: LeadChannel;
  statuses: OptionRow[];
  onClose: () => void;
}

export function LogTouchpointDialog({
  lead,
  initialChannel,
  statuses,
  onClose,
}: LogTouchpointDialogProps) {
  const { data: settings } = useAppSettings();
  const coldGapDays = settings?.coldGapDays ?? 3;
  const coldMaxAttempts = settings?.coldMaxAttempts ?? 3;

  const logTouchpoint = useLogTouchpoint();
  const updateLead = useUpdateLeadCell();

  const currentStatus = statuses.find((s) => s.id === lead?.status_id);
  const isColdLead = (currentStatus?.behavior ?? "cold") === "cold";

  const [channel, setChannel] = useState<LeadChannel>("call");
  const [outcome, setOutcome] = useState<TouchpointOutcome>("connected");
  const [note, setNote] = useState("");
  const [nextDate, setNextDate] = useState("");
  const [nextChannel, setNextChannel] = useState<LeadChannel>("call");
  const [reminderTime, setReminderTime] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [postResult, setPostResult] = useState<LogTouchpointResult | null>(
    null
  );

  useEffect(() => {
    if (!lead) return;
    const startChannel = initialChannel ?? lead.next_followup_channel ?? "call";
    const allowed = CHANNEL_OUTCOMES[startChannel];
    setChannel(startChannel);
    setOutcome(allowed[0] ?? "connected");
    setNote("");
    setNextChannel(startChannel);
    setNextDate(isColdLead ? addDaysIst(coldGapDays) : "");
    setReminderTime("");
    setError(null);
    setPostResult(null);
  }, [lead, initialChannel, isColdLead, coldGapDays]);

  useEffect(() => {
    if (!lead) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lead, onClose]);

  if (!lead) return null;

  const validOutcomes = CHANNEL_OUTCOMES[channel];
  const isFailedColdOutcome =
    isColdLead &&
    (outcome === "no_answer" ||
      outcome === "no_response" ||
      outcome === "busy");
  const willHitColdMax =
    isFailedColdOutcome && (lead.cold_attempts ?? 0) + 1 >= coldMaxAttempts;

  function handleChannelSelect(nextCh: LeadChannel) {
    setChannel(nextCh);
    setNextChannel(nextCh);
    const allowed = CHANNEL_OUTCOMES[nextCh];
    if (!allowed.includes(outcome)) {
      setOutcome(allowed[0] ?? "connected");
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!lead?.id) return;
    setError(null);

    const parsed = logTouchpointSchema.safeParse({
      leadId: lead.id,
      channel,
      outcome,
      note,
      nextDate: willHitColdMax ? null : nextDate || null,
      nextChannel: willHitColdMax || !nextDate ? null : nextChannel,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check touchpoint inputs");
      return;
    }

    try {
      const res = await logTouchpoint.mutateAsync(parsed.data);
      const scheduledDate = willHitColdMax
        ? null
        : (parsed.data.nextDate ?? (res.next_followup_date || null));
      saveLeadCallReminder(lead.id, {
        businessName: lead.business_name ?? "Lead",
        contactName: lead.contact_name ?? "Contact",
        phoneE164: lead.phone_e164 ?? null,
        dueDate: scheduledDate,
        dueTime: reminderTime,
      });
      if (res.suggest_close || res.prompt_status) {
        setPostResult(res);
      } else {
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to log touchpoint");
    }
  }

  async function handleStatusPromptSelect(statusId: string) {
    if (!lead) return;
    setError(null);
    try {
      await updateLead.mutateAsync({
        row: lead,
        patch: { status_id: statusId },
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update lead status"
      );
    }
  }

  const inactiveOpt = statuses.find((s) => s.key === "inactive");
  const lostOpt = statuses.find((s) => s.key === "lost");
  const warmAndClosedOpts = statuses.filter(
    (s) => s.behavior === "warm" || s.behavior === "closed"
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Log touchpoint"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-lg flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-xl"
      >
        <div className="flex items-start justify-between border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-slate-900">
              Log touchpoint
            </h2>
            <p className="truncate text-sm text-slate-500">
              {lead.business_name} · {lead.contact_name}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {error && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {postResult ? (
            postResult.suggest_close ? (
              <div className="space-y-4">
                <div className="flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  <div>
                    <p className="font-semibold">
                      {postResult.cold_attempts}/{coldMaxAttempts} cold attempts
                      reached
                    </p>
                    <p className="mt-1 text-amber-900">
                      No further follow-up was scheduled. Mark this lead as{" "}
                      <strong>Inactive</strong> or <strong>Lost</strong>?
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  {inactiveOpt && (
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-[44px] flex-1"
                      disabled={updateLead.isPending}
                      onClick={() =>
                        void handleStatusPromptSelect(inactiveOpt.id)
                      }
                    >
                      Mark {inactiveOpt.label}
                    </Button>
                  )}
                  {lostOpt && (
                    <Button
                      type="button"
                      variant="destructive"
                      className="min-h-[44px] flex-1"
                      disabled={updateLead.isPending}
                      onClick={() => void handleStatusPromptSelect(lostOpt.id)}
                    >
                      Mark {lostOpt.label}
                    </Button>
                  )}
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-[44px] w-full"
                  onClick={onClose}
                >
                  Keep current status
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  <div>
                    <p className="font-semibold">Contact responded</p>
                    <p className="mt-1">
                      Cold attempts reset to 0. Update lead status?
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {warmAndClosedOpts.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={updateLead.isPending}
                      onClick={() => void handleStatusPromptSelect(opt.id)}
                      className="min-h-[44px] rounded-lg border border-border bg-white px-3 py-2 hover:bg-slate-50 md:min-h-[36px]"
                    >
                      <StatusBadge label={opt.label} color={opt.color} />
                    </button>
                  ))}
                </div>

                <Button
                  type="button"
                  variant="outline"
                  className="min-h-[44px] w-full"
                  onClick={onClose}
                >
                  Keep current status
                </Button>
              </div>
            )
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Channel chips */}
              <div className="space-y-1.5">
                <Label>Channel</Label>
                <div className="grid grid-cols-4 gap-2">
                  {CHANNELS.map((ch) => (
                    <button
                      key={ch.value}
                      type="button"
                      onClick={() => handleChannelSelect(ch.value)}
                      className={cn(
                        "min-h-[44px] rounded-lg border px-2 text-sm font-medium transition-colors md:min-h-[38px]",
                        channel === ch.value
                          ? "border-indigo-600 bg-indigo-600 text-white"
                          : "border-border bg-white text-slate-700 hover:bg-slate-50"
                      )}
                    >
                      {ch.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Outcome chips */}
              <div className="space-y-1.5">
                <Label>Outcome</Label>
                <div className="flex flex-wrap gap-2">
                  {validOutcomes.map((out) => (
                    <button
                      key={out}
                      type="button"
                      onClick={() => setOutcome(out)}
                      className={cn(
                        "min-h-[44px] rounded-lg border px-3 text-sm font-medium transition-colors md:min-h-[36px]",
                        outcome === out
                          ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                          : "border-border bg-white text-slate-700 hover:bg-slate-50"
                      )}
                    >
                      {OUTCOME_LABELS[out]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Note */}
              <div className="space-y-1.5">
                <Label htmlFor="tp-note">Note (optional)</Label>
                <textarea
                  id="tp-note"
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Quick context from this touchpoint…"
                  className="w-full rounded-lg border border-input bg-white px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm"
                />
              </div>

              {/* Next Follow-up */}
              <div className="space-y-2 rounded-lg border border-border bg-slate-50 p-3">
                <div className="flex items-center justify-between">
                  <Label htmlFor="tp-next-date">Next follow-up</Label>
                  {isColdLead && !willHitColdMax && (
                    <span className="text-xs text-slate-500">
                      Cold default: +{coldGapDays}d (
                      {formatFollowupDate(addDaysIst(coldGapDays))})
                    </span>
                  )}
                </div>

                {willHitColdMax ? (
                  <p className="text-xs text-amber-800">
                    Attempt {(lead.cold_attempts ?? 0) + 1}/{coldMaxAttempts}:
                    no follow-up will be auto-scheduled; you will be prompted to
                    close this lead.
                  </p>
                ) : (
                  <>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: "Today", days: 0 },
                        { label: "+1d", days: 1 },
                        { label: `+${coldGapDays}d`, days: coldGapDays },
                        { label: "+1w", days: 7 },
                      ].map((preset) => {
                        const target =
                          preset.days === 0
                            ? todayIst()
                            : addDaysIst(preset.days);
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => setNextDate(target)}
                            className={cn(
                              "min-h-[44px] rounded-md border px-3 text-xs font-medium md:min-h-[36px]",
                              nextDate === target
                                ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                                : "border-border bg-white text-slate-700 hover:bg-slate-100"
                            )}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => setNextDate("")}
                        className={cn(
                          "min-h-[44px] rounded-md border px-3 text-xs font-medium md:min-h-[36px]",
                          nextDate === ""
                            ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                            : "border-border bg-white text-slate-700 hover:bg-slate-100"
                        )}
                      >
                        None
                      </button>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-3">
                      <Input
                        id="tp-next-date"
                        type="date"
                        value={nextDate}
                        onChange={(e) => setNextDate(e.target.value)}
                      />
                      <select
                        aria-label="Next follow-up channel"
                        value={nextChannel}
                        onChange={(e) =>
                          setNextChannel(e.target.value as LeadChannel)
                        }
                        className="flex h-11 w-full rounded-lg border border-input bg-white px-3 text-base text-slate-900 md:h-10 md:text-sm"
                      >
                        {CHANNELS.map((ch) => (
                          <option key={ch.value} value={ch.value}>
                            {ch.label}
                          </option>
                        ))}
                      </select>
                      <Input
                        id="tp-reminder-time"
                        type="time"
                        aria-label="Call reminder time (IST)"
                        title="Optional in-app call reminder time (IST)"
                        disabled={!nextDate}
                        value={nextDate ? reminderTime : ""}
                        onChange={(e) => setReminderTime(e.target.value)}
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-[44px] md:min-h-[40px]"
                  onClick={onClose}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="min-h-[44px] md:min-h-[40px]"
                  disabled={logTouchpoint.isPending}
                >
                  {logTouchpoint.isPending ? "Saving…" : "Save touchpoint"}
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
