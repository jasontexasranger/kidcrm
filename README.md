# HomeCrew

A mobile-first family chores and schedule app built with Next.js, Supabase, and Vercel.

## What is included

- Parent PIN sign in seeded with Jason and Jodi
- Parent setup for a family name, family code, and shared kid PIN
- Parent dashboard to create kids, chores, recurring chores, events, and approve completed chores
- Kid login by family code, name selection, and shared family PIN for first login
- Kids can set their own PIN after first login
- Kid view for today’s chores and this week’s schedule
- Dog feeding rotation that can populate the family schedule
- Dog feeding creates morning and night 5-point chores when it populates the schedule
- Dog poop rotation with a kid-visible “next pickup” alert worth 5 points
- Supabase schema with row-level security, PIN hashing, recurring chore expansion, and point awards

## Local setup

1. Create a Supabase project.
2. Open the Supabase SQL editor and run `supabase/schema.sql`.
   - If you already ran the first schema before dog duties were added, run `supabase/dog-duties-migration.sql` instead of rerunning the full schema.
   - If you already ran the dog duties migration before point awards were added, also run `supabase/dog-duty-points-migration.sql`.
   - If you already deployed before parent PIN login and kid PINs were added, also run `supabase/pin-auth-migration.sql`.
3. Parent PINs are seeded by the PIN auth migration:
   - Jason: `192398`
   - Jodi: `5472`
4. Supabase Auth redirect URLs are no longer needed for parent login.
5. Copy `.env.example` to `.env.local` and fill in the values.
6. Install dependencies and start the app:

```bash
npm install
npm run dev
```

6. Open `http://localhost:3000`.

## Environment variables

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
KID_SESSION_SECRET=
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

Use a long random value for `KID_SESSION_SECRET`. The Supabase service role key is only used by server routes and server actions. Never expose it in browser code.

## Deploy on Vercel

1. Push this project to GitHub.
2. Import it in Vercel.
3. Add the same environment variables in Vercel Project Settings.
4. Set `NEXT_PUBLIC_SITE_URL` to your production URL.
5. Deploy.

## Supabase notes

Parents and kids use lightweight PIN sessions stored in signed HTTP-only cookies. Parent and kid PINs are hashed with `pgcrypto`; service-role server routes perform trusted reads and writes.

The first product version keeps scheduling simple: chores can be one-time, daily, or weekly. The SQL function `kid_chores_between` expands those recurring chores into dated occurrences for kid screens.
