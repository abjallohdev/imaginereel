import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Analytics } from "@/components/site/analytics";
import { SocialLinks } from "@/components/site/social-links";
import { SITE } from "@/lib/content";
import { getSiteContent } from "@/lib/current-content";
import "@/styles/about.css";

// The wording is from the studio's brand book (version 1.0, 2026).

const DESCRIPTION = `${SITE.name} is a multidisciplinary creative production and development hub in Sierra Leone, turning imagination into reality through storytelling, technology, education and innovation.`;

export const metadata: Metadata = {
  title: `About — ${SITE.name}`,
  description: DESCRIPTION,
  alternates: { canonical: "/about" },
  openGraph: { title: `About — ${SITE.name}`, description: DESCRIPTION, url: "/about" },
};

const PURPOSE = [
  ["Vision", "Become a globally recognised creative institution that inspires generations, develops exceptional talent and demonstrates that world-class creativity can emerge from anywhere."],
  ["Mission", "Build an inclusive creative ecosystem through production, education, mentorship, technology, meaningful storytelling and collaboration."],
  ["Our promise", "Turn imagination into possibility, possibility into action, action into achievement, and achievement into inspiration."],
];

const STORY = [
  ["Origins", "Our founder’s experience in film, photography and post-production informs a vision for a multidisciplinary creative hub in Sierra Leone."],
  ["Our roots", "Rooted in Sierra Leone, inspired by Africa and open to the world. Creativity belongs to everyone, regardless of age, background, culture, gender or ability."],
  ["Our future", "Build a culture of learning, professional excellence and opportunity that can serve generations and reach audiences internationally."],
];

const DIVISIONS = [
  { name: "PRODUCTiONS", bulb: "productions", line: "Where imagination becomes creation.", text: "Shows, films, documentaries, animation, motion pictures, visual and interactive media." },
  { name: "STUDiO", bulb: "studio", line: "Where imagination finds its home.", text: "Our physical creative workplace: editing, photography, videography and film studios, with conference and conceptualisation rooms." },
  { name: "ENTERTAiNMENT", bulb: "entertainment", line: "Where imagination becomes an experience.", text: "Sports, film entertainment, fashion, dance, music, performances, competitions and entertainment events." },
  { name: "JUNiOR", bulb: "junior", line: "Where imagination begins.", text: "Child-focused shows, animation, storytelling, educational entertainment and interactive content." },
];

const CYCLE = [
  ["Imagine", "See beyond what exists. Ask what could be."],
  ["Believe", "Develop conviction through evidence, learning and preparation."],
  ["Create", "Apply knowledge, discipline, collaboration and action."],
  ["Achieve", "Deliver, measure progress and learn from results."],
  ["Inspire", "Share achievements so others can begin their own creative cycle."],
];

const VALUES = [
  ["Imagination · Belief · Innovation", "See beyond existing realities, build conviction and challenge conventions responsibly."],
  ["Education · Excellence · Discipline", "Keep learning, raise the standard and turn intention into consistent action."],
  ["Resilience · Achievement · Legacy", "Learn from adversity, deliver tangible results and create value beyond ourselves."],
  ["Integrity · Responsibility", "Act honestly, own decisions and fulfil commitments."],
  ["Inclusion · Collaboration", "Recognise potential without prejudice and value collective intelligence."],
  ["Love · Joy", "Lead with compassion, respect and genuine care, and celebrate meaningful work."],
];

const MANIFESTO = [
  ["We believe", "Knowledge should be shared, creativity nurtured, opportunities created, and human potential never underestimated. Diversity strengthens creativity, adversity develops resilience, and discipline transforms potential into achievement."],
  ["We act", "Imagination must be accompanied by belief, knowledge, commitment and action. We create for impact, lead to develop leaders and educate to empower independent thought."],
  ["We become", "Children of imagination, students of life, creators of possibilities and architects of our future. We are participants in the creation of the world."],
];

function Columns({ items }: { items: string[][] }) {
  return (
    <div className="ab-cols">
      {items.map(([title, text]) => (
        <div key={title}>
          <h3>{title}</h3>
          <p>{text}</p>
        </div>
      ))}
    </div>
  );
}

