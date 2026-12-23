// Today's plan on Home: the steps for today (js/shared/today-plan.js picks them), made on the first Home visit of the
// day and saved in A.prog.plan; core.js's planTick ticks them off as activities finish. Here and not in core.js
// because it needs the access gate (upgrade.js imports core.js) and the Pronunciation course, which start-up skips.
import { todayKey } from "../shared/ui.js";
import { buildSteps } from "../shared/today-plan.js";
import { causeSummary } from "../shared/review-doctor.js";
import { buildCourse, unitForWeak, weakSpots } from "../shared/pron-course.js";
import { A, srsDue, nextLesson, pron, savePlan } from "./core.js";
import { viewAllowed } from "./upgrade.js";
import { reviewItems, troubleItems } from "./review-items.js";
import { freshPlan, mergeDone } from "./plan-state.js";

// the Pronunciation course: the built-in units with the teacher's units merged in
export const pronCourse = () => buildCourse(Object.values(A.byType.pronunciation || {}), { dialogues: Object.values(A.byType.dialogues || {}) });

// the steps a learner would get now (exclude: step ids to skip, e.g. the ones already in the plan)
export function planSteps(exclude = []){
  const s = pron(), C = pronCourse();
  return buildSteps({
    due: srsDue().length,
    lesson: nextLesson() || null,
    causes: causeSummary(troubleItems(reviewItems())),
    weak: weakSpots(s),
    pronUnit: w => (unitForWeak(C, s, w) || {}).id || null,
    isNew: !(A.prog.answers && A.prog.answers.t),
    can: viewAllowed,
    exclude });
}

// today's plan: the saved one, or a new one on the first visit of the day (saved at once)
export function todayPlan(){
  const { plan, changed } = freshPlan(A.prog.plan, todayKey(), () => planSteps());
  if (changed) savePlan(plan);
  return mergeDone(plan, A.prog.planDone);      // steps ticked on another tab or device
}
