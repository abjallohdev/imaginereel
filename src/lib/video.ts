/** What a video address turns out to be, which decides how the gallery plays it. */
export type Video =
  | { kind: "youtube"; embed: string; watch: string }
  | { kind: "file"; src: string }
  | { kind: "link"; href: string };

/** The 11-character id in any of YouTube's address shapes, or null. */
export function youtubeId(address: string): string | null {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www|m|music)\./, "");
  const [first, second] = url.pathname.split("/").filter(Boolean);
  const id =
    host === "youtu.be"
      ? first
      : host === "youtube.com" || host === "youtube-nocookie.com"
        ? first === "watch"
          ? url.searchParams.get("v")
          : first === "shorts" || first === "embed" || first === "live"
            ? second
            : null
        : null;
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}

export function videoFrom(address: string): Video {
  const id = youtubeId(address);
  if (id) {
    return {
      kind: "youtube",
      // The no-cookie player: nothing is stored about a visitor until they press play.
      embed: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`,
      watch: `https://www.youtube.com/watch?v=${id}`,
    };
  }
  if (/^https?:\/\/[^?#]+\.(mp4|webm)([?#]|$)/i.test(address)) return { kind: "file", src: address };
  return { kind: "link", href: address };
}
