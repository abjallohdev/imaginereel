import { SITE } from "@/lib/content";

/* TEMPLATE ONLY — have this reviewed before publishing. */
export function DisclaimerContent() {
  return (
    <>
      <p className="eyebrow brand">{SITE.name}</p>
      <h1>Disclaimer</h1>
      <p className="updated">Template — not yet legally reviewed</p>
      <p>
        Event details, services and space hire are subject to change and availability. Nothing here
        is a quote or a binding offer, and artwork is illustrative.
      </p>
      <p className="note">
        © {SITE.year} {SITE.name}
      </p>
    </>
  );
}
