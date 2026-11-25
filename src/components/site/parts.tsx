import type { CSSProperties, ReactNode } from "react";

/** "01 / The proposition" as the chapter plate: serif numeral over the caps title, both masked. */
export function SectionNumber({ num, title }: { num: string; title: string }) {
  return (
    <div className="section-number">
      <span className="sn-mask sn-num-mask">
        <span className="sn-num">{num}</span>
      </span>
      <span className="sn-mask">
        <span className="sn-text">{title}</span>
      </span>
    </div>
  );
}

type PicProps = {
  /** Path under /assets, e.g. "film.jpg" */
  file: string;
  alt: string;
  mobilePos?: string;
  className?: string;
  eager?: boolean;
};

/**
 * Responsive full-bleed photo. Mirrors the original markup 1:1 (srcset + sizes) so the ported
 * CSS (object-fit, --mob-pos) keeps working. A plain <img> is deliberate: the layout CSS
 * targets `.chapter > img` and mobile crops are served as separate art-directed files.
 */
export function Pic({ file, alt, mobilePos, className, eager }: PicProps) {
  const style = mobilePos ? ({ "--mob-pos": mobilePos } as CSSProperties) : undefined;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      className={className}
      src={`/assets/${file}`}
      srcSet={`/assets/mobile/${file} 1200w, /assets/${file} 2560w`}
      sizes="(max-width:800px) 100vw, 4000px"
      style={style}
      alt={alt}
    />
  );
}

export function Eyebrow({ children, light }: { children: ReactNode; light?: boolean }) {
  return <p className={light ? "eyebrow light" : "eyebrow"}>{children}</p>;
}
