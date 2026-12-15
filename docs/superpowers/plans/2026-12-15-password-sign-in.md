# Email + Password Sign-in Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let people sign up and sign in with email + password (bcrypt-hashed), with no email service needed.

**Architecture:** Auth.js Credentials provider with JWT sessions; PrismaAdapter stays for Google. Password hashing and input rules live in one tested module. The owner resets passwords with a terminal script.

**Tech Stack:** Next.js 16, Auth.js v5 (next-auth beta), Prisma 7, bcryptjs, zod 4, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-15-password-sign-in-design.md`

## Global Constraints
- Passwords are 8–72 characters. bcrypt cost 12. Emails are trimmed and lower-cased.
- Never store or log a plain-text password. The reset script prints only a password it generated itself.
- Sign-up never attaches a password to an existing user row.
- The owner does all commits (project rule): no commit steps.

## Review Focus
- An email typed with capitals or spaces at sign-up, then typed differently at sign-in, finds the same account (Task 1 test).
- A password over 72 characters is rejected, not silently truncated (Task 1 test).
- A Google / magic-link user with no hash who tries password sign-in gets "wrong email or password", not a crash (`verifyPassword` handles a null hash; Task 1 test).
- Signing up twice with the same email shows the "already exists" message (Task 3, manual check in the browser).
- In production without `RESEND_API_KEY`, the email-link form is not shown (Task 2: `emailLinkEnabled` flag).

---

### Task 1: Password module

**Files:** Create `src/lib/password.ts`; Test `tests/password.test.ts`; `npm i bcryptjs`.

**Interfaces — Produces:**
- `credentialsSchema`: a zod object `{ email: string (trim, lower-case, email), password: string (min 8, max 72) }`
- `hashPassword(plain: string): Promise<string>`
- `verifyPassword(plain: string, hash: string | null | undefined): Promise<boolean>`: returns false when `hash` is empty.

- [ ] Tests:
  - the hash isn't the plain text, and `verifyPassword` is true for the right password and false for a wrong one;
  - `verifyPassword("x", null)` is false;
  - the schema maps `"  A@B.com "` to `"a@b.com"`;
  - the schema rejects 7- and 73-character passwords and accepts 8 and 72.
- [ ] Run `npx vitest run tests/password.test.ts`: fails (module missing).
- [ ] Implement. Run: passes.

### Task 2: Auth config + schema

**Files:** Modify `prisma/schema.prisma` (User: `passwordHash String? @map("password_hash")`) and `src/auth.ts`.

**Interfaces — Consumes:** Task 1. **Produces:**
- `signIn("password", { email, password, redirectTo })`
- the `emailLinkEnabled: boolean` export (true when `RESEND_API_KEY` is set or `NODE_ENV !== "production"`).

- [ ] `npx prisma db push` and `npx prisma generate` (local).
- [ ] Settings: `session.strategy = "jwt"`. Add Credentials `{ id: "password" }`, whose `authorize` parses with `credentialsSchema`, finds the user by email, and returns `{ id, email, name }` when `verifyPassword` passes, or `null` otherwise. Register Resend only when `emailLinkEnabled`. The session callback does `session.user.id = token.sub!`.
- [ ] `npx tsc --noEmit`: clean.

### Task 3: Sign-in and sign-up pages + reset script + README

**Files:**
- Modify `src/app/signin/page.tsx`.
- Create `src/app/signup/page.tsx`, `scripts/reset-password.ts`.
- Modify `README.md`.

**Copy:**
- Wrong credentials (`error=CredentialsSignin`): "Wrong email or password."
- Duplicate email at sign-up: "An account with this email already exists. Sign in instead."
- Invalid input: "Use a valid email and a password of 8–72 characters." / "Passwords don't match."

- [ ] `/signin`: an email + password form calling `signIn("password", …, redirectTo "/app")`; a "New here? Create an account" link to `/signup`; Google as before; the email-link form only when `emailLinkEnabled`. Other errors keep the existing link-expired copy.
- [ ] `/signup`: email, password and confirm fields. The server action validates the input, refuses an existing email, creates the user with a hash, then calls `signIn("password")`. Errors go back via `?error=exists|invalid|mismatch`.
- [ ] `scripts/reset-password.ts <email> [password]`: loads `.env`, builds its own Prisma client the way `scripts/seed.ts` does, validates the inputs, and updates the hash. With no password given, it generates one (12 characters from `crypto.randomBytes`, base64url) and prints it. Exits 1 if the user is missing.
- [ ] README: password sign-in, the reset script, Resend now optional, and running `db:push` on Neon.
- [ ] Verify: `npm test`, `npm run lint`, `npx tsc --noEmit`. Then, in the browser on the dev server, sign up, sign out, sign in with a wrong password, sign in with the right one, and sign up again with the same email. Finally, run the reset script and sign in with the printed password.
