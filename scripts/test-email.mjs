// Sends one test message with the Resend settings in .env.local. Nothing is saved anywhere.
//   npm run test:email
const { RESEND_API_KEY: key, LEAD_NOTIFY_TO: to, LEAD_NOTIFY_FROM, RESEND_API_URL } = process.env;

if (!key || !to) {
  console.error("Set RESEND_API_KEY and LEAD_NOTIFY_TO in .env.local first.");
  process.exit(1);
}

const res = await fetch(RESEND_API_URL ?? "https://api.resend.com/emails", {
  method: "POST",
  headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
  body: JSON.stringify({
    from: LEAD_NOTIFY_FROM || "iMAGiNEREEL STUDiOS <onboarding@resend.dev>",
    to: to.split(",").map((a) => a.trim()),
    subject: "Test: website enquiry emails are working",
    text: "If you can read this, enquiries from the website will reach this address.",
  }),
});

if (res.ok) {
  console.log("Sent. Check the inbox (and the spam folder).");
} else {
  console.error(`Resend refused it (${res.status}): ${await res.text()}`);
  process.exit(1);
}
