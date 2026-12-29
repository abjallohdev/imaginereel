import "server-only";
import { SITE } from "@/lib/content";
import { INTENT_LABELS, type Intent } from "@/lib/admin/leads";

type Notice = {
  intent: Intent;
  name: string;
  email: string;
  phone: string;
  preferred?: string;
  enquiry?: string;
  message?: string;
  service?: string;
  budget?: string;
  preferred_date?: string;
};

/** Emails the studio about a new enquiry through Resend. A no-op until it is configured. */
export async function notifyStudio(lead: Notice) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.LEAD_NOTIFY_TO;
  // Resend's test sender works before a domain is verified, but only to the account's own address.
  const from = process.env.LEAD_NOTIFY_FROM || `${SITE.name} <onboarding@resend.dev>`;
  if (!key || !to) return;

  const lines = [
    `Type: ${INTENT_LABELS[lead.intent]}`,
    `Name: ${lead.name}`,
    lead.email && `Email: ${lead.email}`,
    lead.phone && `Phone: ${lead.phone}`,
    lead.preferred && `Prefers: ${lead.preferred}`,
    lead.enquiry && `Topic: ${lead.enquiry}`,
    lead.service && `Service: ${lead.service}`,
    lead.budget && `Budget: ${lead.budget}`,
    lead.preferred_date && `Preferred date: ${lead.preferred_date}`,
    lead.message && `\n${lead.message}`,
    `\nOpen the dashboard: ${SITE.origin}/admin`,
  ];

  const res = await fetch(process.env.RESEND_API_URL ?? "https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      from,
      to: to.split(",").map((a) => a.trim()),
      ...(lead.email ? { reply_to: lead.email } : {}),
      subject: `New ${INTENT_LABELS[lead.intent].toLowerCase()}: ${lead.name.replace(/\s+/g, " ")}`,
      text: lines.filter(Boolean).join("\n"),
    }),
  });
  if (!res.ok) throw new Error(`email service responded ${res.status}`);
}
