// Today's plan on learner Home in the browser (demo mode): the card replaces "Today's learning", has 2–4 steps and a
// "0 / N" count; the lesson step opens its lesson, finishing the lesson ticks it ("1 / N"); a reload keeps the same
// steps and ticks (fixed for the day); all done shows "Do more", which adds a step; Lao interface; no sideways
// scrolling at phone width; a learner with nothing to do gets no card; no JS errors.
// Run: node scripts/e2e_today_plan.mjs
import path from "path";
import fs from "fs";
import { launch, sleep } from "./lib/cdp.mjs";
import { startDemoServer, ROOT } from "./lib/demo-server.mjs";

const SHOTS = path.join(ROOT, "e2e-screenshots"); fs.mkdirSync(SHOTS, { recursive: true });
const srv = await startDemoServer();
const b = await launch({ width: 1366, height: 900 });
let failed = 0;
const ok = (c, m, d) => { console.log((c ? "  PASS " : "  FAIL ") + m + (!c && d !== undefined ? "  → " + JSON.stringify(d).slice(0, 400) : "")); if (!c) failed++; };
const J = JSON.stringify;
async function login(email, ui = "en"){
  await b.eval(`try { localStorage.removeItem("laolao.demo.session"); localStorage.setItem("xuelu.lang",${J(ui)}); } catch(e){}`).catch(() => {});
  await b.goto(srv.base + "/"); await b.waitFor(`!!document.querySelector("#em") || !!document.querySelector(".app")`, 60000);
  await b.eval(`(() => { const e = document.querySelector("#em"), p = document.querySelector("#pw"); if (!e) return; e.value = ${J(email)}; p.value = "demo1234"; (e.form || p.form).requestSubmit(); })()`);
  await b.waitFor(`!!document.querySelector(".app .side .nav-btn")`, 60000); await sleep(800);
  await b.eval(`import("/js/learner/core.js").then(m => { m.setPref("uiLang", ${J(ui)}); m.setPref("explainLang", ${J(ui)}); })`); await sleep(300);
}
const go = (v, p = {}) => b.eval(`import("/js/learner/main.js").then(m => m.go(${J(v)}, ${J(p)}))`).then(() => sleep(900));
const home = async () => { await go("home"); await b.waitFor(`!!document.querySelector("section.tplan .tplan-step") || !!document.querySelector("section.tplan .tplan-done")`, 10000).catch(() => {}); };
const card = () => b.eval(`(() => { const s = document.querySelector("section.tplan"); if (!s) return null;
  return { title: s.querySelector(".tplan-t")?.innerText || "", count: s.querySelector(".tplan-n")?.innerText || "",
    steps: [...s.querySelectorAll(".tplan-step")].map(x => ({ id: x.dataset.step, done: x.classList.contains("done"), label: x.getAttribute("aria-label") || "", text: x.innerText })),
    doneRow: !!s.querySelector(".tplan-done"), more: !!s.querySelector(".tplan-more") }; })()`);

