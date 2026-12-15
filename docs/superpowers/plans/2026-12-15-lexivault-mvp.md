# LexiVault MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the launchable LexiVault MVP: public SEO word/topic pages, accounts, the 3-step Active Unlock, the Vault, AI mind maps/palaces, and quizzes/flashcards.

**Architecture:** One Next.js 15 App Router app. Pure domain logic lives in `src/lib/*` and is unit-tested with Vitest. Mutations are Server Actions that call that logic and Prisma. Public pages are statically generated with daily ISR; app pages are auth-guarded server components with small client components for interaction.

**Tech Stack:** Next.js 15, React 19, TypeScript, Tailwind CSS 4, Prisma 6 + Neon Postgres, Auth.js v5 (`next-auth@beta`, `@auth/prisma-adapter`), `@anthropic-ai/sdk`, zod, `@xyflow/react`, `fastest-levenshtein`, `papaparse`, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-15-lexivault-mvp-design.md`

## Global Constraints

- No Docker. DB = Neon via `DATABASE_URL` (+ `DIRECT_URL` for migrations).
- npm only; Windows dev; Node 22.
- AI model id: `claude-sonnet-5-5`; all AI calls go through `src/lib/ai.ts`.
- AI cap: 10 generations per user per UTC day (artifacts + tutor checks).
- Personal user data never rendered on `(public)` routes.
- A word becomes `LEARNED` only via `completeSentence` after step 1 + step 2 are persisted.
- Public pages: `revalidate = 86400`, JSON-LD `DefinedTerm` / `DefinedTermSet`.
- Sentence guardrail is a nudge (warning + "Keep anyway"), never a hard block, except the target-word requirement, which is hard.
- Synonym fuzzy threshold: Levenshtein ≤ 2. Definition-overlap nudge threshold: > 0.6.
- Weekly MCQ: ≥ 5 learned words, max 10 questions, once per ISO week. Rescue: words learned within last 48h, 5 questions, once per day.
- Dev magic links print to console when `RESEND_API_KEY` is unset.

## Review Focus

1. Inflected target words in sentences ("habits", "consumed", "studying"): the sentence must be accepted. Test in Task 3.
2. Small learned pools (1–4 words): the quiz generator must never produce duplicate options or a question without the correct answer, and drops to ≥ 2 options. Test in Task 8.
3. Messy user input (extra spaces, capitals, curly apostrophes, hyphens) in synonyms/collocations: normalized before comparison. Test in Task 3.
4. A forged request calling `completeSentence` for a word not yet SORTED or without recall data, or for another user's progress row, must be rejected. Test in Task 6 (`assertCanComplete`).
5. The LLM returns malformed JSON or unknown word ids: zod rejects it, nothing is cached, the usage counter is not incremented, and the user sees a retry message. Test in Task 9.

---

## File Structure

```
src/lib/slug.ts            slugify
src/lib/topics.ts          TOPICS config, getTopic, sortPairFor
src/lib/import.ts          mapCsvRow, WordInput
src/lib/validation.ts      normalize, sortLabelToSentiment, checkSynonym, checkCollocation, checkSentence
src/lib/streak.ts          nextStreak
src/lib/progress.ts        assertCanComplete
src/lib/quiz.ts            buildQuiz, QuizQuestion
src/lib/jsonld.ts          definedTermJsonLd, definedTermSetJsonLd
src/lib/ai.ts              generateMindMap, generatePalace, tutorCheck, schemas, cacheKey
src/lib/db.ts              Prisma singleton
src/auth.ts                Auth.js config
src/app/(public)/...       page.tsx (landing), words/[slug], topics/[topic]
src/app/sitemap.ts, robots.ts
src/app/signin/page.tsx
src/app/(app)/layout.tsx   auth guard + nav
src/app/(app)/app|learn|vault|studio|practice/...
src/actions/*.ts           server actions per area
src/components/*           UnlockCard, MindMapView, PalaceView, QuizRunner, Flashcards, AudioButtons
prisma/schema.prisma, scripts/seed.ts, data/words.json
tests/*.test.ts
```

---

### Task 1: Scaffold + slug

**Files:** Create the Next app in place, `vitest.config.ts`, `src/lib/slug.ts`, `tests/slug.test.ts`, `.env.example`, `.gitignore`.

**Interfaces:**
- Produces: `slugify(word: string): string`

- [ ] **Step 1:** `git init`; `npx create-next-app@latest . --ts --tailwind --app --src-dir --eslint --import-alias "@/*" --use-npm` (docs folder pre-exists; move it aside if the CLI refuses, then restore). Install `vitest @vitejs/plugin-react vite-tsconfig-paths`; add `"test": "vitest run"`.
- [ ] **Step 2: Failing test**
```ts
expect(slugify("Eco-Friendly")).toBe("eco-friendly");
expect(slugify("  take  part in ")).toBe("take-part-in");
expect(slugify("café")).toBe("cafe");
```
- [ ] **Step 3:** Run `npm test`, expect FAIL. Implement (NFKD, strip diacritics, lowercase, non-alnum → `-`, trim dashes). Run, expect PASS.
- [ ] **Step 4:** `.env.example` with `DATABASE_URL, DIRECT_URL, AUTH_SECRET, AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET, RESEND_API_KEY, EMAIL_FROM, ANTHROPIC_API_KEY, NEXT_PUBLIC_SITE_URL`. Commit `chore: scaffold next app`.

### Task 2: Schema, topics, seed/import

**Files:** `prisma/schema.prisma`, `src/lib/db.ts`, `src/lib/topics.ts`, `src/lib/import.ts`, `scripts/seed.ts`, `data/words.json`, `tests/import.test.ts`, `tests/topics.test.ts`.

**Interfaces:**
- Consumes: `slugify`
- Produces:
  - Prisma models `User, Account, Session, VerificationToken, Word, UserWordProgress, AiArtifact, AiUsage, QuizAttempt`; enums `WordStatus {NEW SORTED LEARNED}`, `Sentiment {POSITIVE NEGATIVE NEUTRAL}`, `ArtifactType {MIND_MAP MIND_PALACE}`, `QuizType {WEEKLY_MCQ RESCUE_24H}`, `Register {SPOKEN DISCUSSION FORMAL}`.
  - `type SortPair = "LIKE" | "AGREE"`; `TOPICS: Topic[]` where `Topic = {slug, name, sortPair: SortPair, blurb}`; `getTopic(slug): Topic | undefined`.
  - `type WordInput = {word, slug, pos, definition, topicTag, registerBadge: Register, seedCollocations: string[], seedSynonyms: string[], wordFamily: Record<string,string>}`; `mapCsvRow(row: Record<string,string>): WordInput | null`.

- [ ] **Step 1:** Schema per spec §6 (snake_case table names via `@@map`, `UserWordProgress` unique `[userId, wordId]`, `AiArtifact` unique `[userId, cacheKey]`, `AiUsage {id, userId, kind, createdAt}`, `User.timezone` default `"UTC"`, `streakCount` default 0). Datasource uses `url` + `directUrl`.
- [ ] **Step 2: Failing tests**
```ts
// import
expect(mapCsvRow({ Word:"Sustainable", POS:"adj", Definition:"able to continue…", Topic:"Environment", Register:"Formal", Collocations:"sustainable development|sustainable energy", Synonyms:"viable|renewable", Family:"noun:sustainability;adverb:sustainably" }))
  .toEqual({ word:"sustainable", slug:"sustainable", pos:"adj", definition:"able to continue…", topicTag:"environment", registerBadge:"FORMAL", seedCollocations:["sustainable development","sustainable energy"], seedSynonyms:["viable","renewable"], wordFamily:{ noun:"sustainability", adverb:"sustainably" } });
expect(mapCsvRow({ Word:"", Definition:"x" })).toBeNull();
expect(mapCsvRow({ Word:"chat", Definition:"talk", Topic:"Daily Life", Register:"weird" })!.registerBadge).toBe("SPOKEN"); // default
// topics
expect(getTopic("food")!.sortPair).toBe("LIKE");
expect(getTopic("environment")!.sortPair).toBe("AGREE");
```
Header matching is case-insensitive; list separator `|`, family `key:value;…`.
- [ ] **Step 3:** Implement; run tests, expect PASS.
- [ ] **Step 4:** 6 topics: food, technology, environment (AGREE), education (AGREE), travel, work. ~10 words each in `data/words.json` (WordInput shape), all with ≥2 collocations, ≥3 synonyms, and a family. `scripts/seed.ts`: if `data/words.csv` exists, parse with papaparse + `mapCsvRow`, else read JSON; upsert by slug. Add `"seed": "tsx scripts/seed.ts"`, `"db:push": "prisma db push"`.
- [ ] **Step 5:** If `DATABASE_URL` is set: `npm run db:push && npm run seed`, expect "Seeded N words". Commit `feat: data model and seed pipeline`.

### Task 3: Validation logic

**Files:** `src/lib/validation.ts`, `tests/validation.test.ts`.

**Interfaces:**
- Produces:
  - `normalize(s: string): string` (trim, collapse spaces, lowercase, curly→straight quotes)
  - `sortLabelToSentiment(label: "LOVE_IT"|"DISLIKE_IT"|"AGREE"|"DISAGREE"|"NEUTRAL"): Sentiment`
  - `wordForms(word: string, family: Record<string,string>): string[]` (word, family values, + suffixes s/es/ed/d/ing/er/ly, e-drop for ing/ed)
  - `checkSynonym(input, word, seeds: string[]): {ok: boolean; verified: boolean; reason?: string}`
  - `checkCollocation(input, forms: string[], seeds: string[]): {ok; verified; reason?}`
  - `checkSentence(input, forms: string[], definition: string): {ok: boolean; nudges: ("NO_PERSONAL"|"LOOKS_LIKE_DEFINITION")[]; reason?: string}`

- [ ] **Step 1: Failing tests**
```ts
expect(sortLabelToSentiment("AGREE")).toBe("POSITIVE");
expect(sortLabelToSentiment("DISLIKE_IT")).toBe("NEGATIVE");
expect(normalize("  Eco’s   Friendly ")).toBe("eco's friendly");
expect(checkSynonym("Renewabel", "sustainable", ["renewable"])).toEqual({ ok:true, verified:true });
expect(checkSynonym("durable", "sustainable", ["renewable"])).toEqual({ ok:true, verified:false });
expect(checkSynonym("sustainable", "sustainable", []).ok).toBe(false);
expect(checkSynonym("  ", "x", []).ok).toBe(false);
const f = wordForms("consume", { noun:"consumption" });
expect(f).toEqual(expect.arrayContaining(["consume","consumed","consuming","consumes","consumption"]));
expect(checkCollocation("Sustainable Development", ["sustainable"], ["sustainable development"])).toEqual({ ok:true, verified:true });
expect(checkCollocation("sustainable", ["sustainable"], []).ok).toBe(false);   // needs a partner word
expect(checkCollocation("green energy", ["sustainable"], []).ok).toBe(false);  // missing target
expect(checkSentence("I consumed too much sugar last year.", f, "to eat or drink").nudges).toEqual([]);
expect(checkSentence("People consume food.", f, "to eat or drink").nudges).toContain("NO_PERSONAL");
expect(checkSentence("My plan is to eat.", f, "to eat").ok).toBe(false);       // no target form
expect(checkSentence("I consume to eat or drink something", f, "to consume: to eat or drink something").nudges).toContain("LOOKS_LIKE_DEFINITION");
```
Overlap = |sentence tokens ∩ definition tokens| / |definition tokens| excluding stopwords; matching is on whole tokens.
- [ ] **Step 2:** Run, FAIL. Implement. Run, PASS. Commit `feat: unlock validation rules`.

### Task 4: Auth

**Files:** `src/auth.ts`, `src/app/api/auth/[...nextauth]/route.ts`, `src/app/signin/page.tsx`, `src/app/(app)/layout.tsx`, `src/middleware.ts` (optional), `src/lib/session.ts`.

**Interfaces:**
- Produces: `auth()`, `signIn`, `signOut` from `@/auth`; `requireUser(): Promise<{id: string; email: string; name: string | null}>` (redirects to `/signin` when absent).

- [ ] **Step 1:** Auth.js with PrismaAdapter, `session: { strategy: "database" }`. Providers: Google (only if env present) + Resend email provider; when `RESEND_API_KEY` is missing, a custom `sendVerificationRequest` does `console.log("[magic-link]", url)`.
- [ ] **Step 2:** Sign-in page (email field + Google button); `(app)/layout.tsx` calls `requireUser()` and renders the nav (Dashboard, Learn, Vault, Studio, Practice, Sign out).
- [ ] **Step 3:** Verify: `npm run dev`, submit an email on `/signin`, open the console link, land on `/app`. Commit `feat: authentication`.

### Task 5: Public SEO pages

**Files:** `src/lib/jsonld.ts`, `tests/jsonld.test.ts`, `src/app/(public)/page.tsx`, `src/app/(public)/words/[slug]/page.tsx`, `src/app/(public)/topics/[topic]/page.tsx`, `src/app/(public)/topics/page.tsx`, `src/app/sitemap.ts`, `src/app/robots.ts`.

**Interfaces:**
- Consumes: `prisma`, `TOPICS`, `getTopic`
- Produces: `definedTermJsonLd(word: Word, siteUrl: string): object`; `definedTermSetJsonLd(topic: Topic, words: Word[], siteUrl): object`

- [ ] **Step 1: Failing test**
```ts
const j = definedTermJsonLd(word /* slug "sustainable", topicTag "environment" */, "https://x.com");
expect(j).toMatchObject({ "@context":"https://schema.org", "@type":"DefinedTerm", name:"sustainable", url:"https://x.com/words/sustainable", inDefinedTermSet:"https://x.com/topics/environment" });
expect(definedTermSetJsonLd(topic, [word], "https://x.com")).toMatchObject({ "@type":"DefinedTermSet", hasDefinedTerm:[{ "@type":"DefinedTerm", name:"sustainable" }] });
```
- [ ] **Step 2:** FAIL → implement → PASS.
- [ ] **Step 3:** Pages: `generateStaticParams`, `export const revalidate = 86400`, `generateMetadata` (title, description, canonical, OG), JSON-LD `<script type="application/ld+json">`, `notFound()` for unknown slugs. The word page CTA links to `/learn/[slug]`. The landing page explains the 3-step method + topic grid. Sitemap lists `/`, `/topics`, every topic, and every word.
- [ ] **Step 4:** `npm run build`; expect words/topics listed as SSG (●). Commit `feat: public SEO pages`.

### Task 6: Active Unlock flow

**Files:** `src/lib/streak.ts`, `src/lib/progress.ts`, `tests/streak.test.ts`, `tests/progress.test.ts`, `src/actions/learn.ts`, `src/app/(app)/learn/page.tsx`, `src/app/(app)/learn/[slug]/page.tsx`, `src/components/UnlockCard.tsx` (+ `steps/SortStep.tsx`, `RecallStep.tsx`, `SentenceStep.tsx`), `src/components/AudioButtons.tsx`, `src/lib/audio-store.ts`.

**Interfaces:**
- Consumes: Task 3 validators, `requireUser`, `getTopic`.
- Produces:
  - `nextStreak(prev: {count: number; lastActiveAt: Date | null}, now: Date, tz: string): {count: number; lastActiveAt: Date}`
  - `assertCanComplete(p: {userId; status; userCollocation; userSynonyms} | null, userId: string): void` (throws `Error("NOT_READY")` / `Error("FORBIDDEN")`)
  - Actions: `sortWord(wordId, label)`, `saveRecall(wordId, {collocation, synonyms: [string,string]})`, `completeSentence(wordId, sentence, keepAnyway: boolean)` → `{ok:true} | {ok:false; reason?; nudges?}`; `nextWordForTopic(topic): Promise<string | null>` (slug)
  - `saveRecording(key: string, blob: Blob)`, `getRecording(key): Promise<Blob | undefined>` (IndexedDB `lexivault-audio`)

- [ ] **Step 1: Failing tests**
```ts
const d = (s: string) => new Date(s);
expect(nextStreak({count:0,lastActiveAt:null}, d("2026-12-15T10:00Z"), "UTC").count).toBe(1);
expect(nextStreak({count:3,lastActiveAt:d("2026-12-15T08:00Z")}, d("2026-12-15T22:00Z"), "UTC").count).toBe(3);
expect(nextStreak({count:3,lastActiveAt:d("2026-12-14T23:00Z")}, d("2026-12-15T01:00Z"), "UTC").count).toBe(4);
expect(nextStreak({count:3,lastActiveAt:d("2026-12-12T10:00Z")}, d("2026-12-15T10:00Z"), "UTC").count).toBe(1);
expect(nextStreak({count:3,lastActiveAt:d("2026-12-14T20:00Z")}, d("2026-12-15T02:00Z"), "Asia/Dhaka").count).toBe(3); // same local day
expect(() => assertCanComplete(null, "u1")).toThrow("NOT_READY");
expect(() => assertCanComplete({userId:"u2",status:"SORTED",userCollocation:"a b",userSynonyms:["x","y"]}, "u1")).toThrow("FORBIDDEN");
expect(() => assertCanComplete({userId:"u1",status:"SORTED",userCollocation:null,userSynonyms:[]}, "u1")).toThrow("NOT_READY");
expect(() => assertCanComplete({userId:"u1",status:"SORTED",userCollocation:"a b",userSynonyms:["x","y"]}, "u1")).not.toThrow();
```
- [ ] **Step 2:** FAIL → implement (local day via `Intl.DateTimeFormat(…, {timeZone})` → `YYYY-MM-DD`) → PASS.
- [ ] **Step 3:** Actions re-run validators server-side. `saveRecall` requires status SORTED; `completeSentence` calls `assertCanComplete`; if there are nudges and `!keepAnyway`, it returns them without saving; on success it sets LEARNED, `learnedAt`, `nextReviewAt = +1 day`, and updates the streak.
- [ ] **Step 4:** UI: `/learn` shows topic picker with NEW/SORTED/LEARNED counts per topic → "Start" goes to the next slug. `UnlockCard` steps 1-3 with a progress bar; the sort step shows topic-specific buttons + Neutral, with swipe via pointer events; the recall step offers chip mode (seed synonyms + 4 distractors from other words); the sentence step shows nudges with a "Keep anyway" button; a final celebration screen has "Next word". `AudioButtons`: TTS via `speechSynthesis`, record via `MediaRecorder`; hidden when unsupported.
- [ ] **Step 5:** Manual: unlock one word end-to-end; DB row `status=LEARNED`. Commit `feat: active unlock flow`.

### Task 7: Vault

**Files:** `src/actions/vault.ts`, `src/app/(app)/vault/page.tsx`, `src/components/VaultCard.tsx`, `src/components/VaultFilters.tsx`.

**Interfaces:**
- Consumes: Task 3 validators, `requireUser`.
- Produces: `updateLearned(wordId, {collocation, synonyms, sentence, mnemonicNote}) → {ok; reason?; nudges?}`

- [ ] **Step 1:** Page groups LEARNED by topic; filters via search params `?sentiment=POSITIVE&register=FORMAL` (server-side filtering). Cards show the collocation, synonyms, sentence, and mnemonic, plus an inline edit form; `updateLearned` re-validates (hard errors block, nudges shown but saved).
- [ ] **Step 2:** Manual: edit a sentence and confirm the filters. Commit `feat: learned vault`.

### Task 8: Practice: quiz, flashcards, rescue, dashboard

**Files:** `src/lib/quiz.ts`, `tests/quiz.test.ts`, `src/actions/practice.ts`, `src/app/(app)/practice/page.tsx`, `practice/weekly/page.tsx`, `practice/rescue/page.tsx`, `practice/flashcards/page.tsx`, `src/components/QuizRunner.tsx`, `src/components/Flashcards.tsx`, `src/app/(app)/app/page.tsx`.

**Interfaces:**
- Produces:
  - `type PoolItem = {wordId, word, pos, sentence, collocation, synonyms: string[], seedCollocations: string[], wordFamily: Record<string,string>}`
  - `type QuizQuestion = {id, kind: "CLOZE"|"COLLOCATION"|"FAMILY"|"SYNONYM", wordId, prompt: string, options: string[], answer: string}`
  - `buildQuiz(pool: PoolItem[], count: number, rand?: () => number): QuizQuestion[]`
  - `isoWeekKey(d: Date): string` (e.g. `"2026-W51"`)
  - Actions: `submitQuiz(type: QuizType, questions: QuizQuestion[], answers: string[]) → {score, total}` (re-scores server-side, saves `QuizAttempt`, updates streak)

- [ ] **Step 1: Failing tests**
```ts
const qs = buildQuiz(pool10, 10, seeded(1));
expect(qs).toHaveLength(10);
for (const q of qs) { expect(q.options).toContain(q.answer); expect(new Set(q.options).size).toBe(q.options.length); expect(q.options.length).toBeGreaterThanOrEqual(2); expect(q.options.length).toBeLessThanOrEqual(4); }
expect(new Set(qs.map(q => q.kind)).size).toBeGreaterThanOrEqual(3);
const cloze = qs.find(q => q.kind === "CLOZE")!; expect(cloze.prompt).toContain("____"); expect(cloze.prompt.toLowerCase()).not.toContain(cloze.answer.toLowerCase());
expect(buildQuiz(pool1, 5, seeded(1)).every(q => q.options.length >= 2)).toBe(true); // single word still works (synonym vs seed distractor fallback)
expect(buildQuiz([], 5)).toEqual([]);
expect(isoWeekKey(new Date("2026-12-15"))).toBe("2026-W51");
```
For tiny pools, distractors fall back to a static list of common IELTS words in `quiz.ts`; questions that cannot reach 2 options are skipped.
- [ ] **Step 2:** FAIL → implement → PASS.
- [ ] **Step 3:** Weekly page: if the user has <5 learned words, show "Learn N more"; if an attempt exists for this ISO week, show its score; else run `QuizRunner`. Rescue: pool = learned within the last 48h; 5 questions; hidden once a RESCUE attempt exists today. Flashcards: flip cards filterable by topic, with `AudioButtons` on the back. Dashboard: streak, status counts, rescue banner, weekly status, continue-learning, recent artifacts.
- [ ] **Step 4:** Commit `feat: practice and dashboard`.

### Task 9: AI Studio (mind map + palace)

**Files:** `src/lib/ai.ts`, `tests/ai.test.ts`, `src/actions/studio.ts`, `src/app/(app)/studio/page.tsx`, `studio/[id]/page.tsx`, `src/components/MindMapView.tsx`, `src/components/PalaceView.tsx`, `src/components/WordPicker.tsx`. Recall step "Ask tutor" + sentence "Get feedback" call `tutorCheck`.

**Interfaces:**
- Produces:
  - zod `MindMapSchema` (`nodes[{id,label,kind}]`, `edges[{source,target,label?}]`), `PalaceSchema` (`rooms[{name, mood: "bright"|"gloomy"|"calm", description, stations[{wordId, object, story}]}]`)
  - `cacheKey(type: ArtifactType, wordIds: string[]): string` (sha256 of type + sorted ids)
  - `parsePalace(raw: unknown, allowedIds: string[]): Palace` (throws `AiFormatError`); `parseMindMap(raw: unknown): MindMap` (throws `AiFormatError`, drops edges to missing nodes)
  - `generateMindMap(items: PoolItem[]): Promise<MindMap>`, `generatePalace(items: (PoolItem & {sentiment})[]): Promise<Palace>`, `tutorCheck(kind: "COLLOCATION"|"SYNONYM"|"SENTENCE", word, input): Promise<{ok: boolean; feedback: string}>`; uses Anthropic tool-use with `tool_choice` forcing a single JSON tool.
  - Actions: `createArtifact(type, wordIds: string[], regenerate?: boolean) → {id} | {error: "LIMIT"|"FORMAT"|"SIZE"}`; `askTutor(...)` (counts toward cap)
- [ ] **Step 1: Failing tests**
```ts
expect(cacheKey("MIND_MAP", ["b","a"])).toBe(cacheKey("MIND_MAP", ["a","b"]));
expect(cacheKey("MIND_MAP", ["a"])).not.toBe(cacheKey("MIND_PALACE", ["a"]));
expect(() => parsePalace({ rooms:[{ name:"Kitchen", mood:"bright", description:"d", stations:[{ wordId:"zzz", object:"o", story:"s" }] }] }, ["a"])).toThrow(AiFormatError);
expect(() => parseMindMap("not json")).toThrow(AiFormatError);
expect(parseMindMap({ nodes:[{id:"1",label:"x",kind:"word"}], edges:[{source:"1",target:"9"}] }).edges).toEqual([]);
```
- [ ] **Step 2:** FAIL → implement → PASS.
- [ ] **Step 3:** `createArtifact`: validate 5–20 learned word ids owned by the user (else `SIZE`); return the cached row unless `regenerate`; check the cap (count today's `AiUsage` rows ≥ 10 → `LIMIT`); call AI; on `AiFormatError` return `FORMAT` without saving usage; otherwise save the artifact + usage row. Prompts include word, collocation, synonyms, sentence, and sentiment; the palace prompt requires bright rooms for POSITIVE, gloomy for NEGATIVE, and calm for NEUTRAL, and each story must reference the user's sentence.
- [ ] **Step 4:** Studio UI: pick topic or words (picker enforces 5–20) → buttons "Mind Map" / "Mind Palace"; list of saved artifacts; `MindMapView` uses React Flow with a radial layout by kind (themes ring 1, words ring 2, collocations/synonyms ring 3); `PalaceView` shows room cards (gradient by mood) with stations.
- [ ] **Step 5:** Manual with a real key: generate both and reload (no new AI call). Commit `feat: ai studio`.

### Task 10: Final verification

- [ ] `npm test`: all pass. `npm run lint`: clean. `npm run build`: succeeds.
- [ ] Manual walkthrough on `localhost:3000`: landing → word page (view source has JSON-LD) → sign in → learn 5 words → vault filter → flashcards → weekly quiz → studio (if key).
- [ ] Write `README.md` with setup: Neon, env vars, `db:push`, `seed`, `dev`, and Vercel deploy notes. Commit `docs: readme`.
