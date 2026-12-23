// Today's plan on learner Home: the 2–4 steps for today, in order (review due cards, the next lesson, fix the top
// Smart Review mix-up, say the weakest Pronunciation spot; a brand-new learner gets the lesson and the accent check),
// where each step leads and about how long it takes. A step whose route is locked for the learner is left out, and
// `exclude` (step ids already in the plan) makes it pick the next candidate instead, for "Do more".
// Pure functions over plain inputs (tests: scripts/test_today_plan.mjs).

export const SKIP_CAUSES = ["forgetting", "slow", "hard", "other"];

const MIN = { lesson: 5, fix: 2, say: 3, check: 3 };

export function stepRoute(step){
  switch (step.kind){
    case "review": return ["review", { mode: "session" }];
    case "lesson": return ["lesson", { id: step.ref }];
    case "fix": return ["review", { mode: "session", cause: step.ref }];
    case "say": return ["speak", { unit: step.ref }];
    case "check": return ["speak", { check: 1 }];
  }
  return ["home", {}];
}

export function stepMinutes(step, due = 0){
  if (step.kind === "review") return Math.min(6, Math.max(2, Math.ceil((+due || 0) / 4)));
  return MIN[step.kind] || 0;
}

export function buildSteps({ due = 0, lesson = null, causes = [], weak = [], pronUnit = () => null, isNew = false, can = () => true, exclude = [] } = {}){
  const steps = [];
  const add = (id, kind, ref, extra) => {
    if (exclude.includes(id)) return;
    const s = Object.assign({ id, kind, ref }, extra, { done: false });
    if (can(...stepRoute(s))) steps.push(s);
  };
  const hasLesson = lesson && lesson.id != null;
  if (isNew){
    if (hasLesson) add("lesson:" + lesson.id, "lesson", lesson.id);
    add("check", "check", null);
    return steps;
  }
  if (due > 0) add("review", "review", null);
  if (hasLesson) add("lesson:" + lesson.id, "lesson", lesson.id);
  const cause = (causes || []).find(c => c.n >= 2 && !SKIP_CAUSES.includes(c.code) && !exclude.includes("fix:" + c.code));
  if (cause) add("fix:" + cause.code, "fix", cause.code);
  for (const w of weak || []){
    const unit = pronUnit(w);
    if (unit != null && !exclude.includes("say:" + unit)){ add("say:" + unit, "say", unit, { focus: w }); break; }
  }
  return steps.slice(0, 4);
}
