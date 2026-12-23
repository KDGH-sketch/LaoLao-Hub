// Learner views: dashboard, paths, lessons, patterns, grammar, vocabulary, news
import { h, $$, icon, toast, pyHTML, tr, stripTone, fmtDate, fmtDay, isHan, debounce } from "../shared/ui.js";
import { t, lang, secName, stageN } from "../shared/i18n.js";
import { dict, meaning } from "../shared/dict.js";
import { speak } from "../shared/speech.js";
import { sentenceEl, openWord, toggleBtn, ensureTokens, markRanges } from "../shared/widgets.js";
import { runQuiz } from "../shared/quiz.js";
import { A, T, expLang, prefs, srsDue, streak, nextLesson, orderedLessons, genMany, exampleOf, lockedItem, tierName,
  completeLesson, learnPattern, setLast, recordAnswer, quizDone, logEvent, wordsMastered, touchDay, level, todayXP, mastery, achievements, savePlan } from "./core.js";
import { patternQuestions } from "./views-tools.js";
import { lockedPanel, withUse, upgradeSheet } from "./upgrade.js";

export const VIEWS = {};
const go = (...a) => A.go(...a);
const pageHead = (title, sub, extra) => h("div",{class:"pagehead"}, h("div",{class:"spread"}, h("h1",null,title), extra||null), sub ? h("p",{class:expLang()==="lo"&&lang()==="lo"?"lo":""},sub) : null);
// Locked content: the title and tier are public (catalog); the content itself is not in this browser. Tapping explains how to unlock it.
const lockBadge = tier => h("span",{class:"lock",title:t("locked_d",{s:tierName(tier)})}, icon("lock"), tierName(tier));
const lockedRow = tier => ({ class:"locked-row", role:"button", tabindex:"0", onclick:()=>upgradeSheet({ tier }), onkeydown:e=>{ if (e.key==="Enter"||e.key===" "){ e.preventDefault(); upgradeSheet({ tier }); } } });
const pMeaning = p => T({ en:p.tr.en.meaning, lo:p.tr.lo&&p.tr.lo.meaning, zh:p.tr.zh&&p.tr.zh.meaning });
const lessonDone = id => !!(A.prog.lessons[id]||{}).done;

export const STAGE_NAMES = {
  0: { en:"Stage 0 · Orientation & Foundations", lo:"ຂັ້ນຕອນ 0 · ພື້ນຖານ ແລະ ຕົວອັກສອນ", zh:"阶段 0 · 入门与拼读" },
  1: { en:"Stage 1 · Survival Lao", lo:"ຂັ້ນຕອນ 1 · ພາສາລາວເພື່ອການເອົາຕົວລອດ", zh:"阶段 1 · 生存老挝语" },
  2: { en:"Stage 2 · Everyday Lao", lo:"ຂັ້ນຕອນ 2 · ຊີວິດປະຈຳວັນ", zh:"阶段 2 · 日常生活" },
  3: { en:"Stage 3 · Conversational Lao", lo:"ຂັ້ນຕອນ 3 · ການສົນທະນາທຳມະຊາດ", zh:"阶段 3 · 自然对话" },
  4: { en:"Stage 4 · Intermediate Lao", lo:"ຂັ້ນຕອນ 4 · ລະດັບກາງ", zh:"阶段 4 · 中级老挝语" },
  5: { en:"Stage 5 · Upper Intermediate", lo:"ຂັ້ນຕອນ 5 · ລະດັບກາງຂັ້ນສູງ", zh:"阶段 5 · 中高级" },
  6: { en:"Stage 6 · Advanced Lao", lo:"ຂັ້ນຕອນ 6 · ລະດັບສູງ", zh:"阶段 6 · 高级老挝语" },
  7: { en:"Stage 7 · Native Communication", lo:"ຂັ້ນຕອນ 7 · ການສື່ສານແບບຄົນທ້ອງຖິ່ນ", zh:"阶段 7 · 母语式沟通" },
  8: { en:"Stage 8 · Near-Native Professional", lo:"ຂັ້ນຕອນ 8 · ລະດັບມືອາຊີບ", zh:"阶段 8 · 专业流利" }
};
export const stageLabel = n => tr(STAGE_NAMES[n] || { en:stageN(n), lo:"ຂັ້ນຕອນ "+n, zh:"阶段 "+n }, lang());

