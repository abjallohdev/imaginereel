"use client";

import { useState } from "react";
import Image from "next/image";
import { NAV_LINKS, SITE } from "@/lib/content";
import { CalendarIcon, MButton, MLink } from "./mbtn";
import { useCalendly } from "./calendly";

function Wordmark({ menuClose, onClick }: { menuClose?: boolean; onClick?: () => void }) {
  return (
    <a
      className="wordmark"
      href="#top"
      aria-label={`${SITE.name} home`}
      {...(menuClose ? { "data-menu-close": "" } : {})}
      onClick={onClick}
    >
      <Image src="/assets/wordmark.png" alt={SITE.name} width={1600} height={162} priority unoptimized />
    </a>
  );
}

/** Fixed header, hamburger and the stripe-curtain mobile menu — they share one open state. */
export function SiteChrome({
  eventName,
  location,
  email,
  pages,
}: {
  /** The Work and Services sections, when there is something to put in them. */
  pages: { href: "#work" | "#services"; label: string }[];
  eventName: string | null;
  location: string;
  email: string;
}) {
  // A long name would collide with the header buttons.
  const eventLabel = eventName && eventName.length <= 16 ? eventName : "Event";
  // Listed in the order they come on the scroll. With more links, "Process" makes way.
  const sections = NAV_LINKS.flatMap((l) => {
    const before = l.href === "#process" ? "#work" : l.href === "#hire" ? "#services" : null;
    const extra = pages.filter((p) => p.href === before);
    return l.href === "#process" && pages.length ? extra : [...extra, l];
  });
  const links = eventName ? [{ href: "#event", label: eventLabel }, ...sections] : sections;
  const promo = eventName ? { href: "#event", label: eventLabel } : { href: "#hire", label: "Hire the space" };
  const [open, setOpen] = useState(false);
  const { open: openCalendly } = useCalendly();
  const close = () => setOpen(false);

  return (
    <>
      <header className={pages.length ? "site-header has-pages" : "site-header"} data-header>
        <Wordmark />
        <nav className="desktop-nav" aria-label="Primary navigation">
          {links.map((l) => (
            // Plain anchors: the scroll engine handles these.
            <a key={l.href} href={l.href}>
              {l.label}
            </a>
          ))}
        </nav>
        <div className="header-ctas">
          <MLink href={promo.href} icon={<CalendarIcon />}>
            <span className="lbl-full">{promo.label}</span>
            <span className="lbl-short">{promo.label}</span>
          </MLink>
          <MButton icon={<CalendarIcon />} onClick={() => openCalendly()}>
            <span className="lbl-full">Book a call</span>
            <span className="lbl-short">Book a call</span>
          </MButton>
        </div>
      </header>

      <button
        className={open ? "menu-button is-open" : "menu-button"}
        aria-label="Open navigation"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span />
        <span />
        <span />
      </button>

      <div className={open ? "mobile-menu open" : "mobile-menu"} data-mobile-menu>
        <div className="mm-panels" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className="mm-inner">
          <div className="mm-head">
            <Wordmark menuClose onClick={close} />
          </div>
          <nav className="mm-nav" aria-label="Primary">
            {links.map((l, i) => (
              <a key={l.href} href={l.href} onClick={close}>
                <span className="mm-linkin">
                  <em>{String(i + 1).padStart(2, "0")}</em>
                  {l.label}
                </span>
              </a>
            ))}
          </nav>
          <div className="mm-foot">
            <div className="mm-ctas">
              <MLink href={promo.href} icon={<CalendarIcon />} onClick={close}>
                {promo.label}
              </MLink>
              <MButton
                icon={<CalendarIcon />}
                onClick={() => {
                  close();
                  openCalendly();
                }}
              >
                Book a discovery call
              </MButton>
            </div>
            <div className="mm-contact">
              <p>{location}</p>
              <p>{email}</p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
