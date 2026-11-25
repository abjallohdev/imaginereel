import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import localFont from "next/font/local";
import Script from "next/script";
import "./globals.css";
import "@/styles/site.css";
import "@/styles/overrides.css";
import "@/styles/legal.css";
import "@/styles/type.css";
import { EVENT, SITE } from "@/lib/content";

/** Display face for headlines and figures. It has no dashes or superscripts: those fall back. */
const display = localFont({
  variable: "--font-display",
  display: "swap",
  src: [
    { path: "../fonts/typograph-pro-light.ttf", weight: "300", style: "normal" },
    { path: "../fonts/typograph-pro-semibold.ttf", weight: "600", style: "normal" },
  ],
});

/** Text face for body copy, labels and forms. */
const body = Inter({
  variable: "--font-body",
  subsets: ["latin"],
  display: "swap",
});

const TITLE = `${SITE.name} — Film, audio, photography & content`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE.origin),
  title: TITLE,
  description: SITE.description,
  robots: { index: true, follow: true },
  alternates: { canonical: "/" },
  icons: { icon: "/assets/favicon.png" },
  openGraph: {
    type: "website",
    title: TITLE,
    description: SITE.description,
    url: "/",
    images: ["/assets/hero.jpg"],
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const jsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE.name,
    url: SITE.origin,
    email: SITE.email,
    description: SITE.description,
    logo: `${SITE.origin}/assets/event/logo-mark.png`,
  },
  {
    "@context": "https://schema.org",
    "@type": "Event",
    name: `${EVENT.name} ${EVENT.edition}: ${EVENT.tagline}`,
    description: EVENT.summary,
    startDate: EVENT.startsAt,
    endDate: EVENT.endsAt,
    isAccessibleForFree: true,
    image: `${SITE.origin}${EVENT.flyer}`,
    location: { "@type": "Place", name: EVENT.venue, address: { "@type": "PostalAddress", addressCountry: "SL" } },
    organizer: { "@type": "Organization", name: SITE.name, url: SITE.origin },
  },
];

const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        {jsonLd.map((d, i) => (
          <script
            key={i}
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(d) }}
          />
        ))}
        {GTM_ID ? (
          <Script id="gtm" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];window.dataLayer.push({'gtm.start':new Date().getTime(),event:'gtm.js'});var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtm.js?id=${GTM_ID}';document.head.appendChild(s);`}
          </Script>
        ) : null}
        {children}
      </body>
    </html>
  );
}
