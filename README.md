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

Open http://localhost:3000 and create an account at `/signup` with an email and password. (The email-link option also works locally: **without `RESEND_API_KEY` the magic link is printed in the terminal**.)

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
| `RESEND_API_KEY`, `EMAIL_FROM` | no | Magic-link email. Without them, production hides the email-link option and people use email + password |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | no | Shows "Continue with Google" when set |
| `BUILD_CPUS` | local only | Caps build workers. Set to `2` with `prisma dev`, which accepts few connections. Leave unset on Vercel |
| `ANTHROPIC_API_KEY` | no | Enables the AI tutor, mind maps and mind palaces (10 generations per user per day) |
| `AI_GLOBAL_DAILY_LIMIT` | no | AI calls allowed per UTC day for the whole site, default 300. Caps the Anthropic bill however many accounts exist |
| `GEMINI_API_KEY` | no | Turns on the grammar check for learner sentences, using Google Gemini. Get a key in Google AI Studio. See below |
| `GEMINI_MODEL` | no | Gemini model for the grammar check, default `gemini-3.8-flash` |
| `GRAMMAR_CHECKER` | no | Picks the grammar checker: `gemini` (the default when `GEMINI_API_KEY` is set), `languagetool`, `claude`, or `off` |
| `LANGUAGETOOL_URL` | with `languagetool` | Your LanguageTool server's check endpoint, e.g. `http://localhost:8010/v2/check` |
| `LANGUAGETOOL_USERNAME`, `LANGUAGETOOL_API_KEY` | no | For LanguageTool's paid API instead of your own server |
| `LANGUAGETOOL_LANGUAGE` | no | Default `en-GB` |
| `GRAMMAR_DAILY_LIMIT` | no | Gemini or Claude grammar checks per 24 hours for the whole site, default 1000 |
| `WORD_PARTNERS` | no | Set to `off` to stop looking up word partners from Datamuse |

## Grammar check and natural word partners

**Grammar check.** When someone presses "Add to my vault", their sentence is checked for grammar, spelling and punctuation before it's saved. Mistakes are underlined with a short explanation and one-tap fixes; the learner can also keep the sentence as it is. Style advice and British/American spelling differences are not flagged. If the checker is off, busy or unreachable, the sentence is saved as before. Each account gets 30 checks per 10 minutes (`LIMITS.grammarUser`).

Pick one engine with `GRAMMAR_CHECKER`:

- `gemini` (the default whenever `GEMINI_API_KEY` is set): the Google Gemini API, with a key from [Google AI Studio](https://aistudio.google.com). The key is read from the environment only and sent in a request header, never in the URL. Each check is one small call that counts against the key's quota or bill; `GRAMMAR_DAILY_LIMIT` caps the site's total per 24 hours. `GEMINI_MODEL` changes the model.
- `languagetool`: a [LanguageTool](https://languagetool.org) server. Run your own (free, open source, e.g. the `erikvl87/languagetool` Docker image, about 1 GB of memory) and set `LANGUAGETOOL_URL`, or use LanguageTool's paid API with `LANGUAGETOOL_USERNAME` and `LANGUAGETOOL_API_KEY`. The free public API at api.languagetool.org doesn't allow automated use like this, so don't point production at it.
- `claude`: the Anthropic API with `ANTHROPIC_API_KEY`. Each check is a small paid call; `GRAMMAR_DAILY_LIMIT` caps the site's total per 24 hours. These checks don't use up a learner's 10 daily AI tutor uses.

Sentences go to whichever service you choose, so mention it in your privacy notice.

**Natural word partners.** Step 2 ("Pair it") checks the learner's word partner against real English, not only the hand-made list. LexiVault asks the free [Datamuse API](https://www.datamuse.com/api/) which words most often come right before and right after the word in Google Books Ngrams (`src/lib/partners.ts`, `src/lib/partners-source.ts`). A partner that matches gets a "natural partner" tick; one that doesn't shows the common partners as tappable suggestions. Results are cached per word for weeks. If Datamuse can't be reached, the hand-made collocations are used as before. Datamuse is free without a key up to 100,000 requests a day until February 1, 2027, when it starts requiring an API key. Word partner data: Datamuse API.

Known limit: a verb that comes before an article ("**make** an impact") isn't recognised, because the corpus pairs only words that sit side by side. Those still save, with the "ask the tutor" option.

## Importing a word dataset

`npm run seed` always loads the 60 hand-made words in `data/words.json` first, then merges CSVs on top: `data/ielts.csv` and `data/words.csv` if present, or one path (`npm run seed -- path/to/file.csv`). The seed also sets each word's `learnRank`, the order Learn offers new words in: hand-made words first, then the IELTS topic list in the book's order, then the TOEFL set from easiest to hardest. Re-run it after adding a dataset. CSV files in `data/` are git-ignored, so datasets are loaded into the database but not redistributed through the repo.

Headers are matched case-insensitively. Two formats are understood:

- **Ours:** `Word, POS, Definition, Topic, Register, Collocations (a|b), Synonyms (a|b), Family (noun:x;adverb:y), Example`
- **Kaggle TOEFL essential vocabulary:** `word, pos, difficulty, theme, synonyms (comma-separated), definition_en, example_sentence`. Its 77 academic themes are grouped into site topics in `src/lib/topics.ts` (`THEME_GROUPS`), difficulty 5 becomes the Formal register and 3–4 Discussion.

Rules:
- Rows without a word or definition are skipped. Re-running is safe (upsert by slug).
- When a CSV word already exists, the existing definition, topic, register, collocations and word family are kept; the CSV only adds an example sentence and new synonyms.
- A new topic needs an entry in `TOPICS` in `src/lib/topics.ts` (name, emoji, and whether it's sorted Love/Dislike or Agree/Disagree).

## Studio generation with Gemini

Mind maps and mind palaces are made with Google Gemini whenever `GEMINI_API_KEY` is set (a key from [Google AI Studio](https://aistudio.google.com)); without it they fall back to Claude with `ANTHROPIC_API_KEY`. `GEMINI_MODEL` picks the model (default `gemini-3.8-flash`), shared with the grammar check. The key is read from the environment and sent in a request header, never in the URL (`src/lib/studio-gemini.ts`, `src/lib/studio-ai.ts`).

When Gemini says the key has reached its rate or daily limit (HTTP 429), or the model is overloaded (503), the learner sees "try again later", nothing is saved and the attempt doesn't count towards their 10 daily generations. The site uses one key. For more capacity, turn on billing for that key's Google Cloud project.

## Accounts and passwords

People sign up at `/signup` with an email and a password (8–72 characters, stored as a bcrypt hash). Google sign-in also shows when it's configured. Sessions are signed cookies (JWT).

There is no "forgot password" page yet. To reset someone's password, run against the right database (`DATABASE_URL`):

```bash
npx tsx scripts/reset-password.ts someone@example.com            # generates a new password and prints it
npx tsx scripts/reset-password.ts someone@example.com "new-pass" # or set one yourself
```

This also gives a password to an account first made with Google or an email link. Sign-up refuses an email that already has an account, so nobody can claim it.

**Abuse limits** (`LIMITS` in `src/lib/rate-limit.ts`, counted in the `rate_limit_hits` table): 5 failed sign-ins per email and 30 per IP in 15 minutes; 20 sign-ups per IP per hour (high so a classroom on one network can join together). Plus the site-wide AI cap above.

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
