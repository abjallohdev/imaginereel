# iMAGiNEREEL STUDiOS

A chaptered, scroll-choreographed website for a creative studio in Sierra Leone: its Frontier 1.0
event, film, audio and photography services, space hire and lead-capture forms.

## Before going live

1. Confirm the contact details. The flyer prints the phone as `+232 (0075077627)`, used here as
   `+232 75 077627`, and the email and website are on different domains.
2. Approve the copy at `/admin/content` (built-in defaults are in `src/lib/site-content.ts`): the
   service and hire descriptions are drafts. A few form lines live in their components.
3. Replace the abstract backdrops with real photography at `/admin/content`, and the bulb mark
   (cropped from the flyer) and wordmark in `public/assets/` with the original logo files.
4. Have the privacy policy and disclaimer written properly.
5. Connect the admin dashboard ([ADMIN.md](ADMIN.md)): until then a production site has nowhere
   to keep sign-ups and enquiries and will refuse them.
6. Events, including the flyer pop-up, are managed at `/admin/events` (see [ADMIN.md](ADMIN.md)).
   Until `supabase/002-events.sql` has been run, the built-in Frontier 1.0 event is shown.

## Typography

Headlines and figures use **TYPOGRAPH PRO** (`src/fonts/`, © Aleksandar Petkov Aleksandrov);
text uses **Inter**. The supplied files are flagged "preview & print" embedding only and came
without a licence: **confirm you hold a web licence before publishing.**

## Stack

- **Next.js 16** (App Router, React 19, TypeScript, Tailwind v4)
- **GSAP** (`gsap` + `@gsap/react`, incl. ScrollTrigger, ScrollSmoother, SplitText) — all animation and chapter-to-chapter scrolling
- **shadcn/ui** — `Input`, `Textarea`, `Select`, `Dialog`, `Field`, `Button`
- **react-hook-form + zod** — every form is schema-validated on the client and again in `/api/lead`

## Getting started

```bash
npm install
cp .env.example .env.local   # optional
npm run dev
```

## Structure

| Path | What it is |
| --- | --- |
| `src/app/(site)/page.tsx` | Page composition (one component per chapter) |
| `src/app/api/lead/route.ts` | Lead intake: zod validation, honeypot, saves to Supabase, email alert |
| `src/app/admin/`, `src/lib/admin/` | Password-protected enquiries dashboard |
| `src/lib/studio/`, `src/components/studio/` | Clients, bookings, projects, scheduling, finance and billing |
| `supabase/*.sql` | Tables and row-level security, run in order |
| `src/lib/motion/engine.ts` | GSAP editorial engine: smooth scroll, scrubbed/mirrored reveals, hero entrance, preloader, wheel/key/touch chapter snapping, deep links |
| `src/lib/motion/tuning.ts` | Every hand-tuned timing constant |
| `src/lib/schemas.ts` | zod schemas for all forms and the API payload |
| `src/components/forms/` | Enquiry card (updates ⇄ call-back morph) and the multi-step contact form |
| `src/components/site/` | Header/menu, hero, event, cinematic chapters, space hire |
| `src/styles/` | Editorial CSS carried over from the original build (`site.css`), plus shadcn glue |

## Notes

- Honours `prefers-reduced-motion`: no smooth scroll, snapping or reveals.
- Booking opens `NEXT_PUBLIC_CALENDLY_URL` inside a shadcn Dialog; unset, it goes to the contact form.
- Analytics: set `NEXT_PUBLIC_GTM_ID` to load GTM; conversions are always pushed to `dataLayer`.

## Git workflow

Work happens on feature branches off `main` and lands via pull request using Conventional Commits
(`feat:`, `fix:`, `chore:`, `style:`…).

Branch and commit conventions are in [CONTRIBUTING.md](CONTRIBUTING.md).
