"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Building2, UserCheck, X } from "lucide-react";
import {
  searchBusinesses,
  searchContacts,
  useCreateLead,
  useDuplicateCheck,
  type BusinessOption,
  type ContactOption,
  type LeadChannel,
} from "@/hooks/useLeads";
import type { OptionRow } from "@/hooks/useOptions";
import type { ProfileSummary } from "@/hooks/useProfiles";
import { addLeadSchema } from "@/lib/schemas";
import { todayIst } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface AddLeadDialogProps {
  open: boolean;
  statuses: OptionRow[];
  industries: OptionRow[];
  profiles: ProfileSummary[];
  onClose: () => void;
  onCreated: (leadId: string) => void;
  onOpenExisting: (leadId: string) => void;
}

export function AddLeadDialog({
  open,
  statuses,
  industries,
  profiles,
  onClose,
  onCreated,
  onOpenExisting,
}: AddLeadDialogProps) {
  const createLead = useCreateLead();

  const defaultStatusId =
    statuses.find((s) => s.key === "new")?.id ?? statuses[0]?.id ?? "";
  const otherIndustry = industries.find((i) => i.key === "other");

  const [selectedBusiness, setSelectedBusiness] =
    useState<BusinessOption | null>(null);
  const [businessName, setBusinessName] = useState("");
  const [city, setCity] = useState("");
  const [website, setWebsite] = useState("");
  const [industryId, setIndustryId] = useState("");
  const [industryOther, setIndustryOther] = useState("");
  const [bizSuggestions, setBizSuggestions] = useState<BusinessOption[]>([]);

  const [selectedContact, setSelectedContact] = useState<ContactOption | null>(
    null
  );
  const [contactName, setContactName] = useState("");
  const [contactRole, setContactRole] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [contactSuggestions, setContactSuggestions] = useState<ContactOption[]>(
    []
  );

  const [statusId, setStatusId] = useState(defaultStatusId);
  const [assignedTo, setAssignedTo] = useState("");
  const [nextFollowupDate, setNextFollowupDate] = useState(todayIst());
  const [nextFollowupChannel, setNextFollowupChannel] =
    useState<LeadChannel>("call");

  const [debouncedDupInputs, setDebouncedDupInputs] = useState({
    phone: "",
    email: "",
    business: "",
  });
  const [duplicateAcknowledged, setDuplicateAcknowledged] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Reset form when opened
  useEffect(() => {
    if (!open) return;
    setSelectedBusiness(null);
    setBusinessName("");
    setCity("");
    setWebsite("");
    setIndustryId("");
    setIndustryOther("");
    setBizSuggestions([]);
    setSelectedContact(null);
    setContactName("");
    setContactRole("");
    setPhone("");
    setEmail("");
    setContactSuggestions([]);
    setStatusId(defaultStatusId);
    setAssignedTo("");
    setNextFollowupDate(todayIst());
    setNextFollowupChannel("call");
    setDebouncedDupInputs({ phone: "", email: "", business: "" });
    setDuplicateAcknowledged(false);
    setFormError(null);
  }, [open, defaultStatusId]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Debounce duplicate check inputs
  useEffect(() => {
    if (!open) return;
    setDuplicateAcknowledged(false);
    const timer = setTimeout(() => {
      setDebouncedDupInputs({
        phone: selectedContact ? "" : phone,
        email: selectedContact ? "" : email,
        business: selectedBusiness ? "" : businessName,
      });
    }, 350);
    return () => clearTimeout(timer);
  }, [open, phone, email, businessName, selectedContact, selectedBusiness]);

  // Business suggestions
  useEffect(() => {
    if (!open || selectedBusiness || businessName.trim().length < 2) {
      setBizSuggestions([]);
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      void searchBusinesses(businessName)
        .then((res) => {
          if (active) setBizSuggestions(res);
        })
        .catch(() => {});
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, businessName, selectedBusiness]);

  // Contact suggestions
  useEffect(() => {
    const query =
      phone.trim().length >= 4
        ? phone
        : email.trim().length >= 3
          ? email
          : contactName.trim();
    if (!open || selectedContact || query.trim().length < 2) {
      setContactSuggestions([]);
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      void searchContacts(query)
        .then((res) => {
          if (active) setContactSuggestions(res);
        })
        .catch(() => {});
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, contactName, phone, email, selectedContact]);

  const { data: duplicates = [] } = useDuplicateCheck({
    phone: debouncedDupInputs.phone,
    email: debouncedDupInputs.email,
    business: debouncedDupInputs.business,
    enabled: open,
  });

  if (!open) return null;

  const isOtherIndustry = Boolean(
    otherIndustry && industryId === otherIndustry.id
  );
  const showDupWarning = duplicates.length > 0 && !duplicateAcknowledged;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    const parsed = addLeadSchema.safeParse({
      businessId: selectedBusiness?.id ?? null,
      businessName: selectedBusiness ? selectedBusiness.name : businessName,
      city,
      website,
      industryId: industryId || null,
      industryOther: isOtherIndustry ? industryOther : "",
      contactId: selectedContact?.id ?? null,
      contactName: selectedContact ? selectedContact.full_name : contactName,
      contactRole,
      phone: selectedContact ? "" : phone,
      email: selectedContact ? "" : email,
      statusId: statusId || null,
      assignedTo: assignedTo || null,
      nextFollowupDate: nextFollowupDate || null,
      nextFollowupChannel: nextFollowupDate ? nextFollowupChannel : null,
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Check form fields");
      return;
    }

    if (showDupWarning) {
      setFormError(
        'Possible duplicate found above. Click "Open existing" or "Add anyway" first.'
      );
      return;
    }

    try {
      const leadId = await createLead.mutateAsync(parsed.data);
      onCreated(leadId);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to create lead"
      );
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Add lead"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-xl flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-xl"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="text-lg font-semibold text-slate-900">Add lead</h2>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-5 overflow-y-auto p-5"
          noValidate
        >
          {formError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {formError}
            </div>
          )}

          {/* Live duplicate warning */}
          {showDupWarning && (
            <div
              role="status"
              className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950"
            >
              <div className="flex items-center gap-2 font-medium">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>Possible duplicate lead found</span>
              </div>
              <div className="space-y-1.5">
                {duplicates.map((d) => (
                  <div
                    key={d.lead_id}
                    className="flex items-center justify-between gap-2 rounded-md bg-white/80 px-2.5 py-1.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">
                        {d.business_name} · {d.contact_name}
                      </p>
                      <p className="text-xs text-slate-500">
                        Matched on {d.reason}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onOpenExisting(d.lead_id)}
                    >
                      Open existing
                    </Button>
                  </div>
                ))}
              </div>
              <div className="flex justify-end">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setDuplicateAcknowledged(true)}
                >
                  Add anyway
                </Button>
              </div>
            </div>
          )}

          {/* Business Section */}
          <fieldset className="space-y-3">
            <legend className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Business
            </legend>

            {selectedBusiness ? (
              <div className="flex items-center justify-between rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-indigo-600" />
                  <span className="font-medium text-slate-900">
                    {selectedBusiness.name}
                  </span>
                  {selectedBusiness.city && (
                    <span className="text-slate-500">
                      ({selectedBusiness.city})
                    </span>
                  )}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setSelectedBusiness(null)}
                >
                  Change
                </Button>
              </div>
            ) : (
              <>
                <div className="space-y-1">
                  <Label htmlFor="add-biz-name">Business name *</Label>
                  <Input
                    id="add-biz-name"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="Acme Industries Pvt Ltd"
                    required
                  />
                  {bizSuggestions.length > 0 && (
                    <div className="rounded-lg border border-border bg-slate-50 p-1.5">
                      <p className="px-2 py-0.5 text-xs text-slate-500">
                        Existing businesses (click to link):
                      </p>
                      {bizSuggestions.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => {
                            setSelectedBusiness(b);
                            setBizSuggestions([]);
                          }}
                          className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-sm hover:bg-white"
                        >
                          <span className="font-medium text-slate-900">
                            {b.name}
                          </span>
                          {b.city && (
                            <span className="text-xs text-slate-500">
                              {b.city}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="add-biz-city">City</Label>
                    <Input
                      id="add-biz-city"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Mumbai"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="add-biz-website">Website</Label>
                    <Input
                      id="add-biz-website"
                      type="url"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      placeholder="https://acme.in"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="add-biz-industry">Industry</Label>
                    <select
                      id="add-biz-industry"
                      value={industryId}
                      onChange={(e) => setIndustryId(e.target.value)}
                      className="flex h-11 w-full rounded-lg border border-input bg-white px-3 text-base text-slate-900 md:h-10 md:text-sm"
                    >
                      <option value="">Select industry…</option>
                      {industries.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  {isOtherIndustry && (
                    <div className="space-y-1">
                      <Label htmlFor="add-biz-industry-other">
                        Other industry
                      </Label>
                      <Input
                        id="add-biz-industry-other"
                        value={industryOther}
                        onChange={(e) => setIndustryOther(e.target.value)}
                        placeholder="Specify…"
                      />
                    </div>
                  )}
                </div>
              </>
            )}
          </fieldset>

          {/* Contact Section */}
          <fieldset className="space-y-3">
            <legend className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Contact
            </legend>

            {selectedContact ? (
              <div className="flex items-center justify-between rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm">
                <div className="flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-indigo-600" />
                  <span className="font-medium text-slate-900">
                    {selectedContact.full_name}
                  </span>
                  {selectedContact.phone_e164 && (
                    <span className="text-slate-500">
                      · {selectedContact.phone_e164}
                    </span>
                  )}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setSelectedContact(null)}
                >
                  Change
                </Button>
              </div>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="add-contact-name">Contact name *</Label>
                    <Input
                      id="add-contact-name"
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Ravi Kumar"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="add-contact-role">Role</Label>
                    <Input
                      id="add-contact-role"
                      value={contactRole}
                      onChange={(e) => setContactRole(e.target.value)}
                      placeholder="Owner / Staff / POC"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="add-contact-phone">
                      Phone (default IN)
                    </Label>
                    <Input
                      id="add-contact-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="9876543210 or +919876543210"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="add-contact-email">Email</Label>
                    <Input
                      id="add-contact-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="ravi@acme.in"
                    />
                  </div>
                </div>

                {contactSuggestions.length > 0 && (
                  <div className="rounded-lg border border-border bg-slate-50 p-1.5">
                    <p className="px-2 py-0.5 text-xs text-slate-500">
                      Existing contacts (click to link to this business):
                    </p>
                    {contactSuggestions.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setSelectedContact(c);
                          setContactSuggestions([]);
                        }}
                        className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-sm hover:bg-white"
                      >
                        <span className="font-medium text-slate-900">
                          {c.full_name}
                        </span>
                        <span className="text-xs text-slate-500">
                          {c.phone_e164 || c.email || ""}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}

            {selectedContact && (
              <div className="space-y-1">
                <Label htmlFor="add-contact-role-linked">
                  Role at this business
                </Label>
                <Input
                  id="add-contact-role-linked"
                  value={contactRole}
                  onChange={(e) => setContactRole(e.target.value)}
                  placeholder="Owner / Staff / POC"
                />
              </div>
            )}
          </fieldset>

          {/* Lead Tracking */}
          <fieldset className="space-y-3">
            <legend className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Tracking
            </legend>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="add-status">Status</Label>
                <select
                  id="add-status"
                  value={statusId}
                  onChange={(e) => setStatusId(e.target.value)}
                  className="flex h-11 w-full rounded-lg border border-input bg-white px-3 text-base text-slate-900 md:h-10 md:text-sm"
                >
                  {statuses.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="add-assigned">Assigned to</Label>
                <select
                  id="add-assigned"
                  value={assignedTo}
                  onChange={(e) => setAssignedTo(e.target.value)}
                  className="flex h-11 w-full rounded-lg border border-input bg-white px-3 text-base text-slate-900 md:h-10 md:text-sm"
                >
                  <option value="">Assign to me</option>
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="add-fu-date">First follow-up date</Label>
                <Input
                  id="add-fu-date"
                  type="date"
                  value={nextFollowupDate}
                  onChange={(e) => setNextFollowupDate(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="add-fu-channel">Follow-up channel</Label>
                <select
                  id="add-fu-channel"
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
            </div>
          </fieldset>

          <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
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
              disabled={createLead.isPending}
            >
              {createLead.isPending ? "Adding…" : "Add lead"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
