// Today's plan on Home, the saved part (A.prog.plan = { day, steps }): keep the plan for the day it was made, make a new
// one on a new day, and tick a step off when its activity finishes. A done step never goes back to not done.
// Pure functions with no browser imports (tests: scripts/test_today_plan.mjs); js/learner/core.js and today.js save.

// The plan for `day`: the stored one when it is for that day, else a new one with the steps from build()
export function freshPlan(stored, day, build){
  if (stored && stored.day === day && Array.isArray(stored.steps)) return { plan: stored, changed: false };
  return { plan: { day, steps: build() || [] }, changed: true };
}

// Ticks the first not-done step of this kind (and this ref, when given; a review step matches any ref).
// Returns whether anything changed.
export function tickPlan(plan, kind, ref){
  if (!plan || !Array.isArray(plan.steps)) return false;
  const s = plan.steps.find(x => x && !x.done && x.kind === kind && (kind === "review" || ref == null || String(x.ref) === String(ref)));
  if (!s) return false;
  s.done = true;
  return true;
}
