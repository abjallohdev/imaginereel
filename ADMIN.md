# Admin dashboard

At `/admin`: every event sign-up, call-back request and enquiry, with search, filters, status,
private notes, deletion and CSV export, plus an email alert for each new one. **Events** lets you
add and edit events, upload flyers and control the pop-up.

You create the accounts and enter the keys yourself. Never commit keys or send them in chat.

## 1. Supabase (database and login)

1. Create a project at <https://supabase.com>. Pick the region closest to your visitors.
2. **SQL Editor** → paste all of `supabase/schema.sql` → **Run**.
3. **Authentication → Sign In / Providers** → turn **off** "Allow new users to sign up".
4. **Authentication → Users → Add user**: your email and a strong, unique password
   (tick auto-confirm).
5. Give that account dashboard access, in the SQL Editor:

   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'you@example.com';
   ```

6. **Project Settings → API keys**: copy the project URL, the publishable key and the secret key.
7. For **Events**: in the SQL Editor, also run all of `supabase/002-events.sql`. It creates the
   events table and image storage, and copies in the current event.

These steps are only for the first admin; add everyone else from the **Staff** page.
There is no "forgot password" link: an admin resets it on the Staff page. If the only admin is locked
out, reset it from the Supabase dashboard.

Once `011-roles.sql` has been run, a row added by hand is only a **Viewer**. To make someone a Super
Admin from the SQL Editor:

```sql
update public.admins set role = 'super_admin'
where user_id = (select id from auth.users where email = 'you@example.com');
```

## 2. Email alerts (Resend)

Each new enquiry is saved to the dashboard and emailed to the studio; replying to that email replies
to the person who wrote.

1. Create an account at <https://resend.com> with the address that should receive enquiries.
2. Create an API key.
3. In `.env.local` set `RESEND_API_KEY` to the key and `LEAD_NOTIFY_TO` to that address.
4. Run `npm run test:email`. It sends one test message and saves nothing.
5. To send to other addresses, verify your domain in Resend (DNS records), then set
   `LEAD_NOTIFY_FROM` to an address on it.

## 3. Environment variables

Locally in `.env.local`; online in Vercel → Project → Settings → Environment Variables.

| Name | Value |
| --- | --- |
| `SUPABASE_URL` | Project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Publishable (or legacy `anon`) key |
| `SUPABASE_SECRET_KEY` | Secret (or legacy `service_role`) key. Full database access: keep private |
| `RESEND_API_KEY` | Optional |
| `LEAD_NOTIFY_TO` | Who gets alerts; separate several with commas |
| `LEAD_NOTIFY_FROM` | An address on your verified domain; empty uses Resend’s test sender |
| `NEXT_PUBLIC_SITE_ORIGIN` | The live website address (`https://www.imaginereelstudios.com`) |
| `ADMIN_HOST` | Optional. The dashboard's own subdomain (`admin.imaginereelstudios.com`) |

Restart (or redeploy) after changing them.

## 4. Check it

1. `npm run dev`, submit the sign-up card, then sign in at <http://localhost:3000/admin>.
2. Confirm the entry is there and the alert email arrived.

## 5. Go live (Vercel)

Push the repository to a **private** Git host (it contains the TYPOGRAPH PRO font files) and import
it in Vercel. Vercel's free Hobby plan is for non-commercial use, so a studio needs Pro.

### The dashboard on its own subdomain

1. In Vercel → Project → Settings → Domains add `www.imaginereelstudios.com`,
   `imaginereelstudios.com` (redirecting to `www`) and `admin.imaginereelstudios.com`.
2. At Squarespace → the domain → DNS settings, delete the **Squarespace Defaults** preset and add
   the records Vercel shows (an A record for `@`, CNAMEs for `www` and `admin`). Keep any MX and
   TXT records used by email.
3. For **Production only**, set `ADMIN_HOST=admin.imaginereelstudios.com` and
   `NEXT_PUBLIC_SITE_ORIGIN=https://www.imaginereelstudios.com`, then redeploy.

With `ADMIN_HOST` set, the subdomain's front page goes to the dashboard, `/admin` on the website
goes to the subdomain, and **View website** returns to the website. Dashboard addresses keep
`/admin` in them. Add the `admin` domain in Vercel **before** setting `ADMIN_HOST`, or `/admin`
will send people to an address that doesn't answer yet. To undo it, remove the setting and redeploy.

## Managing events

- The website shows the **next published event that hasn't ended**. Others wait their turn; drafts
  stay private. With none, the event sections, pop-up and nav link disappear.
- Times are GMT (Sierra Leone time).
- The pop-up needs a flyer. It stops at the time you set, or when the event ends.
- Saving updates the website straight away. Edits made directly in Supabase, and events ending,
  take about a minute to show.
