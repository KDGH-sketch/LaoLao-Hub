# Today's plan card Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Home's "Today's learning" tiles with a "Today's plan" checklist (2–4 steps, fixed for the day, ticks off) built from due cards, the next lesson, Smart Review's top mistake cause and the weakest Pronunciation spot.

**Architecture:** A pure, browser-free module `js/shared/today-plan.js` picks the steps from plain inputs (unit-tested in Node). `js/learner/core.js` owns the saved plan (`A.prog.plan`): building it once per day and ticking steps when activities finish. `js/learner/views-learn.js` draws the card. Smart Review's item list moves to its own module so Home can read the causes without loading the Review view.

**Tech Stack:** Vanilla ES modules, the app's `h()` / `t()` helpers, `progUpdate` persistence, Node test scripts (`scripts/test_*.mjs`), headless Chrome e2e (`scripts/lib/cdp.mjs`, `scripts/lib/demo-server.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-23-todays-plan-design.md`

## Global Constraints
- At most 4 steps; order: review → lesson → fix → say. Brand-new learner (no answers yet): lesson + accent check.
- Review step only if due cards > 0; minutes = clamp(⌈due/4⌉, 2, 6). Lesson ~5 min. Fix ~2 min. Say-it ~3 min. Accent check ~3 min.
- Fix step: top cause from `causeSummary` with `n >= 2`; skip codes `forgetting`, `slow`, `hard`, `other`.
- Say-it step: first entry of `weakSpots(pron())` (already filters score < 75 and practised tones).
- A step whose route is locked for the learner's plan (`featureForView(view, params)` + `A.ac.can`) is left out.
- Plan fixed per day: `A.prog.plan = { day:"YYYY-MM-DD", steps:[{ id, kind, ref, focus?, done }] }` via `progUpdate({ plan })`; rebuilt when `day !== todayKey()`.
- Labels and minutes are computed at draw time (language switch re-labels); only ids/refs/done are stored.
- The card replaces the "Today's learning" section; the hero card is unchanged.
- All new strings in English, Lao and Chinese in `js/shared/i18n.js`.
- Bump `sw.js` caches to v55.

## Review Focus
- A learner who finishes a step on another tab/device: the stored plan comes back with `done` as saved; a step must never un-tick. (Task 2 test: `planTick` on an already-done step leaves it done and does not save.)
- The next lesson changes mid-day (learner finishes a different lesson): the lesson step stays the one planned; finishing *that* lesson ticks it. (Task 2 test.)
- Plan saved yesterday, Home opened after midnight: a new plan replaces it. (Task 2 test with an old `day`.)
- Learner with nothing to do (no due cards, all lessons done, no causes, no weak spots): no empty card; the section is omitted. (Task 1 test: `buildPlan` returns `[]`; Task 3 e2e asserts no `.tplan` element.)
- Free account: a Pronunciation step whose route is locked is left out rather than leading to the locked screen. (Task 1 test with `can` returning false for `speak`.)

---

### Task 1: Step picker (pure module)

**Files:**
- Create: `js/shared/today-plan.js`
- Create: `scripts/test_today_plan.mjs`
- Modify: `package.json` (append `&& node scripts/test_today_plan.mjs` to `"test"`)

**Interfaces:**
- Produces:
  - `buildSteps({ due, lesson, causes, weak, pronUnit, isNew, can, exclude }) -> Step[]`
    - `due: number`; `lesson: { id } | null`; `causes: [{ code, n, words }]` (from `causeSummary`); `weak: [{ kind:"focus"|"tone", key, v }]` (from `weakSpots`); `pronUnit: (weakEntry) -> unitId | null`; `isNew: boolean`; `can: (view, params) -> boolean`; `exclude: string[]` (step ids to skip; the next cause / usable weak spot is picked instead).
    - `Step = { id, kind:"review"|"lesson"|"fix"|"say"|"check", ref, focus?, done:false }`. Ids: `"review"`, `"lesson:"+id`, `"fix:"+code`, `"say:"+unitId`, `"check"`. `focus` on say steps is the weak entry (`{kind,key,v}`) for the label.
  - `stepRoute(step) -> [view, params]`: review → `["review",{mode:"session"}]`; lesson → `["lesson",{id:ref}]`; fix → `["review",{mode:"session",cause:ref}]`; say → `["speak",{unit:ref}]`; check → `["speak",{check:1}]`.
  - `stepMinutes(step, due) -> number` per Global Constraints.
  - `SKIP_CAUSES = ["forgetting","slow","hard","other"]`.

