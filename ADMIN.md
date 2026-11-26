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

Repeat steps 4–5 for each staff member. To remove someone, delete their user under Authentication.
There is no "forgot password" page: reset passwords from the Supabase dashboard.

## 2. Email alerts (optional, Resend)

1. Create an account at <https://resend.com> and verify your sending domain (DNS records).
2. Create an API key.

## 3. Environment variables

Locally in `.env.local`; online in Vercel → Project → Settings → Environment Variables.

| Name | Value |
| --- | --- |
| `SUPABASE_URL` | Project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Publishable (or legacy `anon`) key |
| `SUPABASE_SECRET_KEY` | Secret (or legacy `service_role`) key. Full database access: keep private |
| `RESEND_API_KEY` | Optional |
| `LEAD_NOTIFY_TO` | Who gets alerts; separate several with commas |
| `LEAD_NOTIFY_FROM` | An address on your verified domain |
| `NEXT_PUBLIC_SITE_ORIGIN` | The live address, used for the dashboard link in alerts |

Restart (or redeploy) after changing them.

## 4. Check it

1. `npm run dev`, submit the sign-up card, then sign in at <http://localhost:3000/admin>.
2. Confirm the entry is there and the alert email arrived.

## 5. Go live (Vercel)

Push the repository to a **private** Git host (it contains the TYPOGRAPH PRO font files) and import
it in Vercel. Vercel's free Hobby plan is for non-commercial use, so a studio needs Pro.

## Managing events

- The website shows the **next published event that hasn't ended**. Others wait their turn; drafts
  stay private. With none, the event sections, pop-up and nav link disappear.
- Times are GMT (Sierra Leone time).
- The pop-up needs a flyer. It stops at the time you set, or when the event ends.
- Saving updates the website straight away. Edits made directly in Supabase, and events ending,
  take about a minute to show.
- Uploaded images are public, even for drafts, to anyone who has the address. Removing or deleting
  leaves the file in Supabase Storage (`event-media`); delete it there if it must go.

## Good to know

- A free Supabase project pauses after a period of inactivity. While paused, sign-ups fail and
  visitors are asked to email instead. Check it before the event, or use a paid plan.
- Without Supabase or `LEAD_WEBHOOK_URL`, a production site refuses submissions rather than
  silently losing them.
- Spam protection is a hidden honeypot field only. If bots get through, add rate limiting or a
  CAPTCHA.
- These records are people's personal data: give access sparingly, delete what you no longer need
  or are asked to remove, and treat CSV downloads with the same care.
