# RiffRoutine

Guitar practice web app: exercise library (Guitar Pro / alphaTab scores, PDFs, tools), routines and auto-plan, a practice room with metronome, tuner, theory tools and rhythm evaluation from the guitar's audio, stats and tempo goals. Next.js 16 (App Router) + React 19 + TypeScript, Supabase (auth + Postgres), Stripe, next-intl (es default, en), deployed on Vercel.

## Commands

- `npm run dev` — dev server (localhost:3000)
- `npx tsc --noEmit` — type check (fast, incremental). `npm run lint` — ESLint.
- `npm test` — unit tests of `lib/` (Vitest, `tests/*.test.ts`, about 2 s); `npm run test:watch` while editing. CI runs the type check and the tests on every PR and push to main (`.github/workflows/tests.yml`).
- `npm run catalog` — rebuild the catalog from `content/catalog/` into `lib/catalog/*.json` (commit the result: CI fails otherwise). `-- --upload` pushes it to Supabase (CI does this after a Production deploy).
- `npm run tracks` — backing tracks (`content/backing-tracks/`). `npm run theory:voicings` — regenerate `lib/theory/voicings.json`.
- `node scripts/analyzer-lab.mjs [--notes]` — replay exported passes from `.analyzer/takes/` through the rhythm analysis (see header of the script).

## Do not read whole

- `data/chords.json` is **70 MB** (chord database). Never Read/cat it; grep for a key or read the code that uses it (`app/actions/chords.ts`, `lib/chordVoicing.ts`).
- `messages/es.json`, `messages/en.json` (~40k tokens each): grep the namespace/key you need.
- `lib/theory/voicings.json`, `package-lock.json`, `public/`, `content/analyzer-tests/`: generated or data.
- `docs/evaluacion-toque.md` (~10k tokens): `grep -n '^#'` first, then read only the section you need.

## Map

- `app/[locale]/` — routes. Groups: `(dashboard)` logged-in app (client layout checks the Supabase session), `(marketing)` landing, `(auth)`, `(legal)`, `admin/`. `app/api/` = Stripe routes + dev-only analyzer endpoint; `app/actions/` = server actions (chords, covers).
- `proxy.ts` — middleware: next-intl, Supabase session cookies, admin/teacher route gating.
- `components/player/` — the practice room. `GuitarPlayer.tsx` is the root; `AlphaTabContainer` (score), `SidebarControls`, `PlayerHeader`, `RhythmResultBar`, fretboards, `SongAudio` (tab + MP3/YouTube). `panels/` = one panel per tool (chords, scales, improv, ear training, rhythm, speed, composition, harmonization, audio player).
- `hooks/` — player and audio state (`useAlphaTab`, `usePracticeSession`, `useMetronome`, `useLineInput`, `useRhythmEval`, `useSongSync`, `useYouTubeSource`, `useTempoGoal`…).
- `lib/` — logic, mostly pure, each file has a header comment saying what it does. Clusters:
  - Data access: `supabase.ts` (browser client), `library.ts`, `practiceLogs.ts`, `passHistory.ts`, `tempoGoals.ts`, `collections.ts`, `subscription.ts`, `stripe.ts`.
  - Evaluation/audio: `rhythm.ts`, `scoreRhythm*.ts`, `pitchModel.ts` (+ worker, Basic Pitch), `onsetWorklet.ts`, `take.ts`, `coach.ts`, `tuner.ts`, `audioService.ts`.
  - Score: `scoreFollow.ts`, `scoreSections.ts`, `scoreTrack.ts`, `songSync.ts`, `scoreSheet.ts`.
  - Music theory: `harmony.ts`, `improv.ts`, `progressions.ts`, `voiceLeading.ts`, `chordVoicing.ts`, `scalePositions.ts`, `composition.ts`; `theory/` = the `/theory` course (`content/levelN.ts`).
  - Planning: `autoPlan.ts`, `rotation.ts`, `taxonomy.ts` (area / techniques / format: source of truth), `routineTemplates.ts`.
  - Flags: `features.ts` (teacher mode, hidden by default), `admin.ts` (`NEXT_PUBLIC_ADMIN_EMAILS`).
  - `events.ts` — window events that decouple UI pieces (pro modal, library actions…).
