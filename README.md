# LexiVault

Active-recall IELTS vocabulary studio. A word only enters a learner's vault after they **sort it**, pair it with **a collocation and two synonyms**, and write **a personal sentence**. Mind maps, mind palaces, weekly quizzes, flashcards and the 24-hour rescue quiz are all built from those learned words.

- Design: [`docs/superpowers/specs/2026-12-15-lexivault-mvp-design.md`](docs/superpowers/specs/2026-12-15-lexivault-mvp-design.md)
- Build plan: [`docs/superpowers/plans/2026-12-15-lexivault-mvp.md`](docs/superpowers/plans/2026-12-15-lexivault-mvp.md)

## Stack

Next.js 16 (App Router, Cache Components) · Prisma 7 + PostgreSQL · Auth.js v5 (email magic link + Google) · Anthropic Claude (`claude-sonnet-5-5`) · React Flow · Tailwind CSS 4 · Vitest

## Run it locally (no Docker needed)

```bash
npm install
npx prisma dev --name lexivault --detach   # local Postgres; prints a postgres:// URL
cp .env.example .env                        # then set DATABASE_URL to that URL and DATABASE_POOL_MAX="1"
npx auth secret                             # or set AUTH_SECRET yourself
npm run db:push                             # create tables
npm run seed                                # load data/words.json (60 sample words)
npm run dev
```

Open http://localhost:3000, sign in with any email: **without `RESEND_API_KEY` the magic link is printed in the terminal**.

Dev-only helper to give a test account 6 learned words (to try quizzes and the studio):

```bash
npx tsx scripts/dev-fixture.ts you@example.test
```

## Environment variables

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | Postgres URL (Neon in production) |
| `DATABASE_POOL_MAX` | no | Connection pool size, default 10. Use `1` with `prisma dev` |
| `AUTH_SECRET` | yes | Also signs quizzes |
| `NEXT_PUBLIC_SITE_URL` | yes in prod | Used for canonical URLs, sitemap and JSON-LD |
| `RESEND_API_KEY`, `EMAIL_FROM` | yes in prod | Magic-link email. Production refuses to sign in without it |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | no | Shows "Continue with Google" when set |
| `ANTHROPIC_API_KEY` | no | Enables the AI tutor, mind maps and mind palaces (10 generations per user per day) |

## Importing the Kaggle dataset

Put the CSV at `data/words.csv` (or pass a path) and run `npm run seed` (or `npm run seed -- path/to/file.csv`). Headers are matched case-insensitively:

`Word, POS, Definition, Topic, Register (Spoken|Discussion|Formal), Collocations (a|b|c), Synonyms (a|b|c), Family (noun:x;adverb:y)`

Rows without a word or definition are skipped. Re-running is safe (upsert by slug). New topics also need an entry in `src/lib/topics.ts` (name, emoji, and whether they're sorted Love/Dislike or Agree/Disagree).

## Deploying (Vercel + Neon)

1. Create a Neon database and set `DATABASE_URL` (pooled connection string).
2. Set the environment variables above in Vercel.
3. Run `npm run db:push` and `npm run seed` against the Neon URL once.
4. Deploy. Word and topic pages are prerendered at build time and refreshed daily.

## Scripts

`npm run dev` · `npm run build` · `npm test` · `npm run lint` · `npm run seed` · `npm run db:push`

## Layout

```
src/app/(public)   landing, /topics, /topics/[topic], /words/[slug]  (static, SEO)
src/app/(app)      /app, /learn, /vault, /practice, /studio          (signed-in)
src/actions        server actions (learn, vault, practice, studio, tutor)
src/lib            domain logic (validation, quiz, streak, AI schemas, layout) — unit-tested in tests/
prisma/            schema
scripts/           seed + dev fixture
```
