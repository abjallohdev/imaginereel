import type { Metadata } from "next";
import Link from "next/link";
import { Analytics } from "@/components/site/analytics";
import { Gallery } from "@/components/site/gallery";
import { SocialLinks } from "@/components/site/social-links";
import { SiteMenu } from "@/components/site/site-menu";
import { SITE } from "@/lib/content";
import { getSiteContent } from "@/lib/current-content";
import { getShowcase } from "@/lib/current-showcase";
import "@/styles/gallery.css";

const DESCRIPTION = `Film, video, photography and audio work from ${SITE.name} in Sierra Leone.`;

export const metadata: Metadata = {
  title: `Gallery — ${SITE.name}`,
  description: DESCRIPTION,
  alternates: { canonical: "/gallery" },
  openGraph: { title: `Gallery — ${SITE.name}`, description: DESCRIPTION, url: "/gallery" },
};

export default async function GalleryPage() {
  const [{ work }, { contact, social }] = await Promise.all([getShowcase(), getSiteContent()]);

  return (
    <>
      <SiteMenu path="/gallery" />
      <div className="gallery">
        <main>
          <h1>
            Our <strong>work.</strong>
          </h1>
          {work.length ? (
            <Gallery work={work} />
          ) : (
            <p className="ga-empty">
              New work is on its way. <Link href="/#contact">Talk to us about your project</Link>.
            </p>
          )}
        </main>
  
        <div className="ga-foot">
          <p>
            <span className="brand">{SITE.name}</span> · {contact.location} ·{" "}
            <a href={`mailto:${contact.email}`}>{contact.email}</a>
          </p>
          <SocialLinks values={social} />
        </div>
        <Analytics />
      </div>
    </>
  );
}