- `components/ui/` — shared primitives (Modal, Spinner, buttons, pagination…). Other `components/*` folders map to app areas.
- `content/catalog/` — built-in exercises as alphaTex + `collection.json` per collection; format in `content/catalog/README.md`.
- `supabase/migrations/` — SQL migrations, named `YYYYMMDD_description.sql`.
- `docs/` — docs in Spanish. Start at `roadmap-funcionalidades.md` (status of every feature, what's next, pending migrations, links to each feature's doc). Feature docs:
  - `metronomo.md` metronome engine, controls, tempo trainer
  - `objetivos-rotacion-plan.md` tempo goals, rotation, auto-plan, manual log
  - `evaluacion-toque.md` audio input, onset/pitch detection, pass evaluation, tuner, pass history
  - `catalogo-biblioteca.md` catalog rows in every user's library, Training
  - `practicar-grabacion.md` MP3 practice tool (stretch, pitch, A-B loop)
  - `cancion-con-audio.md` tab synced with a recording (MP3/YouTube)
  - `progresiones-acordes.md` chord dictionary progression mode
  - `improvisacion.md` improvisation panel: scales over a backing (video, typed chords looped, or a key)
  - `taxonomia-ejercicios.md` exercise taxonomy
  - `teoria-musical.md` theory course
  - `primera-experiencia.md` onboarding / first session; `ui-sala-practica.md` practice-room decluttering
  - `estadisticas.md` stats page: tempo rise, KPIs, year map
  - `ayuda.md` public help centre (`/help`): which articles exist and where the app links to them
  - `analisis-mercado.md` reference-app ideas and market analysis (rarely needed)

## Conventions

- Every user-facing string goes through next-intl (`useTranslations`) and must be added to **both** `messages/es.json` and `messages/en.json`. Spanish is the primary language.
- Styling: CSS Modules next to each component; colours, radii and widths only from the tokens in `app/globals.css` (no hex in components). Dark UI; gold (`--gold`) is for data/focus only, never buttons; one primary action per screen = cream pill (`--primary`). Pages don't centre themselves (the dashboard layout's canvas does).
- Landing photos come from Wikimedia Commons (`public/landing/`); each needs its entry in `public/landing/credits.json`.
- Gate teacher-mode UI with `TEACHER_MODE_ENABLED`; never hardcode admin emails.
- Catalog content is original (no third-party scores or lyrics). Change it in `content/catalog/`, then `npm run catalog`.
- Code comments and identifiers in English; docs in Spanish. Commits: `feat:` / `fix:` / `refactor:` + short English summary.
- New or changed logic in `lib/` comes with its test in `tests/`; a bug fix, with one that fails without it.
- Before finishing a change: `npm test`, `npx tsc --noEmit` and `npx eslint <changed files>`.

## Keeping docs current

After a change that ships or advances a user-visible feature, before you finish:
- Update that feature's row in `docs/roadmap-funcionalidades.md` (status + what's next, one or two lines). New feature → new row.
- Put the how/why (design decisions, thresholds, what was tried) in the feature's own doc, never in the roadmap. No changelog entries: git keeps history.
- New migration → add it to the roadmap's "Migraciones por aplicar".
- Never name the reference app (URL, users, authors) in repo files.
Skip this for refactors, fixes and tweaks that don't change what the feature does.

## Gotchas

- `GuitarPlayer` renders `PlayerHeader` only after loading on the client, so reading `localStorage` in initialisers there is safe.
- Opening an exercise inserts a `practice_sessions` row and the timer starts (except `free` mode). In dev, Fast Refresh of `GuitarPlayer` re-runs those effects: timer restarts and another session row is inserted.
- `PlayerHeader.tsx` and `usePlayerHeader.ts` have pre-existing `no-explicit-any` lint errors.
