import type { ComponentProps, ReactNode } from "react";

const svgProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

export function DownloadIcon() {
  return (
    <svg {...svgProps}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <g className="dl-arrow">
        <polyline points="7 10 12 15 17 10" />
        <line x1="12" x2="12" y1="15" y2="3" />
      </g>
    </svg>
  );
}

export function CalendarIcon() {
  return (
    <svg {...svgProps}>
      <path d="M8 2v4" />
      <path d="M16 2v4" />
      <rect width="18" height="18" x="3" y="4" rx="2" />
      <path d="M3 10h18" />
      {[
        "M8 14h.01",
        "M12 14h.01",
        "M16 14h.01",
        "M8 18h.01",
        "M12 18h.01",
        "M16 18h.01",
      ].map((d, i) => (
        <path key={d} className="cd-dot" style={{ ["--i" as string]: i }} d={d} />
      ))}
    </svg>
  );
}

function Inner({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <>
      <span className="mbtn-circle" aria-hidden="true" />
      <span className="mbtn-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="mbtn-text">{children}</span>
    </>
  );
}

export function MLink({
  icon,
  children,
  ...props
}: { icon: ReactNode } & ComponentProps<"a">) {
  return (
    <a className="mbtn" {...props}>
      <Inner icon={icon}>{children}</Inner>
    </a>
  );
}

export function MButton({
  icon,
  children,
  ...props
}: { icon: ReactNode } & ComponentProps<"button">) {
  return (
    <button className="mbtn" type="button" {...props}>
      <Inner icon={icon}>{children}</Inner>
    </button>
  );
}
