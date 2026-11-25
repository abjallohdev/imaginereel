import { NextResponse } from "next/server";
import { leadSchema } from "@/lib/schemas";

/**
 * Lead intake. Validates with zod, drops honeypot hits silently, and forwards to
 * LEAD_WEBHOOK_URL (your CRM / Zapier / Property Shell bridge) when configured.
 * Without a webhook it logs server-side so local development still "delivers".
 */
export async function POST(request: Request) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = leadSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid payload", issues: parsed.error.flatten().fieldErrors },
      { status: 422 },
    );
  }
  const lead = parsed.data;

  // Bots fill the hidden field: pretend success, deliver nothing.
  if (lead.website) return NextResponse.json({ ok: true });

  const { website: _website, ...payload } = lead;
  void _website;
  const webhook = process.env.LEAD_WEBHOOK_URL;

  if (!webhook) {
    console.info("[lead] (no LEAD_WEBHOOK_URL set — not forwarded)", payload);
    return NextResponse.json({ ok: true });
  }

  try {
    const res = await fetch(webhook, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(process.env.LEAD_WEBHOOK_TOKEN
          ? { authorization: `Bearer ${process.env.LEAD_WEBHOOK_TOKEN}` }
          : {}),
      },
      body: JSON.stringify({ ...payload, receivedAt: new Date().toISOString() }),
    });
    if (!res.ok) throw new Error(`webhook responded ${res.status}`);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[lead] delivery failed", err);
    return NextResponse.json({ ok: false, error: "Delivery failed" }, { status: 502 });
  }
}