// ---------- dashboard ----------
// The greeting as a hero card: the date, a hello, where to carry on (next lesson, review), the streak, and a Lao word of
// the day (the same word all day, a new one tomorrow) to hear with one tap.
function wordOfTheDay(){
  const list = ((A.B && A.B.vocabulary) || []).filter(v => v && v.hz && v.py);
  if (!list.length) return null;
  const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
  const v = list[(day * 7919) % list.length];
  const mean = (v.tr && ((v.tr[expLang()] && v.tr[expLang()].meaning) || (v.tr.en && v.tr.en.meaning))) || v.en || "";
  return { lo: v.hz, rom: v.py, mean };
}
function homeHero(hr, name){
  const nl = nextLesson(), due = srsDue().length, st = streak(), w = wordOfTheDay();
  const greet = (hr < 11 ? t("greet_morning") : hr < 18 ? t("greet_day") : t("greet_evening")) + (name ? ", " + name : "");
  return h("section",{class:"hero-greet home-hero"},
    h("span",{class:"home-hero-wm",lang:"lo","aria-hidden":"true"}, "ສະບາຍດີ"),
    h("div",{class:"home-hero-main"},
      h("span",{class:"eyebrow"}, fmtDay(new Date(), lang())),
      h("h1",null, greet),
      h("p",{class:"home-hero-sub"}, st > 1 ? t("home_streak_on", { n: st }) : t("home_hello")),
      h("div",{class:"home-hero-act"},
        nl ? h("button",{class:"btn home-hero-go",onclick:()=>go("lesson",{ id:nl.id })}, icon("play"), h("span",null, Object.keys(A.prog.lessons).length ? t("rec_continue") : t("rec_start"), h("small",null, T(nl.title)))) : null,
        due ? h("button",{class:"btn home-hero-ghost",onclick:()=>go("review")}, icon("review"), t("home_review_n", { n: due })) : h("button",{class:"btn home-hero-ghost",onclick:()=>go("practice")}, icon("practice"), t("nav_practice")))),
    h("div",{class:"home-hero-side"},
      h("div",{class:"home-streak",title:t("stat_streak")}, h("span",{class:"home-streak-ic"}, icon("flame")), h("b",null, String(st)), h("small",null, t("stat_streak"))),
      w ? h("button",{class:"home-wotd",type:"button",onclick:()=>speak(w.lo),"aria-label":t("home_wotd")+": "+w.lo+" · "+w.rom},
        h("small",null, icon("star"), t("home_wotd")), h("b",{class:"lo",lang:"lo"}, w.lo), h("span",null, w.rom), w.mean ? h("em",null, String(w.mean).split(/[;/]/)[0]) : null,
        h("span",{class:"home-wotd-play","aria-hidden":"true"}, icon("speaker"))) : null));
}
// ---------- Today's plan ----------
// The 2–4 steps for today (js/learner/today.js makes and saves them). That module is loaded on demand so start-up stays
// light: Home draws an empty section and fills it when the module is in; a plan with no steps removes the section (no
// empty card). Labels and minutes are worked out here, so a language switch re-labels the same plan.
function planCard(){
  const sec = h("section",{class:"tplan","aria-busy":"true"}), view = A.view;
  Promise.all([import("./today.js"), import("../shared/today-plan.js"), import("./review-items.js"), import("../shared/review-doctor.js")])
    .then(async ([TD, TP, RI, RD]) => {
      if (!sec.isConnected) await new Promise(r => setTimeout(r, 0));    // Home is put on the page a moment after it is made
      if (!sec.isConnected || A.view !== view) return;                     // navigated away meanwhile
      drawPlan(sec, TD.todayPlan(), { TD, TP, RI, RD });
    })
    .catch(e => { console.warn("Today's plan:", e); sec.remove(); });
  return sec;
}
// t() for a text with "(… %n …)" in it: without a number the brackets are left out
const tN = (k, s, n) => n == null ? t(k).replace(/\s*[(（][^()（）]*%n[^()（）]*[)）]/, "").split("%s").join(s) : t(k, { s, n });
function drawPlan(sec, plan, M){
  const steps = ((plan && plan.steps) || []).filter(Boolean);
  if (!steps.length){ sec.remove(); return; }
  const due = srsDue().length;
  let causes = null;
  const causeN = code => {
    if (!causes){ try { causes = M.RD.causeSummary(M.RI.troubleItems(M.RI.reviewItems())); } catch(e){ causes = []; } }
    const c = causes.find(x => x.code === code); return c ? c.n : null;
  };
  const label = s => {
    if (s.kind === "review") return t("tp_review", { n: s.n != null ? s.n : due });
    if (s.kind === "lesson"){ const l = A.byType.lessons[s.ref]; return t("tp_lesson", { s: l ? T(l.title) : t("nav_lessons") }); }
    if (s.kind === "fix") return tN("tp_fix", t("rv_c_" + s.ref), causeN(s.ref));
    if (s.kind === "say"){ const f = s.focus || {};
      return tN("tp_say", f.kind === "tone" ? t("pn_tone_n", { n: f.key }) : f.key ? t("pn_f_" + f.key) : t("nav_speak"), f.v != null ? Math.round(f.v) : null); }
    return t("tp_check");
  };
  const left = steps.filter(s => !s.done), d = steps.length - left.length;
  const mins = left.reduce((n, s) => n + M.TP.stepMinutes(s, due), 0);
  // "Do more": the next step after the plan (another lesson, a mix-up, a sound), else one more review round
  const more = () => {
    const s = M.TD.planSteps(steps.map(x => x.id))[0]; if (s) return s;
    return due > 0 ? { id: "review:" + (steps.filter(x => x.kind === "review").length + 1), kind: "review", ref: null, done: false } : null;
  };
  const head = h("header",{class:"tplan-head"},
    h("h2",{class:"tplan-t"}, h("span",null, t("tp_title")), mins ? h("small",null, t("tp_min", { n: mins })) : null),
    h("span",{class:"tplan-n tabnum"}, t("tp_count", { d, t: steps.length })));
  sec.removeAttribute("aria-busy");
  if (!left.length){
    const next = more();
    sec.replaceChildren(head, h("div",{class:"tplan-done"},
      h("span",{class:"tplan-ck","aria-hidden":"true"}, icon("check")), h("b",null, t("tp_done")),
      next ? h("button",{class:"btn tplan-more",type:"button",onclick:()=>{ plan.steps.push(next); savePlan(plan); drawPlan(sec, plan, M); }}, icon("plus"), t("tp_more")) : null));
    return;
  }
  sec.replaceChildren(head, h("ol",{class:"tplan-list"}, steps.map((s, i) => {
    const txt = label(s), sub = s.done ? t("completed") : t("tp_min", { n: M.TP.stepMinutes(s, due) });
    return h("li",null, h("button",{class:"tplan-step"+(s.done?" done":""),type:"button","data-step":s.id,"aria-label":txt+" · "+sub,onclick:()=>go(...M.TP.stepRoute(s))},
      h("span",{class:"tplan-ck","aria-hidden":"true"}, s.done ? icon("check") : String(i + 1)),
      h("span",{class:"tplan-txt"}, h("b",null, txt), h("small",null, sub)),
      icon("right")));
  })));
}
VIEWS.home = () => {
  touchDay();
  const hr = new Date().getHours(), name = (A.profile.name||"").split(" ")[0];
  const root = h("div",{class:"stack-l"});
  root.append(homeHero(hr, name));
  // stats
  const acc = A.prog.answers && A.prog.answers.t ? Math.round(100*A.prog.answers.r/A.prog.answers.t)+"%" : "–";
  root.append(h("div",{class:"grid4"},
    h("button",{class:"card stat",style:"text-align:left",onclick:()=>go("lessons")}, h("b",null,Object.values(A.prog.lessons).filter(x=>x.done).length), h("span",null,t("lessons_done"))),
    h("button",{class:"card stat",style:"text-align:left",onclick:()=>go("review")}, h("b",null,srsDue().length), h("span",null,t("stat_due"))),
    h("button",{class:"card stat",style:"text-align:left",onclick:()=>go("vocab")}, h("b",null,wordsMastered()), h("span",null,t("learned_words"))),
    h("button",{class:"card stat",style:"text-align:left",onclick:()=>go("progress")}, h("b",null,acc), h("span",null,t("stat_acc")))));
  // today's plan: what to do today, in order, ticked off as it gets done
  root.append(planCard());

  // Lao Language Labs: one even grid of tiles (4 across on wide screens, 2 on phones: icon above, two-line text)
  const LABS = [
    ["tone_lab","spark",{ en:"Lao Tone Lab", lo:"ຫ້ອງສຽງວັນນະຍຸດ", zh:"声调实验室" },{ en:"6 pitch contours & minimal pairs", lo:"6 ລະດັບສຽງ ແລະ ຄູ່ຄຳທຽບ", zh:"6种音调与最小对立词" }],
    ["pronounce_lab","speaker",{ en:"Pronunciation Lab", lo:"ການອອກສຽງ & ຕົວສະກົດ", zh:"发音实验室" },{ en:"Final consonants & vowel length", lo:"ຕົວສະກົດ ແລະ ຄວາມຍາວສະຫຼະ", zh:"韵尾与元音长短" }],
    ["particle_lab","flame",{ en:"Particle Lab", lo:"ຄຳລົງທ້າຍ & ຄຳຊ່ວຍ", zh:"语气词" },{ en:"ເດີ້, ເນາະ, ຕິ, ດອກ, ແດ່" }],
    ["kinship_lab","users",{ en:"Kinship & Pronouns", lo:"ຄຳແທນນາມ & ສາຍພົວພັນ", zh:"亲属与代词" },{ en:"ອ້າຍ, ເອື້ອຍ, ນ້ອງ, ລຸງ, ປ້າ" }],
    ["classifiers_lab","layers",{ en:"Classifiers Lab", lo:"ລັກສະນະນາມ", zh:"量词" },{ en:"ຄົນ, ໂຕ, ຫົວ, ຄັນ, ຫຼັງ, ໜ່ວຍ" }],
    ["culture_lab","globe",{ en:"Lao Culture Lab", lo:"ວັດທະນະທຳລາວ", zh:"老挝文化" },{ en:"Baci, greetings, dialects & context", lo:"ບາສີ, ການທັກທາຍ, ພາສາຖິ່ນ", zh:"拴线礼、问候、方言" }],
    ["videos","video",{ en:"Video Lessons", lo:"ວິດີໂອບົດຮຽນ", zh:"视频课程" },{ en:"Native speakers & synced transcripts", lo:"ຄົນລາວເວົ້າ ພ້ອມບົດຖອດຄວາມ", zh:"母语者与同步字幕" }],
    ["handwriting","pen",{ en:"Handwriting Studio", lo:"ຝຶກຂຽນຕົວອັກສອນ", zh:"书写练习" },{ en:"Trace letters with stroke guides", lo:"ຂຽນຕາມເສັ້ນນຳ", zh:"按笔顺描写字母" }]
  ];
  const labsBox = h("div",{class:"lab-grid"}, LABS.map(([view, ic, title, sub]) =>
    h("button",{class:"lab-tile",onclick:()=>go(view)}, h("span",{class:"qi"}, icon(ic)),
      h("span",{class:"lab-txt"}, h("b",null, tr(title, lang())), h("small",null, tr(sub, lang()))))));
  root.append(h("section",{class:"sect"}, h("h2",null, tr({ en:"Labs & culture", lo:"ຫ້ອງທົດລອງພາສາ ແລະ ວັດທະນະທຳ", zh:"实验室与文化" }, lang())), labsBox));
  // progress: one slim strip (level and XP, today's goal, badges) that opens the Progress page, where the full skill
  // list and every achievement live; recent lessons only when there are some
  const lv = level(), today = todayXP(), goal = A.rules.dailyGoal, ach = achievements(), got = ach.filter(x => x.earned).length;
  const strip = h("button",{class:"card home-prog",type:"button",onclick:()=>go("progress"),"aria-label":t("nav_progress")},
    h("span",{class:"xp-badge"}, h("small",null,t("lvl")), h("b",null, lv.level)),
    h("span",{class:"home-prog-main"},
      h("span",{class:"home-prog-top"}, h("b",null, (A.prog.xp||0).toLocaleString()+" XP"), h("span",{class:"muted"}, t("to_next",{ n: lv.toNext, l: lv.level+1 }))),
      h("span",{class:"bar",role:"progressbar","aria-valuenow":String(lv.pct),"aria-valuemin":"0","aria-valuemax":"100"}, h("i",{style:`width:${lv.pct}%`}))),
    h("span",{class:"home-prog-stat"}, icon("star"), h("span",null, h("b",{class:"tabnum"}, Math.min(today, goal)+" / "+goal+" XP"), h("small",null, t("daily_goal")))),
    h("span",{class:"home-prog-stat"}, icon("trophy"), h("span",null, h("b",{class:"tabnum"}, got+" / "+ach.length), h("small",null, t("achievements")))),
    h("span",{class:"home-prog-go","aria-hidden":"true"}, icon("right")));
  root.append(h("section",{class:"sect"}, h("h2",null,t("nav_progress")), strip));
  const recent = Object.entries(A.prog.lessons).filter(([id])=>A.byType.lessons[id]).sort((a,b)=>b[1].at-a[1].at).slice(0,3);
  if (recent.length) root.append(h("section",{class:"sect"}, h("h2",null,t("recent")), h("div",{class:"list-card"}, recent.map(([id,x]) => { const l = A.byType.lessons[id];
    return h("button",{class:"item-row",onclick:()=>go("lesson",{id})}, h("span",{class:"stepnum done"},icon("check")), h("span",null, h("div",{class:"ttl"},T(l.title)), h("div",{class:"sub"}, fmtDate(x.at, lang())+(x.total?" · "+x.score+"/"+x.total:""))), icon("right")); }))));
  // what's new: one slim row; the plan card only for free learners (paid learners see their plan under Account)
  const rel = (A.B.releases||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];
  if (rel) root.append(h("button",{class:"card home-news",type:"button",onclick:()=>go("news")},
    h("span",{class:"qi"}, icon("spark")),
    h("span",{class:"home-news-txt"}, h("span",{class:"eyebrow"}, t("new_content")+(rel.date ? " · "+fmtDate(rel.date, lang()) : "")), h("b",null,T(rel.title)), h("small",{class:"muted"+(expLang()==="lo"?" lo":"")}, T(rel.notes))),
    icon("right")));
  if (A.tier <= 1) root.append(h("section",{class:"card spread home-plan"}, h("div",null, h("span",{class:"eyebrow"},t("your_plan")), h("h3",null, tierName(A.tier))), h("button",{class:"btn sm",onclick:()=>go("account")}, t("nav_account"))));
  return root;
};
export function achievementsEl(compact){
  const list = achievements(), earned = list.filter(a => a.earned), locked = list.filter(a => !a.earned);
  const badge = a => h("span",{class:"badge"+(a.earned?"":" off"),title:t("achd_"+a.id)}, icon(a.earned ? "trophy" : "lock"), t("ach_"+a.id));
  // earned first; the locked ones stay folded behind one "+N locked" button (open them to see what is next)
  const lockedBox = h("div",{class:"badges",hidden:true}, locked.map(badge));
  const more = locked.length ? h("button",{class:"badge badge-more",type:"button","aria-expanded":"false",onclick:e=>{
    const open = lockedBox.hidden; lockedBox.hidden = !open; e.currentTarget.setAttribute("aria-expanded", String(open));
    e.currentTarget.lastChild.textContent = open ? tr({ en:"Hide locked", lo:"ເຊື່ອງທີ່ຍັງລັອກ", zh:"收起未解锁" }, lang()) : "+"+locked.length+" "+tr({ en:"locked", lo:"ຍັງລັອກ", zh:"未解锁" }, lang()); }},
    icon("lock"), h("span",null, "+"+locked.length+" "+tr({ en:"locked", lo:"ຍັງລັອກ", zh:"未解锁" }, lang()))) : null;
  return h("div",{class:"sect",style:compact?"margin-top:14px":""}, h("h3",null,t("achievements"), h("span",{class:"chip",style:"margin-left:8px"}, earned.length+" / "+list.length)),
    h("div",{class:"stack",style:"gap:8px"}, h("div",{class:"badges"}, earned.map(badge), more), lockedBox));
}
// XP, level and today's goal
export function xpCard(compact){
  const lv = level(), today = todayXP(), goal = A.rules.dailyGoal, s = streak();
  return h("section",{class:"card xpcard"+(compact?" compact":"")},
    h("div",{class:"xp-level"}, h("span",{class:"xp-badge"}, h("small",null,t("lvl")), h("b",null, lv.level)),
      h("div",{class:"xp-main"},
        h("div",{class:"spread"}, h("b",null, (A.prog.xp||0).toLocaleString()+" XP"), h("span",{class:"small muted"}, t("to_next",{ n: lv.toNext, l: lv.level+1 }))),
        h("div",{class:"bar",role:"progressbar","aria-valuenow":String(lv.pct),"aria-valuemin":"0","aria-valuemax":"100"}, h("i",{style:`width:${lv.pct}%`})))),
    h("div",{class:"xp-row"},
      h("div",{class:"xp-goal"}, h("div",{class:"spread small"}, h("span",null, icon("star"), " "+t("daily_goal")), h("b",{class:"tabnum"}, Math.min(today, goal)+" / "+goal+" XP")),
        h("div",{class:"bar goal"}, h("i",{style:`width:${Math.min(100, Math.round(100*today/goal))}%`}))),
      h("div",{class:"xp-streak"}, icon("flame"), h("b",null, s), h("span",{class:"small muted"}, t("streak_days")))));
}
// one skill: mastery label from the cautious lower bound, plus the plain accuracy and number of answers
export function masteryRow(k){
  const m = mastery(k);
  const label = m.label === "none" ? t("m_none") : m.label === "new" ? t("m_new", { n: m.needed }) : t("m_"+m.label);
  return h("div",{class:"skill mastery m-"+m.label,title: m.answers ? t("m_detail", { r: m.raw, n: m.answers }) : ""},
    h("span",null,t("sk_"+k)), h("div",{class:"bar"},h("i",{style:`width:${m.pct}%`})),
    h("span",{class:"m-label small"}, label));
}

