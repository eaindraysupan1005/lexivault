# Abuse protection — design (short)

## Why
Anyone can create unlimited accounts, and each gets 10 AI uses a day, so bots could run up the Anthropic bill. The password form has no attempt limit, so passwords can be guessed.

## Goals
- A hard site-wide daily ceiling on AI calls, so the bill is bounded however many accounts exist.
- Limit failed password attempts per email and per IP.
- Limit account creation per IP.

## Non-goals
- CAPTCHA / Turnstile (owner decided against it for now).
- Email verification; blocking disposable email domains; an admin view of blocked attempts.

## Anti-goals
- A class of students sharing one university Wi-Fi IP must still be able to sign up together.
- A normal user who mistypes a couple of times must not be locked out.

## Approaches considered
- **A. Counters in a Postgres table (chosen).** No new service; counts per email and per IP; testable locally. Costs 1–2 extra queries per attempt.
- B. Upstash Redis rate limiting. Faster, but a new account, two more env vars and another service.
- C. Vercel Firewall rules. No code, but plan-dependent, IP-only (can't count per email), not testable locally.

## Design
- **Table `RateLimitHit`** `{ id, key String, createdAt DateTime @default(now()) }`, with an index on `(key, createdAt)` and one on `createdAt`. Keys look like `signin-email:<email>`, `signin-ip:<ip>`, `signup-ip:<ip>`.
- **`src/lib/rate-limit.ts`:**
  - `isLimited(key, max, windowMs)`: counts hits in the window.
  - `recordHit(key)`: inserts a row, and also deletes rows older than 24 h so the table stays small.
  - `clientIp(headers)`: first entry of `x-forwarded-for`, else `x-real-ip`, else `"unknown"`.
  - The limits live in one exported `LIMITS` object.
- **Limits (owner's call to adjust):**
  - Failed sign-ins: **5 per email per 15 min**, and **30 per IP per 15 min**. Only failures are recorded.
  - Sign-ups: **20 per IP per hour**. Set high on purpose, so a classroom on one IP isn't blocked.
  - Site-wide AI: **`AI_GLOBAL_DAILY_LIMIT` env var, default 300 calls per UTC day**, checked inside `reserveAiUse()` (insert, then count, as the per-user cap already does).
- **Where the checks run:**
  - The password check runs in `authorize()` in `src/auth.ts`, so the `/api/auth/callback/password` back door is covered too. When limited, it throws a `CredentialsSignin` subclass with code `rate_limited`.
  - Sign-up is checked in `signUpWithPassword` before any database write.
- **Messages:**
  - Sign-in: "Too many attempts. Wait 15 minutes and try again."
  - Sign-up: "Too many sign-ups from this network. Try again in an hour."
  - AI: "The AI tools have reached today's limit for the whole site. They reset at midnight UTC."
- **README:** document `AI_GLOBAL_DAILY_LIMIT` and the limits.

## Known trade-off
Someone who knows a user's email can lock that account for 15 minutes by failing 5 times. Accepted: it's temporary, and the alternative (no per-email limit) allows slow guessing of a single account.

## Left to the builder
Test structure; the exact wording of code comments.
