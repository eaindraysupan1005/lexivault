# LexiVault MVP — Design

Date: 2026-12-15 · Source: SPEC.md (pasted by owner) · Status: awaiting approval

## 1. Intent

LexiVault is a product to **launch to IELTS students**, with real accounts, public SEO pages for organic growth, and room to scale. Its core promise is that a word can only become **Learned** through active work (personal sorting, a collocation, 2 synonyms, a personal sentence). Every downstream feature (Vault, mind maps, mind palaces, quizzes, flashcards, rescue quiz) is built only from the user's own Learned words.

## 2. Goals, non-goals, anti-goals

**Goals (MVP = SPEC §2–§3):**
- Public, indexable `/words/[slug]` and `/topics/[topic]` pages with `DefinedTerm` JSON-LD, sitemap, and OG tags.
- Sign-up / sign-in (email magic link + Google).
- 3-step Active Unlock card (NEW → SORTED → LEARNED).
- Learned Vault grouped by topic, filterable by sentiment and register, editable.
- AI Mind Map and AI Mind Palace from 5–20 Learned words, cached in Postgres.
- Weekly MCQ (cloze, collocation/word-family, synonym), flashcards, 24h Rescue banner + mini-quiz.
- Optional audio loop (TTS + local recording in IndexedDB).
- Streak counter.

**Non-goals (later phases):** SM-2 scheduling engine, public palace sharing, community mnemonics, IELTS cue cards / Whisper, PWA/offline, payments, admin CMS, native apps.

**Anti-goals (a failure even if it "works"):**
- A word reaching LEARNED without all three steps completed.
- Personal sentences or any user data appearing on public pages.
- An LLM call on a page view or a repeat request: AI output is generated on explicit request and cached.
- Public SEO pages requiring login or rendering only client-side.

## 3. Constraints

- No Docker; no local Postgres. Database is hosted **Neon Postgres** (free tier), used for dev and prod.
- Windows dev machine, Node 22, npm.
- Kaggle dataset not yet supplied. Ship a ~60-word hand-written seed across 6 topics. The import script accepts the real CSV later.
- Owner must supply: `DATABASE_URL` (Neon), `ANTHROPIC_API_KEY`, `AUTH_SECRET`, optional `AUTH_GOOGLE_ID/SECRET`, and optional `RESEND_API_KEY`.

## 4. Approaches considered

| Approach | Trade-off | Verdict |
|---|---|---|
| **A. Next.js (App Router) + Prisma + Neon + Auth.js** | Standard, portable, SSG/ISR built in. A bit more auth wiring. | **Chosen**: best fit for a launched product needing SEO without vendor lock-in. |
| B. Next.js + Supabase (DB + auth + storage) | Less auth code; app is coupled to Supabase clients/RLS. | Rejected: saves hours, costs portability. |
| C. React SPA + separate API | Client-rendered pages are weak for SEO. | Rejected: conflicts with the SEO growth goal. |

## 5. Stack (decided)

- **Next.js 15 App Router**, TypeScript, Tailwind CSS. Server Actions for mutations.
- **Prisma** ORM → Neon Postgres.
- **Auth.js v5** with Prisma adapter: Google OAuth plus email magic link via Resend. *(My call: when no `RESEND_API_KEY` is set in dev, the magic link is printed to the server console so sign-in works without an email provider.)*
- **AI:** Anthropic SDK, model `claude-sonnet-5-5`, JSON output enforced via a tool/schema and validated with **zod**. All calls go through one `lib/ai.ts` module so the provider can be swapped.
- **Mind map rendering:** `@xyflow/react` (React Flow).
- **Tests:** Vitest for domain logic.
- **Deploy target:** Vercel + Neon. Deployment itself is out of scope for the build. The app is just ready to deploy.

## 6. Data model

Follows SPEC §3, plus Auth.js tables (`Account`, `Session`, `VerificationToken`) and these additions *(my calls)*:
- `users`: + `emailVerified`, `image` (Auth.js), `timezone` (default `UTC`).
- `user_word_progress`: + `sort_label` (the raw choice, e.g. `LOVE_IT`), `updated_at`, unique `(user_id, word_id)`. `ease_factor` defaults to 2.5 and `interval_days` to 1. On LEARNED, `next_review_at` is set to learned_at + 1 day (placeholder until the Phase 2 SM-2 engine).
- `ai_artifacts`: + `cache_key` = hash(type + sorted word_ids), unique per user.
- `words.topic_tag` stays a string. A `lib/topics.ts` config holds each topic's display name, slug, sort-pair type and blurb.

## 7. Feature behaviour

### 7.1 Seed / import
`npm run seed` reads `data/words.json` (the bundled sample) or `data/words.csv` (the Kaggle file) through a column-mapping function, slugifies, and upserts by slug. It is idempotent.

### 7.2 Public SEO pages
- `/words/[slug]`: word, POS, definition, register badge, topic link, seed collocations/synonyms, word family, "Unlock this word" CTA. `DefinedTerm` JSON-LD with `inDefinedTermSet` → topic.
- `/topics/[topic]`: list of words with `DefinedTermSet` JSON-LD.
- `generateStaticParams` + `revalidate = 86400`. Also `sitemap.ts`, `robots.ts`, per-page metadata and OG.
- Landing page `/` explains the method, links the topics, and has a sign-up CTA.

