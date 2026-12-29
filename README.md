# Mummified

Mobile-first BAC pacing helper. It estimates a rough promille curve from Widmark-style inputs and nudges you when a next sip might keep you near a target.

**All BAC / promille values are rough educational pacing estimates only — not medical advice, and not a measure of fitness to drive.**

The app works fully offline in the browser with `localStorage`. Optional [Supabase](https://supabase.com/) sync lets friends share a room code and see each other's rough status.

## Local development

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

```bash
npm run build
npm run preview
```

## GitHub Pages

This repo is set up for a project site at `https://pinjakam.github.io/Mummified/`. Production builds use `base: '/Mummified/'` in `vite.config.ts`.

1. Push `main` to [github.com/pinjakam/Mummified](https://github.com/pinjakam/Mummified).
2. In the GitHub repo: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. The workflow in `.github/workflows/pages.yml` builds and deploys on each push to `main`.

Manual alternative:

```bash
npm run build
npx gh-pages -d dist
```

## Optional Supabase setup

1. Create a free Supabase project.
2. Copy `.env.example` to `.env` and set:

```bash
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_ANON_KEY
```

3. In the SQL editor, run:

```sql
create table rooms (
  code text primary key,
  created_at timestamptz default now()
);

create table room_members (
  room_code text references rooms(code) on delete cascade,
  member_id text not null,
  display_name text,
  target_promille numeric,
  estimated_promille numeric,
  next_drink_at timestamptz,
  updated_at timestamptz default now(),
  primary key (room_code, member_id)
);

alter table rooms enable row level security;
alter table room_members enable row level security;

create policy "rooms readable" on rooms for select using (true);
create policy "rooms insertable" on rooms for insert with check (true);
create policy "members readable" on room_members for select using (true);
create policy "members writable" on room_members for insert with check (true);
create policy "members updatable" on room_members for update using (true);
create policy "members deletable" on room_members for delete using (true);

alter publication supabase_realtime add table room_members;
```

4. For optional username + password login (no magic links):

   - Authentication → Providers → Email: enable, **disable Confirm email**.
   - The app maps `username` to `username@users.mummified.app` internally.

Room codes work without login. Username auth is optional.

Restart `npm run dev` after changing `.env`.

## Calculation notes

`src/lib/bac.ts` uses a practical Widmark model:

- Alcohol grams = volume ml × ABV × 0.789
- Distribution factor `r`: 0.68 male, 0.55 female, 0.615 otherwise
- Linear absorption over ~30 min, or ~60 min after a meal
- Elimination ≈ 0.15‰ per hour

Pacing suggests at most about one serving at a time and waits while a drink is still absorbing, so the estimate is less likely to overshoot the target.

## Sleep / alarms

Browsers cannot reliably ring while a phone is locked. Active pacing mode offers Screen Wake Lock, an in-app chime, a visual pulse, and optional notifications. Keep the tab open, or check back every few minutes.
