import Image from "next/image";
import { SITE } from "@/lib/content";

/** Stripe curtain held until the hero video can play; lifted by the motion engine. */
export function Preloader() {
  return (
    <div className="preloader" data-preloader aria-hidden="true">
      <div className="pl-panels">
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className="pl-logo">
        <Image src="/assets/wordmark.png" alt={SITE.name} width={1600} height={162} priority unoptimized />
        <div className="pl-pct" data-pl-pct>
          0
        </div>
      </div>
    </div>
  );
}
