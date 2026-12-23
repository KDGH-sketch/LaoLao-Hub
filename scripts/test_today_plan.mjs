// Today's plan on Home (js/shared/today-plan.js): which steps a learner gets today and in what order (review, lesson,
// fix a mix-up, say it; a brand-new learner gets the lesson and the accent check), steps on locked routes left out,
// the minutes for each step and the screen each step opens.
// Run: node scripts/test_today_plan.mjs
import { buildSteps, stepRoute, stepMinutes, SKIP_CAUSES } from "../js/shared/today-plan.js";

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

console.log(failed ? `\n${failed} today's plan checks FAILED` : "\nAll today's plan checks passed");
process.exit(failed ? 1 : 0);
