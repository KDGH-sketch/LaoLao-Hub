// Smart Review's item list (js/learner/views-review.js), kept in its own module so Home (Today's plan) can read the
// mistake causes without loading the Review view.
import { dict, meaning } from "../shared/dict.js";
import { mistakes } from "../shared/practice-coach.js";
import { bankWord } from "../shared/review-doctor.js";
import { A, coach } from "./core.js";

const isLao = s => /[຀-໿]/.test(String(s || ""));

// the review list: words and sentences from the coach (with their mistakes) and due cards of the deck, one per text
export function reviewItems(){
  const c = coach(), D = dict(), byK = new Map();
  for (const m of mistakes(c, 80)) byK.set(m.k, Object.assign({}, m));
  for (const card of Object.values(A.srs)){
    const k = card.type === "w" ? card.w : card.type === "s" ? card.zh : null; if (!k || !isLao(k)) continue;
    const d = D[k], base = byK.get(k) || Object.assign({ k, w:0, r:0 }, c.it[k] || {});
    const bw = bankWord(k);
    if (!base.en){ base.en = d ? meaning(k, "en") : (card.tr && (card.tr.en || "")) || (bw && bw.en) || ""; base.zh = d ? (d.zh || "") : (card.tr && card.tr.zh) || (bw && bw.zh) || ""; base.py = base.py || (d && d.p) || card.py || (bw && bw.py) || ""; }
    // a word can have two cards (a word card and a practice card): the most overdue one decides when it comes up
    if (!base.card || card.due < base.card.due) base.card = card; byK.set(k, base);
  }
  return [...byK.values()];
}
export const isDue = it => it.card ? it.card.due <= Date.now() : (it.w > 0 && (it.s || 0) < 2);
// the words that keep going wrong, most-missed first (the order Smart Review's page and causes use)
export const troubleItems = (all = reviewItems()) => all.filter(it => (it.w || 0) > 0).sort((a, b) => (b.w - (b.r || 0) * 0.4) - (a.w - (a.r || 0) * 0.4));
