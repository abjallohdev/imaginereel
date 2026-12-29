"use client";

import { useEffect, useState } from "react";

type State =
  | { kind: "loading" | "unpaired" | "offline" }
  | { kind: "code"; svg: string; left: number; recent: { key: string; text: string }[] };

/** How often the screen asks for the code: this is how soon it changes after a scan. */
const EVERY_MS = 2500;

export function StudioScreen({ studio }: { studio: string }) {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    let missed = 0;
    async function poll() {
      try {
        const response = await fetch("/attendance/screen/code", { cache: "no-store" });
        if (response.status === 401) setState({ kind: "unpaired" });
        else if (!response.ok) throw new Error(String(response.status));
        else setState({ kind: "code", ...(await response.json()) });
        missed = 0;
      } catch {
        // One slow answer is nothing; after a while the code shown would be out of date.
        if (++missed >= 4) setState({ kind: "offline" });
      }
      if (!stopped) timer = setTimeout(poll, EVERY_MS);
    }
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, []);

  // Ask the tablet not to sleep. Not every browser allows it, hence the setting in ADMIN.md.
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    const wake = () => {
      if (document.visibilityState === "visible") navigator.wakeLock?.request("screen").then((l) => (lock = l), () => {});
    };
    wake();
    document.addEventListener("visibilitychange", wake);
    return () => {
      document.removeEventListener("visibilitychange", wake);
      void lock?.release();
    };
  }, []);

  return (
    <main className="grid min-h-svh content-center justify-items-center gap-4 p-4 text-center">
      <h1 className="text-2xl font-semibold">
        <span className="brand">{studio}</span>
      </h1>
      {state.kind === "code" ? (
        <>
          <p className="text-lg">Scan with your phone’s camera to clock in or out</p>
          {/* Always black on white, so cameras can read it. The markup is our own server's. */}
          <div
            role="img"
            aria-label="Attendance QR code"
            className="w-[min(70vh,85vw)] overflow-hidden rounded-2xl border bg-white [&_svg]:block [&_svg]:h-auto [&_svg]:w-full"
            dangerouslySetInnerHTML={{ __html: state.svg }}
          />
          <p className="text-sm text-muted-foreground tabular-nums">New code in {state.left}s</p>
          <ul aria-live="polite" className="grid min-h-24 content-start gap-1">
            {state.recent.map((r) => (
              <li key={r.key} className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-1 text-lg font-medium">
                {r.text}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="max-w-md text-lg">
          {state.kind === "loading"
            ? "Loading…"
            : state.kind === "offline"
              ? "No connection. The code will return when the internet does."
              : "This device isn’t set up as the studio screen. An administrator can do that under Attendance → Setup in the dashboard, on this device."}
        </p>
      )}
    </main>
  );
}
