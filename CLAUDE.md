# CLAUDE.md

Guidance for Claude Code working in this repository. Technical context only.

## Stack

- Next.js 14 (App Router, `src/app/`), React 18, TypeScript and JSX files, Tailwind CSS.
- Supabase (PostgreSQL) as the database. The `@supabase/supabase-js` client is used directly.
- Zustand for client state. Persisted state lives in browser localStorage.
- Recharts, framer-motion, lucide-react, date-fns.
- OneSignal for push notifications (`OneSignalSDKWorker.js`).
- Deployed on Vercel. Node dependencies are managed with npm (`package-lock.json` is committed).

Scripts: `npm run dev`, `npm run build`, `npm run start`, `npm run lint`.

## Layout

- `src/app/`: App Router routes and API routes (`src/app/api/...`).
- `src/components/`: UI components, including `Dashboard.jsx`, `SignIn.jsx`, and the planner and scheduling components.
- `src/lib/`: shared helpers and the Supabase client.
- `scripts/`: small standalone Node scripts (`scheduling-flag.js`, `tab-order.js`).
- `public/`: static assets.

## Import rules

- The codebase uses **relative imports only** (`../lib/...`). There are no `@/` path aliases, and `tsconfig.json` defines none. An `@/` import will not resolve, and in this project it has caused silent build failures on the deployed version while local dev still worked.
- Before committing a new file, confirm it is physically in the repo. An imported file that is missing from git makes the Vercel build fail on the old version without an obvious error.

## Environment variables

- Secrets must never use the `NEXT_PUBLIC_` prefix. Anything `NEXT_PUBLIC_` is bundled into client-side JavaScript.
- Known issue: `src/components/Dashboard.jsx` reads `NEXT_PUBLIC_NOTION_SYNC_SECRET` in the browser. This exposes the sync secret to clients. Move the call behind a server route that holds the secret.
- Calendar secrets (for example `GOOGLE_CALENDAR_SECRET`) are backend-only.
- Real values live in `.env.local` and in Vercel. Do not commit them. `.gitignore` already excludes `.env*.local`.

## Database and auth

- The app does **not** use Supabase Auth. `auth.uid()` always returns null, so RLS policies that depend on it do not work here.
- RLS policies use `USING (true)`. Admin access is enforced in the components by comparing the user against the admin ID, which is stored outside this file.
- The `food_nutrients` table caches USDA FoodData Central responses. When the API route starts returning a new nutrient for foods that are already cached, the cache must be cleared with `TRUNCATE food_nutrients;` before the new field appears.
- Install order for database-dependent features: run the SQL migrations in Supabase first, then replace `store.ts`, then add the new component files, and apply Dashboard patches last.

## Working rules

- Make surgical edits with exact line changes for small patches. For larger changes, provide complete file replacements.
- Before handing off code, run an esbuild or `tsc` syntax check and `npm run build`.
- During refactors, do not drop existing features. If something is removed by accident, restore it.
- For a large feature, write a short approach proposal before implementing it.
- Flag scope creep explicitly and offer a "build now vs. defer" split instead of building everything requested.
- Project files outside the repo can be out of date. Fetch the current file before making a surgical edit to a component such as `Onboarding.jsx`.
