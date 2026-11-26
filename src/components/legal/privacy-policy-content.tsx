import { SITE } from "@/lib/content";

/* TEMPLATE ONLY — have this reviewed before publishing. */
export function PrivacyContent() {
  return (
    <>
      <p className="eyebrow brand">{SITE.name}</p>
      <h1>Privacy Policy</h1>
      <p className="updated">Template — not yet legally reviewed</p>
      <h2>What we collect</h2>
      <p>
        The details you enter in our forms (name, email, phone, your message and contact
        preference), plus campaign parameters and the referring page. If you hire our space or work with us, we
        also keep your booking, project and payment records.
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
        <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.
      </p>
    </>
  );
}
