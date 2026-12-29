"use client";

import { useRef, useState } from "react";
import type { PublicWork } from "@/lib/showcase";
import { videoFrom } from "@/lib/video";

/** The studio's published work. Pictures open large; videos play here or open on YouTube. */
export function Gallery({ work }: { work: PublicWork[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<PublicWork | null>(null);
  const [category, setCategory] = useState("All");
  const categories = ["All", ...new Set(work.map((w) => w.category))];
  const shown = category === "All" ? work : work.filter((w) => w.category === category);
  const video = open?.video_url ? videoFrom(open.video_url) : null;

  function show(piece: PublicWork) {
    setOpen(piece);
    dialog.current?.showModal();
  }

  return (
    <>
      {categories.length > 2 ? (
        <div className="ga-filters" role="group" aria-label="Show one kind of work">
          {categories.map((c) => (
            <button key={c} type="button" aria-pressed={c === category} onClick={() => setCategory(c)}>
              {c}
            </button>
          ))}
        </div>
      ) : null}

      <ul className="ga-grid">
        {shown.map((piece) => (
          <li key={piece.id}>
            <button type="button" onClick={() => show(piece)}>
              <span className="ga-frame">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {piece.image_url ? <img src={piece.image_url} alt="" loading="lazy" /> : null}
                {piece.video_url ? <span className="ga-play" aria-hidden="true" /> : null}
              </span>
              <span className="ga-title">{piece.title}</span>
              <span className="ga-meta">
                {[piece.category, piece.client_credit, piece.video_url ? "Video" : null].filter(Boolean).join(" · ")}
              </span>
            </button>
          </li>
        ))}
      </ul>

      {/* A native dialog: Escape closes it and focus stays inside. */}
      <dialog
        ref={dialog}
        className="ga-viewer"
        aria-label={open?.title}
        onClose={() => setOpen(null)}
        onClick={(e) => e.target === dialog.current && dialog.current.close()}
      >
        {open ? (
          <div>
            <button type="button" className="ga-close" onClick={() => dialog.current?.close()}>
              Close
            </button>
            {video?.kind === "youtube" ? (
              <iframe
                src={video.embed}
                title={open.title}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            ) : video?.kind === "file" ? (
              <video src={video.src} poster={open.image_url ?? undefined} controls autoPlay playsInline />
            ) : open.image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={open.image_url} alt={open.title} />
            ) : null}
            <h2>{open.title}</h2>
            {open.summary ? <p>{open.summary}</p> : null}
            {video?.kind === "youtube" ? (
              <a href={video.watch} target="_blank" rel="noopener noreferrer">
                Watch on YouTube ↗
              </a>
            ) : video?.kind === "link" ? (
              <a href={video.href} target="_blank" rel="noopener noreferrer">
                Watch or listen ↗
              </a>
            ) : null}
          </div>
        ) : null}
      </dialog>
    </>
  );
}
