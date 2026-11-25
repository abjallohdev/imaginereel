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
export function SiteChrome() {
  const [open, setOpen] = useState(false);
  const { open: openCalendly } = useCalendly();
  const close = () => setOpen(false);

  return (
    <>
      <header className="site-header" data-header>
        <Wordmark />
        <nav className="desktop-nav" aria-label="Primary navigation">
          {NAV_LINKS.map((l) => (
            <a key={l.href} href={l.href}>
              {l.label}
            </a>
          ))}
        </nav>
        <div className="header-ctas">
          <MLink href="#frontier" icon={<CalendarIcon />}>
            <span className="lbl-full">Frontier 1.0</span>
            <span className="lbl-short">Frontier 1.0</span>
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
            {NAV_LINKS.map((l, i) => (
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
              <MLink href="#frontier" icon={<CalendarIcon />} onClick={close}>
                Frontier 1.0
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
              <p>{SITE.location}</p>
              <p>{SITE.email}</p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
