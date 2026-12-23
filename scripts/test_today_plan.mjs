// Today's plan on Home (js/shared/today-plan.js): which steps a learner gets today and in what order (review, lesson,
// fix a mix-up, say it; a brand-new learner gets the lesson and the accent check), steps on locked routes left out,
// the minutes for each step and the screen each step opens.
// Run: node scripts/test_today_plan.mjs
import { buildSteps, stepRoute, stepMinutes, SKIP_CAUSES } from "../js/shared/today-plan.js";
import { freshPlan, tickPlan, mergeDone, doneKey } from "../js/learner/plan-state.js";
import { buildCourse, unitForWeak, pronInit } from "../js/shared/pron-course.js";

let failed = 0;
const ok = (c, m, d) => { console.log((c ? "  PASS " : "  FAIL ") + m + (!c && d !== undefined ? "  → " + JSON.stringify(d).slice(0, 400) : "")); if (!c) failed++; };

const yes = () => true;
const base = { due:8, lesson:{ id:"l4" }, causes:[{ code:"tone", n:3, words:[] }], weak:[{ kind:"tone", key:5, v:52 }], pronUnit:() => "tones-5", isNew:false, can:yes };
const plan = o => buildSteps(Object.assign({}, base, o));
const kinds = s => s.map(x => x.kind).join();

console.log("which steps, in order");
const full = plan({});
ok(kinds(full) === "review,lesson,fix,say", "a full learner: review → lesson → fix → say", kinds(full));
ok(full.map(x => x.id).join() === "review,lesson:l4,fix:tone,say:tones-5", "step ids", full.map(x => x.id));
ok(full.every(x => x.done === false), "every step starts not done");
ok(full.length <= 4, "at most 4 steps");
const say = full.find(x => x.kind === "say");
ok(say && say.focus && say.focus.kind === "tone" && say.focus.key === 5 && say.focus.v === 52, "the say step carries the weak spot for its label", say);
ok(full.find(x => x.kind === "lesson").ref === "l4" && full.find(x => x.kind === "fix").ref === "tone" && say.ref === "tones-5", "refs: lesson id, cause code, unit id");
ok(!plan({ due:0 }).some(x => x.kind === "review"), "no due cards: no review step");

console.log("\nthe fix step");
ok(SKIP_CAUSES.join() === "forgetting,slow,hard,other", "causes skipped: forgetting, slow, hard, other", SKIP_CAUSES);
const fx = plan({ causes:[{ code:"forgetting", n:5 }, { code:"lookalike", n:2 }] }).find(x => x.kind === "fix");
ok(fx && fx.ref === "lookalike" && fx.id === "fix:lookalike", "the top cause that is not skipped (forgetting skipped → lookalike)", fx);
ok(!plan({ causes:[{ code:"tone", n:1 }] }).some(x => x.kind === "fix"), "a cause covering 1 word: no fix step");
ok(!plan({ causes:[] }).some(x => x.kind === "fix"), "no causes: no fix step");

console.log("\nthe say-it step");
ok(!plan({ weak:[] }).some(x => x.kind === "say"), "no weak spots: no say step");
ok(!plan({ pronUnit:() => null }).some(x => x.kind === "say"), "no unit for any weak spot: no say step");
const W2 = [{ kind:"tone", key:5, v:52 }, { kind:"focus", key:"finals", v:60 }], unitOf = w => w.kind === "tone" ? "tones-5" : "finals";
const s2 = plan({ weak:W2, pronUnit:w => w.kind === "tone" ? null : unitOf(w) }).find(x => x.kind === "say");
ok(s2 && s2.ref === "finals" && s2.focus.key === "finals", "no unit for the first weak spot: the next usable one is used", s2);

console.log("\nbrand-new learner, locked routes, nothing to do");
const fresh = plan({ isNew:true, lesson:{ id:"l1" } });
ok(kinds(fresh) === "lesson,check", "a brand-new learner: the lesson and the accent check", kinds(fresh));
ok(fresh.map(x => x.id).join() === "lesson:l1,check", "brand-new step ids", fresh.map(x => x.id));
const locked = plan({ can:v => v !== "speak" });
ok(!locked.some(x => x.kind === "say" || x.kind === "check") && kinds(locked) === "review,lesson,fix", "Pronunciation locked: no say step", kinds(locked));
ok(!plan({ isNew:true, can:v => v !== "speak" }).some(x => x.kind === "check"), "Pronunciation locked: no accent check for a new learner");
const seen = [];
plan({ can:(v, p) => { seen.push([v, p]); return true; } });
ok(seen.some(([v, p]) => v === "lesson" && p.id === "l4") && seen.some(([v, p]) => v === "speak" && p.unit === "tones-5"), "the gate is asked with each step's route", seen);
ok(!plan({ can:v => v !== "lesson" }).some(x => x.kind === "lesson"), "a locked lesson is left out");
const none = buildSteps({ due:0, lesson:null, causes:[], weak:[], pronUnit:() => null, isNew:false, can:yes });
ok(Array.isArray(none) && none.length === 0, "nothing to do: an empty plan", none);