### 7.3 Active Unlock card (`/learn`, `/learn/[slug]`)
A queue of the user's NEW/SORTED words (choose a topic, then get the next word).
1. **Sort:** the topic config decides the pair (`LOVE_IT/DISLIKE_IT` for preference topics like Food, `AGREE/DISAGREE` for opinion topics like Environment). Mapping: LOVE_IT/AGREE → `POSITIVE`; DISLIKE_IT/DISAGREE → `NEGATIVE`; a "Neutral" skip → `NEUTRAL`. Saves status `SORTED`. Supports tap or swipe.
2. **Collocation + 2 synonyms:**
   - The collocation is accepted if it contains the target word (or a word-family form) plus at least one other word. It gets a ✓ badge if it matches a seed collocation, otherwise "unverified" with an optional "Ask tutor" AI check.
   - A synonym is accepted on a fuzzy match (Levenshtein ≤ 2, case-insensitive) against `seed_synonyms`. Otherwise it is soft-accepted with an optional AI check. The two synonyms must be distinct and neither can be the word itself.
   - Chip mode (on mobile, or toggled): shows the seed synonyms mixed with distractors from other words, and the user taps 2.
3. **Personal sentence:** it must contain the target word or a family form. **Guardrail nudge** (a warning, not a block) when there is no personal marker (I/my/me/we/our/mine) **or** token overlap with the definition is above 60%. The user can "Keep anyway". An optional "Get tutor feedback" button calls AI.
4. Completing step 3 sets `LEARNED` and `learned_at`, updates the streak, and shows a celebration screen.
- **Audio (optional):** a TTS button (`speechSynthesis`) on the word and sentence. A record/playback button stores audio via `MediaRecorder` in IndexedDB keyed `userId:wordId`. Audio stays on the device.

### 7.4 Vault (`/vault`)
LEARNED words grouped by topic, with filter chips for sentiment (Loved/Disliked/Neutral) and register. Each card is editable inline (collocation, synonyms, sentence, mnemonic note), and edits re-run the step-2/3 validation.

### 7.5 AI Mind Map / Mind Palace (`/studio`)
- The user picks a topic or 5–20 Learned words manually.
- **Mind map:** Claude returns `{nodes:[{id,label,kind:'theme'|'word'|'collocation'|'synonym'}], edges:[{source,target,label?}]}`. It is zod-validated, laid out (simple radial layout by kind), and rendered in React Flow.
- **Mind palace:** Claude returns `{rooms:[{name,mood,description,stations:[{wordId,object,story}]}]}`. Positive words go to bright rooms and Negative words to gloomy rooms. Each story weaves in the user's own sentence. It renders as illustrated room cards with stations.
- **Caching:** lookup by `cache_key` first; a "Regenerate" button forces a new call. Saved artifacts are listed for revisiting.
- **Cost guard (my call):** at most 10 AI generations per user per day (counted from `ai_artifacts` + tutor calls in a small `ai_usage` table).

### 7.6 Practice (`/practice`)
- **Weekly MCQ:** available once per ISO week when the user has ≥ 5 Learned words. 10 questions (fewer if the pool is small), deterministic generation from the pool:
  - A: cloze = the user's personal sentence with the target blanked; distractors are other Learned words of the same POS (falling back to any).
  - B: collocation (the correct partner vs others' collocations) **or** word family (the correct form for a slot, from `word_family`).
  - C: synonym match (the user's or seed synonym vs others' synonyms).
  - *(My call: no AI-generated context sentences in MVP, because every Learned word already has a personal sentence. AI cloze can come later.)*
  - Results are saved to `quiz_attempts` with per-question details, then a review screen is shown.
- **Flashcards:** front = mnemonic note or collocation clue; back = word, synonyms, personal sentence, and TTS/recording playback. The user can filter by topic.
- **24h Rescue banner:** on the dashboard when words were learned within the last 48h and no `RESCUE_24H` attempt has been made today. It runs a 5-question mini-quiz using the same generator.

### 7.7 Dashboard (`/app`)
Streak, counts by status, the Rescue banner, the weekly quiz status, "Continue learning", and recent artifacts. Streak rule *(my call)*: any unlock or quiz completion on a new calendar day (in the user's timezone) increments the streak; a missed day resets it to 1.

## 8. Code layout

```
src/app/(public)/      landing, words/[slug], topics/[topic], sitemap, robots
src/app/(auth)/        sign-in
src/app/(app)/         app (dashboard), learn, vault, studio, practice  (auth-guarded)
src/lib/               db, auth, ai, topics, validation (synonym/collocation/sentence), quiz, streak, slug
src/components/        UI pieces (UnlockCard steps, MindMap, PalaceView, QuizRunner, Flashcard)
prisma/schema.prisma   scripts/seed.ts   data/words.json
tests/                 vitest unit tests for lib/*
```

## 9. Testing / done criteria

- Unit tests: sentiment mapping, synonym fuzzy match, collocation check, sentence guardrail, quiz generator (correct answer always present, no duplicate options, handles small pools), streak rules, CSV column mapping, AI JSON schema validation.
- Done = `npm run build` passes, tests pass, and a manual run-through on localhost covers sign-in → unlock 1 word → Vault → flashcard. AI features are verified with a real key if one is provided.

## 10. Left to the builder

Visual styling details, component structure, exact copy, the seed word selection, and the palace room artwork (CSS/emoji illustration is fine for MVP).
