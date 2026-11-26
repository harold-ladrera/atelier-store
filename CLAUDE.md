# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Stack

Next.js 16.4 (App Router, React 19.3, TypeScript, Tailwind v4) · Better Auth · Drizzle ORM · Neon Postgres (serverless HTTP driver) · Zod 4.

Next.js here is newer than most training data — check `node_modules/next/dist/docs/` before using a Next API (see AGENTS.md). Notably `next.config.ts` enables `cacheComponents` and `partialPrefetching`, and route/layout props use the generated global types (e.g. `LayoutProps<"/">`) produced by `next typegen`.

## Commands

```bash
npm run dev          # dev server (Turbopack); also rewrites AGENTS.md
npm run build
npm run lint         # ESLint 9 flat config (next core-web-vitals + typescript)
npm run typecheck    # next typegen && tsc --noEmit
npm run db:generate  # create SQL migration in ./drizzle from schema changes
npm run db:migrate   # apply migrations
npm run db:push      # push schema directly (no migration file)
npm run db:studio
npm run auth:generate  # regenerate Better Auth tables -> src/db/schema/auth.ts
```

There is no test runner configured yet.

Setup: copy `.env.example` to `.env.local`, set `DATABASE_URL` (Neon **pooled** connection string), and generate `BETTER_AUTH_SECRET` with `npx auth secret`.

## Architecture

- **Env** — `src/lib/env.ts` validates `process.env` with Zod at import time and throws on invalid values. Import `env` from `@/lib/env` instead of reading `process.env` directly. New env vars must be added to both the schema and `.env.example`.
- **Database** — `src/db/index.ts` exports a single Drizzle client `db` (neon-http, `casing: "snake_case"`) with the full schema attached. Define tables in camelCase TS under `src/db/schema/` and re-export them from `src/db/schema/index.ts` (the barrel is what both `db` and drizzle-kit see). `drizzle.config.ts` loads `.env.local` then `.env` and also uses `snake_case` casing — keep the two in sync.
- **Auth** — `src/lib/auth/index.ts` is the Better Auth server instance (Drizzle adapter, `pg`). No sign-in methods or plugins are configured yet; `nextCookies()` must remain the **last** plugin. `src/app/api/auth/[...all]/route.ts` mounts it; `src/lib/auth/client.ts` is the same-origin React client. After changing auth config/plugins, run `npm run auth:generate`, ensure `export * from "./auth"` is present in the schema barrel, then generate/apply migrations.
- **`server-only` is deliberately not used** in the auth/db/env modules because the Better Auth CLI can't load config files that import it. Don't add it to those modules or anything they import.
- Path alias: `@/*` → `src/*`.
- Tailwind v4 is wired through the `@tailwindcss/turbopack` loader in `next.config.ts` (no PostCSS config); styles start from `src/app/globals.css`.
