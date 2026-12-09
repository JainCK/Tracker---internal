import type { LeadChannel } from "@/hooks/useLeads";

export type TouchpointOutcome =
  | "connected"
  | "no_answer"
  | "busy"
  | "callback_requested"
  | "not_interested"
  | "wrong_number"
  | "sent"
  | "delivered"
  | "replied"
  | "no_response"
  | "bounced";

export const CHANNELS: Array<{ value: LeadChannel; label: string }> = [
  { value: "call", label: "Call" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "email", label: "Email" },
  { value: "meeting", label: "Meeting" },
];

export const CHANNEL_OUTCOMES: Record<
  LeadChannel,
  readonly TouchpointOutcome[]
> = {
  call: [
    "connected",
    "no_answer",
    "busy",
    "callback_requested",
    "not_interested",
    "wrong_number",
  ],
  whatsapp: ["sent", "delivered", "replied", "no_response", "not_interested"],
  email: [
    "sent",
    "delivered",
    "replied",
    "no_response",
    "bounced",
    "not_interested",
  ],
  meeting: ["connected", "no_answer", "callback_requested", "not_interested"],
};

export const OUTCOME_LABELS: Record<TouchpointOutcome, string> = {
  connected: "Connected",
  no_answer: "No answer",
  busy: "Busy",
  callback_requested: "Callback requested",
  not_interested: "Not interested",
  wrong_number: "Wrong number",
  sent: "Sent",
  delivered: "Delivered",
  replied: "Replied",
  no_response: "No response",
  bounced: "Bounced",
};

export function buildTelUrl(phoneE164: string | null): string | null {
  if (!phoneE164) return null;
  return `tel:${encodeURIComponent(phoneE164)}`;
}

export function buildWhatsAppUrl(params: {
  phoneE164: string | null;
  contactName: string | null;
  businessName: string | null;
}): string | null {
  if (!params.phoneE164) return null;
  const digits = params.phoneE164.replace(/\D/g, "");
  if (!digits) return null;
  const firstName = params.contactName?.trim().split(/\s+/)[0] || "there";
  const biz = params.businessName?.trim() || "your business";
  const message = `Hi ${firstName}, following up regarding ${biz}.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildMailtoUrl(params: {
  email: string | null;
  contactName: string | null;
  businessName: string | null;
}): string | null {
  if (!params.email) return null;
  const subject = `Following up — ${params.businessName?.trim() || "our conversation"}`;
  const firstName = params.contactName?.trim().split(/\s+/)[0] || "there";
  const body = `Hi ${firstName},\n\nFollowing up with you regarding ${params.businessName?.trim() || "our discussion"}.\n`;
  return `mailto:${encodeURIComponent(params.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
