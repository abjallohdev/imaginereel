"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { EVENT, EVENT_TYPE, SITE } from "@/lib/content";
import { requestEnquiryType } from "@/lib/enquiry-intent";
import { Eyebrow, SectionNumber } from "./parts";

/** The upcoming event, as two chapters: the headline facts, then who it is for. */
export function FrontierSection() {
  const [flyerOpen, setFlyerOpen] = useState(false);

  return (
    <>
      <section className="place section-pad chapter chapter-ink event" id="frontier">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="event-art" src={EVENT.portrait} alt="A family looking up into golden light" />
        <SectionNumber num="01" title="Upcoming event" />
        <div className="place-grid">
          <div className="reveal">
            <Eyebrow>{EVENT.series}</Eyebrow>
            <h2>
              {EVENT.name} <em>{EVENT.edition}</em>
            </h2>
          </div>
          <div className="place-copy reveal">
            <p className="event-tagline">{EVENT.tagline}</p>
            <p>{EVENT.summary}</p>
            <ul>
              <li>
                {EVENT.date}
                <span>Free entry</span>
              </li>
              <li>{EVENT.venue}</li>
              {EVENT.presentations.map(([name, time]) => (
                <li key={name}>
                  {name}
                  <span>{time}</span>
                </li>
              ))}
            </ul>
            <div className="event-ctas">
              {/* A real anchor, so the motion engine's chapter glide picks it up. */}
              <a className="hire-cta" href="#contact" onClick={() => requestEnquiryType(EVENT_TYPE)}>
                Ask about the event ↗
              </a>
              <button type="button" className="hire-cta" onClick={() => setFlyerOpen(true)}>
                View the flyer
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="place section-pad chapter chapter-ink event event-who" id="frontier-creators">
        <div className="place-grid">
          <div className="reveal">
            <Eyebrow>Hosted by <span className="brand">{SITE.name}</span></Eyebrow>
            <h2>
              Made for
              <br />
              <em>creators.</em>
            </h2>
            <p className="event-note">
              {EVENT.welcome} {EVENT.extras}
            </p>
          </div>
          <div className="place-copy reveal">
            <p className="event-tagline">For creators in</p>
            <ul>
              {EVENT.creators.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <p className="event-tagline">On the day</p>
            <ul>
              {EVENT.activities.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <Dialog open={flyerOpen} onOpenChange={setFlyerOpen}>
        <DialogContent className="flyer-dialog" showCloseButton>
          <DialogTitle className="sr-only">Frontier 1.0 flyer</DialogTitle>
          <DialogDescription className="sr-only">
            {EVENT.date}, {EVENT.venue}. {EVENT.welcome}
          </DialogDescription>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={EVENT.flyer} alt="Frontier 1.0 event flyer" />
        </DialogContent>
      </Dialog>
    </>
  );
}