// ---------- paths ----------
// Paths list their steps as [{type,id}]; older paths used a plain list of lesson ids (itemIds)
const pathSteps = p => Array.isArray(p.steps) && p.steps.length ? p.steps : (p.itemIds || []).map(id => ({ type:"lesson", id }));

VIEWS.paths = () => {
  const paths = Object.values(A.byType.paths||{}).sort((a,b)=>(a.order||0)-(b.order||0));
  const locked = A.catalog.filter(c => c.type==="paths" && c.tier > A.tier);
  const card = p => { const steps = pathSteps(p); const done = steps.filter(s => s.type==="lesson" && lessonDone(s.id)).length; const lessons = steps.filter(s=>s.type==="lesson").length;
    return h("button",{class:"pcard",onclick:()=>go("path",{id:p.id})}, h("span",{class:"qi"}, p.kind==="level" ? String(p.level) : icon(p.kind==="skill"?"layers":"path")),
      h("div",{style:"flex:1"}, h("b",null,T(p.title)), h("span",{class:expLang()==="lo"?"lo":""},T(p.desc)), lessons ? h("div",{class:"bar",style:"margin-top:8px"},h("i",{style:`width:${100*done/lessons}%`})) : null)); };
  return h("div",null, pageHead(t("nav_paths"), t("learn_sub")),
    h("div",{class:"grid2"}, paths.map(card), locked.map(c => h("div",Object.assign(lockedRow(c.tier),{class:"pcard locked-row"}), h("span",{class:"qi"},icon("lock")), h("div",null, h("b",null,T(c.title)), lockBadge(c.tier))))));
};
VIEWS.path = ({ id }) => {
  const p = A.byType.paths[id]; if (!p) return h("div",{class:"empty"},t("no_rows"));
  const list = h("div",{class:"list-card"});
  pathSteps(p).forEach((s,i) => {
    const map = { lesson:["lessons","lesson"], grammar:["grammar","grammarItem"], quiz:["quizzes","quiz"], dialogue:["dialogues","dialogue"] };
    let title="", sub="", open=null, done=false, lock=null;
    if (s.type==="page"){ title = t({pinyin:"nav_pinyin",chars:"nav_chars",speak:"nav_speak",gen:"nav_gen",dict:"nav_dict"}[s.id]||"nav_home"); open = () => go(s.id); }
    else if (s.type==="pattern"){ const pt = A.P[s.id]; if (pt){ title = pt.hz; sub = pMeaning(pt); open = () => go("pattern",{n:pt.n}); done = !!A.prog.patterns[pt.n]; } else lock = lockedItem("patterns","p"+String(s.id).padStart(3,"0")); }
    else { const [col, view] = map[s.type]||[]; const d = col && A.byType[col][s.id];
      if (d){ title = T(d.title); sub = d.level ? stageN(d.level) : ""; open = () => go(view,{id:s.id}); done = s.type==="lesson" ? lessonDone(s.id) : !!A.prog.lessons[s.type+":"+s.id]; }
      else { lock = lockedItem(col, s.id); if (lock) title = T(lock.title); } }
    if (!title && !lock) return;
    list.append(h("button",{class:"item-row"+(lock?" locked-row":""),onclick:()=>lock ? upgradeSheet({ tier:lock.tier }) : open&&open()}, h("span",{class:"stepnum"+(done?" done":"")}, done ? icon("check") : String(i+1)), h("span",null, h("div",{class:"ttl "+(isHan(title[0])?"hz":"")}, title), h("div",{class:"sub"}, sub, lock ? lockBadge(lock.tier) : "")), lock ? icon("lock") : icon("right")));
  });
  return h("div",null, h("div",{class:"crumb"}, h("button",{onclick:()=>go("paths")},t("nav_paths")), "›", h("span",null,T(p.title))), pageHead(T(p.title), T(p.desc)), list);
};