- Uploaded images are public, even for drafts, to anyone who has the address. Removing or deleting
  leaves the file in Supabase Storage (`event-media`); delete it there if it must go.

## Finding your way

**Today** and **Enquiries** sit at the top of the sidebar, followed by groups for each kind of job:
**Work** (projects, tasks, clients, contracts, portfolio), **Schedule** (studio calendar, crew,
equipment), then **Money**, **Website** and **Settings** for the roles that use them. Click a group's
name to open or close it; your choice is remembered in that browser. On a phone, Projects opens as a
list (the Board tab is still there). A project page has Overview, Workflow, Files, Schedule, Paperwork and Money tabs.

## Today

The dashboard opens on **Today**, with buttons to add a project, client, quote or room booking (each
shown only to roles that can use it). It shows bookings, who and what is out, deliverables and tasks that are
late or due within a week and, for admins, unpaid balances and new enquiries.

## Studio management

Run all of `supabase/003-studio.sql` in the SQL Editor once. Existing accounts stay admins.

### Who can do what

See **Roles and permissions** below.

### Staff accounts

**Staff** (admins only) adds people, changes roles, resets passwords and removes access. A new
account gets a temporary password that is shown **once**: pass it on privately and ask the person to
change it (account menu, bottom left → **Change password**). You can't demote or remove yourself, so
there is always an admin. Only a Super Admin can create, change or remove admin accounts.

Resetting a password may not end sessions that are already signed in. To shut someone out at once,
**Remove** them: every request checks that they are still on the team.

Only the very first admin is created by hand (steps 4–5 above).

### Getting started

1. **Studio calendar → Add room** for each space you rent out.
2. **Studio calendar → New booking**: room, who rented it, from and until. The database refuses double
   bookings; cancelled ones free the slot. Times are GMT.
3. **Crew** and **Equipment**: add people and kit, then assign them. No one can be in two places at once.
4. **Projects**: add deliverables (with due dates and file links) and tasks. Link bookings and
   assignments to a project to see its schedule.
5. **Finance** (admins): record four kinds of entry — *agreed fee* (what a client will pay),
   *payment received*, *budget* (planned cost) and *expense*. Link them to a project or booking so
   outstanding balances are worked out per job. SLE and USD are totalled separately.

Finance here is a tracker, not accounting software: it makes no invoices and handles no tax.

## Pages and images

Run all of `supabase/004-content.sql` once. Then **Pages & images** (admins only) edits the opening
screen, services, process, space hire, contact details and each section's background image.

- Saving updates the website straight away. **Restore original** brings back the built-in text and art.
- Text lengths are limited so that each section still fits one screen.
- Photos are shrunk to 2560px in your browser before upload, which also removes location data.
  Use wide photos with the subject near the middle; "Keep in view on phones" chooses the crop.
- One upload serves both desktop and phone.
- Only use photos you have the right to publish, with the consent of anyone recognisable.
- Replaced images stay in Supabase Storage (`site-media`) until you delete them there.

Not editable here: the menu labels, the wordmark and logo, and the legal pages.

The headings above the **Our work** and **Services & pricing** sections are edited here too. Run
`supabase/012-section-headings.sql` once first.

**Social links** (Instagram, Facebook, YouTube, TikTok, X, LinkedIn, WhatsApp) are added under
**Pages & images → Social links**. Run `supabase/014-social-links.sql` once first. Only the addresses
you fill in appear, at the foot of the home and About pages.

## Clients, pipeline and activity log

Run all of `supabase/005-crm.sql` once. **Do this before using the updated dashboard:** until then,
saving bookings and projects fails. Existing projects are carried across (planning → lead, active →
production, on hold → booked and on hold, completed → delivered, cancelled → lost), and typed client
names become client records.

- **Clients:** contacts and how each found you. Win rate = projects booked or beyond, out of those
  booked-or-beyond plus lost. Link a booking to a client record to see it on their page.
- **From an enquiry:** open it and choose *Add client and project*. An existing client with the same
  email is reused.
- **Pipeline:** Lead → Quote → Booked → Production → Post → Delivered → Paid, or Lost. Drag cards on
  the board, or use a card's menu. "Paid" is set by you; it is not derived from payments.
- **Activity log** (admins): the database records additions, changes and deletions itself, and no one
  can edit entries from the dashboard. Contact details, notes and enquiry names are not copied into
  it; client, project and other record names are, and remain after deletion. Changes made by hand in
  Supabase show as "Website or database". It starts from when you run the script.

## Quotes, invoices, receipts and payouts

Run all of `supabase/006-billing.sql` once. Everything here is for admins only.

