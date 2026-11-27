import { SITE } from "@/lib/content";
import { getSiteContent } from "@/lib/current-content";

/* TEMPLATE ONLY — have this reviewed before publishing. */
export async function PrivacyContent() {
  const { email } = (await getSiteContent()).contact;
  return (
    <>
      <p className="eyebrow brand">{SITE.name}</p>
      <h1>Privacy Policy</h1>
      <p className="updated">Template — not yet legally reviewed</p>
      <h2>What we collect</h2>
      <p>
        The details you enter in our forms (name, email, phone, your message and contact
        preference, and, if you give them, the service you want, your budget and preferred date),
        plus campaign parameters and the referring page. If you hire our space or work with us, we
        also keep your contact, booking, project, payment, contract and release records, and a log of changes our staff
        make to them. We show client work or quote what a client said on this website only with
        their agreement, and take it down on request.
      </p>
      <h2>Why we collect it</h2>
      <p>To send the updates you asked for, reply to your enquiry and understand which channels work.</p>
      <h2>Who receives it</h2>
      <p>
        The studio team and the service providers that host the site (Vercel), store enquiries
        (Supabase), send email notifications (Resend), handle bookings and measure traffic. They
        may process information outside Sierra Leone.
      </p>
      <h2>Your choices</h2>
      <p>
        Ask to see, correct or delete your information by emailing{" "}
        <a href={`mailto:${email}`}>{email}</a>.
      </p>
    </>
  );
}
