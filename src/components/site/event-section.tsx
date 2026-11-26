"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { EVENT_TYPE, SITE } from "@/lib/content";
import { requestEnquiryType } from "@/lib/enquiry-intent";
import { eventTitle, longDate, type SiteEvent } from "@/lib/events";
import { Eyebrow, SectionNumber } from "./parts";

/** The upcoming event, as two chapters: the headline facts, then who it is for. */
export function EventSection({ event }: { event: SiteEvent }) {
  const [flyerOpen, setFlyerOpen] = useState(false);
  const note = [event.welcome, event.extras].filter(Boolean).join(" ");
  const hasAudience = event.creators.length > 0 || event.activities.length > 0 || Boolean(note);

  return (
    <>
      <section className="place section-pad chapter chapter-ink event" id="event">
        {event.portraitUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="event-art" src={event.portraitUrl} alt="" />
        ) : null}
        <SectionNumber num="01" title="Upcoming event" />
        <div className="place-grid">
          <div className="reveal">
            {event.series ? <Eyebrow>{event.series}</Eyebrow> : null}
            <h2>
              {event.name} <em>{event.edition}</em>
            </h2>
          </div>
          <div className="place-copy reveal">
            {event.tagline ? <p className="event-tagline">{event.tagline}</p> : null}
            <p>{event.summary}</p>
            <ul>
              <li>
                {longDate(event.startsAt)}
                <span>{event.entry}</span>
              </li>
              <li>{event.venue}</li>
              {event.presentations.map((p) => (
                <li key={p.label}>
                  {p.label}
                  <span>{p.time}</span>
                </li>
              ))}
            </ul>
            <div className="event-ctas">
              {/* A real anchor, so the motion engine's chapter glide picks it up. */}
              <a className="hire-cta" href="#contact" onClick={() => requestEnquiryType(EVENT_TYPE)}>
                Ask about the event ↗
              </a>
              {event.flyerUrl ? (
                <button type="button" className="hire-cta" onClick={() => setFlyerOpen(true)}>
                  View the flyer
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {hasAudience ? (
        <section className="place section-pad chapter chapter-ink event event-who" id="event-audience">
          <div className="place-grid">
            <div className="reveal">
              <Eyebrow>
                Hosted by <span className="brand">{SITE.name}</span>
              </Eyebrow>
              <h2>
                Made for
                <br />
                <em>{event.audience}.</em>
              </h2>
              {note ? <p className="event-note">{note}</p> : null}
            </div>
            <div className="place-copy reveal">
              {event.creators.length ? (
                <>
                  <p className="event-tagline">For {event.audience} in</p>
                  <ul>
                    {event.creators.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </>
              ) : null}
              {event.activities.length ? (
                <>
                  <p className="event-tagline">On the day</p>
                  <ul>
                    {event.activities.map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                  </ul>
                </>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      <Dialog open={flyerOpen} onOpenChange={setFlyerOpen}>
        <DialogContent className="flyer-dialog" showCloseButton>
          <DialogTitle className="sr-only">{eventTitle(event)} flyer</DialogTitle>
          <DialogDescription className="sr-only">
            {longDate(event.startsAt)}, {event.venue}.
          </DialogDescription>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={event.flyerUrl} alt={`${eventTitle(event)} flyer`} />
        </DialogContent>
      </Dialog>
    </>
  );
}
