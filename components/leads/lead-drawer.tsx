"use client";

import { useEffect, useState } from "react";
import { Trash2, X } from "lucide-react";
import type {
  LeadChannel,
  LeadRow,
  UpdateLeadCellVariables,
} from "@/hooks/useLeads";
import type { OptionRow } from "@/hooks/useOptions";
import type { ProfileSummary } from "@/hooks/useProfiles";
import { leadDetailsSchema } from "@/lib/schemas";
import { getCallReminder, saveLeadCallReminder } from "@/lib/call-reminders";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LeadQuickActions } from "@/components/leads/lead-quick-actions";
import { LeadTimeline } from "@/components/leads/lead-timeline";
import { LeadNotes } from "@/components/leads/lead-notes";
import { cn } from "@/lib/utils";

type DrawerTab = "details" | "timeline" | "notes";

interface LeadDrawerProps {
  lead: LeadRow | null;
  initialTab?: DrawerTab;
  statuses: OptionRow[];
  callStages: OptionRow[];
  whatsappStatuses: OptionRow[];
  industries: OptionRow[];
  profiles: ProfileSummary[];
  onClose: () => void;
  onSave: (vars: UpdateLeadCellVariables) => Promise<void>;
  onDelete?: (lead: LeadRow) => void;
  onLogTouch?: (lead: LeadRow, initialChannel?: LeadChannel) => void;
}