- [ ] **Step 1: Write the failing tests** in `scripts/test_today_plan.mjs` (same `ok()` style as `scripts/test_review.mjs`), with `can = () => true` unless stated:
  - full learner `{ due:8, lesson:{id:"l4"}, causes:[{code:"tone",n:3}], weak:[{kind:"tone",key:5,v:52}], pronUnit:()=>"tones-5" }` → kinds `["review","lesson","fix","say"]`, ids `["review","lesson:l4","fix:tone","say:tones-5"]`, all `done:false`.
  - `due:0` → no review step.
  - causes `[{code:"forgetting",n:5},{code:"lookalike",n:2}]` → fix ref `"lookalike"`; causes `[{code:"tone",n:1}]` → no fix step.
  - `weak:[]` → no say step; `pronUnit` returning `null` → no say step.
  - `isNew:true, lesson:{id:"l1"}` → kinds `["lesson","check"]`.
  - `can:(v)=>v!=="speak"` → no say or check step.
  - nothing to do (`due:0, lesson:null, causes:[], weak:[]`) → `[]`.
  - `stepMinutes({kind:"review"}, 1) === 2`, `(…, 13) === 4`, `(…, 40) === 6`; lesson 5, fix 2, say 3, check 3.
  - `stepRoute` for each kind returns the pairs listed above.
- [ ] **Step 2: Run** `node scripts/test_today_plan.mjs` → fails (module not found).
- [ ] **Step 3: Implement** the four exports in `js/shared/today-plan.js` (no imports from `js/learner/`).
- [ ] **Step 4: Run** `node scripts/test_today_plan.mjs` → all PASS, exit 0; `npm test` → exit 0.
- [ ] **Step 5: Commit** `git add js/shared/today-plan.js scripts/test_today_plan.mjs package.json && git commit -m "Today's plan: step picker"`

### Task 2: Saved plan and ticking off

**Files:**
- Create: `js/learner/review-items.js` — move `items()` and `isDue` out of `js/learner/views-review.js` unchanged, exported as `reviewItems()` and `isDue`; `views-review.js` imports them.
- Modify: `js/learner/core.js` — add `todayPlan()` and `planTick()`; call `planTick` in `completeLesson`.
- Modify: `js/learner/views-review.js` — session `onFinish` (line ~136) calls `planTick("review")` and, when `cause` is set, `planTick("fix", cause)`.
- Modify: `js/learner/views-pronounce.js` — after each `pronRecord(...)` for a unit (listen `onAnswer` ~212 and the say result), call `planTick("say", u.id)`; accent check `onFinish` (~259) calls `planTick("check")`.
- Create: `js/learner/plan-state.js` — the pure part of saving/ticking so it is Node-testable.
- Test: `scripts/test_today_plan.mjs` (extend)

