import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Analytics } from "@/components/site/analytics";
import { SITE } from "@/lib/content";
import type { PublicTestimonial } from "@/lib/showcase";

/** The frame of the plain scrolling pages (Work, Services): no chapters, no scroll engine. */
export function ShowcaseShell({
  current,
  eyebrow,
  title,
  intro,
  email,
  children,
}: {
  current: "/work" | "/services";
  eyebrow: string;
  title: [string, string];
  intro: string;
  email: string;
  children: ReactNode;
}) {
  return (
    <div className="show">
      <header className="show-top">
        <Link href="/" aria-label={`${SITE.name} home`} className="show-mark">
          <Image src="/assets/wordmark.png" alt={SITE.name} width={1600} height={162} unoptimized />
        </Link>
        <nav aria-label="Pages">
          <Link href="/">Home</Link>
          <Link href="/work" aria-current={current === "/work" ? "page" : undefined}>
            Work
          </Link>
          <Link href="/services" aria-current={current === "/services" ? "page" : undefined}>
            Services
          </Link>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full load opens at the chapter */}
          <a href="/#contact">Contact</a>
        </nav>
      </header>
      <main>
        <div className="show-head">
          <p className="show-eyebrow">{eyebrow}</p>
          <h1>
            {title[0]} <em>{title[1]}</em>
          </h1>
          <p>{intro}</p>
        </div>
        {children}
      </main>
      <footer className="show-foot">
        <p>
          © {SITE.year} {SITE.name}
        </p>
        <p>
          <a href={`mailto:${email}`}>{email}</a>
        </p>
        <p>
          <Link href="/privacy-policy">Privacy</Link> &middot; <Link href="/disclaimer">Disclaimer</Link>
        </p>
      </footer>
      <Analytics />
    </div>
  );
}

export function Testimonials({ items }: { items: PublicTestimonial[] }) {
  if (!items.length) return null;
  return (
    <section className="show-quotes" aria-labelledby="quotes-title">
      <h2 id="quotes-title">In their words</h2>
      <div>
        {items.map((t) => (
          <figure key={t.id}>
            <blockquote>{t.quote}</blockquote>
            <figcaption>
              <strong>{t.author}</strong>
              {t.role ? <span>{t.role}</span> : null}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