export function LeadDrawer({
  lead,
  initialTab = "details",
  statuses,
  callStages,
  whatsappStatuses,
  industries,
  profiles,
  onClose,
  onSave,
  onDelete,
  onLogTouch,
}: LeadDrawerProps) {
  const [tab, setTab] = useState<DrawerTab>(initialTab);
  const [businessName, setBusinessName] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactRole, setContactRole] = useState("");
  const [phoneE164, setPhoneE164] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [industryId, setIndustryId] = useState("");
  const [industryOther, setIndustryOther] = useState("");
  const [statusId, setStatusId] = useState("");
  const [callStageId, setCallStageId] = useState("");
  const [whatsappStatusId, setWhatsappStatusId] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [nextFollowupDate, setNextFollowupDate] = useState("");
  const [nextFollowupChannel, setNextFollowupChannel] =
    useState<LeadChannel>("call");
  const [reminderTime, setReminderTime] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [saving, setSaving] = useState(false);

  const otherIndustry = industries.find((i) => i.key === "other");

  const leadId = lead?.id ?? null;

  useEffect(() => {
    if (!lead) return;
    setTab(initialTab);
    setBusinessName(lead.business_name ?? "");
    setContactName(lead.contact_name ?? "");
    setContactRole(lead.contact_role ?? "");
    setPhoneE164(lead.phone_e164 ?? "");
    setEmail(lead.email ?? "");
    setCity(lead.city ?? "");
    setIndustryId(lead.industry_id ?? "");
    setIndustryOther(lead.industry_other ?? "");
    setStatusId(lead.status_id ?? "");
    setCallStageId(lead.call_stage_id ?? "");
    setWhatsappStatusId(lead.whatsapp_status_id ?? "");
    setAssignedTo(lead.assigned_to ?? "");
    setNextFollowupDate(lead.next_followup_date ?? "");
    setNextFollowupChannel(lead.next_followup_channel ?? "call");
    const existingReminder = lead.id ? getCallReminder(lead.id) : null;
    setReminderTime(
      existingReminder && existingReminder.dueDate === lead.next_followup_date
        ? existingReminder.dueTime
        : ""
    );
    setError(null);
    setSavedNotice(false);
    // Sync drawer form only when opening a lead/tab so remote Realtime refreshes never overwrite unsaved edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leadId, initialTab]);

  useEffect(() => {
    if (!lead) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lead, onClose]);

  if (!lead) return null;

  const isOtherIndustry = Boolean(
    otherIndustry && industryId === otherIndustry.id
  );

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!lead) return;
    setError(null);
    setSavedNotice(false);

    const parsed = leadDetailsSchema.safeParse({
      businessName,
      contactName,
      contactRole,
      phoneE164,
      email,
      city,
      industryId: industryId || null,
      industryOther: isOtherIndustry ? industryOther : "",
      statusId: statusId || null,
      callStageId: callStageId || null,
      whatsappStatusId: whatsappStatusId || null,
      assignedTo: assignedTo || null,
      nextFollowupDate: nextFollowupDate || null,
      nextFollowupChannel: nextFollowupDate ? nextFollowupChannel : null,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check form fields");
      return;
    }

    setSaving(true);
    try {
      await onSave({
        row: lead,
        patch: {
          business_name: parsed.data.businessName,
          contact_name: parsed.data.contactName,
          contact_role: parsed.data.contactRole || null,
          phone_e164: parsed.data.phoneE164 || null,
          email: parsed.data.email ? parsed.data.email.toLowerCase() : null,
          city: parsed.data.city || null,
          industry_id: parsed.data.industryId,
          industry_other: parsed.data.industryOther || null,
          status_id: parsed.data.statusId,
          call_stage_id: parsed.data.callStageId,
          whatsapp_status_id: parsed.data.whatsappStatusId,
          assigned_to: parsed.data.assignedTo,
          next_followup_date: parsed.data.nextFollowupDate,
          next_followup_channel: parsed.data.nextFollowupChannel,
        },
      });
      if (lead.id) {
        saveLeadCallReminder(lead.id, {
          businessName: parsed.data.businessName,
          contactName: parsed.data.contactName,
          phoneE164: parsed.data.phoneE164 || null,
          dueDate: parsed.data.nextFollowupDate,
          dueTime: reminderTime,
        });
      }
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save changes");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/30 md:items-stretch md:justify-end"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={lead.business_name ?? "Lead details"}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full flex-col rounded-t-2xl bg-white shadow-xl md:h-full md:max-h-none md:max-w-lg md:rounded-none"
      >
        <div className="flex items-start justify-between border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold text-slate-900">
              {lead.business_name}
            </h2>
            <p className="truncate text-sm text-slate-500">
              {lead.contact_name}
              {lead.contact_role ? ` · ${lead.contact_role}` : ""}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close drawer"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {onLogTouch && (
          <div className="border-b border-border bg-slate-50 px-5 py-2.5">
            <LeadQuickActions lead={lead} onLogTouch={onLogTouch} />
          </div>
        )}

        {/* Drawer Tabs */}
        <div className="flex gap-1 border-b border-border px-5 pt-2">
          {(["details", "timeline", "notes"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={cn(
                "border-b-2 px-3 py-2 text-sm font-medium capitalize transition-colors",
                tab === t
                  ? "border-indigo-600 text-indigo-700"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              )}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {tab === "details" && (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
                >
                  {error}
                </div>
              )}
              {savedNotice && (
                <div
                  role="status"
                  className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700"
                >
                  Lead details saved.
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="drawer-business">Business name</Label>
                  <Input
                    id="drawer-business"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="drawer-city">City</Label>
                  <Input
                    id="drawer-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="drawer-contact">Contact name</Label>
                  <Input
                    id="drawer-contact"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="drawer-role">Role</Label>
                  <Input
                    id="drawer-role"
                    value={contactRole}
                    onChange={(e) => setContactRole(e.target.value)}
                    placeholder="Owner / Staff / POC"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="drawer-phone">Phone (default IN)</Label>
                  <Input
                    id="drawer-phone"
                    value={phoneE164}
                    onChange={(e) => setPhoneE164(e.target.value)}
                    placeholder="9876543210 or +919876543210"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="drawer-email">Email</Label>
                  <Input
                    id="drawer-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="drawer-industry">Industry</Label>
                  <select
                    id="drawer-industry"
                    value={industryId}
                    onChange={(e) => setIndustryId(e.target.value)}
                    className="flex h-11 w-full rounded-lg border border-input bg-white px-3 text-base text-slate-900 md:h-10 md:text-sm"
                  >
                    <option value="">—</option>
                    {industries.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.label}
                      </option>
                    ))}
                  </select>
                </div>

                {isOtherIndustry && (
                  <div className="space-y-1">
                    <Label htmlFor="drawer-industry-other">
                      Other industry
                    </Label>
                    <Input
                      id="drawer-industry-other"
                      value={industryOther}
                      onChange={(e) => setIndustryOther(e.target.value)}
                      placeholder="Specify industry…"
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <Label htmlFor="drawer-assigned">Assigned to</Label>
                  <select
                    id="drawer-assigned"
                    value={assignedTo}
                    onChange={(e) => setAssignedTo(e.target.value)}
                    className="flex h-11 w-full rounded-lg border border-input bg-white px-3 text-base text-slate-900 md:h-10 md:text-sm"
                  >
                    <option value="">Unassigned</option>
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.full_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label htmlFor="drawer-status">Status</Label>
                  <select
                    id="drawer-status"
                    value={statusId}
                    onChange={(e) => setStatusId(e.target.value)}
                    className="flex h-11 w-full rounded-lg border border-input bg-white px-2.5 text-base text-slate-900 md:h-10 md:text-sm"
                  >
                    {statuses.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="drawer-call">Call stage</Label>
                  <select
                    id="drawer-call"
                    value={callStageId}
                    onChange={(e) => setCallStageId(e.target.value)}
                    className="flex h-11 w-full rounded-lg border border-input bg-white px-2.5 text-base text-slate-900 md:h-10 md:text-sm"
                  >
                    <option value="">—</option>
                    {callStages.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="drawer-wa">WhatsApp</Label>
                  <select
                    id="drawer-wa"
                    value={whatsappStatusId}
                    onChange={(e) => setWhatsappStatusId(e.target.value)}
                    className="flex h-11 w-full rounded-lg border border-input bg-white px-2.5 text-base text-slate-900 md:h-10 md:text-sm"
                  >
                    <option value="">—</option>
                    {whatsappStatuses.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label htmlFor="drawer-fu-date">Next follow-up</Label>
                  <Input
                    id="drawer-fu-date"
                    type="date"
                    value={nextFollowupDate}
                    onChange={(e) => setNextFollowupDate(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="drawer-fu-channel">Follow-up channel</Label>
                  <select
                    id="drawer-fu-channel"
                    value={nextFollowupChannel}
                    onChange={(e) =>
                      setNextFollowupChannel(e.target.value as LeadChannel)
                    }
                    className="flex h-11 w-full rounded-lg border border-input bg-white px-3 text-base text-slate-900 md:h-10 md:text-sm"
                  >
                    <option value="call">Call</option>
                    <option value="whatsapp">WhatsApp</option>
                    <option value="email">Email</option>
                    <option value="meeting">Meeting</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="drawer-fu-time">Reminder time (IST)</Label>
                  <div className="flex items-center gap-1">
                    <Input
                      id="drawer-fu-time"
                      type="time"
                      disabled={!nextFollowupDate}
                      value={nextFollowupDate ? reminderTime : ""}
                      onChange={(e) => setReminderTime(e.target.value)}
                    />
                    {reminderTime && nextFollowupDate && (
                      <button
                        type="button"
                        aria-label="Clear reminder time"
                        onClick={() => setReminderTime("")}
                        className="rounded p-2 text-xs text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                {onDelete ? (
                  <Button
                    type="button"
                    variant="ghost"
                    className="text-red-600 hover:bg-red-50 hover:text-red-700"
                    onClick={() => onDelete(lead)}
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Delete lead</span>
                  </Button>
                ) : (
                  <span />
                )}
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={onClose}>
                    Close
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving ? "Saving…" : "Save details"}
                  </Button>
                </div>
              </div>
            </form>
          )}

          {tab === "timeline" && lead.id && <LeadTimeline leadId={lead.id} />}

          {tab === "notes" && lead.id && <LeadNotes leadId={lead.id} />}
        </div>
      </aside>
    </div>
  );
}
