"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { NAV_LINKS, SITE } from "@/lib/content";
import type { SectionValues } from "@/lib/site-content";
import { CalendarIcon, MButton, MLink } from "./mbtn";
import { useCalendly } from "./calendly";
import { SocialLinks } from "./social-links";

function Wordmark({ href, menuClose, onClick }: { href: string; menuClose?: boolean; onClick?: () => void }) {
  return (
    <a
      className="wordmark"
      href={href}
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
  path,
  eventName,
  location,
  email,
  social,
  pages,
}: {
  /** The page the menu is on. Away from home, section links lead back to it. */
  path: "/" | "/about" | "/gallery" | "/privacy-policy" | "/disclaimer";
  /** The Work and Services sections, when there is something to put in them. */
  pages: { href: "#work" | "#services"; label: string }[];
  eventName: string | null;
  location: string;
  email: string;
  social: SectionValues;
}) {
  // A long name would collide with the header buttons.
  const eventLabel = eventName && eventName.length <= 16 ? eventName : "Event";
  // Listed in the order they come on the scroll.
  const sections = NAV_LINKS.flatMap((l) => {
    const before = l.href === "#process" ? "#work" : l.href === "#hire" ? "#services" : null;
    return [...pages.filter((p) => p.href === before), l];
  });
  const home = path === "/";
  const to = (href: string) => (!home && href.startsWith("#") ? `/${href}` : href);
  const links = (eventName ? [{ href: "#event", label: eventLabel }, ...sections] : sections).map(
    ({ href, label }) => ({ href: to(href), label }),
  );
  const promo = eventName ? { href: to("#event"), label: eventLabel } : { href: to("#hire"), label: "Hire the space" };
  // Separate pages stay on the bar; everything, these included, is in the hamburger menu.
  const barLinks = links.filter((l) => l.href.startsWith("/") && !l.href.startsWith("/#"));
  const [open, setOpen] = useState(false);
  const { open: openCalendly } = useCalendly();
  const close = () => setOpen(false);

  // The bar is dark by default and turns light while a light section is under it. A class
  // toggle, not state: the scroll engine adds its own classes to the same element.
  useEffect(() => {
    const header = document.querySelector<HTMLElement>("[data-header]");
    if (!header) return;
    const update = () => {
      const line = header.offsetHeight / 2;
      const light = [...document.querySelectorAll("[data-light]")].some((el) => {
        const box = el.getBoundingClientRect();
        return box.top <= line && box.bottom > line;
      });
      header.classList.toggle("on-light", light);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <header className={home ? "site-header" : "site-header is-page"} data-header>
        <Wordmark href={home ? "#top" : "/"} />
        <nav className="desktop-nav" aria-label="Primary navigation">
          {barLinks.map((l) => (
            // Plain anchors: the scroll engine handles these.
            <a key={l.href} href={l.href} aria-current={l.href === path ? "page" : undefined}>
              {l.label}
            </a>
          ))}
        </nav>
        <div className="header-ctas">
          {eventName ? (
            <MLink href={promo.href} icon={<CalendarIcon />}>
              <span className="lbl-full">{promo.label}</span>
              <span className="lbl-short">{promo.label}</span>
            </MLink>
          ) : null}
          <MButton icon={<CalendarIcon />} onClick={() => openCalendly()}>
            <span className="lbl-full">Book a call</span>
            <span className="lbl-short">Book a call</span>
          </MButton>
        </div>
      </header>

      <button
        className={open ? "menu-button is-open" : "menu-button"}
        aria-label={open ? "Close navigation" : "Open navigation"}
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
            <Wordmark href={home ? "#top" : "/"} menuClose onClick={close} />
          </div>
          <nav className="mm-nav" aria-label="Primary">
            {links.map((l, i) => (
              <a key={l.href} href={l.href} onClick={close} aria-current={l.href === path ? "page" : undefined}>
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
              <SocialLinks values={social} />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