**Interfaces:**
- Consumes: `buildSteps`, `SKIP_CAUSES` from Task 1; `causeSummary` from `js/shared/review-doctor.js`; `weakSpots` from `js/shared/pron-course.js`; `nextLesson`, `srsDue`, `todayKey`, `pron`, `progUpdate` from core; `featureForView` from `js/learner/upgrade.js`.
- Produces:
  - `plan-state.js`: `freshPlan(stored, day, build) -> { plan, changed }` (returns `stored` unchanged when `stored.day === day`, else `{ day, steps: build() }` with `changed:true`); `tickPlan(plan, kind, ref) -> boolean` (marks the first not-done step whose `kind` matches and, when `ref` is given, whose `ref` matches; review steps match any `ref`; returns whether anything changed).
  - core.js: `todayPlan() -> { day, steps }` (uses `freshPlan`; on `changed` saves with `progUpdate({ plan })`); `planTick(kind, ref?)` (uses `tickPlan`; saves only when it returns true; no-op when `A.prog.plan` is missing or not today).
  - The say step's unit: the same pick as the Pronunciation page's Train button (`views-pronounce.js` ~152): tone weak spot → first `tones` unit with `unitStars < 3`; focus weak spot → unit with that `focus`; else `nextUnit`. Move that pick into `export function unitForWeak(C, s, w) -> unit | null` in `js/shared/pron-course.js` (add the file to this task's Modify list) and use it in both the Train button and core's `pronUnit`.
  - `isNew` = `!A.prog.answers.t`.

- [ ] **Step 1: Write the failing tests** (extend `scripts/test_today_plan.mjs`, importing `js/learner/plan-state.js`):
  - `freshPlan({day:"2026-12-22",steps:[…]}, "2026-12-23", ()=>[S])` → new plan with `day:"2026-12-23"`, `changed:true`.
  - same day → the stored object returned, `changed:false`, `build` not called.
  - `tickPlan` with `lesson:l4` step and `("lesson","l7")` → false, nothing ticked; `("lesson","l4")` → true, done.
  - ticking an already-done step → false.
  - `("review")` ticks the review step; `("fix","tone")` ticks only `fix:tone`, not `fix:vowel`.
  - `unitForWeak` with a tone weak spot returns a `tones` unit; with `{kind:"focus",key:"finals"}` returns the unit whose `focus` is `"finals"`.
- [ ] **Step 2: Run** `node scripts/test_today_plan.mjs` → new tests fail.
- [ ] **Step 3: Implement** `plan-state.js`, `unitForWeak`, `review-items.js`, `todayPlan`/`planTick`, and the hooks listed under Files.
- [ ] **Step 4: Run** `node scripts/test_today_plan.mjs`, `npm test`, `npm run lint` → all pass; `node scripts/e2e_review.mjs` and `node scripts/e2e_pronounce.mjs` → exit 0 (the move and hooks broke nothing).
- [ ] **Step 5: Commit** `git commit -m "Today's plan: saved per day, ticks off as activities finish"` (stage the files listed above).

### Task 3: The Home card

**Files:**
- Modify: `js/learner/views-learn.js` — replace the "today's learning" block (lines ~79–88: the `recs` tiles, `SKILLS`/`SKILL_ACTION` weak pick and quiz tile) with `planCard()`; remove imports that become unused.
- Modify: `css/app.css` — `.tplan` styles.
- Modify: `js/shared/i18n.js` — keys below in the en (~542), lo (~2241) and zh (~3939) blocks.
- Modify: `sw.js` — `laolao-shell-v55`, `laolao-runtime-v55`.
- Create: `scripts/e2e_today_plan.mjs`

**Interfaces:**
- Consumes: `todayPlan`, `planTick` (Task 2); `stepRoute`, `stepMinutes` (Task 1); `go`, `h`, `t`, `icon`, `T`.
- Produces: DOM `section.tplan` with `header` (`.tplan-t` title + minutes, `.tplan-n` "D / T"), `ol` of `li > button.tplan-step[data-step=<id>]` (class `done` when done; `aria-label` includes the done state), and when all are done a compact `.tplan-done` row with a `Do more` button.

Strings (English; Lao and Chinese translated in the same style as neighbouring keys):
- `tp_title` "Today's plan", `tp_min` "about %n min", `tp_count` "%d / %t done"
- `tp_review` "Review %n due cards", `tp_lesson` "Lesson: %s", `tp_fix` "Fix: %s (%n words)", `tp_say` "Say it: %s (score %n)", `tp_check` "Find your accent level"
- `tp_done` "Today's plan done", `tp_more` "Do more"
- Cause names reuse Smart Review's labels `rv_c_<code>`; sound/tone names reuse `pn_f_<focus>` / `pn_tone_n`.

Behaviour: if `todayPlan().steps` is empty, render nothing. "Do more" calls buildSteps with the same inputs and `exclude` = all current step ids, and appends the first result; if that is empty and due > 0, it appends `{ id:"review:"+(count of review steps + 1), kind:"review", ref:null, done:false }`; if still nothing, the button is hidden.

- [ ] **Step 1: Write the failing e2e** `scripts/e2e_today_plan.mjs` (pattern of `scripts/e2e_review.mjs`, demo server, `learner@demo.laolao` / `demo1234`):
  - Home has `section.tplan` and no `.rec-grid`; 2–4 `.tplan-step`; header shows "0 / N".
  - Click the lesson step → the lesson route opens; complete it via the lesson's complete control; back on Home that step has class `done` and the count reads "1 / N".
  - Reload → the same step ids, still done (plan is fixed for the day).
  - Lao interface (`lo`): title is the Lao string; phone width 390px: no horizontal overflow (`scrollWidth <= clientWidth`).
  - No console errors.
- [ ] **Step 2: Run** `node scripts/e2e_today_plan.mjs` → fails (no `.tplan`).
- [ ] **Step 3: Implement** `planCard()`, the CSS, the strings and the cache bump.
- [ ] **Step 4: Run** `node scripts/e2e_today_plan.mjs`, `npm run lint`, `npm test`, `node scripts/e2e_app.mjs`, `node scripts/e2e_nav.mjs`, `node scripts/e2e_crawl.mjs` → all exit 0 (crawler "0 with problems"); `node scripts/test_i18n.mjs` passes with the new keys in all three languages.
- [ ] **Step 5: Commit** `git commit -m "Home: Today's plan card replaces Today's learning"` (stage the files listed above).
