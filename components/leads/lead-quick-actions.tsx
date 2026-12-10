"use client";

import { Mail, MessageCircle, Pencil, Phone, PlusCircle } from "lucide-react";
import type { LeadChannel, LeadRow } from "@/hooks/useLeads";
import {
  buildMailtoUrl,
  buildTelUrl,
  buildWhatsAppUrl,
} from "@/lib/touchpoints";
import { Button } from "@/components/ui/button";

interface LeadQuickActionsProps {
  lead: LeadRow;
  compact?: boolean;
  onLogTouch: (lead: LeadRow, initialChannel?: LeadChannel) => void;
  onEdit?: (lead: LeadRow) => void;
}

export function LeadQuickActions({
  lead,
  compact = false,
  onLogTouch,
  onEdit,
}: LeadQuickActionsProps) {
  const telUrl = buildTelUrl(lead.phone_e164);
  const waUrl = buildWhatsAppUrl({
    phoneE164: lead.phone_e164,
    contactName: lead.contact_name,
    businessName: lead.business_name,
  });
  const mailtoUrl = buildMailtoUrl({
    email: lead.email,
    contactName: lead.contact_name,
    businessName: lead.business_name,
  });

  if (compact) {
    return (
      <div
        className="flex items-center gap-0.5"
        onClick={(e) => e.stopPropagation()}
      >
        {telUrl && (
          <a
            href={telUrl}
            aria-label={`Call ${lead.contact_name ?? "contact"}`}
            title="Call"
            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
          >
            <Phone className="h-3.5 w-3.5" />
          </a>
        )}
        {waUrl && (
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`WhatsApp ${lead.contact_name ?? "contact"}`}
            title="WhatsApp"
            className="rounded p-1 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700"
          >
            <MessageCircle className="h-3.5 w-3.5" />
          </a>
        )}
        {mailtoUrl && (
          <a
            href={mailtoUrl}
            aria-label={`Email ${lead.contact_name ?? "contact"}`}
            title="Email"
            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
          >
            <Mail className="h-3.5 w-3.5" />
          </a>
        )}
        <button
          type="button"
          aria-label={`Log touchpoint for ${lead.business_name ?? "lead"}`}
          title="Log touchpoint"
          onClick={() => onLogTouch(lead)}
          className="rounded p-1 text-indigo-600 hover:bg-indigo-50"
        >
          <PlusCircle className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {telUrl && (
        <a
          href={telUrl}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 md:min-h-[36px]"
        >
          <Phone className="h-4 w-4 text-slate-500" />
          <span>Call</span>
        </a>
      )}
      {waUrl && (
        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-sm font-medium text-emerald-700 hover:bg-emerald-50 md:min-h-[36px]"
        >
          <MessageCircle className="h-4 w-4" />
          <span>WhatsApp</span>
        </a>
      )}
      {mailtoUrl && (
        <a
          href={mailtoUrl}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 md:min-h-[36px]"
        >
          <Mail className="h-4 w-4 text-slate-500" />
          <span>Email</span>
        </a>
      )}
      <Button
        type="button"
        className="min-h-[44px] md:min-h-[36px]"
        onClick={() => onLogTouch(lead)}
      >
        <PlusCircle className="h-4 w-4" />
        <span>Log touch</span>
      </Button>
      {onEdit && (
        <Button
          type="button"
          variant="outline"
          className="min-h-[44px] md:min-h-[36px]"
          onClick={() => onEdit(lead)}
        >
          <Pencil className="h-4 w-4" />
          <span>Edit</span>
        </Button>
      )}
    </div>
  );
}