console.log("\nskipping steps already in the plan (Do more)");
const ex = buildSteps(Object.assign({}, base, { causes:[{ code:"tone", n:3 }, { code:"vowel", n:2 }], exclude:["fix:tone"] })).find(x => x.kind === "fix");
ok(ex && ex.id === "fix:vowel", "fix:tone excluded → the next cause (fix:vowel)", ex);
const es = plan({ weak:W2, pronUnit:unitOf, exclude:["say:tones-5"] }).find(x => x.kind === "say");
ok(es && es.id === "say:finals", "first weak spot excluded → the say step uses the second", es);
ok(!plan({ exclude:["review"] }).some(x => x.kind === "review"), "review excluded: no review step even with due cards");
ok(!plan({ exclude:["lesson:l4"] }).some(x => x.kind === "lesson"), "the planned lesson excluded: no lesson step");
ok(!plan({ isNew:true, exclude:["check"] }).some(x => x.kind === "check"), "accent check excluded: no check step");
ok(!plan({ lesson:{} }).some(x => x.kind === "lesson"), "a lesson without an id: no lesson step");

console.log("\nminutes");
const R = { kind:"review" };
ok(stepMinutes(R, 1) === 2 && stepMinutes(R, 13) === 4 && stepMinutes(R, 40) === 6, "review: ⌈due/4⌉, between 2 and 6", [stepMinutes(R, 1), stepMinutes(R, 13), stepMinutes(R, 40)]);
ok(stepMinutes(R, NaN) === 2 && stepMinutes(R, undefined) === 2 && stepMinutes(R, "x") === 2, "review with a missing or bad count: 2 min", [stepMinutes(R, NaN), stepMinutes(R), stepMinutes(R, "x")]);
ok(stepMinutes({ kind:"lesson" }) === 5 && stepMinutes({ kind:"fix" }) === 2 && stepMinutes({ kind:"say" }) === 3 && stepMinutes({ kind:"check" }) === 3, "lesson 5, fix 2, say 3, accent check 3");

console.log("\nwhere each step leads");
const J = x => JSON.stringify(x);
ok(J(stepRoute({ kind:"review", ref:null })) === J(["review", { mode:"session" }]), "review → Smart Review session");
ok(J(stepRoute({ kind:"lesson", ref:"l4" })) === J(["lesson", { id:"l4" }]), "lesson → the lesson");
ok(J(stepRoute({ kind:"fix", ref:"tone" })) === J(["review", { mode:"session", cause:"tone" }]), "fix → review session for that cause");
ok(J(stepRoute({ kind:"say", ref:"tones-5" })) === J(["speak", { unit:"tones-5" }]), "say → the Pronunciation unit");
ok(J(stepRoute({ kind:"check", ref:null })) === J(["speak", { check:1 }]), "check → the accent check");

console.log("\nthe saved plan: one per day");
const S = { id:"review", kind:"review", ref:null, done:false };
let calls = 0;
const old = { day:"2026-12-22", steps:[{ id:"lesson:l1", kind:"lesson", ref:"l1", done:true }] };
const fp = freshPlan(old, "2026-12-23", () => { calls++; return [S]; });
ok(fp.changed === true && fp.plan.day === "2026-12-23" && fp.plan.steps.length === 1 && fp.plan.steps[0].id === "review" && calls === 1, "a plan from yesterday: a new plan for today", fp);
const same = { day:"2026-12-23", steps:[S] }; calls = 0;
const fs = freshPlan(same, "2026-12-23", () => { calls++; return []; });
ok(fs.changed === false && fs.plan === same && calls === 0, "today's plan: kept as saved, the steps not picked again", { fs, calls });
const fn = freshPlan(null, "2026-12-23", () => [S]);
ok(fn.changed === true && fn.plan.day === "2026-12-23", "no saved plan: a new one", fn);
const fb = freshPlan({ day:"2026-12-23" }, "2026-12-23", () => [S]);
ok(fb.changed === true && Array.isArray(fb.plan.steps) && fb.plan.steps.length === 1, "a saved plan without steps: a new one", fb);

console.log("\nticking steps off");
const mk = () => ({ day:"2026-12-23", steps:[
  { id:"review", kind:"review", ref:null, done:false }, { id:"lesson:l4", kind:"lesson", ref:"l4", done:false },
  { id:"fix:vowel", kind:"fix", ref:"vowel", done:false }, { id:"fix:tone", kind:"fix", ref:"tone", done:false },
  { id:"say:pr-six", kind:"say", ref:"pr-six", done:false }, { id:"check", kind:"check", ref:null, done:false } ] });
