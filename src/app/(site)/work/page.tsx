/* eslint-disable @next/next/no-html-link-for-pages -- a full load opens the home page at its chapter */
import type { Metadata } from "next";
import { ShowcaseShell, Testimonials } from "@/components/site/showcase";
import { SITE } from "@/lib/content";
import { getSiteContent } from "@/lib/current-content";
import { getShowcase } from "@/lib/current-showcase";
import { SERVICES } from "@/lib/studio/pipeline";

export const metadata: Metadata = {
  title: `Our work — ${SITE.name}`,
  description: `Selected film, audio and photography from ${SITE.name}.`,
  alternates: { canonical: "/work" },
};

const category = (value: string) => SERVICES.find((s) => s.value === value)?.label ?? value;

export default async function WorkPage() {
  const [{ work, testimonials }, content] = await Promise.all([getShowcase(), getSiteContent()]);

  return (
    <ShowcaseShell
      current="/work"
      eyebrow="Portfolio"
      title={["Selected", "work"]}
      intro="Film, sound and pictures made with the people who asked for them, shown with their permission."
      email={content.contact.email}
    >
      {work.length === 0 ? (
        <p className="show-empty">
          Our first pieces are on their way. <a href="/#contact">Talk to us about yours</a>.
        </p>
      ) : (
        <div className="show-work">
          {work.map((p) => (
            <article key={p.id}>
              {p.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element -- uploaded from the dashboard
                <img src={p.image_url} alt="" loading="lazy" />
              ) : null}
              <p className="show-eyebrow">
                {category(p.category)}
                {p.client_credit ? ` · ${p.client_credit}` : ""}
              </p>
              <h2>{p.title}</h2>
              {p.summary ? <p>{p.summary}</p> : null}
              {p.video_url ? (
                <a className="show-cta" href={p.video_url} target="_blank" rel="noopener noreferrer">
                  Watch or listen<span className="sr-only">: {p.title} (opens in a new tab)</span>
                </a>
              ) : null}
            </article>
          ))}
        </div>
      )}
      <Testimonials items={testimonials} />
    </ShowcaseShell>
  );
}