try {
  await login("learner@demo.laolao");
  console.log("the card on Home");
  // the demo learner has nothing due: put two cards in the deck and start the day over (the login already made
  // today's plan on Home), so the plan is review + lesson
  await b.eval(`import("/js/learner/core.js").then(m => { m.srsAdd("w:ໝາ", { type:"w", w:"ໝາ" }); m.srsAdd("w:ແມວ", { type:"w", w:"ແມວ" }); m.A.prog.plan = null; m.A.prog.planDone = {}; })`); await sleep(50);
  await home();
  let c = await card();
  ok(!!c, "Home has the Today's plan card", await b.eval(`document.querySelector("main").innerText.slice(0, 300)`));
  ok(!(await b.eval(`!!document.querySelector(".rec-grid")`)), "the old Today's learning tiles are gone");
  const N = c ? c.steps.length : 0;
  ok(N >= 2 && N <= 4, `${N} steps: ${c && c.steps.map(s => s.id).join(", ")}`, c);
  ok(c && new RegExp("^0 / " + N).test(c.count), "header count reads 0 / " + N, c && c.count);
  ok(c && /Today's plan/.test(c.title) && /about \d+ min/.test(c.title), "header: title and minutes", c && c.title);
  ok(c && c.steps.every(s => s.text && !/%[a-z]|undefined|null|NaN|tp_|rv_c_|pn_f_/.test(s.text)), "every step has a label with no placeholders", c && c.steps.map(s => s.text));
  await b.screenshot(path.join(SHOTS, "today-plan-laptop.png"));

  console.log("\nthe lesson step ticks off when the lesson is finished");
  const lessonStep = c && c.steps.find(s => /^lesson:/.test(s.id));
  ok(!!lessonStep, "there is a lesson step", c && c.steps);
  await b.eval(`document.querySelector('.tplan-step[data-step="${lessonStep.id}"]').click()`); await sleep(900);
  const lid = lessonStep.id.slice(7);
  const view = await b.eval(`import("/js/learner/core.js").then(m => m.A.view)`);
  ok(view.name === "lesson" && String(view.params.id) === lid, "the step opens its lesson", view);
  const clicked = await b.eval(`(() => { const x = [...document.querySelectorAll("main .btn")].find(x => /Mark lesson complete/.test(x.innerText)); if (!x) return false; x.click(); return true; })()`);
  ok(clicked, "the lesson's complete control is there");
  await sleep(400);
  await home(); c = await card();
  ok(c && c.steps.find(s => s.id === lessonStep.id)?.done, "back on Home the lesson step is done", c);
  ok(c && new RegExp("^1 / " + N).test(c.count), "count reads 1 / " + N, c && c.count);
  ok(c && /done|✓/i.test(c.steps.find(s => s.id === lessonStep.id)?.label || ""), "its aria-label says it is done", c && c.steps);
  const before = c && c.steps.map(s => s.id + ":" + s.done).join(",");

  console.log("\nreload: the same plan");
  await b.goto(srv.base + "/"); await b.waitFor(`!!document.querySelector(".app .side .nav-btn")`, 60000); await sleep(800);
  await home(); c = await card();
  ok(c && c.steps.map(s => s.id + ":" + s.done).join(",") === before, "same step ids and ticks after reload", { before, after: c && c.steps });

  console.log("\nall done: Do more");
  await b.eval(`import("/js/learner/core.js").then(m => { m.A.prog.plan.steps.forEach(s => s.done = true); m.savePlan(m.A.prog.plan); })`);
  await home(); c = await card();
  ok(c && c.doneRow && c.more, "all done: the done row with Do more", c);
  if (c && c.more){
    const n0 = await b.eval(`import("/js/learner/core.js").then(m => m.A.prog.plan.steps.length)`);
    await b.eval(`document.querySelector(".tplan-more").click()`); await sleep(500);
    const n1 = await b.eval(`import("/js/learner/core.js").then(m => m.A.prog.plan.steps.length)`);
    c = await card();
    ok(n1 === n0 + 1 && c && c.steps.length === n1 && c.steps.filter(s => !s.done).length === 1 && !c.doneRow, "Do more adds one not-done step and redraws the card", { n0, n1, c });
  }

  console.log("\nLao interface, phone");
  await b.eval(`import("/js/learner/core.js").then(m => m.setPref("uiLang", "lo"))`);
  await home(); c = await card();
  const loTitle = await b.eval(`import("/js/shared/i18n.js").then(m => m.t("tp_title"))`);
  ok(c && /[຀-໿]/.test(loTitle) && c.title.includes(loTitle), "Lao: the title is the Lao string (" + loTitle + ")", c && c.title);
  ok(c && c.steps.every(s => !/%[a-z]|undefined|null|NaN|tp_/.test(s.text)), "Lao: step labels have no placeholders", c && c.steps.map(s => s.text));
  await b.eval(`import("/js/learner/core.js").then(m => m.setPref("uiLang", "en"))`);
  for (const [w, hh] of [[360, 740], [390, 844], [768, 1024]]){
    await b.viewport(w, hh, w < 900); await home();
    const o = await b.eval(`({ sw: document.scrollingElement.scrollWidth, cw: document.scrollingElement.clientWidth, card: (() => { const s = document.querySelector("section.tplan"); return s ? s.scrollWidth <= s.clientWidth + 1 : false; })() })`);
    ok(o.sw <= o.cw + 1 && o.card, `${w}px: no sideways scrolling`, o);
  }
  await b.viewport(390, 844, true); await home();
  await b.eval(`document.querySelector("section.tplan")?.scrollIntoView({ block: "start" })`); await sleep(200);
  await b.screenshot(path.join(SHOTS, "today-plan-phone.png"));
  await b.viewport(1366, 900, false);

  console.log("\na learner with nothing to do: no card");
  // stubbed in the page (demo data always has a next lesson): no lessons, no deck, no mistakes, no weak sounds
  await b.eval(`import("/js/learner/core.js").then(m => { const A = m.A; A.byType.lessons = {}; A.srs = {}; A.prog.coach = null; A.prog.pron = null;
    A.prog.answers = { t: 10, r: 10 }; A.prog.plan = null; A.prog.planDone = {}; A.prog.last = null; })`);
  await go("home"); await sleep(800);
  ok(!(await b.eval(`!!document.querySelector("section.tplan")`)), "no Today's plan card (no empty card)", await b.eval(`document.querySelector("section.tplan")?.outerHTML.slice(0, 300) || ""`));

  const errs = b.consoleLog.filter(l => /exception|error/i.test(l) && !/favicon|audio|speech|play\(\)|youtube|not-allowed|network|aborted|recognition/i.test(l));
  ok(errs.length === 0, "no JS errors", errs.slice(0, 4));
} catch(e){ console.log("  FAIL " + e.message); failed++; await b.screenshot(path.join(SHOTS, "today-plan-error.png")).catch(() => {}); }
await b.close(); srv.close && srv.close();
console.log(failed ? `\n${failed} Today's plan browser checks FAILED` : "\nAll Today's plan browser checks passed");
process.exit(failed ? 1 : 0);
