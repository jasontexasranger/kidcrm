# HomeCrew

A mobile-first family chores and schedule app built with Next.js, Supabase, and Vercel.

## What is included

- Parent magic-link sign in with Supabase Auth
- Parent setup for a family name, family code, and shared kid PIN
- Parent dashboard to create kids, chores, recurring chores, events, and approve completed chores
- Kid login by family code, name selection, and shared family PIN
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
3. In Supabase Auth settings, add these redirect URLs:
   - `http://localhost:3000/auth/callback`
   - your Vercel production URL with `/auth/callback`
4. Copy `.env.example` to `.env.local` and fill in the values.
5. Install dependencies and start the app:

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

Parents are real Supabase Auth users. Kids are intentionally lightweight: after the family PIN is verified on the server, they receive a signed HTTP-only cookie. The database PIN is hashed with `pgcrypto`, and row-level security limits normal parent reads and writes to their own family.

The first product version keeps scheduling simple: chores can be one-time, daily, or weekly. The SQL function `kid_chores_between` expands those recurring chores into dated occurrences for kid screens.
