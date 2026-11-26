/* eslint-disable @next/next/no-html-link-for-pages -- a full load opens the home page at its chapter */
import type { Metadata } from "next";
import { ShowcaseShell, Testimonials } from "@/components/site/showcase";
import { SITE } from "@/lib/content";
import { getSiteContent } from "@/lib/current-content";
import { getShowcase } from "@/lib/current-showcase";
import { priceLabel } from "@/lib/showcase";
import { SERVICES } from "@/lib/studio/pipeline";
import { toLines } from "@/lib/site-content";

export const metadata: Metadata = {
  title: `Services & pricing — ${SITE.name}`,
  description: `What ${SITE.name} offers, and what it costs.`,
  alternates: { canonical: "/services" },
};

export default async function ServicesPage() {
  const [{ services, testimonials }, content] = await Promise.all([getShowcase(), getSiteContent()]);
  const groups = SERVICES.map((c) => ({ ...c, items: services.filter((s) => s.category === c.value) })).filter(
    (g) => g.items.length,
  );

  return (
    <ShowcaseShell
      current="/services"
      eyebrow="What we do"
      title={["Services &", "pricing"]}
      intro="Choose a service and tell us about your project. We confirm the details and the price before any work begins."
      email={content.contact.email}
    >
      {groups.length === 0 ? (
        <p className="show-empty">
          Our price list is being prepared. <a href="/#contact">Ask us for a quote</a>.
        </p>
      ) : null}
      {groups.map((g) => (
        <section key={g.value} className="show-group" aria-labelledby={`group-${g.value}`}>
          <h2 id={`group-${g.value}`}>{g.label}</h2>
          <div className="show-services">
            {g.items.map((s) => (
              <article key={s.id} className={s.featured ? "show-service featured" : "show-service"}>
                <h3>{s.name}</h3>
                <p className="price">{priceLabel(s)}</p>
                {s.description ? <p>{s.description}</p> : null}
                {s.addons ? (
                  <>
                    <h4>Add-ons</h4>
                    <ul>
                      {toLines(s.addons).map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  </>
                ) : null}
                {s.delivery_time ? <p className="delivery">Typical delivery: {s.delivery_time}</p> : null}
                <a className="show-cta" href={`/?service=${encodeURIComponent(s.name)}#contact`}>
                  Enquire<span className="sr-only"> about {s.name}</span>
                </a>
              </article>
            ))}
          </div>
        </section>
      ))}
      <Testimonials items={testimonials} />
    </ShowcaseShell>
  );
}
