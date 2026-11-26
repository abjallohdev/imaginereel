import Image from "next/image";
import { Suspense } from "react";
import { CalendarCheck, Clapperboard, Wallet } from "lucide-react";
import { LoginForm } from "@/components/admin/login-form";
import { SignOutButton } from "@/components/admin/sign-out-button";
import { ThemeToggle } from "@/components/admin/theme-toggle";
import { SITE } from "@/lib/content";
import { getSiteContent } from "@/lib/current-content";

type Search = Promise<{ denied?: string }>;

async function Denied({ searchParams }: { searchParams: Search }) {
  if (!(await searchParams).denied) return null;
  return (
    <div className="mb-6 grid justify-items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
      <p className="text-sm text-destructive">That account doesn’t have access to the dashboard.</p>
      <SignOutButton label="Sign out of it" />
    </div>
  );
}

/** The website's opening photo, so changing it under Pages & images changes it here too. */
async function Backdrop() {
  const { hero } = await getSiteContent();
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={hero.image} alt="" className="absolute inset-0 h-full w-full object-cover" />
  );
}

const FEATURES = [
  { icon: CalendarCheck, text: "Studio bookings, crew and equipment" },
  { icon: Clapperboard, text: "Projects and client deliverables" },
  { icon: Wallet, text: "Budgets and performance" },
];

export default function LoginPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="grid min-h-svh lg:grid-cols-2">
      <div className="flex flex-col gap-4 p-6 md:p-10">
        <div className="flex items-center justify-between gap-2">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" className="flex items-center gap-2.5 font-medium">
            <Image src="/assets/event/logo-mark.png" alt="" width={32} height={32} className="size-8 rounded-lg" unoptimized />
            <span className="brand">{SITE.name}</span>
          </a>
          <ThemeToggle />
        </div>

        <div className="flex flex-1 items-center justify-center py-8">
          <div className="w-full max-w-sm">
            <Suspense>
              <Denied searchParams={searchParams} />
            </Suspense>
            <LoginForm />
          </div>
        </div>

        <p className="text-center text-sm">
          {/* A full load is intended: the website is a separate root layout. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" className="text-muted-foreground hover:text-foreground">
            ← Back to the website
          </a>
        </p>
      </div>

      <div className="relative hidden overflow-hidden bg-neutral-950 text-white lg:block">
        <Suspense>
          <Backdrop />
        </Suspense>
        <div className="absolute inset-0 bg-linear-to-t from-black via-black/55 to-black/10" />
        <div className="relative flex h-full flex-col justify-end gap-6 p-12 xl:p-16">
          <p className="text-4xl leading-tight font-semibold tracking-tight text-balance xl:text-5xl">
            Run the studio.
            <br />
            <span className="text-(--gold)">Tell the story.</span>
          </p>
          <ul className="grid gap-3 text-sm text-white/80">
            {FEATURES.map((f) => (
              <li key={f.text} className="flex items-center gap-3">
                <span className="grid size-8 place-items-center rounded-lg bg-white/10 text-(--gold) backdrop-blur">
                  <f.icon className="size-4" />
                </span>
                {f.text}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </main>
  );
}
