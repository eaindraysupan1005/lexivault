# Email + password sign-in — design (short)

## Why
The live site can't send magic-link emails without Resend and a verified domain. Email + password sign-in lets people use LexiVault on Vercel with nothing but the database.

## Goals
- Sign up with email + password, then sign in with them. Passwords are stored only as bcrypt hashes.
- Keep Google sign-in working when `AUTH_GOOGLE_ID`/`AUTH_GOOGLE_SECRET` are set.
- Owner can reset a user's password from the terminal.

## Non-goals (for now)
- Self-service "forgot password". The owner will decide on that later.
- Email verification, rate limiting / lockout, changing your password in the app.

## Anti-goals
- Never store or log a plain-text password.
- Sign-up must not let someone take over an existing account by registering its email.

## Approaches considered
- **A. Auth.js Credentials provider + JWT (cookie) sessions — chosen.** The standard path; small change; Google keeps working. Cost: current sessions are signed out once, and a session can't be revoked early (deleted users are still blocked, because `requireUser()` loads the user from the DB on every request).
- B. Keep database sessions by writing the session row/cookie ourselves. Not supported by Auth.js; fragile across next-auth betas.
- C. Replace Auth.js with custom auth. Much bigger rewrite; loses Google.

## Design
- **Schema:** `User.passwordHash String? @map("password_hash")`. Apply with `npm run db:push` locally and on Neon.
- **`src/lib/password.ts`** (unit-tested): `hashPassword` / `verifyPassword` (bcryptjs, cost 12) and a zod schema: email trimmed and lower-cased; password 8–72 characters (bcrypt's limit).
- **`src/auth.ts`:**
  - `session: { strategy: "jwt" }`.
  - Credentials provider `password`: valid input + existing user with a hash + matching password → `{ id, email, name }`; anything else → `null`.
  - `session` callback sets `session.user.id` from `token.sub`.
  - PrismaAdapter stays, for Google accounts.
  - The Resend (magic link) provider is registered only when `RESEND_API_KEY` is set, or in development (console link). In production without the key, the email-link form is hidden.
- **Sign-in page (`/signin`):**
  - Email + password form.
  - "Wrong email or password." on `error=CredentialsSignin`.
  - Link to `/signup`.
  - The Google button, and the email-link form when enabled.
- **Sign-up page (`/signup`):**
  - Email, password, confirm password.
  - The server action validates the input and creates the user with a hash, then signs in and goes to `/app`.
  - If the email already has an account: "An account with this email already exists. Sign in instead." This applies even to a Google / magic-link account with no password, so it can't be claimed. The owner can give it a password with the script.
- **`scripts/reset-password.ts <email> [new-password]`:**
  - Sets the hash for an existing user. Works for users without a password too.
  - With no password given, it generates a random 12-character one and prints it once.
  - Exits with an error if the user doesn't exist.
- **README:** document password sign-in, the reset script, and that Resend is now optional.

## Left to the builder
Exact copy and styling (match the existing sign-in page), and file layout of the sign-up server action.
