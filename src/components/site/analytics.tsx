import Script from "next/script";

const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID;

/** Public pages only: tag scripts must never see the admin dashboard. */
export function Analytics() {
  if (!GTM_ID) return null;
  return (
    <Script id="gtm" strategy="afterInteractive">
      {`window.dataLayer=window.dataLayer||[];window.dataLayer.push({'gtm.start':new Date().getTime(),event:'gtm.js'});var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtm.js?id=${GTM_ID}';document.head.appendChild(s);`}
    </Script>
  );
}
