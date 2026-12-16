# Abuse Protection Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Limit failed sign-ins, sign-ups per network, and total AI calls per day, using counters in Postgres.

**Architecture:** A `RateLimitHit` table plus `src/lib/rate-limit.ts` (count/record/IP). Sign-in checks run in Auth.js `authorize()`, sign-up checks in its server action, and the site-wide AI cap in `reserveAiUse()`.

**Tech Stack:** Next.js 16, Auth.js v5, Prisma 7, Vitest (prisma mocked with `vi.mock`).

**Spec:** `docs/superpowers/specs/2026-12-16-abuse-protection-design.md`

## Global Constraints
- Failed sign-ins: 5 per email and 30 per IP per 15 min. Only failures are recorded.
- Sign-ups: 20 per IP per hour.
- AI: `AI_GLOBAL_DAILY_LIMIT` (default 300) per UTC day, across all users.
- Copy:
  - "Too many attempts. Wait 15 minutes and try again."
  - "Too many sign-ups from this network. Try again in an hour."
  - "The AI tools have reached today's limit for the whole site. They reset at midnight UTC."
- The owner does all commits: no commit steps.

## Review Focus
- No `x-forwarded-for` header (local dev): `clientIp` returns `"unknown"` and the limits still apply (Task 1 test).
- `x-forwarded-for: "1.2.3.4, 10.0.0.1"`: uses the first address, trimmed (Task 1 test).
- An email typed with different case counts as the same key, because keys use the normalised email from `credentialsSchema` (Task 2, via `authorize` parsing first).
- An `AI_GLOBAL_DAILY_LIMIT` that is unset or not a number falls back to 300 (Task 3 test).
- The user cap and the site cap give different messages (Task 3: `reason` "USER" vs "SITE").

---

### Task 1: Rate-limit module + table

**Files:**
- Modify `prisma/schema.prisma`: add `model RateLimitHit { id String @id @default(cuid()); key String; createdAt DateTime @default(now()) @map("created_at"); @@index([key, createdAt]); @@index([createdAt]); @@map("rate_limit_hits") }`.
- Create `src/lib/rate-limit.ts`. Test: `tests/rate-limit.test.ts`.

**Produces:**
- `LIMITS = { signinEmail: { max: 5, windowMs: 15*60_000 }, signinIp: { max: 30, windowMs: 15*60_000 }, signupIp: { max: 20, windowMs: 60*60_000 } }`
- `clientIp(h: Headers): string`
- `isLimited(key: string, limit: { max: number; windowMs: number }): Promise<boolean>`: count of hits since now−window ≥ max.
- `recordHit(key: string): Promise<void>`: creates a row, then deletes rows older than 24 h.

- [ ] Tests: `clientIp` (first of the forwarded list, trimmed; `x-real-ip` fallback; `"unknown"`); `isLimited` true at count 5 for max 5 and false at 4, with the `count` query's `createdAt.gte` ≈ now−window; `recordHit` creates `{ key }` and calls `deleteMany` with `createdAt.lt` ≈ now−24h (prisma mocked).
- [ ] Run `npx vitest run tests/rate-limit.test.ts`: FAIL (module missing). Implement, `npx prisma db push`, `npx prisma generate`. Run again: PASS.

### Task 2: Sign-in and sign-up limits

**Files:** Modify `src/auth.ts`, `src/actions/auth.ts`, `src/app/signin/page.tsx`, `src/app/signup/page.tsx`.

**Consumes:** Task 1. **Produces:** `class RateLimited extends CredentialsSignin { code = "rate_limited" }` in `src/auth.ts`.

- [ ] `authorize(input, request)`: parse first. Build keys `signin-email:<email>` and `signin-ip:<clientIp(request.headers)>`. If either `isLimited` → throw `RateLimited`. On a failed password, `recordHit` both keys, then return null.
- [ ] `passwordSignIn` adds `&code=<e.code>` when the error is a `CredentialsSignin` with a code other than `"credentials"`. The sign-in page shows the "Too many attempts…" copy for `code=rate_limited`.
- [ ] `signUpWithPassword`: get the IP from `await headers()`. If `isLimited("signup-ip:<ip>", LIMITS.signupIp)` → redirect `/signup?error=ratelimited`. Call `recordHit` before creating the user. Add the copy to the sign-up page's `MESSAGES`.
- [ ] Browser: 5 wrong passwords, then the 6th attempt (even with the right password) shows "Too many attempts…".

### Task 3: Site-wide AI cap

**Files:** Modify `src/lib/ai.ts`, `src/lib/ai-usage.ts`, `src/actions/tutor.ts`, `src/actions/studio.ts`, `src/components/WordPicker.tsx`, `src/components/RegenerateButton.tsx`, `README.md`. Test: `tests/ai-usage.test.ts`.

**Produces:**
- `aiGlobalDailyLimit(): number`: `AI_GLOBAL_DAILY_LIMIT` when it's a positive integer, else 300.
- `reserveAiUse(userId, kind): Promise<{ ok: true; id: string } | { ok: false; reason: "USER" | "SITE" }>`

- [ ] Tests: `aiGlobalDailyLimit` (unset → 300, "50" → 50, "abc" → 300, "0" → 300). `reserveAiUse`, with prisma mocked: user count 11 → USER and the row is deleted; user count 3 and site count 301 → SITE and the row is deleted; both under the limit → ok.
- [ ] Run: FAIL. Implement (insert, then count user and site, back out if over). Update call sites:
  - tutor: SITE copy for the site cap.
  - studio: a new `"SITE_LIMIT"` error.
  - WordPicker / RegenerateButton: show the SITE copy.
- [ ] README: `AI_GLOBAL_DAILY_LIMIT` row plus the limits.
- [ ] `npm test`, `npm run lint`, `npx tsc --noEmit` all clean.