// ---------- lessons ----------
VIEWS.lessons = ({ lv }) => {
  let level = lv || 0;
  const box = h("div");
  const draw = () => { box.innerHTML="";
    const ls = orderedLessons().filter(l => !level || l.level===level);
    const lk = A.catalog.filter(c => c.type==="lessons" && c.tier > A.tier && (!level || c.level===level));
    const groups = {}; ls.forEach(l => (groups[l.level] = groups[l.level]||[]).push(l)); lk.forEach(c => (groups[c.level] = groups[c.level]||[]).push(Object.assign({ locked:true }, c)));
    Object.keys(groups).sort((a,b)=>a-b).forEach(L => { const items = groups[L].sort((a,b)=>(a.order||0)-(b.order||0));
      box.append(h("div",{class:"group-h"}, h("h2",null,stageLabel(L)), h("span",{class:"muted small"}, items.filter(x=>!x.locked && lessonDone(x.id)).length+" / "+items.length)),
        h("div",{class:"list-card"}, items.map(l => l.locked
          ? h("div",Object.assign(lockedRow(l.tier),{class:"item-row locked-row"}), h("span",{class:"stepnum"},icon("lock")), h("span",null, h("div",{class:"ttl"},T(l.title)), h("div",{class:"sub"}, lockBadge(l.tier))), h("span"))
          : h("button",{class:"item-row",onclick:()=>go("lesson",{id:l.id})}, h("span",{class:"stepnum"+(lessonDone(l.id)?" done":"")}, lessonDone(l.id)?icon("check"):String(l.order||"")), h("span",null, h("div",{class:"ttl"},T(l.title)), h("div",{class:"sub"+(expLang()==="lo"?" lo":"")}, T(l.desc).slice(0,110))), icon("right"))))); });
    if (!box.childElementCount) box.append(h("div",{class:"empty"},t("no_rows")));
  };
  const seg = h("div",{class:"seg"}, [0,1,2,3,4,5,6].map(n => h("button",{"aria-pressed":String(level===n),onclick:e=>{ level=n; $$("button",seg).forEach(b=>b.setAttribute("aria-pressed","false")); e.currentTarget.setAttribute("aria-pressed","true"); draw(); }}, n?(stageN(n)):t("all_levels"))));
  draw();
  return h("div",null, pageHead(t("nav_lessons"), t("learn_sub")), h("div",{style:"margin-bottom:14px;overflow-x:auto"}, seg), box);
};
VIEWS.lesson = ({ id }) => {
  const l = A.byType.lessons[id];
  if (!l){ const lk = lockedItem("lessons", id); return lk ? lockedPanel({ tier:lk.tier }) : h("div",{class:"empty"}, t("no_rows")); }
  // Lessons per period: opening the same lesson again in the same period is not counted twice (ref)
  return withUse("lessons.open", { ref:id }, () => lessonView(id, l));
};
function lessonView(id, l){
  setLast("lesson", id); logEvent("lesson_open", { ref:id }); touchDay();
  const EL = expLang(), root = h("div",{class:"stack-l"});
  const done = lessonDone(id);
  root.append(h("div",null, h("div",{class:"crumb"}, h("button",{onclick:()=>go("lessons")},t("nav_lessons")), "›", h("span",null,stageLabel(l.level)), l.topic ? ["›", h("span",null,l.topic)] : null),
    h("div",{class:"spread"}, h("div",null, h("h1",null,T(l.title)), h("p",{class:"muted"+(EL==="lo"?" lo":""),style:"margin-top:6px;max-width:62ch"}, T(l.desc))),
      h("div",{class:"row"}, toggleBtn("l:"+id, { type:"lesson", id, title:l.title }, "btn sm"), h("span",{class:"chip lv"},stageLabel(l.level))))));
  const objs = (l.objectives && (l.objectives[EL]||l.objectives.en)) || [];
  if (objs.length) root.append(h("section",{class:"card"}, h("h3",{style:"margin-bottom:8px"},t("objectives")), h("ul",{class:"obj"+(EL==="lo"?" lo":"")}, objs.map(o=>h("li",null,o)))));
  // dialogue
  (l.dialogues||[]).forEach(did => { const d = A.byType.dialogues[did]; if (!d) return;
    const box = h("div",{class:"card",style:"padding-block:4px"}); d.lines.forEach(x => box.append(sentenceEl(ensureTokens(x, A.engine), { speaker:x.speaker || x.sp })));
    root.append(h("section",{class:"sect"}, h("div",{class:"spread"}, h("h2",null,t("dialogue")+" · "+T(d.title)), h("button",{class:"btn sm",onclick:()=>{ speak(d.lines.map(x=>x.zh).join("")); recordAnswer("listening", true); }}, icon("play"), t("play_dialogue"))), box)); });
  // vocabulary
  if ((l.vocab||[]).length){ const D = dict();
    root.append(h("section",{class:"sect"}, h("div",{class:"spread"}, h("h2",null,t("vocabulary")+" ("+l.vocab.length+")"), h("button",{class:"btn sm",onclick:()=>go("vocab",{words:l.vocab, title:T(l.title)})}, icon("review"), t("flashcards"))),
      h("div",{class:"vgrid"}, l.vocab.map(w => h("button",{class:"vcard",onclick:()=>openWord(w)}, h("span",{class:"hz lo",lang:"lo"},w), h("span",{html:pyHTML(D[w]?D[w].p:"")}), h("span",{class:"m"+(EL==="lo"&&D[w]&&D[w].lo?" lo":"")}, (meaning(w, EL)||"").split(";")[0])))))); }
  // grammar
  const gs = (l.grammar||[]).map(g=>A.byType.grammar[g]).filter(Boolean);
  if (gs.length) root.append(h("section",{class:"sect"}, h("h2",null,t("grammar")), h("div",{class:"list-card"}, gs.map(g => h("button",{class:"item-row",onclick:()=>go("grammarItem",{id:g.id})}, h("span",{class:"stepnum"},icon("layers")), h("span",null, h("div",{class:"ttl"},T(g.title)), h("div",{class:"sub hz"}, g.structure)), icon("right"))))));
  // patterns with examples + a fresh generated sentence
  const ps = (l.patterns||[]).map(n=>A.P[n]).filter(Boolean);
  if (ps.length){ const sect = h("section",{class:"sect"}, h("h2",null,t("nav_patterns")));
    ps.forEach(p => { const box = h("div",{class:"card",style:"padding-block:4px"});
      p.examples.forEach(e => box.append(sentenceEl(exampleOf(p,e), { markers:p.markers, fix:e.fixed })));
      genMany(p,1).forEach(s => box.append(sentenceEl(s, { markers:p.markers })));
      sect.append(h("div",{class:"stack",style:"gap:8px"}, h("div",{class:"spread"}, h("button",{class:"linkbtn",onclick:()=>go("pattern",{n:p.n})}, h("span",{class:"hz",style:"font-size:1.3rem"},p.hz), "  ", h("span",{class:"muted"+(EL==="lo"?" lo":"")}, pMeaning(p))), h("button",{class:"btn sm ghost",onclick:()=>go("pattern",{n:p.n})}, t("open_pattern"), icon("right"))), box)); });
    root.append(sect); }
  (l.examples||[]).length && root.append(h("section",{class:"sect"}, h("h2",null,t("examples_label")), h("div",{class:"card",style:"padding-block:4px"}, l.examples.map(e=>sentenceEl(ensureTokens(e, A.engine))))));
  // quiz: authored quiz, else auto-generated drill
  const quizzes = (l.quizzes||[]).map(q=>A.byType.quizzes[q]).filter(Boolean);
  const qbox = h("div",{class:"quiz"});
  const startQuiz = (qs, ref) => { qbox.innerHTML=""; let score=0;
    runQuiz(qbox, qs, { key: ref ? "quiz:"+ref : "lesson:"+id, title: ref ? T(A.byType.quizzes[ref].title) : t("auto_quiz"), onAnswer:(q,ok,m)=>{ recordAnswer(q.skill, ok, m); if (ok) score++; },
      onFinish:r => { if (ref){ A.prog.lessons["quiz:"+ref] = { done:true, at:Date.now(), score:r.right, total:r.total }; quizDone(ref, r.right, r.total); } if (!lessonDone(id) && r.passed){ completeLesson(id, r.right, r.total, r.stars); toast(t("completed")); } },
      onAgain:()=>startQuiz(ref ? A.byType.quizzes[ref].questions : patternQuestions(ps, 8), ref) }); qbox.scrollIntoView({behavior:"smooth", block:"start"}); };
  root.append(h("section",{class:"sect"}, h("h2",null,t("quiz")),
    h("div",{class:"row"}, quizzes.map(q => h("button",{class:"btn primary",onclick:()=>startQuiz(q.questions, q.id)}, icon("star"), T(q.title))),
      ps.length ? h("button",{class:quizzes.length?"btn":"btn primary",onclick:()=>startQuiz(patternQuestions(ps, 8))}, icon("spark"), t("auto_quiz")) : null), qbox));
  root.append(h("div",{class:"row"}, h("button",{class:"btn"+(done?" jade":""),onclick:e=>{ if (!lessonDone(id)){ completeLesson(id); e.currentTarget.className="btn jade"; e.currentTarget.textContent=t("completed"); } }}, done ? t("completed") : t("complete_lesson")),
    (() => { const ls = orderedLessons(); const i = ls.findIndex(x=>x.id===id); const nx = ls[i+1]; return nx ? h("button",{class:"btn ghost",onclick:()=>go("lesson",{id:nx.id})}, t("next")+": "+T(nx.title).slice(0,40), icon("right")) : null; })()));
  return root;
}