First fill in **Quotes & invoices → Billing details**: name, address, how to pay, terms and any tax.

- **Quote → invoice:** write a quote, *Issue* it (it gets a number), mark it accepted, then *Create
  invoice*. You can also invoice directly.
- **Issued documents can't be edited.** A wrong invoice is voided and a new one written. One with
  payments must have them removed first (in Finance) before it can be voided.
- Issuing an invoice records the **agreed fee** in Finance. Don't also type that fee in by hand.
- **Payments** are recorded on the invoice; each gets a numbered receipt. Overpayment is refused.
- **Print / PDF** opens a clean page: use your browser's *Save as PDF*. *Email* and *Remind* open
  your own mail app with the message written; attach the PDF yourself. Nothing is sent automatically.
- **Expense receipts:** in Finance, attach a photo or PDF to an expense. They are stored privately.
- **Crew payouts:** set each person's day or hour rate, then turn finished assignments into payouts
  (*From schedule*). *Pay* records the expense in Finance; *Mark unpaid* removes it. A day rate
  counts each calendar day an assignment touches.

This is not accounting software. It does not file tax, run payroll deductions or move money. Ask
your accountant what your invoices and receipts must show, and keep your own backups.

## Equipment and crew availability

Run all of `supabase/007-equipment.sql` once. **Do this before using the updated dashboard.**

- **Equipment:** admins add items, with insurer, policy and expiry, service date and, for kit you rent
  in, who from and until when. Staff can check items out and back in and log maintenance.
- **Check out** to a crew member or a typed name (use *Rented out* for clients). An item has one
  holder at a time. **Check in** can note damage and open a repair in the same step.
- **Maintenance:** an open job marks the item "in repair" and blocks check-out; finishing it frees the
  item. *Record cost* (admins) adds the expense to Finance.
- **Time off** (Crew): days someone can't work. They can't be assigned then, and time off
  can't be added over existing work. **Availability** shows two weeks at a glance.
- **Reminders** appear on Today: late returns, service due within 14 days, insurance ending within 30
  and hire ending within 7. They are not emailed.

Check-outs are separate from schedule assignments: assigning a camera to a shoot doesn't check it out.

## Contracts, releases and licences

Run all of `supabase/008-legal.sql` once.

- **Contracts & releases** records each document, who it is with, its status (needed → drafted →
  sent → signed), validity dates and a signed copy (PDF or photo, stored privately).
- List what a job needs as **Needed** on its project page; it stays flagged until signed.
- **Staff** see and manage talent releases, location releases and permits, and music licences. Client
  and crew contracts, NDAs, insurance and other documents are for admins. Only admins delete.
- **Reminders** on Today: expired, expiring within 30 days, and anything unsigned on a project that
  is booked or underway. They are not emailed.
- Replacing a file keeps the old one in Supabase Storage (`agreements`).

This keeps track of paperwork. It does not write contracts, collect signatures or tell you what the
law requires: have a lawyer provide your templates and say how long to keep them.

## Services, portfolio and testimonials

Run all of `supabase/009-public-content.sql` once, in the Supabase SQL editor.

- **Services & pricing** (Website menu, admins): name, category, pricing (price on request, fixed,
  starting from, per hour, per day or package), add-ons, delivery time. A service appears on
  the website only when **Show on the website** is Yes. "Price on request" stores no figure.
- **Portfolio** (Work menu, everyone): staff add a piece and **Send for approval**; only an admin can
  publish it, and only with a cover picture and the client's agreement. Staff cannot change or delete a
  published piece. To send one back, set it to Draft and write a review note. Today shows admins how
  many are waiting.
- **Testimonials** (Website menu, admins): published only when the person agreed to be quoted.
- **Website:** the home page has a **Work** section (published pieces, then testimonials) and a
  **Services** section, each running sideways: scroll, swipe, or use the arrows. A section and its menu
  link appear only once it has something in it. Changes show at once.
- **Enquiries:** the contact form ends with an optional step for service, budget and preferred date.
  "Enquire" on a service fills in the service. Turning an enquiry into a project carries these over.

Cover pictures are stored in a public bucket: anyone who has a picture's long, random address can
open it, even before the piece is published, and removing a piece does not delete its picture. Upload
only finished, shareable images; delete files in Supabase, Storage, `portfolio-media`.

**Gallery.** Everything published under **Portfolio** also appears on the website's **Gallery** page
(`/gallery`). For a video, add a cover picture and paste its YouTube address under "Link to watch or
listen": it plays on the page and can be opened on YouTube. A direct `.mp4` or `.webm` address plays
too; any other link opens in a new tab.

## Production workflow

