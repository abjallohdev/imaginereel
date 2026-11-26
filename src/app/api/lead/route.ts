import { after, NextResponse } from "next/server";
import { serviceClient } from "@/lib/admin/supabase";
import { notifyStudio } from "@/lib/notify";
import { leadSchema } from "@/lib/schemas";

/**
 * Lead intake. Validates with zod, drops honeypot hits silently, saves to Supabase (and/or
 * forwards to LEAD_WEBHOOK_URL), then emails the studio after responding.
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

  const database = serviceClient();
  const webhook = process.env.LEAD_WEBHOOK_URL;

  if (!database && !webhook) {
    // Never tell a real visitor "received" when there is nowhere to keep it.
    if (process.env.NODE_ENV === "production") {
      console.error("[lead] nowhere to deliver: configure Supabase or LEAD_WEBHOOK_URL");
      return NextResponse.json({ ok: false, error: "Delivery unavailable" }, { status: 503 });
    }
    console.info("[lead] (development, nothing configured)", payload);
    return NextResponse.json({ ok: true });
  }

  const deliveries: Promise<unknown>[] = [];
  if (database) {
    deliveries.push(
      (async () => {
        let { error } = await database.from("leads").insert(payload);
        // The enquiry matters more than its newest fields: before 009 has been run, keep them
        // in the message rather than losing the lead.
        if (error && (error.code === "PGRST204" || error.code === "42703")) {
          const { service, budget, preferred_date, ...older } = payload;
          const extra = [
            service && `Service: ${service}`,
            budget && `Budget: ${budget}`,
            preferred_date && `Preferred date: ${preferred_date}`,
          ].filter(Boolean);
          ({ error } = await database
            .from("leads")
            .insert({ ...older, message: [older.message, ...extra].filter(Boolean).join("\n") }));
        }
        if (error) throw new Error(`database: ${error.message}`);
      })(),
    );
  }
  if (webhook) deliveries.push(forward(webhook, payload));

  const results = await Promise.allSettled(deliveries);
  results.forEach((r) => r.status === "rejected" && console.error("[lead] delivery failed", r.reason));
  // Kept somewhere is enough: failing the visitor then would only invite a duplicate.
  if (results.every((r) => r.status === "rejected")) {
    return NextResponse.json({ ok: false, error: "Delivery failed" }, { status: 502 });
  }

  after(() => notifyStudio(payload).catch((err) => console.error("[lead] email alert failed", err)));
  return NextResponse.json({ ok: true });
}

async function forward(webhook: string, payload: object) {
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
}