// ---------- patterns: js/learner/views-patterns.js (Pattern Studio) ----------

// ---------- grammar: js/learner/views-grammar.js (Grammar Studio) ----------

// ---------- vocabulary ----------
VIEWS.vocab = ({ words, title, lv }) => {
  const D = dict(), EL = expLang();
  let level = lv || A.profile.level || 1;
  const box = h("div");
  const listFor = () => words || Object.keys(D).filter(k => D[k].h===level && k.length<=4).sort((a,b)=>D[a].fq-D[b].fq);
  const draw = () => { box.innerHTML = ""; const ws = listFor();
    box.append(h("div",{class:"row",style:"margin-bottom:12px"}, h("span",{class:"muted"}, ws.length+" "+t("word_count")+" · "+wordsMastered()+" "+t("learned_words")),
      h("button",{class:"btn sm primary",onclick:()=>go("cards", words ? { words, title } : { stage:level })}, icon("cards"), t("fc_title"))),
      h("div",{class:"vgrid"}, ws.slice(0,300).map(w => h("button",{class:"vcard",onclick:()=>openWord(w)}, h("span",{class:"hz lo",lang:"lo"},w), h("span",{html:pyHTML(D[w]?D[w].p:"")}), h("span",{class:"m"+(EL==="lo"&&D[w]&&D[w].lo?" lo":"")}, (meaning(w,EL)||"").split(";")[0].slice(0,40)))))); };
  const seg = words ? null : h("div",{class:"seg",style:"margin-bottom:14px"}, [1,2,3,4,5,6].map(n => h("button",{"aria-pressed":String(level===n),onclick:e=>{ level=n; $$("button",seg).forEach(b=>b.setAttribute("aria-pressed","false")); e.currentTarget.setAttribute("aria-pressed","true"); draw(); }}, stageN(n))));
  draw();
  return h("div",null, pageHead(title ? t("vocabulary")+" · "+title : t("nav_vocab"), words ? null : t("dict_sub")), seg, box);
};