/** "iMAGiNEREEL STUDiOS" with its three small letters picked out. */
function Name() {
  return (
    <p className="ab-name brand" aria-label={SITE.name}>
      {SITE.name.split(/(i)/).map((part, n) => (part === "i" ? <b key={n}>i</b> : <span key={n}>{part}</span>))}
    </p>
  );
}

export default async function AboutPage() {
  const { contact, social } = await getSiteContent();
  const { email, location } = contact;
  return (
    <div className="about">
      <header className="ab-top">
        <Link href="/" aria-label={`${SITE.name} home`}>
          <Image src="/assets/wordmark.png" alt={SITE.name} width={1600} height={162} unoptimized />
        </Link>
        <nav aria-label="Primary">
          <Link href="/">Home</Link>
          <Link href="/#hire">Hire</Link>
          <Link href="/#contact">Contact</Link>
        </nav>
      </header>

      <main>
        <section className="ab-hero">
          <Image src="/assets/brand/bulb.png" alt="" width={298} height={480} priority unoptimized />
          <p className="ab-eyebrow">About us</p>
          <h1>
            Imagination <strong>to Life.</strong>
          </h1>
          <p className="ab-lede">
            We are a multidisciplinary creative production and development hub, turning imagination into reality through
            storytelling, technology, education and innovation.
          </p>
        </section>

        <section>
          <p className="ab-eyebrow">Why we exist</p>
          <h2>
            To unlock the creative potential <strong>within humanity.</strong>
          </h2>
          <p className="ab-lede">
            We exist to transform imagination into reality, human potential into achievement and creativity into a force for
            positive change.
          </p>
          <Columns items={PURPOSE} />
        </section>

        <section>
          <p className="ab-eyebrow">Our story</p>
          <h2>
            Imagination is the beginning <strong>of transformation.</strong>
          </h2>
          <Columns items={STORY} />
        </section>

        <section>
          <p className="ab-eyebrow">Our name</p>
          <Name />
          <Columns
            items={[
              ["Children", "The lowercase letters represent children: curiosity, imagination and possibility."],
              ["Adults", "The uppercase letters represent adults: experience, knowledge and responsibility."],
              ["The connection", "Every adult was once a child. Maturity should develop imagination, not destroy it."],
            ]}
          />
        </section>

        <section>
          <p className="ab-eyebrow">One identity, four divisions</p>
          <h2>
            Each colour is a division. <strong>Together they are us.</strong>
          </h2>
          <ul className="ab-divisions">
            {DIVISIONS.map((d) => (
              <li key={d.name}>
                <Image src={`/assets/brand/bulb-${d.bulb}.png`} alt="" width={293} height={480} unoptimized />
                <h3 className="brand">iMAGiNEREEL {d.name}</h3>
                <p className="ab-line">{d.line}</p>
                <p>{d.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <p className="ab-eyebrow">The creative cycle</p>
          <h2>
            From an idea <strong>to meaningful impact.</strong>
          </h2>
          <ol className="ab-cycle">
            {CYCLE.map(([title, text]) => (
              <li key={title}>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section>
          <p className="ab-eyebrow">Our values</p>
          <h2>
            Standards of behaviour, <strong>not decoration.</strong>
          </h2>
          <Columns items={VALUES} />
        </section>

        <section>
          <p className="ab-eyebrow">Our manifesto</p>
          <h2>
            Before there was creation, <strong>there was imagination.</strong>
          </h2>
          <Columns items={MANIFESTO} />
        </section>

        <section className="ab-close">
          <blockquote>“Imagination is the power to give life to thought.”</blockquote>
          <div className="ab-ctas">
            <Link href="/#contact">Start a project</Link>
            <Link href="/gallery">See our work</Link>
            <Link href="/#hire">Hire the space</Link>
          </div>
        </section>
      </main>

      <div className="ab-foot">
        <p>
          <span className="brand">{SITE.name}</span> · {location}
        </p>
        <p>
          <a href={`mailto:${email}`}>{email}</a> · <Link href="/privacy-policy">Privacy</Link> ·{" "}
          <Link href="/disclaimer">Disclaimer</Link>
        </p>
        <SocialLinks values={social} />
      </div>
      <Analytics />
    </div>
  );
}
