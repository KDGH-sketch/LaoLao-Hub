# Today's plan card (learner Home): design

## Intent
The smart engines (Smart Review's mistake diagnosis, the Pronunciation profile) work, but learners only meet them if they
open those menus. Home should tell each learner what to do today, in order, using what the app already knows about them,
so the smart parts drive the learning instead of hiding behind menus.

## Goals
- One "Today's plan" card on Home: an ordered checklist of 2–4 steps, about 10 minutes, each step opening the exact
  activity it names.
- The plan is fixed for the day (set on the first Home visit of the day) and steps tick off as the learner finishes them.
- When every step is done the card shrinks to "Today's plan done ✓" with a "Do more" button that adds one more step.

## Non-goals
- No new learning content, no change to how Smart Review or Pronunciation diagnose.
- No server or database schema change (the plan lives in the existing progress record).
- No push notifications or reminders.

## Anti-goals (a failure even if it works)
- Two sets of advice on Home: the card **replaces** the existing "Today's learning" tile section.
- Steps a free learner cannot open (they would hit the locked screen).
- A plan that changes under the learner during the day, or steps that never tick off.

## Approaches considered
- **Checklist for the day (chosen by the user).** Built once per day, stored, ticked off. Gives a clear "done for today";
  needs a small saved record and completion hooks.
- **Live list.** Recomputed on every Home visit. Simpler, but never finishes and the order jumps around.
- **Adaptive lesson path.** Re-order the whole course per learner. Much larger; out of scope.

## How steps are chosen (in order, max 4)
1. **Review** — if cards are due: "Review N due cards", ~⌈N/4⌉ min (2–6). Opens Smart Review's session.
2. **Lesson** — `nextLesson()`: "Lesson: <title>", ~5 min. Opens the lesson.
3. **Fix a mix-up** — top Smart Review cause (`causeSummary` over trouble items) covering ≥ 2 words, causes
   `forgetting`/`slow`/`hard`/`other` skipped: "Fix: <cause> (N words)", ~2 min. Opens the review session for that cause.
4. **Say it** — first Pronunciation weak spot (`weakSpots`, practised, score < 75): "Say it: <sound or tone> (score S)",
   ~3 min. Opens the matching unit (same pick as the Pronunciation page's "Train" button).
- **Brand-new learner** (no answers yet): the lesson plus the Pronunciation accent check.
- Each step's route is checked with the same feature gate the router uses (`featureForView` + `A.ac.can`); a locked
  step is left out, not shown.

## Ticking off
- Lesson step: when that lesson is completed (`completeLesson`).
- Review and fix steps: when a Smart Review session finishes (the fix step needs the session for its cause).
- Say-it step: when a Pronunciation "say" or "listen" result is recorded for that unit or focus today.
- Accent check: when the accent check finishes.
- The streak already counts any day with activity, so finishing a step keeps the streak; no extra streak rule.

## Storage
`progress.plan = { day:"YYYY-MM-DD", steps:[{ id, kind, ref, done }] }`, saved with `progUpdate`. A plan whose day is not
today is rebuilt on the next Home visit. Labels and minutes are computed when drawing, so a language switch re-labels.

## Look
A card in the place of "Today's learning": header "Today's plan · about N min" with "D / T done"; one row per step
(check circle, label, minutes, arrow); done rows are struck through and muted. Works at phone width as a single column.
Strings in English, Lao and Chinese.

## Left to the builder
Exact styling within the existing card and `.rec` vocabulary; the "Do more" step pick (next due item after the plan:
another lesson, else a review session).
