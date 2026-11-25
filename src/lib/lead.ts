import type { LeadPayload } from "@/lib/schemas";
import { getAttribution, track } from "@/lib/tracking";

/**
 * The ONE seam every form submits through. The conversion event fires only after the
 * server confirms delivery — a failed submission must never count.
 */
export async function submitLead(fields: LeadPayload): Promise<void> {
  const res = await fetch("/api/lead", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...getAttribution(), ...fields }),
  });
  if (!res.ok) throw new Error(`lead delivery failed (${res.status})`);
  track(`lead_${fields.intent}`, { intent: fields.intent });
}