// ---------- dialogues (standalone) ----------
VIEWS.dialogue = ({ id }) => { const d = A.byType.dialogues[id]; if (!d) return h("div",{class:"empty"},t("no_rows"));
  const box = h("div",{class:"card",style:"padding-block:4px"}); d.lines.forEach(x => box.append(sentenceEl(ensureTokens(x, A.engine), { speaker:x.speaker || x.sp })));
  return h("div",null, pageHead(T(d.title), null, h("button",{class:"btn",onclick:()=>speak(d.lines.map(x=>x.zh).join(""))}, icon("play"), t("play_dialogue"))), box); };

// ---------- what's new ----------
VIEWS.news = () => {
  const rels = (A.B.releases||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const itemBtn = it => { const map = { lesson:["lessons","lesson"], grammar:["grammar","grammarItem"], quiz:["quizzes","quiz"], dialogue:["dialogues","dialogue"] };
    if (it.type==="pattern"){ const p = A.P[it.id]; return p ? h("button",{onclick:()=>go("pattern",{n:p.n})}, h("span",{class:"hz"},p.hz)) : null; }
    const [col, v] = map[it.type]||[]; const d = col && A.byType[col][it.id]; const lk = !d && col && lockedItem(col, it.id);
    return d ? h("button",{onclick:()=>go(v,{id:it.id})}, T(d.title)) : lk ? h("button",{disabled:true}, icon("lock"), " ", T(lk.title)) : null; };
  return h("div",null, pageHead(t("nav_new")), h("div",{class:"stack"}, rels.map(r => h("section",{class:"card stack"}, h("span",{class:"eyebrow"}, r.date), h("h2",null,T(r.title)), h("p",{class:expLang()==="lo"?"lo":""}, T(r.notes)), h("div",{class:"wordchips"}, (r.items||[]).map(itemBtn))))),
    rels.length ? null : h("div",{class:"empty"},t("no_rows")));
};
