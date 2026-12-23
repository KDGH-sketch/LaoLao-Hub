// Today's plan on Home, the saved part (A.prog.plan = { day, steps }): keep the plan for the day it was made, make a new
// one on a new day, and tick a step off when its activity finishes. A done step never goes back to not done.
// Pure functions with no browser imports (tests: scripts/test_today_plan.mjs); js/learner/core.js and today.js save.

// The plan for `day`: the stored one when it is for that day, else a new one with the steps from build()
// (an empty plan for today is not kept: the steps are picked again, and it changes only when there is now something)
export function freshPlan(stored, day, build){
  const today = stored && stored.day === day && Array.isArray(stored.steps);
  if (today && stored.steps.length) return { plan: stored, changed: false };
  const steps = build() || [];
  if (today && !steps.length) return { plan: stored, changed: false };
  return { plan: { day, steps }, changed: true };
}

// Each tick is also saved under its own key (progress.planDone[doneKey(step id)] = day), so a tab or device holding an
// older copy of the plan cannot undo it when it saves the whole plan. The key is safe as a dotted field path.
export const doneKey = id => String(id).replace(/\//g, "∕").replace(/[.\s]/g, "_").slice(0, 300);
// Marks done every step ticked elsewhere on the plan's day (doneMap: { [doneKey]: day }); never un-ticks. Returns plan.
export function mergeDone(plan, doneMap){
  if (!plan || !Array.isArray(plan.steps) || !doneMap || typeof doneMap !== "object") return plan;
  for (const s of plan.steps) if (s && !s.done && doneMap[doneKey(s.id)] === plan.day) s.done = true;
  return plan;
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