const done = p => p.steps.filter(x => x.done).map(x => x.id).join();
let P = mk();
ok(tickPlan(P, "lesson", "l7") === false && done(P) === "", "another lesson finished (the next lesson changed mid-day): nothing ticked", done(P));
ok(tickPlan(P, "lesson", "l4") === true && done(P) === "lesson:l4", "the planned lesson finished: ticked", done(P));
ok(tickPlan(P, "lesson", "l4") === false && P.steps[1].done === true, "ticking a done step again: no change, still done", P.steps[1]);
P = mk();
ok(tickPlan(P, "review") === true && done(P) === "review", "a review session: the review step ticked", done(P));
ok(tickPlan(P, "review", "anything") === false, "review already done: no change");
P = mk();
ok(tickPlan(P, "review", "tone") === true && P.steps[0].done, "a review step matches any ref");
ok(tickPlan(P, "fix", "tone") === true && done(P) === "review,fix:tone", "fix:tone ticked, fix:vowel not", done(P));
ok(tickPlan(P, "say", "pr-class") === false && tickPlan(P, "say", "pr-six") === true, "say: only the planned unit ticks it");
ok(tickPlan(P, "check") === true && P.steps[5].done, "the accent check ticks the check step");
ok(tickPlan({ day:"x", steps:[] }, "review") === false && tickPlan(null, "review") === false && tickPlan({}, "lesson", "l1") === false, "no plan or no steps: nothing to tick");
const back = { day:"2026-12-23", steps:[{ id:"review", kind:"review", ref:null, done:true }] };
ok(tickPlan(back, "review") === false && back.steps[0].done === true, "a step done on another device: never un-ticked");

console.log("\nthe say step's unit (same pick as the Train button)");
const C = buildCourse(), ps = pronInit({});
const tu = unitForWeak(C, ps, { kind:"tone", key:3, v:40 });
ok(tu && tu.area === "tones", "a tone weak spot: a unit in the tones area", tu && tu.id);
const ps2 = pronInit({ u:{ "pr-six":{ l:90, s:90, n:5 } } });
const tu2 = unitForWeak(C, ps2, { kind:"tone", key:3, v:40 });
ok(tu2 && tu2.area === "tones" && tu2.id !== "pr-six", "the first tones unit under 3 stars (pr-six has 3)", tu2 && tu2.id);
const fu = unitForWeak(C, ps, { kind:"focus", key:"finals", v:50 });
ok(fu && fu.focus === "finals" && fu.id === "pr-finals", "a focus weak spot: the unit with that focus", fu && fu.id);
const nu = unitForWeak(C, ps, { kind:"focus", key:"nothing-like-this", v:50 });
ok(nu && nu.id === C[0].id, "no unit for the weak spot: the next unit", nu && nu.id);
ok(unitForWeak([], ps, { kind:"tone", key:1, v:1 }) === null, "an empty course: null");

console.log("\nan empty plan is not kept for the day");
const emp = { day:"2026-12-23", steps:[] };
const e1 = freshPlan(emp, "2026-12-23", () => [S]);
ok(e1.changed === true && e1.plan.steps.length === 1 && e1.plan.steps[0].id === "review", "today's plan was empty, now there is something to do: a new plan", e1);
const e2 = freshPlan(emp, "2026-12-23", () => []);
ok(e2.changed === false && e2.plan.steps.length === 0, "still nothing to do: no change, nothing saved", e2);

console.log("\nticks from another tab or device");
ok(doneKey("lesson:a.b c/d") === "lesson:a_b_c∕d", "the done key has no dots, spaces or slashes", doneKey("lesson:a.b c/d"));
const stale = { day:"2026-12-23", steps:[{ id:"review", kind:"review", ref:null, done:false }, { id:"lesson:l4", kind:"lesson", ref:"l4", done:false }] };
const md = mergeDone(stale, { review:"2026-12-23", "lesson:l4":"2026-12-22" });
ok(md === stale && md.steps[0].done === true, "a step ticked elsewhere today: done", md.steps);
ok(md.steps[1].done === false, "a tick saved on another day: ignored", md.steps[1]);
const kept = mergeDone({ day:"2026-12-23", steps:[{ id:"check", kind:"check", ref:null, done:true }] }, {});
ok(kept.steps[0].done === true, "a done step stays done when the map does not list it");
ok(mergeDone(null, {}) === null && mergeDone(stale, null) === stale, "no plan or no map: unchanged");

console.log(failed ? `\n${failed} today's plan checks FAILED` : "\nAll today's plan checks passed");
process.exit(failed ? 1 : 0);
