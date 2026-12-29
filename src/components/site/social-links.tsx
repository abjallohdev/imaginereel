import { SOCIAL_NETWORKS } from "@/lib/social";
import type { SectionValues } from "@/lib/site-content";

/** A row of the studio's social pages. Nothing is shown until an address has been saved. */
export function SocialLinks({ values }: { values: SectionValues }) {
  const links = SOCIAL_NETWORKS.filter(([key]) => values[key]);
  if (!links.length) return null;
  return (
    <span className="social-links">
      {links.map(([key, label]) => (
        <a key={key} href={values[key]} target="_blank" rel="noopener noreferrer">
          {label}
        </a>
      ))}
    </span>
  );
}
