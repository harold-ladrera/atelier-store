# Atelier Store

Next.js 16 (App Router, TypeScript, Tailwind v4) · Better Auth · Drizzle ORM · Neon Postgres.

## Setup

```bash
npm install
cp .env.example .env.local   # fill in DATABASE_URL, then: npx auth secret
npm run dev
```

## Structure

```
src/
  app/api/auth/[...all]/route.ts   Better Auth route handler
  db/index.ts                      Drizzle client (neon-http)
  db/schema/index.ts               Schema barrel (empty)
  lib/env.ts                       Zod-validated server env
  lib/auth/index.ts                Better Auth server instance
  lib/auth/client.ts               Better Auth React client
drizzle.config.ts                  drizzle-kit config → ./drizzle
```

## Scripts

| Script | Purpose |
| --- | --- |
| `dev` / `build` / `start` | Next.js |
| `lint` / `typecheck` | ESLint / `next typegen` + `tsc` |
| `auth:generate` | Generate Better Auth tables → `src/db/schema/auth.ts` (then re-export it from `src/db/schema/index.ts`) |
| `db:generate` / `db:migrate` | Create / apply SQL migrations |
| `db:push` / `db:studio` | Push schema directly / open Drizzle Studio |

Note: the Better Auth CLI can't load config files that import `server-only`, so the auth/db/env modules don't use it.