Run all of `supabase/010-production.sql` once, after 009. **Do this before using the updated
dashboard:** saving a project or task needs it.

- **Stages:** Enquiry, Quotation, Approved, Pre-production, Production, Post-production, Client
  review, Delivered, Paid (and Lost). Move a project on from its page or by dragging on the board.
- **Reference:** every project gets one (`IR-2026-001`), numbered per year and never changed.
- **Overview tab:** brief, objectives, project manager, team and their roles, client deliverables.
- **Workflow tab:** tasks and files by stage. A task has an owner (from the crew list, or a typed
  name), a due date and a status.
- **Files tab:** PDFs and photos up to 4 MB, stored privately, or a link for anything larger (video,
  project files, documents). All staff can see them, so keep contracts under Paperwork. Staff can
  remove only what they added. Deleting a whole project leaves its stored files behind in Supabase,
  Storage, `project-files`.
- **Tasks** (Work menu): open, mine, overdue and done, across all projects. "Mine" matches the email
  on a crew record with the email you sign in with.
- The agreed fee stays under the Money tab, which only admins see.

## Roles and permissions

Run all of `supabase/011-roles.sql` once, after 010. Existing admins become **Super Admins** and
existing staff become **Project Managers**; narrow people's roles afterwards on the Staff page. If
you ever re-run an earlier SQL file, run 011 again.

| Role | Can change |
|---|---|
| Super Admin | Everything, including other admins |
| Administrator | Everything, and staff accounts below admin |
| Project Manager | Projects, tasks, clients, bookings, assignments, check-outs, releases, portfolio drafts |
| Producer | The same, except client records |
| Photographer / Videographer | Tasks, deliverables, files, check-outs, releases, portfolio drafts |
| Video Editor | Tasks, deliverables, files, portfolio drafts |
| Finance Officer | Quotes, invoices, payments, receipts, payouts, rates |
| Sales / Marketing | Enquiries, clients, projects, bookings |
| Equipment Manager | The kit list, check-outs, repairs, assignments, time off |
| Content Manager | Website pages, events, services, testimonials, portfolio publishing |
| Viewer | Nothing |

- Everyone on the team can **see** projects, clients, schedules, equipment and the portfolio.
- **Money** is seen only by admins and Finance Officers; **enquiries** only by admins and Sales.
- **Deleting** records stays with admins, apart from a few small things (team members on a project,
  time off, and the money, services or testimonials a role itself manages).
- Rooms, the crew list, staff accounts and the activity log are for admins.
- The database enforces this, not only the screens.

## Staff attendance

Run `supabase/013-attendance.sql` once, after 012.

**Set up**

1. Add each person under **Crew**, if they aren't there already.
2. **Attendance → Setup → Give login**: enter their email and choose salaried or freelance. A new login
   gets a temporary password, shown once. It can clock in and see its own record, nothing else. If the
   email belongs to a dashboard account, that account is used and its password doesn't change.
3. On the tablet that stays at the studio, sign in to the dashboard, open **Attendance → Setup** and
   choose **Use this device as the screen**. You are signed out on it and it shows only the code.
   Keep it plugged in, online, and set never to sleep. If staff should use your main address, set the
   screen up on that address: the code points to whichever address the screen was opened at.

**Each day** staff point their phone camera at the screen, sign in the first time, and tap **Clock in**
or **Clock out**. The code changes every 30 seconds and after each clock-in. After scanning they have
two minutes to tap.

**Managers** (administrators and project managers) see under **Attendance**:

- who is in the building now (staff only, not visitors)
- anyone who clocked in over 12 hours ago and never clocked out, listed under **Check**
- each day's times, with a warning where one phone was used by two people
- **Add entry** and **Edit** for flat batteries and forgotten clock-outs; a reason is required, and
  your name is kept with it

All times are GMT. Clocking in needs internet on the phone and the screen. **Remove login** stops
someone clocking in and keeps their past records; removing a dashboard account on the Staff page does
the same. Lost or replaced tablet: remove its screen under Setup.

Tell staff what is recorded, who can see it and how long you keep it.

Not built yet: expected start times and lateness, freelance call times, shoot leads marking people
present, and monthly reports or exports.

## Good to know

- A free Supabase project pauses after a period of inactivity. While paused, sign-ups fail and
  visitors are asked to email instead. Check it before the event, or use a paid plan.
- Without Supabase or `LEAD_WEBHOOK_URL`, a production site refuses submissions rather than
  silently losing them.
- Spam protection is a hidden honeypot field only. If bots get through, add rate limiting or a
  CAPTCHA.
- These records are people's personal data: give access sparingly, delete what you no longer need
  or are asked to remove, and treat CSV downloads with the same care.
