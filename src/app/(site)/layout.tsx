import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import localFont from "next/font/local";
import { Suspense } from "react";
import "../globals.css";
import "@/styles/site.css";
import "@/styles/overrides.css";
import "@/styles/legal.css";
import "@/styles/type.css";
import "@/styles/rail.css";
import { SITE } from "@/lib/content";
import { getSiteContent } from "@/lib/current-content";

/** Display face for headlines and figures. It has no dashes or superscripts: those fall back. */
const display = localFont({
  variable: "--font-display",
  display: "swap",
  src: [
    { path: "../../fonts/typograph-pro-light.ttf", weight: "300", style: "normal" },
    { path: "../../fonts/typograph-pro-semibold.ttf", weight: "600", style: "normal" },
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
    description: SITE.description,
    logo: `${SITE.origin}/assets/event/logo-mark.png`,
  },
];

/** The studio's details for search engines. The email comes from the dashboard. */
async function StructuredData() {
  const { email } = (await getSiteContent()).contact;
  return jsonLd
    .map((d) => ({ ...d, email }))
    .map((d, i) => (
      <script
        key={i}
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(d).replace(/</g, "\\u003c") }}
      />
    ));
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        {/* On its own boundary, so the page never waits for the database to start drawing. */}
        <Suspense fallback={null}>
          <StructuredData />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
