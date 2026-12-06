"use strict";
/* N5 Dojo (now N5→N1): offline JLPT trainer.
   Data: VOCAB/KANJI_UP/STROKES (build.py), data_*.js, curriculum.js. Logic: core.js (FSRS, IME, CONJ, NUM). */

// ---------- utils ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const z2 = n => String(n).padStart(2, "0");
const ymd = d => `${d.getFullYear()}-${z2(d.getMonth() + 1)}-${z2(d.getDate())}`;
const parseD = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return ymd(d); };
const diffDays = (a, b) => Math.round((parseD(b) - parseD(a)) / 864e5); // b - a
const today = () => ymd(new Date());
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a, n) => shuffle(a).slice(0, n);
const rnd = a => a[Math.floor(Math.random() * a.length)];
const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
const fmtDate = s => parseD(s).toLocaleDateString(undefined, { month: "short", day: "numeric", year: Math.abs(diffDays(today(), s)) > 300 ? "numeric" : undefined });
const HAS_KANJI = /[一-龯々]/;
const IS_JP = /[぀-ヿ一-龯]/;
const href = p => esc(encodeURI(p));

// ---------- levels ----------
const LEVELS = [5, 4, 3, 2, 1];
const LV = {
  5: { secs: [["文字・語彙", 20], ["文法・読解", 40], ["聴解", 30]], pass: "80/180 · Language+Reading ≥38/120 · Listening ≥19/60", hours: "325–500", mock: 45,
       can: "Read and understand typical expressions and sentences in hiragana, katakana and basic kanji. Follow slow, short conversations about everyday topics." },
  4: { secs: [["文字・語彙", 25], ["文法・読解", 55], ["聴解", 35]], pass: "90/180 · Language+Reading ≥38/120 · Listening ≥19/60", hours: "575–1,000", mock: 55,
       can: "Read passages on familiar daily topics written in basic vocabulary and kanji. Follow conversations spoken slightly slowly." },
  3: { secs: [["文字・語彙", 30], ["文法・読解", 70], ["聴解", 40]], pass: "95/180 · each section ≥19/60", hours: "950–1,700", mock: 65,
       can: "Read writings with specific content on everyday topics, and grasp summaries such as newspaper headlines. Follow near-natural-speed conversations." },
  2: { secs: [["言語知識・読解", 105], ["聴解", 50]], pass: "90/180 · each section ≥19/60", hours: "1,600–2,600", mock: 70,
       can: "Read clearly written articles and commentaries on a wide range of topics. Follow natural-speed conversations and news." },
  1: { secs: [["言語知識・読解", 110], ["聴解", 55]], pass: "100/180 · each section ≥19/60", hours: "3,000–4,800", mock: 75,
       can: "Read logically complex and abstract writing, and grasp structure and intent. Follow natural-speed lectures, news and conversations in depth." }
};
// Next JLPT session (first Sunday of July / December) at least `min` days away.
function nextExam(from, min = 120) {
  for (let y = parseD(from).getFullYear(); y < parseD(from).getFullYear() + 4; y++) {
    for (const m of [7, 12]) {
      const d = new Date(y, m - 1, 1); while (d.getDay() !== 0) d.setDate(d.getDate() + 1);
      const s = ymd(d); if (diffDays(from, s) >= min) return s;
    }
  }
  return addDays(from, 180);
}
const nextMonday = s => { const d = parseD(s); while (d.getDay() !== 1) d.setDate(d.getDate() + 1); return ymd(d); };

// ---------- content model ----------
const ITEMS = {};
const ORDER = { kana: {}, vocab: {}, kanji: {}, grammar: {}, write: {} };
LEVELS.forEach(l => Object.values(ORDER).forEach(o => (o[l] = [])));
const spread = (i, n, r) => r.from + Math.floor((i * (r.to - r.from + 1)) / Math.max(1, n));
const add = (it, lv) => { it.lv = lv; ITEMS[it.id] = it; ORDER[it.type][lv].push(it.id); };

KANA_GROUPS.forEach(g => {
  for (const sc of ["h", "k"]) g.rows.forEach(row => {
    const ch = sc === "h" ? row[0] : row[1];
    add({ id: `k${sc}:${ch}`, type: "kana", script: sc, ch, ans: row.slice(2), r: row[2], grp: g.day, gname: g.name, kday: (sc === "h" ? PACING.kanaHira : PACING.kanaKata) + g.day }, 5);
  });
});
ORDER.kana[5].sort((a, b) => ITEMS[a].kday - ITEMS[b].kday);
LEVELS.forEach(lv => (VOCAB[lv] || []).forEach(v => {
  const id = `v:${v[0]}|${v[1]}`; if (ITEMS[id]) return;
  add({ id, type: "vocab", w: v[0], r: v[1], e: v[2] }, lv);
}));
KANJI.forEach(k => add({ id: `j:${k[0]}`, type: "kanji", k: k[0], m: k[1], on: k[2], kun: k[3], ex: k[4], exr: k[5], exm: k[6] }, 5));
KANJI_UP.forEach(k => add({ id: `j:${k[0]}`, type: "kanji", k: k[0], m: k[2], on: k[3], kun: k[4], strokes: k[5] }, k[1]));
GRAMMAR.forEach((g, i) => add(Object.assign({ id: `g:${g.p}`, type: "grammar", n_: i + 1 }, g), 5));
[4, 3, 2, 1].forEach(lv => {
  const rows = GRAMMAR_UP[lv] || []; const keys = rows.map(r => r[4]);
  rows.forEach((r, i) => {
    const [p, m, jp, en, key, dis] = r;
    const others = shuffle(keys.filter(k => k !== key && !jp.includes(k)));
    const near = others.filter(k => Math.abs(k.length - key.length) <= 2);
    const d = dis || [...near, ...others].filter((k, j, a) => a.indexOf(k) === j).slice(0, 3);
    add({ id: `g${lv}:${p}`, type: "grammar", n_: i + 1, p, m, n: "", ex: [[jp, en]], q: [[jp.replace(key, "＿＿"), key, d, en]] }, lv);
  });
});
ORDER.grammar[4].forEach(id => { const it = ITEMS[id]; if (N4_NOTES[it.p]) it.n = N4_NOTES[it.p]; });
// writing cards: single kana and N5/N4 kanji that have stroke data
ORDER.kana[5].forEach(id => { const k = ITEMS[id]; if (k.ch.length === 1 && STROKES[k.ch]) add({ id: `w:${k.ch}`, type: "write", ch: k.ch, src: id }, 5); });
[5, 4].forEach(l => ORDER.kanji[l].forEach(id => { const k = ITEMS[id]; if (STROKES[k.k]) add({ id: `w:${k.k}`, type: "write", ch: k.k, src: id }, l); }));
const writeOf = id => { const it = ITEMS[id]; return it && (it.type === "kana" || it.type === "kanji") ? ITEMS[`w:${it.ch || it.k}`] : null; };
const KANJI_BY_CHAR = {}; Object.values(ITEMS).forEach(i => { if (i.type === "kanji") KANJI_BY_CHAR[i.k] = i; });
const ALL = t => LEVELS.flatMap(l => ORDER[t][l]);
const VOCAB_BY_READING = {}; ALL("vocab").forEach(id => { const i = ITEMS[id]; (VOCAB_BY_READING[i.r] = VOCAB_BY_READING[i.r] || []).push(i); });
const exCache = {};
function kanjiExample(i) {
  if (i.ex) return { w: i.ex, r: i.exr, e: i.exm };
  if (exCache[i.k] !== undefined) return exCache[i.k];
  for (const l of [i.lv, ...LEVELS.filter(l => l !== i.lv)]) { const v = ORDER.vocab[l].map(id => ITEMS[id]).find(v => v.w.includes(i.k) && v.w !== i.k); if (v) return (exCache[i.k] = { w: v.w, r: v.r, e: v.e }); }
  return (exCache[i.k] = null);
}
const kanjiKnownUpTo = (c, lv) => KANJI_BY_CHAR[c] && KANJI_BY_CHAR[c].lv >= lv;
const vMain = it => { // show kana if the word uses kanji beyond its own level (as on the exam)
  if (!HAS_KANJI.test(it.w)) return it.w;
  return [...it.w].filter(c => HAS_KANJI.test(c)).every(c => kanjiKnownUpTo(c, it.lv)) ? it.w : it.r;
};
const vKanjiTestable = it => HAS_KANJI.test(it.w) && it.w !== it.r && [...it.w].filter(c => HAS_KANJI.test(c)).every(c => kanjiKnownUpTo(c, it.lv));
const TYPE_LABEL = { kana: "Kana", vocab: "Vocab", kanji: "Kanji", grammar: "Grammar", write: "Writing", custom: "Mine" };
const BATCH = { vocab: 8, kanji: 3, grammar: 2 };
const TYPES = ["kana", "vocab", "kanji", "grammar"];

// ---------- state ----------
const KEY = "n5dojo.v1";
const DEFAULTS = () => ({ v: 3, settings: { level: 5, start: "2026-11-30", exam: "2027-07-04", tts: true, rate: 0.85, production: true, retention: 0.9, theme: "auto", jpfont: "mincho", writing: true, furi: false, fx: true, cap: 0 },
  cards: {}, log: {}, tests: [], tasks: {}, drills: {}, read: {}, guide: {}, history: [], custom: {}, mined: {}, weak: {}, lastExport: null, created: today() });
let S;
function migrate(s) {
  const d = DEFAULTS(), from = s.v || 1;
  s = Object.assign(d, s, { settings: Object.assign(d.settings, s.settings || {}) });
  for (const c of Object.values(s.cards)) {
    if (c.s === undefined) { // v1 SM-2 card → FSRS state
      c.s = Math.max(0.5, c.ivl || 0.5); c.d = Math.min(10, Math.max(1, 5 + (2.5 - (c.ef || 2.5)) * 5));
      c.lastDay = c.last ? ymd(new Date(c.last)) : c.added || today(); delete c.ef;
    }
  }
  if (from < 3) s.settings.production = true; // v3: both directions by default (English first on some mature words)
  s.v = 3; return s;
}
function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) return migrate(JSON.parse(raw)); }
  catch (e) { console.warn("load failed", e); }
  return DEFAULTS();
}
let saveWarned = false;
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { if (!saveWarned) { saveWarned = true; alert("Could not save progress in this browser (storage blocked). Use Settings → Export often."); } }
}
S = load();
function backfillWriting() { // writing cards for kana/kanji learned before writing cards existed, spread over a week
  if (S.settings.writing === false) return; let n = 0;
  for (const id of Object.keys(S.cards)) { const w = writeOf(id); if (w && !S.cards[w.id]) { S.cards[w.id] = { due: addDays(today(), n++ % 7), ivl: 0, s: 0, d: 0, reps: 0, lapses: 0, last: 0, lastDay: null, added: today() }; } }
  if (n) save();
}
backfillWriting();
// Your own cards (typed in, or lines saved from Watch) live in S.custom and join ITEMS like built-in ones
const addCustom = c => { ITEMS[c.id] = Object.assign({ lv: 0 }, c, { type: "custom" }); };
Object.values(S.custom).forEach(addCustom);
// Traditional palettes: [id, seal, name, note, [bg, text, accent, accent-ink]]. "light"/"dark" keep their old ids so saved settings carry over.
const THEMES = [
  ["auto", "自", "Auto", "Washi by day, Sumi by night", ["linear-gradient(135deg,#f2ead9 68%,#15120f 68%)", "#2a2420", "#b23a2a", "#fff"]],
  ["light", "和", "Washi", "Paper, ink and vermilion", ["#f2ead9", "#2a2420", "#b23a2a", "#fff"]],
  ["dark", "墨", "Sumi", "Ink-black night", ["#15120f", "#ede3d1", "#e0705a", "#1c0f0b"]],
  ["sakura", "桜", "Sakura", "Cherry-blossom pink", ["#f9eeee", "#3a282d", "#b23d5d", "#fff"]],
  ["ai", "藍", "Ai", "Indigo-dyed cotton", ["#ebeef3", "#1b2333", "#264478", "#fff"]],
  ["matcha", "茶", "Matcha", "Green tea and bamboo", ["#ecefdf", "#252a1c", "#55732a", "#fff"]],
  ["momiji", "紅", "Momiji", "Autumn maple", ["#f5eadc", "#33231a", "#b8481b", "#fff"]],
  ["yozakura", "夜", "Yozakura", "Cherry blossoms at night", ["#13111b", "#eee7f1", "#f0a3bb", "#2a1320"]],
  ["kon", "紺", "Kon", "Navy lacquer and gold", ["#0e1524", "#ebe5d6", "#d6ae58", "#1a1407"]]];
const applyTheme = () => {
  const t = THEMES.some(x => x[0] === S.settings.theme) ? S.settings.theme : "auto", root = document.documentElement;
  if (t === "auto") root.removeAttribute("data-theme"); else root.setAttribute("data-theme", t);
  if (S.settings.jpfont === "gothic") root.setAttribute("data-jpfont", "gothic"); else root.removeAttribute("data-jpfont");
  const m = document.querySelector('meta[name="theme-color"]'), c = getComputedStyle(root).getPropertyValue("--surface").trim();
  if (m && c) m.setAttribute("content", c);
};
applyTheme();
try { matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme); } catch (e) { }

// ---------- schedule ----------
const L = () => S.settings.level;
const dayIdx = () => diffDays(S.settings.start, today());
const effDay = () => Math.max(0, dayIdx());
const totalWeeks = () => Math.max(1, Math.ceil((diffDays(S.settings.start, S.settings.exam) + 1) / 7));
const weekNo = () => (dayIdx() < 0 ? 0 : Math.floor(dayIdx() / 7) + 1);
const daysToExam = () => diffDays(today(), S.settings.exam);
function pacing(lv) {
  if (lv === 5) return PACING;
  const D = Math.max(28, diffDays(S.settings.start, S.settings.exam)); const e = Math.round(D * 0.55);
  return { vocab: { from: 0, to: e }, kanji: { from: 0, to: Math.round(e * 0.9) }, grammar: { from: 0, to: e } };
}
let UNLOCK = {};
function computeUnlocks() {
  UNLOCK = {}; const cur = L(), P = pacing(cur);
  TYPES.forEach(t => LEVELS.forEach(lv => ORDER[t][lv].forEach((id, i, arr) => {
    if (lv > cur) UNLOCK[id] = -1;                 // easier level → foundation
    else if (lv < cur) UNLOCK[id] = Infinity;      // harder level → later
    else UNLOCK[id] = t === "kana" ? ITEMS[id].kday : spread(i, arr.length, P[t]);
  })));
}
computeUnlocks();
const curIds = t => ORDER[t][L()] || [];
const unlocked = t => curIds(t).filter(id => UNLOCK[id] <= effDay());
const fresh = t => unlocked(t).filter(id => !S.cards[id]);
const ahead = t => curIds(t).filter(id => !S.cards[id]);
const gaps = t => LEVELS.filter(l => l > L()).flatMap(l => ORDER[t][l]).filter(id => !S.cards[id]);
const dueIds = () => Object.keys(S.cards).filter(id => ITEMS[id] && S.cards[id].due <= today());
const introducedIn = ids => ids.filter(id => S.cards[id]);
const matureIn = ids => ids.filter(id => S.cards[id] && S.cards[id].ivl >= 21);
const knownIn = ids => ids.filter(id => S.cards[id] && S.cards[id].ivl >= 1);
function phasesFor(lv) {
  if (lv === 5) return PHASES;
  const tw = totalWeeks(), a = Math.max(1, Math.ceil(tw * 0.55)), b = Math.max(a + 1, Math.ceil(tw * 0.8));
  return [
    { id: "A", name: "Learn", weeks: [1, a], goal: `All new N${lv} vocab, kanji and grammar, alongside daily reviews of everything below.` },
    { id: "B", name: "Consolidate", weeks: [a + 1, b], goal: "No new cards. Reading and listening volume, weekly mock, clear your leeches." },
    { id: "C", name: "Exam prep", weeks: [b + 1, Math.max(b + 1, tw)], goal: `Timed mocks with the official timings (${LV[lv].secs.map(s => s[0] + " " + s[1] + "m").join(" / ")}), then rest.` }
  ];
}
const phaseOf = w => { const P = phasesFor(L()); return P.find(p => w >= p.weeks[0] && w <= p.weeks[1]) || (w < 1 ? P[0] : P[P.length - 1]); };
const READ_TIP = { 4: "Read 1 Tadoku graded reader (level 1–2) or an NHK News Web Easy article a day", 3: "NHK News Web Easy daily + 1 Tadoku level 2–3 book a week; try a simple manga (Yotsuba&!)", 2: "Regular NHK News articles and one light-novel chapter a week", 1: "Newspaper columns and editorials, essays and novels; summarise one in Japanese weekly" };
const LISTEN_TIP = { 4: "Listening: Nihongo con Teppei for Beginners, 10 min/day", 3: "Listening: Nihongo con Teppei (intermediate) or Japanese with Noriko, 15 min/day", 2: "Listening: podcasts and dramas with Japanese subtitles, 20 min/day", 1: "Listening: NHK radio news, debates and lectures, 20 min/day" };
// N4 "Learn" phase: one grammar/skill theme per week (two when the plan is short), each with the lesson and drill to use
const N4_FOCUS = [
  [["Theme: the plain form everywhere (casual speech, と思う, と言う, ～んです)"], ["Guide: N4 · 1 · The plain form everywhere", "#guide/plain-uses"], ["Conjugation drill, plain forms (ない, た, なかった), 5 min x3", "#drills/conj/nakatta"]],
  [["Theme: four ways to say 'if' (たら, ば, と, なら)"], ["Guide: N4 · 2 · Four ways to say 'if'", "#guide/conditionals"], ["Conjugation drill: ～ば, then ～たら", "#drills/conj/ba"]],
  [["Theme: giving and receiving (あげる, くれる, もらう and ～てあげる / ～てくれる / ～てもらう)"], ["Guide: N4 · 3 · Giving and receiving", "#guide/giving"], ["Write 3 sentences about favours someone did for you (～てくれた)"]],
  [["Theme: potential form (can do) and ～ことができる"], ["Guide: N4 · 4 · Potential, passive and causative", "#guide/voice"], ["Conjugation drill: potential", "#drills/conj/pot"]],
  [["Theme: volitional and plans (～よう, ～ようと思う, つもり, 予定)"], ["Conjugation drill: volitional", "#drills/conj/vol"], ["Write 5 sentences about your plans for next year"]],
  [["Theme: passive (された, 'suffering' passive: 雨に降られた)"], ["Conjugation drill: passive", "#drills/conj/pass"], ["Re-read the passive part of Guide N4 · 4", "#guide/voice"]],
  [["Theme: causative and causative-passive (させる, させられる)"], ["Conjugation drill: causative", "#drills/conj/caus"], ["Conjugation drill: causative-passive", "#drills/conj/cpass"]],
  [["Theme: transitive / intransitive pairs (開ける/開く) with ～ている and ～てある"], ["Guide: N4 · 6 · Transitive and intransitive pairs", "#guide/transitive"], ["Sentence order drill, 10 questions", "#drills/order"]],
  [["Theme: appearance and hearsay (そう, よう, らしい, みたい)"], ["Guide: N4 · 7 · そう, よう, らしい, みたい", "#guide/seems"], ["Reading drill: 3 N4 passages", "#drills/read"]],
  [["Theme: keigo (いらっしゃる, めしあがる, まいる, いただく, お～になる, お～する)"], ["Guide: N4 · 5 · Keigo basics", "#guide/keigo"], ["Conjugation drill: honorific, then humble", "#drills/conj/hon"]],
  [["Theme: commands and prohibitions (行け, 行くな, ～なさい) and signs"], ["Conjugation drill: command form", "#drills/conj/imp"], ["Conjugation drill: prohibition ～な", "#drills/conj/proh"]],
  [["Theme: N4 listening, one part a day (課題理解, ポイント理解, 発話表現, 即時応答)"], ["JLPT listening practice, 5 questions a day", "#drills/jlisten"]],
  [["Theme: N4 reading formats (notes, emails, notices, timetables)"], ["Reading drill: every N4 passage once", "#drills/read"], ["Find-the-information practice: read a real timetable or shop notice in Japanese"]]
];
function weekTasks(w) {
  const lv = L();
  if (lv === 5) return WEEKS[Math.min(w, 31)] || [];
  const ph = phaseOf(w), t = [];
  if (ph.id === "A") {
    t.push(["Grammar: write 2 sentences of your own with each new point this week"], [READ_TIP[lv]], [LISTEN_TIP[lv]]);
    if (lv === 4) {
      const a = ph.weeks[1], N = N4_FOCUS.length, i0 = Math.floor(((w - 1) * N) / a), i1 = Math.max(i0 + 1, Math.floor((w * N) / a));
      t.unshift(...N4_FOCUS.slice(i0, i1).flat());
      if (w <= 6) t.push(["Tae Kim: Potential Form, Conditionals, Giving and Receiving, Causative and Passive", F.tk]);
    }
    t.push([w % 4 === 0 ? "Sunday: Full mock (Test tab)" : "Sunday: Quick test (Test tab)"]);
  } else if (ph.id === "B") {
    t.push(["Sunday: Full mock"], ["Drill your leeches (Stats tab) until none are left"], [READ_TIP[lv]], [LISTEN_TIP[lv]],
      ...(lv === 4 ? [["Wednesday: N4 listening mock (28 questions)", "#drills/jlisten"], ["Conjugation drill with N4 forms on, 5 min a day", "#drills/conj"]] : []),
      [`Free official sample questions for N${lv} from jlpt.jp, timed`],
      [lv >= 4 ? "Write a 5–8 sentence diary entry twice a week" : "Write a 300–400 character journal entry twice a week and get it corrected (e.g. LangCorrect)"]);
  } else {
    t.push(["Full mock x2 (Wed + Sun)"], ...(lv <= 4 ? [["N4 listening mock, timed, every Saturday", "#drills/jlisten"]] : []), [`Official practice workbook (公式問題集) under exam timing: ${LV[lv].secs.map(s => s[0] + " " + s[1] + " min").join(", ")}`], ["Review every wrong mock answer"], ["Final week: light reviews only, prepare the admission voucher and ID"]);
  }
  return t;
}

// ---------- SRS: FSRS-6 ----------
const maxIvl = () => { const h = Math.floor(daysToExam() / 2); return h > 4 ? Math.min(365, h) : 365; };
const fsrsOpts = () => ({ retention: S.settings.retention || 0.9, maxIvl: maxIvl() });
function previewIvl(c, g) { const el = c.lastDay ? diffDays(c.lastDay, today()) : 0; return FSRS.review(c, g, el, fsrsOpts()).ivl; }
function introduce(id) { if (!S.cards[id]) { S.cards[id] = { due: today(), ivl: 0, s: 0, d: 0, reps: 0, lapses: 0, last: 0, lastDay: null, added: today() }; logDay().n++; } }
function logDay() { const t = today(); return (S.log[t] = S.log[t] || { r: 0, ok: 0, n: 0, sec: 0 }); }
let lastAct = Date.now();
function grade(id, g) {
  const c = S.cards[id]; if (!c) return;
  const el = c.lastDay ? diffDays(c.lastDay, today()) : 0;
  const nc = FSRS.review(c, g, el, fsrsOpts());
  Object.assign(c, nc, { due: addDays(today(), nc.ivl), last: Date.now(), lastDay: today() });
  const Lg = logDay(); Lg.r++; if (g > 1) Lg.ok++;
  Lg.sec += Math.min(60, (Date.now() - lastAct) / 1000); lastAct = Date.now();
  if (ITEMS[id]) weakLog("type:" + ITEMS[id].type, g > 1);
  save();
}
// tag = a specific skill inside a drill ("conj:te", "kana:ね", "num:counter"); feeds the weak-spot finder
function drillLog(name, ok, tag) {
  const d = (S.drills[name] = S.drills[name] || { n: 0, ok: 0 }); d.n++; if (ok) d.ok++;
  const Lg = logDay(); Lg.sec += Math.min(60, (Date.now() - lastAct) / 1000); lastAct = Date.now(); Lg.dr = (Lg.dr || 0) + 1;
  (Lg.dd = Lg.dd || {})[name] = (Lg.dd[name] || 0) + 1;
  if (tag) weakLog(tag, ok);
  fx(ok ? "ok" : "bad"); save();
}
// recent results per skill: last 20 answers as a bit string, so old mistakes fade out
function weakLog(tag, ok) { const w = (S.weak = S.weak || {}); w[tag] = ((w[tag] || "") + (ok ? "1" : "0")).slice(-20); }
const WEAK_NAME = {
  "conj:": f => `Conjugation: ${(CONJ.VFORMS[f] || CONJ.AFORMS[f] || [f])[0]}`, "kana:": ch => `Reading ${ch} (${KANA_R[ch] || ""})`, "num:": k => `Numbers: ${{ num: "plain numbers", yen: "prices", time: "clock times", date: "dates", week: "days of the week", counter: "counters" }[k] || k}`,
  "listen:": m => `Listening: ${{ sounds: "kana sounds", words: "words", pairs: "similar sounds", show: "lines from shows", jlpt: "JLPT-style questions" }[m] || m}`, "type:": t => `${TYPE_LABEL[t] || t} cards`, "say:": () => "Pronunciation (Say it)", "pitch:": () => "Pitch accent"
};
const WEAK_LINK = { "conj:": f => `#drills/conj/${f}`, "kana:": ch => `#drills/kana/${encodeURIComponent(ch)}`, "num:": () => "#drills/num", "listen:": m => (m === "show" ? "#watch" : m === "jlpt" ? "#drills/jlisten" : `#drills/listen/${m}`), "type:": () => "#stats", "say:": () => "#drills/say", "pitch:": () => "#drills/pitch" };
function weakSpots(max = 3) {
  const out = [];
  for (const [tag, bits] of Object.entries(S.weak || {})) {
    if (bits.length < 5) continue; const acc = pct([...bits].filter(b => b === "1").length, bits.length); if (acc >= 75) continue;
    const pre = Object.keys(WEAK_NAME).find(p => tag.startsWith(p)); if (!pre) continue; const arg = tag.slice(pre.length);
    out.push({ tag, acc, n: bits.length, name: WEAK_NAME[pre](arg), link: WEAK_LINK[pre](arg) });
  }
  return out.sort((a, b) => a.acc - b.acc).slice(0, max);
}
// light feedback: a short buzz on phones and a soft tone (Settings → Sound and vibration)
let ACX = null;
function fx(kind) {
  if (S.settings.fx === false) return;
  try { if (navigator.vibrate) navigator.vibrate(kind === "bad" ? [40, 60, 40] : kind === "done" ? [30, 40, 30, 40, 60] : 15); } catch { /* not allowed until the first tap */ }
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ACX = ACX || new AC();
    const notes = kind === "ok" ? [880] : kind === "bad" ? [220] : [660, 880, 1100];
    notes.forEach((f, i) => { const o = ACX.createOscillator(), g = ACX.createGain(), t = ACX.currentTime + i * 0.09;
      o.frequency.value = f; o.type = "sine"; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      o.connect(g).connect(ACX.destination); o.start(t); o.stop(t + 0.13); });
  } catch { /* audio blocked: silent */ }
}
const ivlLabel = d => (d === 0 ? "again" : d < 30 ? `${d}d` : d < 365 ? `${Math.round(d / 30)}mo` : `${(d / 365).toFixed(1)}y`);
// Listening/reading time (Watch, Music, Reader, hands-free, conversation) in seconds by kind; 5+ minutes of it counts as a study day
const imSec = Lg => (Lg && Lg.im ? Object.values(Lg.im).reduce((a, b) => a + b, 0) : 0);
const active = Lg => Lg && (Lg.r || Lg.dr || imSec(Lg) >= 300);
// Streak: days in a row with study. A streak freeze (earned every 7 days, up to 2 kept) covers a missed day: it keeps the streak alive without adding to it.
function streak() {
  let n = 0, d = today();
  if (!active(S.log[d])) d = addDays(d, -1);
  while (active(S.log[d]) || (S.log[d] && S.log[d].fz)) { if (active(S.log[d])) n++; d = addDays(d, -1); }
  return n;
}
// ---------- learner stage: only show what this learner can actually read / hear ----------
let KS_CACHE = null, KS_KEY = "";
function knownSets() {
  const Lg = S.log[today()] || {}, key = Object.keys(S.cards).length + ":" + (Lg.r || 0) + ":" + (Lg.n || 0);
  if (KS_CACHE && KS_KEY === key) return KS_CACHE;
  const h = new Set(), k = new Set(), kanji = new Set(); let yoonH = false, yoonK = false;
  for (const id of ORDER.kana[5]) {
    const c = S.cards[id]; if (!c || !c.reps) continue; const it = ITEMS[id];
    if (it.ch.length > 1) { if (it.script === "h") yoonH = true; else yoonK = true; } else (it.script === "h" ? h : k).add(it.ch);
  }
  for (const id of ALL("kanji")) { const c = S.cards[id]; if (c && c.reps) kanji.add(ITEMS[id].k); }
  KS_KEY = key; POOLS = {}; return (KS_CACHE = { h, k, kanji, yoonH, yoonK });
}
let POOLS = {};
const canHear = r => STAGE.readable(r, Object.assign({}, knownSets(), { kanji: new Set() })); // only known kana
const vocabKnownN = () => ALL("vocab").filter(id => S.cards[id] && S.cards[id].reps).length;
const kanaKnownN = () => { const ks = knownSets(); return ks.h.size + ks.k.size; };
const beginner = () => kanaKnownN() < 80 || vocabKnownN() < 40;
const bare = fu => readingOf(fu).replace(/[、。？！?!「」『』…\s]/g, "");
function readableWords(max = 300) {
  knownSets(); if (POOLS["w" + max]) return POOLS["w" + max];
  const out = [];
  for (const lv of [5, 4]) for (const id of ORDER.vocab[lv]) { const i = ITEMS[id]; if (/[～〜]/.test(i.r) || [...i.r].length < 2) continue; if (canHear(i.r)) out.push(i); if (out.length >= max) break; }
  return (POOLS["w" + max] = out);
}
function sentencePool(listen) {
  knownSets(); const key = "s" + (listen ? 1 : 0); if (POOLS[key]) return POOLS[key];
  const nV = vocabKnownN(), maxLen = (nV < 50 ? 10 : nV < 200 ? 16 : nV < 500 ? 24 : 40) + (listen ? 0 : 6), seen = new Set();
  const src = [...(SENTENCES.s || []), ...(SENTENCES[5] || []), ...(L() <= 4 ? SENTENCES[4] || [] : [])];
  return (POOLS[key] = src.filter(x => { if (seen.has(x[0])) return false; seen.add(x[0]); const r = bare(x[0]); return [...r].length <= maxLen && canHear(r); }));
}
const adaptRuby = fu => (S.settings.furi ? `<span class="jp">${ruby(fu)}</span>` : `<span class="jp adapt">${ruby(fu, knownSets().kanji)}</span>`);
const lockedNote = (what, n, unit) => `<div class="note"><b>${what} unlocks as you learn more kana.</b> It only uses ${unit} you can actually read and hear. Right now ${n} match what you know (${kanaKnownN()} kana, ${vocabKnownN()} words).
  <div class="small">Build up to it with: <a href="#drills/listen">Listening ladder</a> · <a href="#drills/kread">Read kana words</a> · <a href="#drills/phrases">Survival phrases</a> · <a href="#today">today's kana lesson</a></div></div>`;
const retrievNow = c => (c.lastDay && c.s ? FSRS.R(diffDays(c.lastDay, today()), c.s) : null);

// ---------- TTS ----------
let JA_VOICE = null, EN_VOICE = null;
// Android app: WebView has no speechSynthesis, so bridge to the phone's TTS (the app calls onvoiceschanged once its TTS is ready)
if (!("speechSynthesis" in window) && window.AndroidTTS) {
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
  // English (hands-free prompts) and an end signal need the newer app (speakLang, isSpeaking); older apps get Japanese only and a timed guess
  const langs = typeof AndroidTTS.speakLang === "function";
  let poll = null;
  window.speechSynthesis = {
    getVoices: () => (AndroidTTS.ready() ? [{ lang: "ja-JP", name: "Android" }, ...(langs ? [{ lang: "en-US", name: "Android English" }] : [])] : []),
    speak: u => {
      clearInterval(poll);
      if (langs) AndroidTTS.speakLang(u.text, u.rate || 1, /^en/i.test(u.lang || "") ? "en" : "ja"); else AndroidTTS.speak(u.text, u.rate || 1);
      if (!u.onend) return;
      const t0 = Date.now(), est = 600 + (String(u.text).length * 160) / (u.rate || 1);
      poll = setInterval(() => { const busy = typeof AndroidTTS.isSpeaking === "function" ? AndroidTTS.isSpeaking() || Date.now() - t0 < 400 : Date.now() - t0 < est; if (!busy) { clearInterval(poll); u.onend(); } }, 150);
    },
    cancel: () => { clearInterval(poll); AndroidTTS.stop(); }
  };
}
function initVoices() { if (!("speechSynthesis" in window)) return; const vs = speechSynthesis.getVoices(); JA_VOICE = vs.find(v => /^ja/i.test(v.lang)) || null; EN_VOICE = vs.find(v => /^en[-_]US/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null; }
if ("speechSynthesis" in window) { initVoices(); speechSynthesis.onvoiceschanged = () => { initVoices(); if (!/^#(session|watch)/.test(location.hash)) render(); }; } // the voice can arrive after the first render (Android TTS); don't redraw mid-review or mid-video
const canSpeak = () => !!(JA_VOICE && S.settings.tts);
function speak(t, rate) {
  if (!canSpeak()) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(String(t).replace(/＿＿/g, "").replace(/\[.*?\]/g, "").replace(/[～〜]/g, "").replace(/\s+/g, " "));
  u.voice = JA_VOICE; u.lang = JA_VOICE.lang; u.rate = rate || S.settings.rate; speechSynthesis.speak(u);
}
/** Speak and resolve when done (true) or when it couldn't be spoken (false). lang "en" uses an English voice if there is one. */
function speakAsync(t, { rate, lang = "ja", pitch } = {}) {
  const voice = lang === "en" ? EN_VOICE : JA_VOICE;
  if (!voice || !S.settings.tts || !t) return Promise.resolve(false);
  return new Promise(res => {
    let done = false; const fin = ok => { if (!done) { done = true; clearTimeout(guard); res(ok); } };
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(lang === "en" ? String(t) : String(t).replace(/＿＿/g, "").replace(/[～〜]/g, "").replace(/\s+/g, " "));
    u.voice = voice; u.lang = voice.lang; u.rate = rate || (lang === "en" ? 1 : S.settings.rate); if (pitch) u.pitch = pitch;
    u.onend = () => fin(true); u.onerror = () => fin(false);
    const guard = setTimeout(() => fin(true), 4000 + String(t).length * 300); // some engines never fire onend
    speechSynthesis.speak(u);
  });
}
const sayBtn = t => (canSpeak() ? `<button class="say" data-say="${esc(t)}" title="Listen" aria-label="Listen">&#9654;</button>` : "");

// ---------- stroke order + writing pad ----------
function strokeSVG(ch, cls = "") {
  const ps = STROKES[ch]; if (!ps) return "";
  return `<svg class="strk ${cls}" viewBox="0 0 109 109" data-ch="${esc(ch)}" role="img" aria-label="stroke order for ${esc(ch)}">${ps.map(d => `<path d="${d}"/>`).join("")}</svg>`;
}
function animateStrokes(svg) {
  if (!svg) return; const ps = [...svg.querySelectorAll("path")]; if (svg._t) clearTimeout(svg._t);
  ps.forEach(p => { const l = p.getTotalLength(); p.style.transition = "none"; p.style.strokeDasharray = l; p.style.strokeDashoffset = l; });
  let i = 0;
  const step = () => { if (i >= ps.length || !svg.isConnected) return; const p = ps[i++]; const l = p.getTotalLength(); const dur = Math.max(0.25, l / 110);
    p.getBoundingClientRect(); p.style.transition = `stroke-dashoffset ${dur}s linear`; p.style.strokeDashoffset = 0; svg._t = setTimeout(step, dur * 1000 + 90); };
  svg._t = setTimeout(step, 60);
}
const strokeBox = ch => (STROKES[ch] ? `<div class="sbox">${strokeSVG(ch)}<div class="sbtns"><button class="btn ghost sm" data-act="play" data-ch="${esc(ch)}">&#9654; strokes (${STROKES[ch].length})</button><button class="btn ghost sm" data-act="pad" data-ch="${esc(ch)}">&#9998; write</button></div></div>` : "");
function openPad(ch) {
  const ov = document.createElement("div"); ov.className = "overlay";
  ov.innerHTML = `<div class="padwrap"><div class="spread"><b class="jp lg">${esc(ch)}</b><span class="small muted">${(STROKES[ch] || []).length} strokes · each stroke is checked</span></div><div class="wphost"></div>
    <div class="bar center"><button class="btn ghost sm" data-p="trace">Trace</button><button class="btn ghost sm" data-p="memory">From memory</button><button class="btn ghost sm" data-p="anim">Show order</button><button class="btn sm" data-p="close">Done</button></div></div>`;
  document.body.appendChild(ov);
  const host = $(".wphost", ov); let guide = true, w;
  const start = () => (w = new Writer(host, ch, { guide, onDone: r => drillLog("write", r.grade >= 2) }));
  start();
  ov.addEventListener("click", e => {
    const b = e.target.closest("[data-p]"); if (!b) { if (e.target === ov) ov.remove(); return; }
    const p = b.dataset.p;
    if (p === "close") ov.remove();
    if (p === "trace") { guide = true; start(); }
    if (p === "memory") { guide = false; start(); }
    if (p === "anim") { w.showAll(); animateStrokes($(".outline", host)); }
  });
}

// ---------- router ----------
const app = () => $("#app");
const VIEWS = {}, ACTS = {};
function render() {
  const [name, arg, arg2] = (location.hash.slice(1) || "today").split("/");
  $$("nav a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === `#${name}` || (a.classList.contains("more") && MORE_VIEWS.includes(name))));
  const due = dueIds().length;
  $("#dueBadge").textContent = due ? due : "";
  $("#lvBadge").textContent = `N${L()}`;
  if (name !== "story" && ST.on) stStop();
  (VIEWS[name] || VIEWS.today)(arg, arg2);
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", render);
const go = h => { if (location.hash === h) render(); else location.hash = h; };
document.addEventListener("click", e => {
  const s = e.target.closest("[data-say]"); if (s) { e.preventDefault(); speak(s.dataset.say); return; }
  const a = e.target.closest("[data-act]"); if (a && ACTS[a.dataset.act]) { e.preventDefault(); ACTS[a.dataset.act](a.dataset, a); return; }
  const rb = e.target.closest(".furi-tap ruby, .adapt ruby.k"); if (rb) { rb.classList.toggle("show"); return; }
  const sv = e.target.closest("svg.strk"); if (sv && !sv.closest(".wpad")) animateStrokes(sv);
});
document.addEventListener("change", e => { const t = e.target; if (t.matches("[data-task]")) { S.tasks[t.dataset.task] = t.checked; save(); } });
// Phones show 4 main tabs + More in a bottom bar; More lists the rest.
const MORE_VIEWS = ["more", "browse", "guide", "story", "test", "plan", "stats", "settings", "kanji", "kana", "gaps", "mine", "reader", "talk", "handsfree", "lmock", "book"];
VIEWS.more = () => {
  const tiles = [["#reader", "読", "Reader", "Any Japanese text, coloured by what you know"], ["#handsfree", "耳", "Hands-free", "Review out loud while walking or commuting"], ["#talk", "話", "Conversation", "Role-play with an AI partner at your level"],
    ["#browse", "見", "Browse", "All kana, words, kanji and grammar by level"], ["#mine", "私", "My cards", "Your own words and saved sentences"], ["#guide", "学", "Guide", "Short lessons on how Japanese works"], ["#story", "話", "Story lessons", "Follow Mia through 12 everyday scenes, with audio"],
    ["#test", "試", "Test", "Quick tests, full mocks, the official sample"], ["#plan", "道", "Plan", "Your week-by-week plan and N5→N1 roadmap"], ["#stats", "計", "Stats", "Progress, weak spots, weekly summary"], ["#settings", "⚙", "Settings", "Audio, reminders, sync, backup"]];
  app().innerHTML = `<section class="card"><h2>More</h2><div class="mgrid">${tiles.map(([h, i, t, d]) => `<a class="mtile" href="${h}"><i class="jp">${i}</i><b>${t}</b><span>${d}</span></a>`).join("")}</div></section>`;
};
ACTS.play = d => animateStrokes($(`svg.strk[data-ch="${CSS.escape(d.ch)}"]`));
ACTS.pad = d => openPad(d.ch);

// ---- Today ----
const DRILL_OF_DAY_BEGIN = [["listen/sounds", "Listening: kana sounds"], ["kread", "Read kana words"], ["write/kana", "Write kana from memory"], ["listen/words", "Listening: words"],
  ["kana", "Kana look-alikes"], ["phrases", "Survival phrases"], ["kread/speed", "60-second kana sprint"], ["listen/pairs", "Listening: similar sounds"]];
const DRILL_OF_DAY = [["write", "Writing"], ["sent", "Sentence reading"], ["conj", "Conjugation"], ["write/words", "Write words"], ["num", "Numbers & time"], ["sent/listen", "Listening sentences"], ["dict", "Dictation"], ["order", "Sentence order"], ["read", "Reading passages"], ["kana", "Kana look-alikes"]];
const dayName = s => parseD(s).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
// Drill of the day: a weak spot first (if there is one), otherwise rotate through the list for this stage
function drillOfDay() {
  const ws = weakSpots(1)[0];
  if (ws && /^#drills\//.test(ws.link)) return [ws.link.slice(8), `${ws.name} (weak spot, ${ws.acc}%)`];
  const ddl = beginner() ? DRILL_OF_DAY_BEGIN : DRILL_OF_DAY; return ddl[(effDay() + L()) % ddl.length];
}
// The single next thing to do today, in the order of the daily routine
function nextStep(due, Lg) {
  if (due) return { t: `Review ${due} card${due > 1 ? "s" : ""}`, d: `About ${Math.max(1, Math.round(due / 6))} min. Reviews first: they keep what you already know.`, act: "review" };
  const t = TYPES.find(x => fresh(x).length);
  if (t) { const n = fresh(t).length; return { t: `Learn new ${t === "kana" ? "kana" : TYPE_LABEL[t].toLowerCase()}`, d: `${n} ${n === 1 ? "item is" : "items are"} scheduled for today. You'll study them, then get a short quiz.`, act: "learn", type: t }; }
  const dd = drillOfDay();
  if (!((Lg.dd || {})[dd[0].split("/")[0]])) return { t: `Practice: ${dd[1]}`, d: "5–10 minutes of the drill of the day.", href: `#drills/${dd[0]}` };
  const nl = nextLesson(); if (nl && !Lg.gl) return { t: `Read: ${nl.t}`, d: "Next Guide lesson, about 10 minutes.", href: `#guide/${nl.id}` };
  return null;
}
VIEWS.today = () => {
  streakUpkeep();
  const w = weekNo(), tw = totalWeeks(), ph = phaseOf(w), dl = daysToExam(), due = dueIds().length, lv = L();
  const Lg = S.log[today()] || { r: 0, ok: 0, n: 0, sec: 0 };
  const kanaLeft = lv === 5 && ahead("kana").length > 0, hideAhead = kanaLeft && !S.settings.showAhead;
  let hidden = 0;
  const newRows = TYPES.filter(t => curIds(t).length).map(t => {
    const f = fresh(t).length, a = ahead(t).length;
    if (t === "kana" && a) {
      const cnt = sc => [ORDER.kana[5].filter(id => ITEMS[id].script === sc && S.cards[id]).length, ORDER.kana[5].filter(id => ITEMS[id].script === sc).length];
      const [hh, ht] = cnt("h"), [kh, kt] = cnt("k");
      return `<div class="row"><span class="tag t-kana">Kana</span><span>${f ? `<b>${f}</b> new ready` : `<span class="muted">Nothing scheduled today</span>`}<br><a class="small" href="#browse/kana">Hiragana ${hh}/${ht} · Katakana ${kh}/${kt}</a></span><span class="sp"></span>
        ${f ? `<button class="btn" data-act="learn" data-type="kana">Learn</button>` : `<button class="btn ghost" data-act="learn" data-type="kana" data-ahead="1">Learn ahead</button>`}</div>`;
    }
    if (!a) return `<div class="row"><span class="tag t-${t}">${TYPE_LABEL[t]}</span><span class="muted">All N${lv} learned</span></div>`;
    if (!f && hideAhead) { hidden++; return ""; } // during the kana weeks, don't distract with words/kanji/grammar
    return `<div class="row"><span class="tag t-${t}">${TYPE_LABEL[t]}</span>
      <span>${f ? `<b>${f}</b> new ready` : `<span class="muted">Nothing scheduled today</span>`}</span><span class="sp"></span>
      ${f ? `<button class="btn" data-act="learn" data-type="${t}">Learn</button>` : `<button class="btn ghost" data-act="learn" data-type="${t}" data-ahead="1">Learn ahead</button>`}</div>`;
  }).join("") + (hidden ? `<div class="row small muted"><span>Words, kanji and grammar start after the kana, on ${dayName(addDays(S.settings.start, PACING.vocab.from))}. <a href="#" data-act="showAhead">Learn ahead anyway</a></span></div>` : "");
  const gapN = TYPES.reduce((s, t) => s + gaps(t).length, 0);
  const behind = TYPES.reduce((s, t) => s + fresh(t).length, 0);
  const exportOld = (!S.lastExport || diffDays(S.lastExport.slice(0, 10), today()) >= 7) && !syncCfg().auto;
  const dd = drillOfDay(), ns = nextStep(due, Lg), nCards = Object.keys(S.cards).length;
  const missed = (() => { let d = addDays(today(), -1), n = 0; while (n < 30 && !active(S.log[d]) && d >= (S.created || today())) { n++; d = addDays(d, -1); } return n; })();
  const nsBtn = ns ? (ns.act ? `<button class="btn big wide" data-act="${ns.act}" ${ns.type ? `data-type="${ns.type}"` : ""}>${esc(ns.t)} →</button>` : `<a class="btn big wide" href="${ns.href}">${esc(ns.t)} →</a>`) : "";
  const tasks = weekTasks(Math.max(1, w)), tasksDone = tasks.filter((t, i) => S.tasks[`n${lv}w${Math.max(1, w)}-${i}`] || (lv === 5 && S.tasks[`w${Math.max(1, w)}-${i}`])).length;
  const ws = weakSpots(2);
  app().innerHTML = `
  <section class="hero">
    <div class="kicker">${w === 0 ? `N${lv} plan starts ${fmtDate(S.settings.start)}. You can start now` : `JLPT N${lv} · Week ${w} of ${tw} · Phase ${ph.id}: ${ph.name}`}</div>
    <h1>${dl >= 0 ? `${dl} days to JLPT N${lv}` : "Exam day has passed. Plan your next level"}</h1>
    <p class="muted">${esc(ph.goal)}</p>
    <div class="stats3"><div><b>${streak()}</b><span>day streak</span></div><div><b>${Lg.r}</b><span>reviews today</span></div><div><b>${Math.round(((Lg.sec || 0) + imSec(Lg)) / 60)}</b><span>min today</span></div></div>
    <div class="center">${freezeHTML()}</div>
    ${dailyChecklist(due, Lg)}
    <div class="next">${ns ? `${nsBtn}<div class="small muted">${esc(ns.d)}</div>` : `<div class="alldone"><b>All done for today ✓</b><span class="small muted">Come back tomorrow. Extra time? Try <a href="#drills">a drill</a>, <a href="#watch">Watch</a> or learn ahead below.</span></div>`}
      ${due > 60 ? `<div class="small light">Short on time? <button class="btn ghost sm" data-act="light">Light day: ${LIGHT_N} cards</button> <span class="muted">the ${LIGHT_N} you're most likely to forget; the rest wait</span></div>` : ""}</div>
  </section>
  ${dl < 0 ? `<div class="note">Exam done? Open <a href="#plan">Plan → Roadmap</a> to start the next level. Your earlier cards keep coming back in reviews.</div>` : ""}
  ${missed >= 2 && due > 30 && !Lg.r ? `<div class="note">Welcome back! You were away ${missed} days, so reviews piled up. That's normal: start with a <a href="#" data-act="light">light day</a> and catch up over the next few days.</div>` : ""}
  ${behind > 25 ? (!nCards && dayIdx() > 0
    ? `<div class="note">Welcome! Your plan started ${fmtDate(S.settings.start)}, so ${behind} items are already waiting. <button class="btn ghost sm" data-act="restartPlan">Start the plan from today</button> <span class="small muted">or keep the dates and learn one extra batch a day.</span></div>`
    : `<div class="note">You're <b>${behind} items</b> behind the plan. No problem: after reviews, do one extra Learn batch a day and you'll catch up.</div>`) : ""}
  ${exportOld && nCards ? `<div class="note">Back up your progress: <a href="#settings">Settings → Export or Sync</a> (last: ${S.lastExport ? fmtDate(S.lastExport.slice(0, 10)) : "never"}).</div>` : ""}
  ${startHere()}
  ${forecastHTML(true)}
  ${weeklySummaryHTML(true)}
  <section class="card plan"><h2>Today's plan</h2>
    <h3>1 · Reviews <span class="muted small">~10–15 min</span></h3>
    ${due ? `<div class="row"><span><b>${due}</b> cards due${due > 150 ? " (do them in 2–3 sittings)" : ""}</span><span class="sp"></span><button class="btn" data-act="review">Start reviews</button></div>` : `<div class="row"><span class="muted">${nCards ? "No reviews due. Nice." : "Reviews start after you learn your first items."}</span></div>`}
    <h3>2 · New N${lv} material <span class="muted small">~10 min</span></h3>${newRows}
    ${gapN ? `<div class="row gap"><span class="tag">Foundation</span><span><b>${gapN}</b> items from easier levels not learned yet</span><span class="sp"></span><a class="btn ghost" href="#gaps">Fill gaps</a></div>` : ""}
    <h3>3 · Practice <span class="muted small">~5–10 min</span></h3>
    <div class="row"><span>Drill of the day: <b>${esc(dd[1])}</b>${(Lg.dd || {})[dd[0].split("/")[0]] ? ' <span class="tag okt">✓ done</span>' : ""}</span><span class="sp"></span><a class="btn" href="#drills/${dd[0]}">Start</a></div>
    ${ws.filter(x => x.link.slice(8) !== dd[0]).map(x => `<div class="row"><span>Weak spot: <b>${esc(x.name)}</b> <span class="small badtxt">${x.acc}%</span></span><span class="sp"></span><a class="btn ghost" href="${x.link}">Practise</a></div>`).join("")}
    <div class="row"><span>Handwriting: <b>write 5 characters from memory</b></span><span class="sp"></span><a class="btn ghost" href="#drills/write">Write</a></div>
    ${nextLesson() ? `<div class="row"><span>Next lesson: <b>${esc(nextLesson().t)}</b></span><span class="sp"></span><a class="btn ghost" href="#guide/${nextLesson().id}">Read</a></div>` : ""}
    <div class="small muted">More in <a href="#drills">Drills</a> and the <a href="#guide">Guide</a>.</div>
    ${beginner() && !imSec(Lg) ? "" : immersionRow()}</section>
  <details class="card fold"><summary><h2>This week's tasks</h2><span class="sp"></span><span class="small muted">${tasksDone}/${tasks.length} done</span></summary>${weekTasksHTML(Math.max(1, w))}</details>`;
};
ACTS.showAhead = () => { S.settings.showAhead = true; save(); render(); };
ACTS.restartPlan = () => {
  if (!confirm(`Start the N${L()} plan from today (${fmtDate(today())})?\nThe exam date stays ${fmtDate(S.settings.exam)}.`)) return;
  S.settings.start = today(); save(); computeUnlocks(); render();
};
function dailyChecklist(due, Lg) {
  const items = [["Reviews", due === 0 && (Lg.r > 0 || !Object.keys(S.cards).length)], ["Something new", (Lg.n || 0) > 0], ["Practice drill", (Lg.dr || 0) > 0]];
  const n = items.filter(x => x[1]).length;
  return `<div class="checklist small"><span class="muted">Today ${n}/3:</span> ${items.map(([t, ok]) => `<span class="chip ${ok ? "on" : ""}">${ok ? "✓" : "○"} ${t}</span>`).join("")}</div>`;
}
function startHere() {
  if (Object.keys(S.cards).length >= 30 || S.settings.hideStart) return "";
  const g = id => !!S.guide[id], kk = kanaKnownN();
  const steps = [
    [canSpeak(), `Check audio: ${canSpeak() ? `Japanese voice found <button class="say" data-say="こんにちは">&#9654;</button>` : `no Japanese voice yet. <a href="#settings">How to install one</a> (needed for listening)`}`],
    [g("writing-system") && g("sounds") && g("handwriting"), `Read <a href="#guide/writing-system">Guide lessons 1–3</a>: scripts, sounds, stroke-order rules (10 min)`],
    [kk > 0, `Learn your first kana row: <b>New material → Kana → Learn</b>, then the quiz. Your first writing cards come with it`],
    [(S.drills.listen || {}).n > 0 || (S.drills.phrases || {}).n > 0, `Practise with what you know: <a href="#drills/listen">listening ladder</a>, <a href="#drills/phrases">survival phrases</a>`],
    [streak() >= 2, `Come back tomorrow. Daily reviews are what make it stick`]];
  return `<section class="card start"><div class="spread"><h2>Start here</h2><button class="btn ghost sm" data-act="hideStart">Hide</button></div>
    <ol class="steps">${steps.map(([ok, t]) => `<li class="${ok ? "done" : ""}">${t}</li>`).join("")}</ol>
    <p class="small muted">Everything adapts to what you've learned: listening and reading drills only use kana and words you know, and unlock as you progress.</p></section>`;
}
ACTS.hideStart = () => { S.settings.hideStart = true; save(); render(); };
VIEWS.gaps = () => {
  const rows = TYPES.map(t => { const g = gaps(t); if (!g.length) return "";
    const byLv = LEVELS.filter(l => l > L()).map(l => [l, g.filter(id => ITEMS[id].lv === l).length]).filter(x => x[1]);
    return `<div class="row"><span class="tag t-${t}">${TYPE_LABEL[t]}</span><span>${byLv.map(([l, n]) => `N${l}: ${n}`).join(" · ")}</span><span class="sp"></span><button class="btn" data-act="learn" data-type="${t}" data-gap="1">Learn ${t === "kana" ? "next row" : BATCH[t]}</button></div>`; }).join("");
  app().innerHTML = `<section class="card"><h2>Foundation gaps</h2><p class="muted small">Items from easier levels you haven't studied yet. Each level builds on the last, so fill these before or alongside new N${L()} material. Your already-learned cards from every level stay in your daily reviews.</p>${rows || "<p>No gaps. Your foundation is complete.</p>"}<div class="bar"><a class="btn ghost" href="#today">Back</a></div></section>`;
};
function weekTasksHTML(w) {
  const tasks = weekTasks(w), lv = L();
  const from = (w - 1) * 7, to = w * 7 - 1;
  // New material day by day (Mon: あ row… · Tue: …), today highlighted
  const days = [];
  for (let d = from; d <= to; d++) {
    const at = t => curIds(t).filter(id => UNLOCK[id] === d), ka = at("kana"), v = at("vocab"), k = at("kanji"), g = at("grammar"), parts = [];
    if (ka.length) parts.push(`${[...new Set(ka.map(id => ITEMS[id].gname))].join(", ")} <span class="muted">(${ITEMS[ka[0]].script === "h" ? "hiragana" : "katakana"})</span>`);
    if (v.length) parts.push(`${v.length} words`);
    if (k.length) parts.push(`kanji <span class="jp">${k.map(id => ITEMS[id].k).join(" ")}</span>`);
    if (g.length) parts.push(`grammar <span class="jp">${g.map(id => esc(ITEMS[id].p)).join(" · ")}</span>`);
    const date = addDays(S.settings.start, d);
    if (parts.length) days.push(`<li class="${date === today() ? "today" : date < today() ? "past" : ""}"><b>${dayName(date)}</b><span>${parts.join(" · ")}</span></li>`);
  }
  return `${days.length ? `<ul class="days">${days.join("")}</ul>` : ""}
  <ul class="tasks">${tasks.map((t, i) => { const id = `n${lv}w${w}-${i}`;
    const on = S.tasks[id] || (lv === 5 && S.tasks[`w${w}-${i}`]);
    return `<li><label><input type="checkbox" data-task="${id}" ${on ? "checked" : ""}> <span>${esc(t[0])}</span></label>${t[1] ? (t[1].startsWith("#") ? ` <a class="file" href="${t[1]}">go</a>` : ` <a class="file" href="${href(t[1])}" target="_blank" rel="noopener">open</a>`) : ""}</li>`; }).join("")}</ul>`;
}

// ---- Learn (lesson) ----
let LESSON = [];
ACTS.learn = d => {
  const t = d.type; const pool = d.gap ? gaps(t) : d.ahead ? ahead(t) : fresh(t);
  if (!pool.length) return;
  let ids;
  if (t === "kana") { const g0 = ITEMS[pool[0]]; ids = pool.filter(id => ITEMS[id].kday === g0.kday); }
  else ids = pool.slice(0, BATCH[t]);
  LESSON = ids; go("#lesson");
};
VIEWS.lesson = () => {
  if (!LESSON.length) return go("#today");
  const t = ITEMS[LESSON[0]].type; let body = "";
  if (t === "kana") {
    const it0 = ITEMS[LESSON[0]];
    body = `<p class="muted">${esc(it0.gname)} · ${it0.script === "h" ? "Hiragana" : "Katakana"}. Tap a character to replay its stroke order. Say each one aloud, then trace it once. More mnemonics: ${it0.script === "h" ? `<a href="${href(F.tofugu)}" target="_blank">Tofugu guide</a>` : `<a href="${href(F.booklet)}" target="_blank">kana booklet</a>`}.</p>
      ${LESSON.map(id => { const i = ITEMS[id]; return `<div class="krow">${STROKES[i.ch] ? strokeSVG(i.ch) : `<div class="jp xl kbig">${i.ch}</div>`}<div><div class="jp lg"><b>${i.ch}</b> = <b>${i.r}</b> ${sayBtn(i.ch)}${STROKES[i.ch] ? ` <button class="btn ghost sm" data-act="pad" data-ch="${esc(i.ch)}">&#9998; practise writing</button>` : ""}</div><div class="small muted">${esc(mnemo(i.ch))}</div></div></div>`; }).join("")}
      ${KANA_NOTES[it0.grp] ? `<div class="note">${esc(KANA_NOTES[it0.grp])}</div>` : ""}`;
  } else if (t === "vocab") {
    body = LESSON.map(id => { const i = ITEMS[id]; const m = vMain(i);
      return `<div class="lrow"><div class="jp lg">${esc(m)} ${sayBtn(i.r)} <span class="tag">N${i.lv}</span></div><div class="jp">${m !== i.r ? esc(i.r) : ""}${m !== i.w ? ` <span class="muted">(${esc(i.w)})</span>` : ""}</div>${pitchHTML(i)}<div>${esc(i.e)}</div>${wordInfo(i)}${kanjiBreak(i.w)}${exampleHTML(i)}</div>`; }).join("");
  } else if (t === "kanji") {
    body = LESSON.map(id => kanjiCard(ITEMS[id], true)).join("") + (ITEMS[LESSON[0]].lv === 5 ? `<p class="muted">Also study these in the <a href="${href(F.kb)}" target="_blank">kanji book</a>.</p>` : "");
  } else body = LESSON.map(id => grammarCard(ITEMS[id], true)).join("");
  app().innerHTML = `<section class="card"><h2>New ${TYPE_LABEL[t].toLowerCase()} (${LESSON.length})</h2>${body}
    <div class="bar"><button class="btn big" data-act="lessonDone">I've studied these. Quiz me</button><a class="btn ghost" href="#today">Later</a></div></section>`;
  $$("#app svg.strk").forEach((s, i) => setTimeout(() => animateStrokes(s), 200 + i * 150));
};
ACTS.lessonDone = () => { const ids = LESSON.slice(); if (S.settings.writing !== false) LESSON.forEach(id => { const w = writeOf(id); if (w) ids.push(w.id); }); ids.forEach(introduce); save(); startSession(ids, "learn"); LESSON = []; };
function exampleHTML(i) {
  const mined = ((S.mined || {})[i.id] || []).map(c => `<div>${mineSentHTML(c)} ${sayBtn(mineSay(c))}${c.en ? `<div class="small muted">${esc(c.en)}</div>` : ""}</div>`).join("");
  const own = mined ? `<div class="exs"><div class="small"><b>From your reading</b></div>${mined}</div>` : "";
  const built = exampleBuiltIn(i);
  return own + (own && built ? built.replace(/<summary class="small muted">Example sentence/, '<summary class="small muted">Example').replace(/^<div class="exs">/, '<div class="exs"><div class="small"><b>Example</b></div>') : built);
}
function exampleBuiltIn(i) {
  const ex = EXAMPLES[`${i.w}|${i.r}`]; if (!ex) return "";
  const body = ex.map(([fu, en]) => `<div>${adaptRuby(fu)} ${sayBtn(plainJa(fu))}<div class="small muted">${esc(en)}</div></div>`).join("");
  return ex.some(([fu]) => canHear(bare(fu))) ? `<div class="exs">${body}</div>`
    : `<details class="exs"><summary class="small muted">Example sentence (uses kana you haven't learned yet)</summary>${body}</details>`;
}
function kanjiBreak(w) {
  const ks = [...new Set([...w].filter(c => KANJI_BY_CHAR[c]))];
  return ks.length ? `<div class="small muted">${ks.map(c => `<a href="#kanji/${encodeURIComponent(c)}" class="jp">${c}</a> = ${esc(KANJI_BY_CHAR[c].m)}`).join(" · ")}</div>` : "";
}
// ---- word details: pitch accent, verb/adjective group and key forms ----
/** Pitch accent (Kanjium data): high/low per mora, a drop mark after the accented mora, then the particle that follows. */
function pitchHTML(it) {
  // dictionary-derived data wins; the hand-written N5 list only fills the gaps
  let a = typeof PITCH !== "undefined" && PITCH[`${it.w}|${it.r}`], approx = false;
  if (!a && a !== "0" && typeof PITCH_N5 !== "undefined" && it.lv === 5) { const own = PITCH_N5[`${it.r}|${it.w}`] ?? PITCH_N5[it.r]; if (own !== undefined && own !== false) { a = String(own); approx = true; } }
  if (!a && a !== "0") return "";
  const rd = it.r.replace(/[～〜]/g, ""), n = +a.split(",")[0], m = PITCHV.morae(rd), len = m.length; if (!len || n > len) return "";
  const p = PITCHV.pattern(rd, n), nm = ACCENT.name(n, len);
  const desc = { heiban: "flat: stays high, no drop", atamadaka: "high first, then drops", nakadaka: "drops inside the word", odaka: "drops after the word, on the particle" };
  const W = 26, X = i => 14 + i * W, Y = h => (h === "H" ? 7 : 25), lv = [...p.m, p.particle];
  const pts = lv.map((h, i) => [X(i), Y(h)]), drop = lv.findIndex((h, i) => i && lv[i - 1] === "H" && h === "L");
  const segs = pts.slice(1).map((q, i) => `<line x1="${pts[i][0]}" y1="${pts[i][1]}" x2="${q[0]}" y2="${q[1]}" class="${i + 1 === drop ? "dn" : ""}"/>`).join("");
  const dots = pts.map((q, i) => `<circle cx="${q[0]}" cy="${q[1]}" r="3.2" class="${i === len ? "pt" : ""}"/>`).join("");
  const txt = m.map((c, i) => `<text x="${X(i)}" y="44" text-anchor="middle">${esc(c)}</text>`).join("") + `<text x="${X(len)}" y="44" text-anchor="middle" class="pt">が</text>`;
  const w = X(len) + 14;
  return `<div class="pitch" title="Pitch accent [${n}] · ${nm}: ${desc[nm]}"><svg class="pcv" viewBox="0 0 ${w} 50" width="${w}" height="50" role="img" aria-label="pitch ${p.m.join(" ")}, then particle ${p.particle}">${segs}${dots}${txt}</svg><div class="small muted ptype">pitch${approx ? " (approx.)" : ""} [${n}] ${nm}: ${desc[nm]}${a.includes(",") ? " (also " + a.split(",").slice(1).join(", ") + ")" : ""}</div></div>`;
}
// reading → [verb/adj, group]; a reading listed in two groups (着る/切る きる, 帰る/変える かえる) is marked "?" so it gets no wrong label
const WCLASS = {}; [5, 4].forEach(l => [["v", VERBS[l]], ["a", ADJS[l]]].forEach(([k, m]) => Object.entries(m || {}).forEach(([c, str]) => str.split(/\s+/).filter(Boolean).forEach(v => { const o = WCLASS[v]; WCLASS[v] = !o || (o[0] === k && o[1] === c) ? [k, c] : [o[0], "?"]; }))));
/** Word group and a few key forms, e.g. る-verb · ます たべます · て たべて · ない たべない */
function wordInfo(it) {
  let wc = WCLASS[it.r], forms = [];
  if (wc && (wc[0] === "v") !== /^to /i.test(it.e)) wc = null; // homophone noun (蛙 かえる) or a verb listed as something else
  if (wc && wc[1] === "?") wc = null;
  if (wc && wc[0] === "v") forms = [["ます", "masu"], ["て", "te"], ["ない", "nai"], ["た", "ta"]].map(([l, f]) => [l, CONJ.verb(it.r, wc[1], f)]);
  else if (wc) forms = [["not", "neg"], ["past", "past"], ["て", "te"]].map(([l, f]) => [l, CONJ.adj(it.r, wc[1], f)]);
  const label = wc ? CLS_NAME[wc[1]] : /^to /i.test(it.e) ? "verb" : "";
  if (!label) return "";
  return `<div class="winfo small"><span class="tag">${esc(label)}</span>${forms.filter(f => f[1]).map(([l, a]) => ` <span class="muted">${l}</span> <span class="jp">${esc(a[0])}</span>`).join(" ·")}</div>`;
}
const KW_CACHE = {};
/** Up to 3 more everyday words with this kanji (easiest level first), besides the main example */
function kanjiWords(i, ex) {
  if (!KW_CACHE[i.k]) KW_CACHE[i.k] = LEVELS.flatMap(l => ORDER.vocab[l]).map(id => ITEMS[id]).filter(v => v.w.includes(i.k) && v.w !== i.k && v.w.length <= 4).slice(0, 6);
  return KW_CACHE[i.k].filter(v => !ex || v.w !== ex.w).slice(0, 3);
}
const mineSentHTML = c => `<span class="jp">${MINE.highlight(c.fu, c.h, furiHTML)}</span>`;
const mineSay = c => (c.fu || []).map(([t, r]) => r || t).join("");
const customRuby = it => `<span class="jp">${(it.fu || []).map(([t, r]) => furiHTML(t, r)).join("")}</span>`;

// ---- speaking: the browser's speech recognition (Chrome, Edge, Safari); elsewhere record yourself and compare ----
const SPEECH = window.SpeechRecognition || window.webkitSpeechRecognition || null;
const micBtn = (r, w) => (SPEECH ? `<button class="mic" data-act="mic" data-r="${esc(r)}" data-w="${esc(w || r)}" title="Say it" aria-label="Say it: check my pronunciation">🎙</button><span class="micres small"></span>` : "");
let REC = null;
function listenOnce(onDone) {
  if (!SPEECH) return onDone(null, "no-api");
  try { if (REC) REC.abort(); } catch { /* ignore */ }
  const rec = (REC = new SPEECH()); rec.lang = "ja-JP"; rec.maxAlternatives = 5; rec.interimResults = false; let got = false;
  rec.onresult = e => { got = true; onDone([...e.results[0]].map(x => x.transcript)); };
  rec.onerror = e => { got = true; onDone(null, e.error); };
  rec.onend = () => { if (!got) onDone(null, "no-speech"); REC = null; };
  rec.start();
}
const MIC_ERR = { "not-allowed": "Microphone blocked: allow it in the browser's site settings.", "no-speech": "Didn't hear anything. Tap and speak right away.", network: "Speech recognition needs internet in this browser.", "audio-capture": "No microphone found." };
ACTS.mic = (d, el) => {
  const out = el.nextElementSibling && el.nextElementSibling.classList.contains("micres") ? el.nextElementSibling : null;
  el.classList.add("on"); if (out) out.textContent = "Listening…";
  listenOnce((alts, err) => {
    el.classList.remove("on");
    if (!alts) { if (out) out.textContent = MIC_ERR[err] || `Couldn't listen (${err}).`; return; }
    const m = SAY.match(alts, d.r, d.w); weakLog("say:", m.ok); save(); fx(m.ok ? "ok" : "bad");
    if (out) out.innerHTML = m.ok ? `<span class="oktxt">✓ Sounds right</span>` : `<span class="badtxt">Heard: <span class="jp">${esc(m.heard)}</span></span> <span class="muted">(${m.score}% match)</span>`;
  });
};
/** Record the microphone for ms milliseconds; resolves to an object URL of the clip. */
async function recordClip(ms) {
  if (!navigator.mediaDevices || !window.MediaRecorder) throw new Error("Recording isn't supported in this browser.");
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), rec = new MediaRecorder(stream), parts = [];
  rec.ondataavailable = e => parts.push(e.data);
  const done = new Promise(res => (rec.onstop = () => { stream.getTracks().forEach(t => t.stop()); res(URL.createObjectURL(new Blob(parts, { type: rec.mimeType }))); }));
  rec.start(); setTimeout(() => rec.state !== "inactive" && rec.stop(), ms); return done;
}
function memoryParts(k) {
  const m = typeof KANJI_MNEMO !== "undefined" && KANJI_MNEMO[k]; if (!m) return "";
  return `<div class="mm-box"><div class="small"><b>Memory parts</b> <span class="muted">a learning aid, not formal etymology</span></div>
    <div class="mm-chips">${(m.p || []).map(([c, n]) => `<span class="mm-chip"><span class="jp">${esc(c)}</span> ${esc(n)}</span>`).join("")}</div>
    <div class="small">${esc(m.m)}</div>${m.r ? `<div class="small muted">Reading hook: ${esc(m.r)}</div>` : ""}</div>`;
}
function kanjiCard(i, strokes) {
  const ex = kanjiExample(i);
  return `<div class="lrow kanji">${strokes && STROKES[i.k] ? strokeBox(i.k) : `<div class="jp xxl">${i.k}</div>`}<div><div><span class="jp lg">${i.k}</span> <b>${esc(i.m)}</b> <span class="tag">N${i.lv}</span></div>
   <div class="small"><span class="muted">on</span> <span class="jp">${esc(i.on)}</span> · <span class="muted">kun</span> <span class="jp">${esc(i.kun)}</span>${i.strokes ? ` · <span class="muted">${i.strokes} strokes</span>` : ""}</div>
   ${memoryParts(i.k)}
   ${PARTS[i.k] ? `<div class="small"><span class="muted">parts</span> <span class="jp">${PARTS[i.k].map(esc).join(" + ")}</span></div>` : ""}
   ${ex ? `<div class="jp">${esc(ex.w)} 【${esc(ex.r)}】 ${sayBtn(ex.r)} <span class="muted">${esc(ex.e)}</span></div>` : ""}
   ${strokes ? kanjiWords(i, ex).map(v => `<div class="small"><span class="jp">${esc(v.w)}【${esc(v.r)}】</span> <span class="muted">${esc(v.e.split(";")[0])}</span></div>`).join("") : ""}</div></div>`;
}
function grammarVs(p) {
  const v = typeof GRAMMAR_VS !== "undefined" && GRAMMAR_VS[p]; if (!v) return "";
  const cmp = (v.vs || []).map(([o, c, ex]) => `<div class="gv-row"><b class="jp">${esc(o)}</b>: ${esc(c)}${ex ? `<div class="jp gv-ex">${String(ex).split(" / ").map(s => `${esc(s)} ${sayBtn(s)}`).join("<br>")}</div>` : ""}</div>`).join("");
  return `${cmp ? `<div class="gv-box"><div class="small"><b>Compare</b></div>${cmp}</div>` : ""}${v.warn ? `<div class="gv-warn"><b>Common mistake</b> ${esc(v.warn)}</div>` : ""}`;
}
function grammarCard(i, full) {
  return `<div class="lrow"><div class="gp"><span class="muted small">N${i.lv} #${i.n_}</span> <b class="jp">${esc(i.p)}</b>: ${esc(i.m)}</div>
   ${full && i.n ? `<p>${esc(i.n)}</p>` : ""}
   <ul class="ex">${i.ex.map(e => `<li><span class="jp">${esc(e[0])}</span> ${sayBtn(e[0])}<br><span class="muted">${esc(e[1])}</span></li>`).join("")}</ul>
   ${grammarVs(i.p)}
   ${full && i.tk ? `<div class="small muted">Tae Kim: “${esc(i.tk)}” in <a href="${href(F.tk)}" target="_blank">grammar_guide.pdf</a></div>` : ""}</div>`;
}

// ---- Review session ----
let SES = null;
// Optional daily cap (Settings): the most overdue cards come first, the rest wait for tomorrow
const reviewsLeftToday = () => { const cap = +S.settings.cap || 0; return cap ? Math.max(0, cap - ((S.log[today()] || {}).r || 0)) : Infinity; };
ACTS.review = () => { const ids = dueIds(), left = reviewsLeftToday(); if (left === 0 && ids.length && !confirm(`You've reached today's review limit (${S.settings.cap}). Keep going anyway?`)) return; startSession(ids, "review", left === 0 ? 200 : Math.min(200, left)); };
// Light day: only the cards you're most likely to forget right now
const LIGHT_N = 20;
ACTS.light = () => { const ids = dueIds().map(id => [id, retrievNow(S.cards[id]) ?? 0]).sort((a, b) => a[1] - b[1]).slice(0, LIGHT_N).map(x => x[0]); startSession(ids, "review"); };
ACTS.reviewIds = d => startSession(d.ids.split(",").filter(id => S.cards[id]), "review");
function startSession(ids, mode, max = 200) {
  if (!ids.length) return go("#today");
  const sorted = ids.slice().sort((a, b) => (S.cards[a].due < S.cards[b].due ? -1 : 1)).slice(0, max); // most overdue first
  SES = { q: mode === "learn" ? sorted : shuffle(sorted), total: sorted.length, done: 0, ok: 0, miss: new Set(), mode, state: "front", rev: false };
  lastAct = Date.now(); go("#session");
}
VIEWS.session = () => {
  if (!SES) return go("#today");
  if (!SES.q.length) {
    const misses = [...SES.miss], acc = pct(SES.ok, SES.done), left = dueIds().length, Lg = S.log[today()] || {};
    const msg = acc >= 90 ? "Excellent recall!" : acc >= 75 ? "Solid session." : acc >= 50 ? "Good work. The misses will come back soon so they stick." : "Tough one. That's how memory gets stronger: the misses come back in a few minutes and again tomorrow.";
    const ns = nextStep(left, Lg);
    app().innerHTML = `<section class="card center done-card"><div class="burst" aria-hidden="true">${acc >= 75 ? "🎉" : "💪"}</div><h2>Session done</h2><p class="big-en">${msg}</p><p><b>${SES.done}</b> answers · <b>${acc}%</b> correct first time · streak <b>${streak()}</b> day${streak() === 1 ? "" : "s"}</p>
      ${misses.length ? `<p class="muted">Missed: <span class="jp">${misses.slice(0, 30).map(id => esc(itemShort(ITEMS[id]))).join(" · ")}</span></p>` : ""}
      <div class="bar center">${ns ? (ns.act ? `<button class="btn big" data-act="${ns.act}" ${ns.type ? `data-type="${ns.type}"` : ""}>Next: ${esc(ns.t)}</button>` : `<a class="btn big" href="${ns.href}">Next: ${esc(ns.t)}</a>`) : ""}<a class="btn ${ns ? "ghost" : "big"}" href="#today">Back to Today</a></div></section>`;
    fx("done"); SES = null; autoSync(); return;
  }
  const id = SES.q[0], it = ITEMS[id], c = S.cards[id];
  const prog = `<div class="prog"><div style="width:${pct(SES.total - SES.q.length, SES.total)}%"></div></div>
    <div class="small muted spread"><span>${SES.q.length} left</span><span>${it.lv ? `<span class="tag">N${it.lv}</span> ` : ""}<span class="tag t-${it.type}">${TYPE_LABEL[it.type]}</span></span></div>`;
  let front = "", back = "", ctrl = "";
  if (it.type === "kana") {
    front = `<div class="jp huge">${it.ch}</div>`;
    if (SES.state === "front") ctrl = `<input id="kin" class="kin" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="type romaji, Enter">`;
    else back = `<div class="ans ${SES.lastOk ? "ok" : "bad"}">${it.r}${it.ans.length > 1 ? ` <span class="muted small">(also ${it.ans.slice(1).join(", ")})</span>` : ""}</div><div class="small muted">${esc(mnemo(it.ch))}</div>${strokeBox(it.ch)}`;
  } else if (it.type === "vocab") {
    if (SES.state === "front") SES.rev = S.settings.production && c.ivl >= 7 && Math.random() < 0.5;
    front = SES.rev ? `<div class="big-en">${esc(it.e)}</div><div class="muted small">Say the Japanese word${SPEECH ? `, or tap the mic` : ""}</div>${SES.state === "front" ? micBtn(it.r, it.w) : ""}` : `<div class="jp huge2">${esc(vMain(it))}</div>`;
    if (SES.state === "back") back = `<div class="jp lg">${esc(it.w)}${it.w !== it.r ? `【${esc(it.r)}】` : ""} ${sayBtn(it.r)}</div>${pitchHTML(it)}<div class="big-en">${esc(it.e)}</div>${wordInfo(it)}${kanjiBreak(it.w)}${exampleHTML(it)}`;
  } else if (it.type === "custom") {
    const cx = !it.fu && it.ctx && it.ctx[0];
    if (SES.state === "front") SES.rev = !it.fu && !cx && S.settings.production && c.ivl >= 7 && Math.random() < 0.5;
    front = cx && !SES.rev ? `<div class="sentence">${mineSentHTML(cx)}</div>${cx.src ? `<div class="small muted">${esc(cx.src)}</div>` : ""}<div class="muted small">What does the highlighted word mean?</div>` : SES.rev ? `<div class="big-en">${esc(it.e)}</div><div class="muted small">Say it in Japanese</div>` : it.fu ? `<div class="sentence">${customRuby(it, SES.state === "back")}</div>${it.src ? `<div class="small muted">${esc(it.src)}</div>` : ""}<div class="muted small">What does it mean? Say it aloud first.</div>` : `<div class="jp huge2">${esc(it.w)}</div>`;
    if (SES.state === "back") back = `${!it.fu ? `<div class="jp lg">${esc(it.w)}${it.r && it.r !== it.w ? `【${esc(it.r)}】` : ""} ${sayBtn(it.r || it.w)}</div>` : `<div>${clipBtn(it)} ${sayBtn(it.r || it.w)} ${micBtn(it.r || it.w)}</div>`}<div class="big-en">${esc(it.e || "(no translation saved)")}</div>${cx ? `<div class="mine-back"><span class="small muted">Sentence</span> ${mineSentHTML(cx)} ${sayBtn(mineSay(cx))}${cx.en ? `<div class="small muted">${esc(cx.en)}</div>` : ""}</div>` : ""}${it.note ? `<div class="small muted">${esc(it.note)}</div>` : ""}<div class="small muted">Deck: ${esc(it.deck || "My cards")}</div>`;
  } else if (it.type === "kanji") {
    front = `<div class="jp huge">${it.k}</div><div class="muted small">Meaning + one reading?</div>`;
    if (SES.state === "back") back = kanjiCard(it, true);
  } else if (it.type === "write") {
    front = writePrompt(it) + (SES.state === "front" ? `<div id="wpad" class="wphost"></div>` : `<div class="wphost">${strokeSVG(it.ch, "big")}</div><div class="wmsg small ${SES.wres.grade >= 3 ? "okt" : SES.wres.grade === 2 ? "midt" : "badt"}">${SES.wres.gave ? "Answer shown: write it a few times on paper" : SES.wres.misses ? `${SES.wres.misses} stroke miss${SES.wres.misses > 1 ? "es" : ""}${SES.wres.hinted ? ", hint used" : ""}` : "Perfect stroke order ✓"}</div>`);
    if (SES.state === "back") back = writeInfo(it);
    else ctrl = `<div class="bar center"><button class="btn ghost sm" data-act="whint">Hint next stroke</button><button class="btn ghost sm" data-act="wgive">Show answer</button></div>`;
  } else {
    if (SES.state === "front" || !SES.opts) { const q = it.q[0]; SES.opts = shuffle([q[1], ...q[2]]); SES.qa = q; SES.typed = typedCloze(q[1], c); }
    const q = SES.qa;
    // well-known grammar: type the missing part instead of picking it (recall, not recognition)
    front = `<div class="jp cloze">${clozeHTML(q[0])}</div><div class="muted">${esc(q[3] || "")}</div>` + (SES.typed
      ? (SES.state === "front" ? `<div class="small muted">Type the missing part (romaji or kana)</div><input id="gin" class="kin" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="type, then Enter"><div id="gprev" class="jp preview"></div>`
        : `<div class="ans ${SES.lastOk ? "ok" : "bad"}">${SES.lastOk ? "✓" : "✗"} <span class="jp">${esc(q[1])}</span>${SES.lastOk ? "" : ` <span class="small muted">you typed <span class="jp">${esc(SES.pickd)}</span></span>`}</div>`)
      : optsHTML(SES.opts, q[1], SES.state === "back" ? SES.pickd : null, "gpick"));
    if (SES.state === "back") back = grammarCard(it, true);
  }
  const auto = it.type === "kana" || it.type === "grammar" || it.type === "write";
  if (SES.state === "front" && !auto) ctrl = `<button class="btn big wide" data-act="flip">Show answer <span class="k">Space</span></button>`;
  if (SES.state === "back") ctrl += auto ? `<button class="btn big wide" data-act="next">Next <span class="k">Enter</span></button>`
    : `<div class="grades">${[[1, "Again"], [2, "Hard"], [3, "Good"], [4, "Easy"]].map(([g, l]) => `<button class="g g${g}" data-act="grade" data-g="${g}"><span>${l}</span><small>${ivlLabel(previewIvl(c, g))}</small></button>`).join("")}</div>`;
  const touch = matchMedia("(pointer:coarse)").matches && !auto && it.type !== "write";
  app().innerHTML = `<section class="card session">${prog}<div class="front">${front}</div>${back ? `<div class="back">${back}</div>` : ""}<div class="ctrl">${ctrl}${touch ? `<div class="small muted center swipehint">${SES.state === "front" ? "Tap the card to flip" : "Swipe → Good · ← Again"}</div>` : ""}</div>
    <div class="bar"><a class="small muted" href="#today" data-act="endSession">End session</a></div></section>`;
  const gin = $("#gin"); if (gin) { gin.focus(); gin.addEventListener("input", () => ($("#gprev").textContent = IME.toKana(gin.value))); gin.addEventListener("keydown", e => { if (e.key === "Enter" && gin.value.trim()) { e.preventDefault(); const q = SES.qa, got = IME.toKana(gin.value.trim()); SES.pickd = got; SES.lastOk = SAY.norm(got) === SAY.norm(q[1]); SES.state = "back"; render(); } }); }
  const kin = $("#kin"); if (kin) { kin.focus(); kin.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); kanaCheck(kin.value); } }); }
  if (it.type !== "write") swipeCard($(".session"), auto);
  if (it.type === "write" && SES.state === "front") SES.writer = new Writer($("#wpad"), it.ch, { guide: c.reps === 0, onDone: r => { SES.wres = r; SES.state = "back"; speak(ITEMS[it.src].ch || ITEMS[it.src].k); setTimeout(() => { if (SES && SES.q[0] === id) render(); }, 700); } });
};
const mnemo = ch => { if (MNEMO[ch]) return MNEMO[ch]; const base = ch.normalize("NFD")[0]; return MNEMO[base] ? `${ch} = ${base} + voicing marks. ${MNEMO[base]}` : ""; };
function writePrompt(it) {
  const src = ITEMS[it.src];
  if (src.type === "kana") return `<div class="muted small">Write the ${src.script === "h" ? "hiragana" : "katakana"} for</div><div class="big-en"><b>${esc(src.r)}</b> ${sayBtn(src.ch)}</div>`;
  const ex = kanjiExample(src);
  return `<div class="muted small">Write the kanji for</div><div class="big-en"><b>${esc(src.m)}</b></div><div class="small"><span class="jp">${esc(src.kun !== "—" ? src.kun : src.on)}</span>${ex ? ` · <span class="jp">${esc(ex.w.split(src.k).join("○"))}【${esc(ex.r)}】</span>` : ""}</div>`;
}
function writeInfo(it) {
  const src = ITEMS[it.src];
  return src.type === "kana" ? `<div class="jp lg">${src.ch} = ${src.r}</div><div class="small muted">${esc(mnemo(src.ch))}</div>${strokeBox(src.ch)}` : kanjiCard(src, true);
}
ACTS.whint = () => SES.writer && SES.writer.hint();
ACTS.wgive = () => { SES.wres = { grade: 1, misses: 0, hinted: true, gave: true }; SES.state = "back"; render(); };
// typed when the card is well known (7+ days) and the answer is short kana you can type
const typedCloze = (ans, c) => !!(c && c.ivl >= 7 && /^[ぁ-んー]{1,8}$/.test(String(ans).replace(/\s/g, "")));
const clozeHTML = s => esc(s).replace("＿＿", '<span class="blank">＿＿</span>');
function optsHTML(opts, ans, picked, act, fmt) {
  return `<div class="opts">${opts.map((o, k) => { let cls = "";
    if (picked !== null && picked !== undefined) cls = o === ans ? "ok" : o === picked ? "bad" : "";
    return `<button class="opt ${IS_JP.test(o) ? "jp" : ""} ${cls}" data-act="${act}" data-o="${esc(o)}" ${picked != null ? "disabled" : ""}><span class="k">${k + 1}</span>${fmt ? fmt(o) : esc(o)}</button>`; }).join("")}</div>`;
}
function itemShort(i) { return i.type === "kana" ? i.ch : i.type === "vocab" ? vMain(i) : i.type === "kanji" ? i.k : i.type === "custom" ? (i.w.length > 14 ? i.w.slice(0, 13) + "…" : i.w) : i.p; }
// Swipe on phones: tap/swipe up flips, then → Good and ← Again. Buttons and links keep working as usual.
function swipeCard(el, auto) {
  if (!el || !matchMedia("(pointer:coarse)").matches) return;
  let x0 = 0, y0 = 0, t0 = 0;
  el.addEventListener("touchstart", e => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); }, { passive: true });
  el.addEventListener("touchmove", e => { if (!SES || SES.state !== "back" || auto) return; const dx = e.touches[0].clientX - x0; el.style.transform = `translateX(${dx / 4}px) rotate(${dx / 60}deg)`; el.classList.toggle("sw-ok", dx > 60); el.classList.toggle("sw-bad", dx < -60); }, { passive: true });
  el.addEventListener("touchend", e => {
    el.style.transform = ""; el.classList.remove("sw-ok", "sw-bad");
    if (!SES || e.target.closest("button,a,input,.opt,ruby")) return;
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
    if (SES.state === "front" && !auto && (Math.abs(dx) < 10 && Math.abs(dy) < 10 && Date.now() - t0 < 400 || dy < -60)) { ACTS.flip(); return; }
    if (SES.state === "back" && !auto && Math.abs(dx) > 80 && Math.abs(dy) < 80) answer(dx > 0 ? 3 : 1);
  });
}
function kanaCheck(v) { const it = ITEMS[SES.q[0]]; const val = v.trim().toLowerCase(); if (!val) return; SES.lastOk = it.ans.includes(val); SES.state = "back"; speak(it.ch); render(); }
ACTS.flip = () => { SES.state = "back"; const it = ITEMS[SES.q[0]]; const cx = it.type === "custom" && !it.fu && it.ctx && it.ctx[0]; if (it.clip) playClip(it.id); else if (cx) speak(mineSay(cx)); else if ((it.type === "vocab" || it.type === "custom") && (SES.rev || it.fu)) speak(it.r || it.w); render(); };
ACTS.gpick = d => { const q = SES.qa; SES.pickd = d.o; SES.lastOk = d.o === q[1]; SES.state = "back"; render(); };
ACTS.next = () => answer(SES.wres ? SES.wres.grade : SES.lastOk ? 3 : 1);
ACTS.grade = d => answer(+d.g);
ACTS.endSession = () => { SES = null; go("#today"); };
function answer(g) {
  const id = SES.q.shift(); grade(id, g); SES.done++; fx(g === 1 ? "bad" : "ok");
  if (g === 1) { SES.miss.add(id); SES.q.splice(Math.min(SES.q.length, 3 + Math.floor(Math.random() * 3)), 0, id); }
  else if (!SES.miss.has(id)) SES.ok++;
  SES.state = "front"; SES.opts = null; SES.pickd = null; SES.wres = null; SES.writer = null; render();
}
document.addEventListener("keydown", e => {
  if (location.hash !== "#session" || !SES || e.target.matches("input,textarea")) return;
  const it = SES.q.length && ITEMS[SES.q[0]]; if (!it) return;
  const auto = it.type === "kana" || it.type === "grammar" || it.type === "write";
  if (SES.state === "front") {
    if (it.type === "grammar" && !SES.typed && /^[1-4]$/.test(e.key)) { const o = SES.opts[+e.key - 1]; if (o) ACTS.gpick({ o }); }
    else if ((e.key === " " || e.key === "Enter") && !auto) { e.preventDefault(); ACTS.flip(); }
  } else {
    if (auto && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); ACTS.next(); }
    else if (!auto && /^[1-4]$/.test(e.key)) answer(+e.key);
    else if (!auto && e.key === " ") { e.preventDefault(); answer(3); }
  }
});

// ---- Browse ----
VIEWS.browse = (tab = "vocab", lvArg) => {
  if (!TYPES.includes(tab)) tab = "vocab";
  const lv = lvArg ? +lvArg : L();
  const tabs = TYPES.map(t => `<a class="pill ${t === tab ? "on" : ""}" href="#browse/${t}/${lv}">${TYPE_LABEL[t]}</a>`).join("") + `<a class="pill" href="#mine">My cards <span class="muted">${Object.keys(S.custom).length}</span></a>`;
  const lvs = tab === "kana" ? "" : `<div class="pills">${LEVELS.map(l => `<a class="pill sm ${l === lv ? "on" : ""}" href="#browse/${tab}/${l}">N${l} <span class="muted">${ORDER[tab][l].length}</span></a>`).join("")}</div>`;
  const st = id => { const c = S.cards[id]; return !c ? "s-new" : c.ivl >= 21 ? "s-mature" : c.ivl >= 1 ? "s-known" : "s-learn"; };
  let body = "";
  if (tab === "kana") {
    body = ["h", "k"].map(sc => `<h3>${sc === "h" ? "Hiragana" : "Katakana"}</h3>` + KANA_GROUPS.map(g =>
      `<div class="small muted">${esc(g.name)}</div><div class="kgrid sm">${g.rows.map(r => { const id = `k${sc}:${sc === "h" ? r[0] : r[1]}`;
        return `<a class="kcell ${st(id)}" href="#kana/${encodeURIComponent(ITEMS[id].ch)}"><div class="jp lg">${ITEMS[id].ch}</div><div class="small">${r[2]}</div></a>`; }).join("")}</div>`).join("")).join("");
  } else if (tab === "vocab") body = `<input id="vq" class="search" placeholder="Search N${lv}: romaji, kana, kanji or English" autocomplete="off"><label class="small chk"><input type="checkbox" id="vall"> search all levels</label><div id="vlist"></div>`;
  else if (tab === "kanji") body = `<div class="kgrid">${ORDER.kanji[lv].map(id => { const i = ITEMS[id]; return `<a class="kcell ${st(id)}" href="#kanji/${encodeURIComponent(i.k)}"><div class="jp xl">${i.k}</div><div class="small">${esc(i.m.split(",")[0])}</div></a>`; }).join("")}</div>`;
  else body = ORDER.grammar[lv].map(id => { const i = ITEMS[id]; return `<details class="gitem ${st(id)}"><summary><span class="muted small">#${i.n_}</span> <b class="jp">${esc(i.p)}</b>: ${esc(i.m)}</summary>${grammarCard(i, true)}</details>`; }).join("") +
    (lv < 5 ? `<p class="small muted">Level placement follows common community lists. JLPT publishes no official grammar list.</p>` : "");
  app().innerHTML = `<section class="card"><h2>Browse</h2><div class="pills">${tabs}</div>${lvs}
    <div class="legend small"><span class="s-new">not started</span><span class="s-learn">learning</span><span class="s-known">known</span><span class="s-mature">mature (21d+)</span></div>${body}</section>`;
  if (tab === "vocab") {
    const draw = () => {
      const q = ($("#vq").value || "").trim().toLowerCase(), all = $("#vall").checked, qk = IME.toKana(q);
      const src = all ? ALL("vocab") : ORDER.vocab[lv];
      const ids = src.filter(id => { const i = ITEMS[id]; return !q || i.w.includes(q) || i.r.includes(q) || (qk && i.r.includes(qk)) || i.e.toLowerCase().includes(q); });
      $("#vlist").innerHTML = `<div class="small muted">${ids.length} words${ids.length > 200 ? " (showing 200)" : ""}</div><table class="vt">${ids.slice(0, 200).map(id => { const i = ITEMS[id];
        return `<tr class="${st(id)}"><td class="jp">${esc(i.w)}</td><td class="jp small">${i.w !== i.r ? esc(i.r) : ""}</td><td>${esc(i.e)}</td><td>${all ? `<span class="tag">N${i.lv}</span>` : ""}${sayBtn(i.r)}</td></tr>`; }).join("")}</table>`;
    };
    $("#vq").addEventListener("input", draw); $("#vall").addEventListener("change", draw); draw();
  }
};
VIEWS.kanji = k => {
  const i = KANJI_BY_CHAR[decodeURIComponent(k || "")]; if (!i) return go("#browse/kanji");
  const words = ALL("vocab").map(id => ITEMS[id]).filter(v => v.w.includes(i.k)).slice(0, 15);
  app().innerHTML = `<section class="card">${kanjiCard(i, true)}<h3>Words with ${i.k}</h3>
    <table class="vt">${words.map(v => `<tr><td class="jp">${esc(v.w)}</td><td class="jp small">${esc(v.r)}</td><td>${esc(v.e)}</td><td><span class="tag">N${v.lv}</span>${sayBtn(v.r)}</td></tr>`).join("") || "<tr><td class='muted'>No JLPT vocab uses this kanji.</td></tr>"}</table>
    <div class="bar"><a class="btn ghost" href="#browse/kanji/${i.lv}">Back</a></div></section>`;
  setTimeout(() => animateStrokes($("#app svg.strk")), 200);
};
VIEWS.kana = ch => {
  ch = decodeURIComponent(ch || ""); const it = ORDER.kana[5].map(id => ITEMS[id]).find(i => i.ch === ch); if (!it) return go("#browse/kana");
  app().innerHTML = `<section class="card center"><div class="jp huge">${it.ch}</div><div class="ans">${it.r} ${sayBtn(it.ch)}</div>${strokeBox(it.ch) || "<p class='muted'>Combination: write each part.</p>"}
   <div class="bar center"><a class="btn ghost" href="#browse/kana">Back</a></div></section>`;
  setTimeout(() => animateStrokes($("#app svg.strk")), 200);
};

// ---- Drills ----
const DRILLS = {
  listen: ["Listening ladder", "Start here for listening: hear kana you've learned, then words made only of those kana, then look-alike sounds (おばさん vs おばあさん)."],
  kread: ["Read kana words", "Real words written only in the kana you know, plus a 60-second kana sprint to build reading speed."],
  phrases: ["Survival phrases", "40 everyday phrases (greetings, classroom, shopping) with audio and a quiz."],
  write: ["Writing", "Handwrite kana, kanji and whole words from memory. Every stroke is checked for shape, direction and order."],
  sent: ["Sentence reading", "Thousands of real sentences (Tatoeba) that use only the kanji of your level, with tap-to-show furigana and audio."],
  conj: ["Conjugation", "Type verb and adjective forms. Builds the grammar foundation for every level."],
  num: ["Numbers, time & counters", "Prices, clock times, dates and counters, with the tricky sound changes. Listening mode makes you type what you hear."],
  dict: ["Dictation", "Hear a word and type it in kana. Trains your ear and spelling."],
  order: ["Sentence order", "Put the words in order (JLPT ★ question). Trains Japanese word order."],
  read: ["Reading", "Short graded passages with questions, read-aloud and translation."],
  kana: ["Kana look-alikes", "シ/ツ, ソ/ン, ぬ/め, わ/ね/れ… plus katakana loanword reading."],
  build: ["Kanji builder", "See a meaning, then tap the parts that build the kanji. Reveals its memory story."],
  sounds: ["Sound pairs (listening)", "Hear one word of a pair that differs by a tiny sound (きて/きって, おばさん/おばあさん) and pick which you heard."],
  say: ["Say it (speaking)", "Read a word or phrase aloud. The app listens and checks it, or you record yourself and compare with the model."],
  pitch: ["Pitch accent (speaking)", "Say a word and see your voice's pitch drawn over its high/low pattern. Every rise and fall is checked."],
  jlisten: ["JLPT listening (聴解)", "The four N5/N4 listening question types with conversations, played once like the real exam. Practise one type, or take the timed listening mock."]
};
const DRILL_VIEWS = {};
let DR = null;
VIEWS.drills = (name, arg) => {
  if (name && DRILL_VIEWS[name]) return DRILL_VIEWS[name](arg);
  DR = null;
  app().innerHTML = `<section class="card"><h2>Drills</h2><p class="muted small">Short, focused practice for skills flashcards can't train. Drills count toward your streak and study time.</p>
   <div class="pills"><a class="pill" href="#handsfree">🎧 Hands-free review</a><a class="pill" href="#reader">📖 Reader</a><a class="pill" href="#talk">💬 Conversation</a><a class="pill" href="#watch">🎬 Watch</a></div>
   <div class="tests">${Object.entries(DRILLS).map(([k, [t, d]]) => { const s = S.drills[k], today_ = ((S.log[today()] || {}).dd || {})[k];
     const need = k === "sent" ? [sentencePool(false).length, 15, "readable sentences"] : k === "dict" ? [readableWords(20).length, 4, "readable words"] : null, lock = need && need[0] < need[1];
     const voice = ["listen", "dict", "jlisten", "sounds"].includes(k) && !canSpeak();
     const tag = (today_ ? ` <span class="tag okt">✓ today</span>` : "") + (["listen", "kread", "phrases"].includes(k) ? ' <span class="tag">beginner</span>' : "") + (voice ? ' <span class="tag">needs a Japanese voice</span>' : "");
     const lockHTML = lock ? `<span class="small lockline">Unlocks at ${need[1]} ${need[2]}: you have ${need[0]}. Learn more kana to get there.<span class="mbar wide"><span class="mid" style="width:${pct(need[0], need[1])}%"></span></span></span>` : "";
     return `<a class="tbtn ${lock ? "locked" : ""}" href="#drills/${k}"><b>${t}${tag}</b><span>${d}</span>${lockHTML}${s && s.n ? `<span class="small">${s.n} done · ${pct(s.ok, s.n)}% correct</span>` : ""}</a>`; }).join("")}</div></section>`;
};
function drillShell(name, inner, extra = "") {
  const s = S.drills[name] || { n: 0, ok: 0 };
  app().innerHTML = `<section class="card session"><div class="spread small muted"><a href="#drills">← Drills</a><span>${DRILLS[name][0]} · ${s.n} done · ${pct(s.ok, s.n)}%</span></div>${extra}${inner}</section>`;
}
const typedInput = ph => `<input id="din" class="kin" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(ph)}"><div id="dprev" class="jp preview"></div>`;
function wireTyped(onEnter, kana = true) {
  const inp = $("#din"); if (!inp) return; inp.focus();
  inp.addEventListener("input", () => { if (kana) $("#dprev").textContent = IME.toKana(inp.value); });
  inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); if (inp.value.trim()) onEnter(inp.value); } });
}
document.addEventListener("keydown", e => {
  if (!location.hash.startsWith("#drills/") || !DR || !DR.done) return;
  if (e.key === "Enter" && !e.target.matches("input,textarea")) { e.preventDefault(); ACTS.dnext(); }
});
ACTS.dnext = () => { const keep = DR && DR.name === "read"; DR = keep ? DR : null; render(); };
const resultHTML = (ok, main, extra = "") => `<div class="back"><div class="ans ${ok ? "ok" : "bad"}">${ok ? "✓" : "✗"} ${main}</div>${extra}</div><button class="btn big wide" data-act="dnext">Next <span class="k">Enter</span></button>`;

// conjugation
function conjWords() {
  const lv = L(), levels = lv <= 4 ? [5, 4] : [5], words = [];
  levels.forEach(l => {
    Object.entries(VERBS[l]).forEach(([cls, str]) => str.split(/\s+/).filter(Boolean).forEach(v => words.push({ v, cls, kind: "v" })));
    Object.entries(ADJS[l]).forEach(([cls, str]) => str.split(/\s+/).filter(Boolean).forEach(v => words.push({ v, cls, kind: "a" })));
  });
  return words;
}
function wordDisplay(kana, verb) {
  const base = kana.endsWith("する") && kana.length > 2 ? kana.slice(0, -2) : null;
  const cands = (VOCAB_BY_READING[kana] || []).filter(i => (verb ? /^to /i.test(i.e) : !/^to /i.test(i.e)));
  if (cands[0]) return { w: cands[0].w, e: cands[0].e };
  if (base && VOCAB_BY_READING[base]) { const b = VOCAB_BY_READING[base][0]; return { w: b.w + "する", e: "to do: " + b.e }; }
  return { w: kana, e: "" };
}
const CONJ_RULE = {
  te: "う/つ/る→って · む/ぶ/ぬ→んで · く→いて · ぐ→いで · す→して · 行く→行って · ru-verbs: る→て · する→して · くる→きて",
  ta: "Same as the て-form with た/だ: 書いた, 飲んだ, 行った, 食べた",
  nai: "godan: u→a + ない (う→わ: 買わない) · ru: る→ない · する→しない · くる→こない · ある→ない",
  masu: "godan: u→i + ます · ru: る→ます · します · きます", pot: "godan: u→e + る (書ける) · ru: られる · する→できる · くる→こられる",
  vol: "godan: u→o + う (行こう) · ru: よう · しよう · こよう", ba: "godan: u→e + ば · ru: れば · すれば · くれば",
  pass: "godan: u→a + れる · ru: られる · される · こられる", caus: "godan: u→a + せる · ru: させる · する→させる · こさせる",
  cpass: "causative + られる: godan u→a + せられる (short: u→a + される, not after す) · ru: させられる · させられる · こさせられる",
  imp: "godan: u→e (行け, 書け) · ru: る→ろ (食べろ) · する→しろ · くる→こい · くれる→くれ. Blunt: signs, sports, angry parents",
  proh: "dictionary form + な: 行くな (don't go). Blunt, like the command form",
  hon: "Special verbs: いらっしゃる (行く/来る/いる), めしあがる, おっしゃる, なさる, ごらんになる, くださる, ご存じ · others: お + ます-stem + になる (お読みになる) · する-nouns: 〜なさる",
  hum: "Special verbs: まいる, おる, いただく, もうす, いたす, はいけんする, うかがう, さしあげる, お目にかかる · others: お + ます-stem + する (お待ちする) · する-nouns: 〜いたす / ご〜する",
  i: "い-adj: drop い → くない / かった / くなかった / くて / く · いい→よ-", na: "な-adj: じゃない / だった / じゃなかった / で / に / な+noun"
};
const CLS_NAME = { ru: "る-verb (ichidan)", u: "う-verb (godan)", iku: "う-verb (行く: special て/た)", aru: "う-verb (ある: negative ない)", suru: "irregular (する)", kuru: "irregular (くる)", i: "い-adjective", na: "な-adjective" };
DRILL_VIEWS.conj = focus => {
  const opt = S.drills.conjOpt || (S.drills.conjOpt = { verbs: true, adjs: true, adv: L() <= 4 });
  if (focus && !CONJ.VFORMS[focus] && !CONJ.AFORMS[focus]) focus = null; // #drills/conj/te practises one form (a weak spot)
  if (!DR || DR.name !== "conj" || DR.focus !== (focus || null)) {
    let pool = conjWords().filter(w => (w.kind === "v" ? opt.verbs : opt.adjs)); if (!pool.length) pool = conjWords();
    if (focus) pool = conjWords().filter(w => (w.kind === "v" ? CONJ.VFORMS : CONJ.AFORMS)[focus] && (w.kind === "v" ? CONJ.verb(w.v, w.cls, focus) : CONJ.adj(w.v, w.cls, focus)));
    let w, f, ans;
    for (let k = 0; k < 40 && !ans; k++) {
      w = rnd(pool);
      const forms = focus ? [focus] : Object.entries(w.kind === "v" ? CONJ.VFORMS : CONJ.AFORMS).filter(([, [, fl]]) => fl === 5 || opt.adv).map(([x]) => x);
      f = rnd(forms); ans = w.kind === "v" ? CONJ.verb(w.v, w.cls, f) : CONJ.adj(w.v, w.cls, f);
    }
    DR = { name: "conj", focus: focus || null, w, f, ans, disp: wordDisplay(w.v, w.kind === "v"), label: (w.kind === "v" ? CONJ.VFORMS : CONJ.AFORMS)[f][0] };
  }
  const q = DR;
  const opts = DR.focus ? `<div class="note small">Focus practice: <b>${esc(q.label)}</b> only. <a href="#drills/conj">Back to all forms</a></div>` : `<div class="pills small"><label class="chk"><input type="checkbox" data-copt="verbs" ${opt.verbs ? "checked" : ""}> verbs</label><label class="chk"><input type="checkbox" data-copt="adjs" ${opt.adjs ? "checked" : ""}> adjectives</label><label class="chk"><input type="checkbox" data-copt="adv" ${opt.adv ? "checked" : ""}> N4 forms (potential, passive, causative, ば/たら, volitional, command, keigo)</label></div>`;
  const ruleKey = q.w.kind === "a" ? q.w.cls : ({ tara: "ta", nakatta: "nai", masen: "masu", mashita: "masu", masendeshita: "masu", want: "masu" }[q.f] || q.f);
  drillShell("conj", `<div class="front"><div class="jp huge2">${esc(q.disp.w)}</div><div class="jp">${q.disp.w !== q.w.v ? esc(q.w.v) : ""} ${sayBtn(q.w.v)}</div><div class="muted small">${esc(q.disp.e)}</div>
     <div class="target">→ <b>${esc(q.label)}</b></div></div>
    ${q.done ? resultHTML(q.ok, `<span class="jp">${esc(q.ans.join(" / "))}</span> ${sayBtn(q.ans[0])}`, `${q.ok ? "" : `<div class="small">You typed: <span class="jp badtxt">${esc(q.typed)}</span></div>`}<div class="small muted">${esc(CLS_NAME[q.w.cls])} · ${esc(CONJ_RULE[ruleKey] || "")}</div>`) : typedInput("type in romaji or kana, Enter")}`, opts);
  $$("[data-copt]").forEach(c => c.addEventListener("change", () => { opt[c.dataset.copt] = c.checked; save(); DR = null; render(); }));
  if (!q.done) wireTyped(v => { q.typed = IME.norm(v); q.ok = q.ans.some(a => IME.norm(a) === q.typed); q.done = true; drillLog("conj", q.ok, "conj:" + q.f); speak(q.ans[0]); render(); });
};

// numbers / time / counters
function numQuestion(mode) {
  const kinds = mode === "listen" ? ["num", "yen", "time", "date"] : ["num", "yen", "time", "date", "week", "counter", "counter"];
  const k = rnd(kinds);
  if (k === "num") { const n = rnd([rint(1, 99), rint(100, 999), rint(1000, 9999), rint(10000, 99999)]); return { k, show: n.toLocaleString("en-US"), ans: [NUM.read(n)], digits: String(n), hint: "number" }; }
  if (k === "yen") { const n = rnd([rint(10, 999), rint(100, 9999) * (Math.random() < 0.5 ? 1 : 10), rint(1, 99) * 100]); return { k, show: `¥${n.toLocaleString("en-US")}`, ans: NUM.yen(n), digits: String(n), hint: "price" }; }
  if (k === "time") { const h = rint(1, 12), m = rnd([0, rint(1, 59), rint(1, 11) * 5, 30]); return { k, show: `${h}:${z2(m)}`, ans: NUM.time(h, m), digits: `${h}${z2(m)}`, hint: "time" }; }
  if (k === "date") { const mo = rint(1, 12), d = rint(1, 31); return { k, show: `${mo}月${d}日`, ans: NUM.day(d).map(x => NUM.MONTH[mo] + x), digits: `${mo}${z2(d)}`, hint: "date" }; }
  if (k === "week") { const i = rint(0, 6); return { k, show: NUM.WEEKK[i], ans: [NUM.WEEK[i]], hint: "day of the week" }; }
  const ck = rnd(Object.keys(NUM.C)), n = rint(1, 10), c = NUM.C[ck];
  return { k: "counter", show: `${n}${c[0]}`, ans: NUM.counter(ck, n), hint: `counter for ${c[1]}` };
}
const digitsOf = s => s.replace(/\D/g, "");
DRILL_VIEWS.num = mode => {
  mode = mode === "listen" && canSpeak() ? "listen" : "read";
  if (!DR || DR.name !== "num" || DR.mode !== mode) { DR = Object.assign({ name: "num", mode }, numQuestion(mode)); const a = DR.ans[0]; if (mode === "listen") setTimeout(() => speak(a), 300); }
  const q = DR;
  const tabs = `<div class="pills"><a class="pill ${mode === "read" ? "on" : ""}" href="#drills/num/read">Say it (type the reading)</a><a class="pill ${mode === "listen" ? "on" : ""}" href="#drills/num/listen">${canSpeak() ? "Listen (type the digits)" : "Listen (needs a Japanese voice)"}</a></div>`;
  const front = mode === "read" ? `<div class="jp huge2">${esc(q.show)}</div><div class="muted small">${esc(q.hint)}: type the reading</div>`
    : `<div><button class="btn big" data-say="${esc(q.ans[0])}">&#9654; Play again</button></div><div class="muted small">${esc(q.hint)}: type the digits you hear${q.k === "time" ? " (e.g. 9:45)" : q.k === "date" ? " (month/day, e.g. 4/14)" : ""}</div>`;
  drillShell("num", `<div class="front">${front}</div>${q.done ? resultHTML(q.ok, `<span class="jp">${esc(q.ans.join(" / "))}</span> ${sayBtn(q.ans[0])}`, `${mode === "listen" ? `<div class="jp lg">${esc(q.show)}</div>` : ""}${q.ok ? "" : `<div class="small">You typed: <span class="jp badtxt">${esc(q.typed)}</span></div>`}`)
    : typedInput(mode === "read" ? "romaji or kana, Enter" : "digits, Enter")}`, tabs);
  if (!q.done) wireTyped(v => {
    if (mode === "listen") { q.typed = v; const t = digitsOf(v); q.ok = q.k === "date" ? (() => { const [m, d] = v.split(/\D+/).filter(Boolean).map(Number); return `${m}${z2(d || 0)}` === q.digits; })() : t === q.digits; }
    else { q.typed = IME.norm(v); q.ok = q.ans.some(a => IME.norm(a) === q.typed); }
    q.done = true; drillLog("num", q.ok, "num:" + q.k); if (mode === "read") speak(q.ans[0]); render();
  }, mode === "read");
};

// dictation
DRILL_VIEWS.dict = () => {
  if (!canSpeak()) { drillShell("dict", `<p>Dictation needs a Japanese text-to-speech voice. See <a href="#settings">Settings</a> for how to install one (Android and Windows have free voices).</p>`); return; }
  if (!DR || DR.name !== "dict") {
    let pool = ALL("vocab").filter(id => S.cards[id] && S.cards[id].ivl >= 1).map(id => ITEMS[id]).filter(i => !/[～〜]/.test(i.r) && canHear(i.r));
    if (pool.length < 15) pool = readableWords(150);
    if (pool.length < 4) { drillShell("dict", lockedNote("Dictation", pool.length, "words")); return; }
    const it = rnd(pool); DR = { name: "dict", it }; setTimeout(() => speak(it.r), 300);
  }
  const q = DR;
  drillShell("dict", `<div class="front"><button class="btn big" data-say="${esc(q.it.r)}">&#9654; Play again</button><div class="muted small">Type what you hear (romaji → kana)</div></div>
   ${q.done ? resultHTML(q.ok, `<span class="jp">${esc(q.it.r)}</span>`, `<div class="jp lg">${esc(q.it.w)}</div><div>${esc(q.it.e)}</div>${q.ok ? "" : `<div class="small">You typed: <span class="jp badtxt">${esc(q.typed)}</span></div>`}`) : typedInput("romaji or kana, Enter")}`);
  if (!q.done) wireTyped(v => { q.typed = IME.norm(v); q.ok = IME.norm(q.it.r) === q.typed; q.done = true; drillLog("dict", q.ok); render(); });
};

// sentence order (並べ替え)
const ORDER_ALL = ORDER_SENTENCES.map(([lv, txt, en]) => ({ lv, toks: txt.split("|"), en, end: "。" }));
const orderPool = () => { const p = ORDER_ALL.filter(o => o.lv >= Math.min(4, L())); return p.length ? p : ORDER_ALL; };
function orderQuestion(lv) {
  const pool = lv ? ORDER_ALL.filter(o => o.lv === lv) : orderPool(); const s = rnd(pool.length ? pool : ORDER_ALL); const n = s.toks.length;
  const start = rint(0, Math.max(0, n - 4));
  return { s, start, blank: s.toks.slice(start, start + 4), star: 2, pool: shuffle(s.toks.slice(start, start + 4)) };
}
DRILL_VIEWS.order = () => {
  if (!DR || DR.name !== "order") DR = Object.assign({ name: "order", picked: [] }, orderQuestion());
  const q = DR, s = q.s;
  const slots = q.blank.map((_, i) => { const p = q.picked[i]; return `<span class="slot ${i === q.star ? "star" : ""} ${q.done ? (p === q.blank[i] ? "okb" : "badb") : ""}">${p ? esc(p) : i === q.star ? "★" : "＿＿"}</span>`; }).join("");
  const sentence = `${esc(s.toks.slice(0, q.start).join(" "))} ${slots} ${esc(s.toks.slice(q.start + 4).join(" "))}${s.end}`;
  drillShell("order", `<div class="front"><div class="jp cloze">${sentence}</div>${s.en ? `<div class="muted small">${esc(s.en)}</div>` : ""}</div>
   ${q.done ? resultHTML(q.ok, q.ok ? "Correct" : "", `<div class="jp lg">${esc(s.toks.join(" "))}${s.end} ${sayBtn(s.toks.join(""))}</div><div class="small muted">★ = <span class="jp">${esc(q.blank[q.star])}</span></div>`)
     : `<div class="opts">${q.pool.map((p, k) => `<button class="opt jp" data-act="opick" data-k="${k}" ${q.picked.includes(p) ? "disabled" : ""}>${esc(p)}</button>`).join("")}</div><div class="bar"><button class="btn ghost" data-act="oundo">Undo</button></div>`}`,
   `<p class="small muted">Tap the words in order. On the exam, you only answer which word goes in ★.</p>`);
};
ACTS.opick = d => { const q = DR; q.picked.push(q.pool[+d.k]); if (q.picked.length === 4) { q.ok = q.picked.every((p, i) => p === q.blank[i]); q.done = true; drillLog("order", q.ok); } render(); };
ACTS.oundo = () => { DR.picked.pop(); render(); };

// reading
DRILL_VIEWS.read = id => {
  if (id === undefined || !READINGS[+id]) {
    DR = null;
    app().innerHTML = `<section class="card"><div class="spread small muted"><a href="#drills">← Drills</a><span>Reading</span></div><h2>Reading passages</h2>
      ${LEVELS.map(l => { const rs = READINGS.map((r, i) => [r, i]).filter(([r]) => r.lv === l); if (!rs.length) return "";
        return `<h3>N${l}</h3><div class="tests">${rs.map(([r, i]) => { const d = S.read[i]; return `<a class="tbtn" href="#drills/read/${i}"><b class="jp">${esc(r.t)}</b><span>${r.q.length} questions${d ? ` · best ${d.best}/${r.q.length}` : ""}</span></a>`; }).join("")}</div>`; }).join("")}
      <p class="small muted">For more: free graded readers at tadoku.org (Levels 0–4, PDF + audio; download once and they work offline) and NHK News Web Easy.</p></section>`;
    return;
  }
  const r = READINGS[+id];
  if (!DR || DR.name !== "read" || DR.id !== +id) DR = { name: "read", id: +id, picks: {}, showEn: false, qs: r.q.map(q => ({ q: q[0], a: q[1], opts: shuffle(q.slice(1)) })) };
  const q = DR, answered = Object.keys(q.picks).length, score = q.qs.filter((x, k) => q.picks[k] === x.a).length;
  app().innerHTML = `<section class="card"><div class="spread small muted"><a href="#drills/read">← Passages</a><span class="tag">N${r.lv}</span></div>
    <h2 class="jp">${esc(r.t)} ${sayBtn(plainJa(r.text))}</h2><div class="jp passage ${S.settings.furi ? "" : "furi-tap"}">${ruby(r.text)}</div>${/\[/.test(r.text) && !S.settings.furi ? `<div class="small muted">Tap a kanji to see its reading.</div>` : ""}
    <button class="btn ghost sm" data-act="ren">${q.showEn ? "Hide" : "Show"} translation</button>${q.showEn ? `<p class="muted">${esc(r.en)}</p>` : ""}
    ${q.qs.map((x, k) => `<div class="rq"><div class="jp"><b>Q${k + 1}.</b> ${esc(x.q)}</div>${optsHTML(x.opts, x.a, q.picks[k] ?? null, "rpick").replace(/data-o=/g, `data-q="${k}" data-o=`)}</div>`).join("")}
    ${answered === q.qs.length ? `<div class="ans ${score === q.qs.length ? "ok" : "bad"}">${score}/${q.qs.length}</div><div class="bar"><a class="btn" href="#drills/read">More passages</a></div>` : ""}</section>`;
};
ACTS.ren = () => { DR.showEn = !DR.showEn; const y = window.scrollY; render(); window.scrollTo(0, y); };
ACTS.rpick = d => {
  const q = DR, k = +d.q; if (q.picks[k] !== undefined) return; q.picks[k] = d.o; drillLog("read", d.o === q.qs[k].a);
  if (Object.keys(q.picks).length === q.qs.length) { const sc = q.qs.filter((x, j) => q.picks[j] === x.a).length; const rec = (S.read[q.id] = S.read[q.id] || { best: 0, n: 0 }); rec.n++; rec.best = Math.max(rec.best, sc); save(); }
  const y = window.scrollY; render(); window.scrollTo(0, y);
};

// kana look-alikes + katakana words
const CONFUSE = [["シ", "ツ"], ["ソ", "ン"], ["ソ", "リ"], ["ぬ", "め"], ["わ", "ね", "れ"], ["る", "ろ"], ["さ", "ち"], ["は", "ほ"], ["き", "さ"], ["い", "り"], ["ク", "ケ", "タ"], ["ウ", "ワ", "フ"], ["コ", "ユ"], ["ノ", "メ"], ["チ", "テ"], ["あ", "お"], ["ま", "も"], ["た", "な"], ["シ", "ミ"], ["う", "つ"], ["こ", "い"], ["ぬ", "ね"], ["ナ", "メ"], ["ハ", "ル"], ["ア", "マ"], ["ヌ", "ス"], ["そ", "ろ"], ["け", "は"], ["ほ", "ま"], ["シ", "ン"], ["ツ", "ソ"]];
const KANA_R = {}; ORDER.kana[5].forEach(id => (KANA_R[ITEMS[id].ch] = ITEMS[id].r));
const KATA_WORDS = ALL("vocab").map(id => ITEMS[id]).filter(i => /^[゠-ヿ]+$/.test(i.w) && i.w.length >= 3);
DRILL_VIEWS.kana = focus => {
  focus = focus && KANA_R[decodeURIComponent(focus)] ? decodeURIComponent(focus) : null; // #drills/kana/ね: the look-alikes of one weak kana
  if (!DR || DR.name !== "kana" || DR.focus !== focus) {
    if (focus || Math.random() < 0.6 || !KATA_WORDS.length) {
      const groups = focus ? CONFUSE.filter(g => g.includes(focus)) : CONFUSE, grp = groups.length ? rnd(groups) : [focus], ch = focus && Math.random() < 0.6 ? focus : rnd(grp), ans = KANA_R[ch];
      const opts = [...new Set([...grp.map(c => KANA_R[c]), ...shuffle(Object.values(KANA_R).filter(r => r.length <= 3))])].slice(0, 4);
      DR = { name: "kana", mode: "mc", focus, ch, ans, grp, opts: shuffle(opts) };
    } else {
      const lvPool = KATA_WORDS.filter(i => i.lv >= Math.max(3, L())); DR = { name: "kana", mode: "kw", focus, it: rnd(lvPool.length ? lvPool : KATA_WORDS) };
    }
  }
  const q = DR;
  if (q.mode === "mc") {
    drillShell("kana", `<div class="front"><div class="jp huge">${q.ch}</div><div class="muted small">Which sound?</div>${optsHTML(q.opts, q.ans, q.done ? q.picked : null, "kpick")}</div>
      ${q.done ? `<div class="back">${!q.ok && typeof CONTRAST !== "undefined" && CONTRAST[(q.grp || []).join("|")] ? `<div class="small mm-box">${esc(CONTRAST[q.grp.join("|")])}</div>` : ""}${strokeBox(q.ch)}</div><button class="btn big wide" data-act="dnext">Next <span class="k">Enter</span></button>` : ""}`);
  } else {
    drillShell("kana", `<div class="front"><div class="jp huge2">${esc(q.it.w)}</div><div class="muted small">Katakana word: type it in romaji (long vowel ー = -)</div></div>
      ${q.done ? resultHTML(q.ok, esc(q.it.e), `<div class="jp">${esc(q.it.w)} ${sayBtn(q.it.w)}</div>`) : typedInput("romaji, Enter")}`);
    if (!q.done) wireTyped(v => { q.ok = IME.norm(v) === IME.norm(q.it.w); q.done = true; drillLog("kana", q.ok); speak(q.it.w); render(); });
  }
};
ACTS.kpick = d => { const q = DR; q.picked = d.o; q.ok = d.o === q.ans; q.done = true; drillLog("kana", q.ok, "kana:" + q.ch); speak(q.ch); render(); };
document.addEventListener("keydown", e => {
  if (!DR || DR.done || !location.hash.startsWith("#drills/") || e.target.matches("input,textarea") || !/^[1-4]$/.test(e.key)) return;
  if (DR.name === "kana" && DR.mode === "mc" && DR.opts[+e.key - 1]) ACTS.kpick({ o: DR.opts[+e.key - 1] });
});

// sound pairs: hear one word, pick which of the two
const SND = { f: "all", n: 0, ok: 0 };
const SND_TYPES = [["all", "All"], ["tsu", "Small っ"], ["long", "Long vowels"], ["n", "ん"], ["other", "Other"]];
// ---- Kanji builder: pick the parts that make a kanji ----
const KB_RECENT = [];
function kbPool() { return Object.keys(KANJI_MNEMO).filter(k => KANJI_BY_CHAR[k] && new Set((KANJI_MNEMO[k].p || []).map(x => x[0])).size >= 2); }
DRILL_VIEWS.build = () => {
  if (!DR || DR.name !== "build") {
    const pool = kbPool(), fresh = pool.filter(c => !KB_RECENT.includes(c)), k = rnd(fresh.length ? fresh : pool); KB_RECENT.push(k); if (KB_RECENT.length > 3) KB_RECENT.shift();
    const parts = [...new Set(KANJI_MNEMO[k].p.map(x => x[0]))], names = {};
    Object.values(KANJI_MNEMO).forEach(m => (m.p || []).forEach(([c, n]) => { names[c] = names[c] || n; }));
    const others = shuffle(Object.keys(names).filter(c => !parts.includes(c))).slice(0, 4);
    DR = { name: "build", k, parts, names, pool: shuffle([...parts, ...others]), sel: [] };
  }
  const q = DR, it = KANJI_BY_CHAR[q.k], m = KANJI_MNEMO[q.k];
  const chips = q.pool.map(c => `<button class="kb-chip ${q.sel.includes(c) ? "on" : ""} ${q.done ? (q.parts.includes(c) ? "ok" : q.sel.includes(c) ? "bad" : "") : ""}" data-act="kbtog" data-c="${esc(c)}" ${q.done ? "disabled" : ""}><span class="jp">${esc(c)}</span><span class="small">${esc(q.names[c] || "")}</span></button>`).join("");
  drillShell("build", `<div class="front"><div class="muted small">Which parts build the kanji meaning</div><div class="big-en"><b>${esc(it.m)}</b></div>${q.done ? `<div class="small muted"><span class="jp">${esc(it.on)}</span> · <span class="jp">${esc(it.kun)}</span></div>` : ""}
    <div class="kb-pool">${chips}</div>${q.done ? "" : `<button class="btn big wide" data-act="kbgo" ${q.sel.length ? "" : "disabled"}>Check (${q.parts.length} parts)</button>`}</div>
    ${q.done ? resultHTML(q.ok, `<span class="jp huge2" id="kbans">${esc(q.k)}</span> ${sayBtn(q.k)}`, `<div class="small">Parts: <span class="jp">${q.parts.map(esc).join(" + ")}</span></div><div class="mm-box"><div class="small">${esc(m.m)}</div>${m.r ? `<div class="small muted">Reading hook: ${esc(m.r)}</div>` : ""}</div>`) : ""}`);
};
ACTS.kbtog = d => { const q = DR; if (!q || q.done) return; const i = q.sel.indexOf(d.c); if (i >= 0) q.sel.splice(i, 1); else q.sel.push(d.c); render(); };
ACTS.kbgo = () => { const q = DR; if (!q || q.done || !q.sel.length) return; q.ok = q.sel.length === q.parts.length && q.parts.every(c => q.sel.includes(c)); q.done = true; drillLog("build", q.ok); render(); };
DRILL_VIEWS.sounds = () => {
  if (!DR || DR.name !== "sounds") {
    const pool = SOUND_PAIRS.filter(p => SND.f === "all" || p[0] === SND.f), p = rnd(pool.length ? pool : SOUND_PAIRS), side = Math.random() < 0.5 ? 0 : 1;
    DR = { name: "sounds", p, side, flip: Math.random() < 0.5, first: true };
  }
  const q = DR, type = q.p[0], words = [[q.p[1], q.p[3]], [q.p[2], q.p[4]]], ord = q.flip ? [1, 0] : [0, 1], heard = words[q.side];
  const chips = SND_TYPES.map(([k, l]) => `<button class="pill sm ${SND.f === k ? "on" : ""}" data-act="sndf" data-f="${k}">${l}</button>`).join("");
  const opts = ord.map((w, n) => { const [jp, en] = words[w]; let cls = ""; if (q.done) cls = w === q.side ? "ok" : w === q.picked ? "bad" : "";
    return `<button class="opt snd-opt ${cls}" data-act="sndpick" data-w="${w}" ${q.done ? "disabled" : ""}><span class="k">${n + 1}</span><span><span class="jp">${esc(jp)}</span><br><span class="small muted">${esc(en)}</span></span></button>`; }).join("");
  const fb = q.done ? `<div class="back"><div class="${q.ok ? "oktxt" : "badtxt"}"><b>${q.ok ? "✓ Correct" : "✗ Not quite"}.</b> You heard <span class="jp">${esc(heard[0])}</span> — ${esc(heard[1])}</div>
    <div>${words.map(([jp, en]) => `<div><span class="jp">${esc(jp)}</span> ${sayBtn(jp)} <span class="muted small">${esc(en)}</span></div>`).join("")}</div>
    <div class="small mm-box">${esc(SOUND_TIPS[type] || "")}</div></div><button class="btn big wide" data-act="dnext">Next <span class="k">Enter</span></button>` : "";
  drillShell("sounds", `<div class="pills">${chips}</div>${SND.n ? `<div class="small muted">${SND.ok} / ${SND.n} correct</div>` : ""}
    <div class="front"><div class="muted small">Listen, then tap the word you heard</div>${canSpeak() ? `<button class="btn big" data-act="sndplay">&#9654; Play</button>` : `<div class="note small">This drill needs a Japanese voice (Settings, Sound on).</div>`}<div class="opts">${opts}</div></div>${fb}`);
  if (q.first) { q.first = false; setTimeout(() => { if (DR === q) speak(heard[0]); }, 150); }
};
ACTS.sndf = d => { SND.f = d.f; SND.n = 0; SND.ok = 0; DR = null; render(); };
ACTS.sndplay = () => { if (DR && DR.name === "sounds") speak(DR.p[1 + DR.side]); };
ACTS.sndpick = d => { const q = DR; if (!q || q.done) return; q.picked = +d.w; q.ok = q.picked === q.side; q.done = true; SND.n++; if (q.ok) SND.ok++; drillLog("sounds", q.ok); render(); };
document.addEventListener("keydown", e => {
  if (!DR || DR.name !== "sounds" || DR.done || !location.hash.startsWith("#drills/") || e.target.matches("input,textarea") || !/^[12]$/.test(e.key)) return;
  ACTS.sndpick({ w: (DR.flip ? [1, 0] : [0, 1])[+e.key - 1] });
});

// writing practice
function writeQuestion(mode) {
  const known = t => ALL(t).filter(id => S.cards[id]).map(id => ITEMS[id]);
  if (mode === "kana") {
    let pool = known("kana").filter(i => i.ch.length === 1 && STROKES[i.ch]);
    if (pool.length < 5) pool = ORDER.kana[5].map(id => ITEMS[id]).filter(i => i.script === "h" && i.ch.length === 1);
    const it = rnd(pool);
    return { chars: [it.ch], prompt: `<div class="muted small">Write the ${it.script === "h" ? "hiragana" : "katakana"} for</div><div class="big-en"><b>${it.r}</b> ${sayBtn(it.ch)}</div>`, say: it.ch, answer: it.ch, info: mnemo(it.ch) };
  }
  if (mode === "kanji") {
    let pool = known("kanji").filter(i => STROKES[i.k]);
    if (pool.length < 5) pool = (ORDER.kanji[L() <= 4 ? 4 : 5]).map(id => ITEMS[id]).filter(i => STROKES[i.k]);
    const it = rnd(pool);
    return { chars: [it.k], prompt: writePrompt({ src: it.id }), say: (kanjiExample(it) || {}).r || it.k, answer: it.k, info: `${it.m} · ${it.on} · ${it.kun}` };
  }
  const ok = w => [...w].every(c => STROKES[c]);
  let pool = known("vocab").filter(i => ok(vMain(i)) && vMain(i).length <= 5);
  if (pool.length < 10) pool = ORDER.vocab[L() <= 4 ? 4 : 5].map(id => ITEMS[id]).filter(i => ok(vMain(i)) && vMain(i).length <= 5);
  const it = rnd(pool), word = vMain(it);
  return { chars: [...word], prompt: `<div class="muted small">Write the word</div><div class="big-en"><b>${esc(it.e)}</b></div><div class="jp">${esc(it.r)} ${sayBtn(it.r)}</div>`, say: it.r, answer: word, info: word !== it.r ? `${word} 【${it.r}】` : "" };
}
DRILL_VIEWS.write = mode => {
  mode = ["kana", "kanji", "words"].includes(mode) ? mode : ALL("kanji").filter(id => S.cards[id]).length >= 5 ? "kanji" : "kana";
  const guide = !!S.drills.writeGuide;
  if (!DR || DR.name !== "write" || DR.mode !== mode) DR = Object.assign({ name: "write", mode, k: 0, res: [] }, writeQuestion(mode));
  const q = DR;
  const tabs = `<div class="pills">${[["kana", "Kana"], ["kanji", "Kanji"], ["words", "Words"]].map(([m, l]) => `<a class="pill ${m === mode ? "on" : ""}" href="#drills/write/${m}">${l}</a>`).join("")}
    <label class="chk small"><input type="checkbox" id="wguide" ${guide ? "checked" : ""}> trace mode (show guide)</label></div>`;
  const progress = q.chars.length > 1 ? `<div class="wword jp">${q.chars.map((c, i) => `<span class="${i < q.k ? "wdone" : i === q.k && !q.done ? "wcur" : ""}">${i < q.k ? esc(c) : "＿"}</span>`).join("")}</div>` : "";
  const misses = q.res.reduce((a, r) => a + r.misses, 0), hinted = q.res.some(r => r.hinted);
  drillShell("write", `<div class="front">${q.prompt}${progress}</div>
    ${q.done ? resultHTML(q.ok, `<span class="jp">${esc(q.answer)}</span> ${sayBtn(q.say)}`, `<div class="wfinal">${q.chars.map(c => strokeSVG(c)).join("")}</div><div class="small muted">${misses ? `${misses} stroke miss${misses > 1 ? "es" : ""}${hinted ? ", hint used" : ""}` : "Every stroke correct ✓"}${q.info ? " · " + esc(q.info) : ""}</div>`)
      : `<div id="wpad" class="wphost"></div><div class="bar center"><button class="btn ghost sm" data-act="dwhint">Hint next stroke</button><button class="btn ghost sm" data-act="dwskip">Show answer</button></div>`}`, tabs);
  $("#wguide").addEventListener("change", e => { S.drills.writeGuide = e.target.checked; save(); DR = null; render(); });
  if (!q.done) DR.writer = new Writer($("#wpad"), q.chars[q.k], { guide, onDone: r => {
    q.res.push(r); q.k++;
    if (q.k >= q.chars.length) { q.done = true; q.ok = q.res.every(x => x.grade >= 2); drillLog("write", q.ok); speak(q.say); }
    setTimeout(() => { if (DR === q) render(); }, 450);
  } });
};
ACTS.dwhint = () => DR && DR.writer && DR.writer.hint();
ACTS.dwskip = () => { const q = DR; q.res.push({ grade: 1, misses: 0, hinted: true }); q.done = true; q.ok = false; drillLog("write", false); render(); };

// sentence reading
DRILL_VIEWS.sent = mode => {
  mode = mode === "listen" && canSpeak() ? "listen" : "read";
  const pool = sentencePool(mode === "listen"), furi = S.settings.furi;
  const tabs = `<div class="pills"><a class="pill ${mode === "read" ? "on" : ""}" href="#drills/sent/read">Read</a><a class="pill ${mode === "listen" ? "on" : ""}" href="#drills/sent/listen">${canSpeak() ? "Listen first" : "Listen (needs a Japanese voice)"}</a>
    <label class="chk small"><input type="checkbox" id="sfuri" ${furi ? "checked" : ""}> show all furigana</label></div>`;
  if (mode === "listen" && vocabKnownN() < 30) { DR = null; drillShell("sent", `<div class="note"><b>Sentence listening unlocks after your first 30 words</b> (you know ${vocabKnownN()}). Until then, train your ear with the <a href="#drills/listen/words">word listening ladder</a> and <a href="#drills/phrases/quiz">survival phrases</a>. Sentence <a href="#drills/sent/read">reading</a> is available as soon as you know the kana.</div>`, tabs); $("#sfuri").addEventListener("change", e => { S.settings.furi = e.target.checked; save(); render(); }); return; }
  if (pool.length < 15) { DR = null; drillShell("sent", lockedNote(mode === "listen" ? "Sentence listening" : "Sentence reading", pool.length, "sentences"), tabs); $("#sfuri").addEventListener("change", e => { S.settings.furi = e.target.checked; save(); render(); }); return; }
  if (!DR || DR.name !== "sent" || DR.mode !== mode) {
    const x = rnd(pool); DR = { name: "sent", mode, fu: x[0], en: x[1], shown: false };
    if (mode === "listen") { const t = plainJa(x[0]); setTimeout(() => speak(t), 300); }
  }
  const q = DR;
  const text = `<div class="sentence">${adaptRuby(q.fu)}</div>`;
  const front = mode === "listen" && !q.shown ? `<button class="btn big" data-say="${esc(plainJa(q.fu))}">&#9654; Play again</button><div class="muted small">What does it mean? Then reveal.</div>`
    : `${text}<div>${sayBtn(plainJa(q.fu))}</div>${furi ? "" : `<div class="muted small">Furigana shows over kanji you haven't learned. Tap a kanji you know to check it.</div>`}`;
  drillShell("sent", `<div class="small muted">${pool.length} sentences match what you know</div><div class="front">${front}</div>
    ${q.shown ? `<div class="back"><div class="big-en">${esc(q.en)}</div>${mode === "listen" ? text : `<div class="jp small muted">${esc(readingOf(q.fu))}</div>`}</div>
      <div class="grades three"><button class="g g1" data-act="sgrade" data-g="0"><span>Didn't get it</span></button><button class="g g2" data-act="sgrade" data-g="1"><span>Partly</span></button><button class="g g3" data-act="sgrade" data-g="2"><span>Understood</span></button></div>`
      : `<button class="btn big wide" data-act="sshow">Show meaning <span class="k">Space</span></button>`}`, tabs);
  $("#sfuri").addEventListener("change", e => { S.settings.furi = e.target.checked; save(); render(); });
};
ACTS.sshow = () => { DR.shown = true; render(); };
ACTS.sgrade = d => { drillLog("sent", +d.g >= 1); DR = null; render(); };
document.addEventListener("keydown", e => {
  if (!DR || DR.name !== "sent" || !location.hash.startsWith("#drills/") || e.target.matches("input,textarea")) return;
  if (!DR.shown && (e.key === " " || e.key === "Enter")) { e.preventDefault(); ACTS.sshow(); }
  else if (DR.shown && /^[1-3]$/.test(e.key)) ACTS.sgrade({ g: +e.key - 1 });
});

// ---- beginner drills ----
const learnedKana = () => ORDER.kana[5].map(id => ITEMS[id]).filter(i => S.cards[i.id] && S.cards[i.id].reps);
const MINPAIRS = [["おばさん", "おばあさん", "aunt", "grandmother"], ["おじさん", "おじいさん", "uncle", "grandfather"], ["きて", "きって", "come (て-form)", "stamp"],
  ["びょういん", "びよういん", "hospital", "beauty salon"], ["ここ", "こうこう", "here", "high school"], ["いえ", "いいえ", "house", "no"], ["ゆき", "ゆうき", "snow", "courage"],
  ["おと", "おっと", "sound", "husband"], ["さか", "さっか", "slope", "writer"], ["かた", "かった", "shoulder", "bought"], ["へや", "へいや", "room", "plain (land)"],
  ["しゅじん", "しじん", "husband", "poet"], ["きた", "きった", "came / north", "cut"], ["いた", "いった", "was there", "went / said"], ["とり", "とおり", "bird", "street"], ["え", "ええ", "picture", "yes"]];
const noVoice = () => `<div class="note">Listening drills need a Japanese text-to-speech voice. <a href="#settings">Settings</a> explains how to install one (free on Android and Windows).</div>`;
DRILL_VIEWS.listen = mode => {
  mode = ["sounds", "words", "pairs"].includes(mode) ? mode : "sounds";
  const tabs = `<div class="pills">${[["sounds", "1 · Kana sounds"], ["words", "2 · Words"], ["pairs", "3 · Similar sounds"]].map(([m, l]) => `<a class="pill ${m === mode ? "on" : ""}" href="#drills/listen/${m}">${l}</a>`).join("")}</div>`;
  if (!canSpeak()) { drillShell("listen", noVoice(), tabs); return; }
  if (!DR || DR.name !== "listen" || DR.mode !== mode) {
    let q = null;
    if (mode === "sounds") {
      const pool = learnedKana(); if (pool.length < 4) { drillShell("listen", lockedNote("Kana listening", pool.length, "kana"), tabs); return; }
      const t = rnd(pool), sim = i => (i.r[0] === t.r[0] ? 1 : 0) + (i.r.slice(-1) === t.r.slice(-1) ? 1 : 0) + Math.random();
      const others = pool.filter(i => i.script === t.script && i.ch !== t.ch).sort((a, b) => sim(b) - sim(a)).slice(0, 3);
      q = { say: t.ch, ans: t.ch, opts: shuffle([t.ch, ...others.map(i => i.ch)]), info: `${t.ch} = ${t.r}` };
    } else if (mode === "words") {
      const pool = readableWords(); if (pool.length < 4) { drillShell("listen", lockedNote("Word listening", pool.length, "words"), tabs); return; }
      const t = rnd(pool.slice(0, 120)), near = pool.filter(i => i.r !== t.r && Math.abs([...i.r].length - [...t.r].length) <= 1);
      q = { say: t.r, ans: t.r, opts: shuffle([t.r, ...pick(near.length >= 3 ? near : pool.filter(i => i.r !== t.r), 3).map(i => i.r)]), info: `${t.w !== t.r ? t.w + " · " : ""}${t.e}` };
    } else {
      const pool = MINPAIRS.filter(p => canHear(p[0]) && canHear(p[1]));
      if (!pool.length) { drillShell("listen", lockedNote("Similar-sounds listening", 0, "word pairs"), tabs); return; }
      const pr = rnd(pool), k = rint(0, 1);
      q = { say: pr[k], ans: pr[k], opts: [pr[0], pr[1]], info: `${pr[0]} = ${pr[2]} · ${pr[1]} = ${pr[3]}. Long vowels and small っ change the meaning.` };
    }
    DR = Object.assign({ name: "listen", mode }, q); setTimeout(() => speak(q.say), 300);
  }
  const q = DR;
  drillShell("listen", `<div class="front"><button class="btn big" data-say="${esc(q.say)}">&#9654; Play again</button><div class="muted small">Which one did you hear?</div>
    ${optsHTML(q.opts, q.ans, q.done ? q.picked : null, "lpick")}</div>${q.done ? resultHTML(q.ok, `<span class="jp">${esc(q.ans)}</span>`, `<div class="small muted">${esc(q.info)}</div>`) : ""}`, tabs);
};
ACTS.lpick = d => { const q = DR; if (q.done) return; q.picked = d.o; q.ok = d.o === q.ans; q.done = true; drillLog("listen", q.ok, "listen:" + q.mode); speak(q.say); render(); };

DRILL_VIEWS.kread = mode => {
  mode = mode === "speed" ? "speed" : "words";
  const tabs = `<div class="pills"><a class="pill ${mode === "words" ? "on" : ""}" href="#drills/kread/words">Read words</a><a class="pill ${mode === "speed" ? "on" : ""}" href="#drills/kread/speed">60-second kana sprint</a></div>`;
  if (mode === "words") {
    const pool = readableWords();
    if (pool.length < 4) { DR = null; drillShell("kread", lockedNote("Reading kana words", pool.length, "words"), tabs); return; }
    if (!DR || DR.name !== "kread" || DR.mode !== "words") DR = { name: "kread", mode: "words", it: rnd(pool.slice(0, 150)) };
    const q = DR, it = q.it;
    drillShell("kread", `<div class="small muted">${pool.length} real words use only the kana you know</div><div class="front"><div class="jp huge2">${esc(it.r)}</div><div class="muted small">Read it: type the romaji, Enter</div></div>
      ${q.done ? resultHTML(q.ok, `<span class="jp">${esc(it.r)}</span> ${sayBtn(it.r)}`, `<div class="big-en">${esc(it.e)}</div>${it.w !== it.r ? `<div class="small muted">Usually written <span class="jp">${esc(it.w)}</span></div>` : ""}${q.ok ? "" : `<div class="small">You typed: <span class="jp badtxt">${esc(q.typed)}</span></div>`}`) : typedInput("romaji, Enter")}`, tabs);
    if (!q.done) wireTyped(v => { q.typed = IME.norm(v); q.ok = q.typed === IME.norm(it.r); q.done = true; drillLog("kread", q.ok); speak(it.r); render(); });
    return;
  }
  let pool = learnedKana(); if (pool.length < 5) pool = ORDER.kana[5].slice(0, 10).map(id => ITEMS[id]);
  if (!DR || DR.name !== "kread" || DR.mode !== "speed") DR = { name: "kread", mode: "speed", state: "ready" };
  const q = DR, best = (S.drills.sprint || {}).best || 0;
  if (q.state === "ready") { drillShell("kread", `<div class="front"><div class="big-en">Read as many kana as you can in 60 seconds</div><p class="muted small">Type the romaji; it moves on as soon as you're right. Enter skips. Uses the ${pool.length} kana you've learned. Personal best: <b>${best}</b></p><button class="btn big" data-act="sprint">Start</button></div>`, tabs); return; }
  if (q.state === "done") { drillShell("kread", `<div class="front"><div class="ans ${q.n > (q.prevBest || 0) ? "ok" : ""}">${q.n} kana in 60 s${q.n > (q.prevBest || 0) ? " · new best!" : ""}</div><p class="muted small">${q.miss} skipped. Speed comes from reading every day; aim for 40+.</p>${q.missed.length ? `<p class="jp">Practise: ${q.missed.map(i => `${i.ch} (${i.r})`).join(" · ")}</p>` : ""}<button class="btn big" data-act="sprint">Again</button></div>`, tabs); return; }
  drillShell("kread", `<div class="front"><div class="prog"><div id="sbar" style="width:100%"></div></div><div id="sk" class="jp huge">${q.cur.ch}</div><div class="small muted"><span id="sn">${q.n}</span> correct</div>
    <input id="din" class="kin" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="romaji"><div id="sflash" class="small badtxt"></div></div>`, tabs);
  const inp = $("#din"); inp.focus();
  const nextK = () => { let n; do { n = rnd(pool); } while (pool.length > 1 && n === q.cur); q.cur = n; $("#sk").textContent = n.ch; inp.value = ""; };
  inp.addEventListener("input", () => { const v = inp.value.trim().toLowerCase(); if (q.cur.ans.includes(v)) { q.n++; $("#sn").textContent = q.n; $("#sflash").textContent = ""; nextK(); } });
  inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); q.miss++; if (!q.missed.includes(q.cur)) q.missed.push(q.cur); $("#sflash").textContent = `${q.cur.ch} = ${q.cur.r}`; nextK(); } });
  clearInterval(q.timer);
  q.timer = setInterval(() => {
    const left = q.end - Date.now(), bar = $("#sbar");
    if (bar) bar.style.width = Math.max(0, (100 * left) / 60000) + "%";
    if (left <= 0 || !location.hash.startsWith("#drills/kread/speed")) {
      clearInterval(q.timer); if (left > 0) { DR = null; return; }
      q.state = "done"; const sp = (S.drills.sprint = S.drills.sprint || { best: 0, runs: 0 }); q.prevBest = sp.best; sp.best = Math.max(sp.best, q.n); sp.runs++;
      drillLog("kread", q.n >= q.prevBest); render();
    }
  }, 250);
};
ACTS.sprint = () => { let pool = learnedKana(); if (pool.length < 5) pool = ORDER.kana[5].slice(0, 10).map(id => ITEMS[id]); DR = { name: "kread", mode: "speed", state: "run", n: 0, miss: 0, missed: [], cur: rnd(pool), end: Date.now() + 60000 }; render(); };

DRILL_VIEWS.phrases = mode => {
  mode = mode === "quiz" ? "quiz" : "list";
  const tabs = `<div class="pills"><a class="pill ${mode === "list" ? "on" : ""}" href="#drills/phrases/list">All phrases</a><a class="pill ${mode === "quiz" ? "on" : ""}" href="#drills/phrases/quiz">Quiz</a></div>`;
  if (mode === "list") {
    DR = null; const groups = [...new Set(PHRASES.map(p => p[2]))];
    drillShell("phrases", `<p class="muted small">Useful from day one. Listen, repeat out loud, and notice the kana you already know.</p>${groups.map(g => `<h3>${esc(g)}</h3><table class="vt">${PHRASES.filter(p => p[2] === g).map(p => `<tr><td class="jp">${esc(p[0])}</td><td>${sayBtn(p[0])}</td><td class="small">${esc(p[1])}</td></tr>`).join("")}</table>`).join("")}`, tabs);
    return;
  }
  if (!DR || DR.name !== "phrases") {
    const p = rnd(PHRASES), wrong = pick(PHRASES.filter(x => x[1] !== p[1]), 3).map(x => x[1]);
    DR = { name: "phrases", p, ans: p[1], opts: shuffle([p[1], ...wrong]) }; if (canSpeak()) setTimeout(() => speak(p[0]), 300);
  }
  const q = DR;
  drillShell("phrases", `<div class="front">${canSpeak() && !q.done ? `<button class="btn big" data-say="${esc(q.p[0])}">&#9654; Play again</button><div class="muted small">What does it mean? (text appears after you answer)</div>` : `<div class="jp huge2">${esc(q.p[0])}</div>`}
    ${optsHTML(q.opts, q.ans, q.done ? q.picked : null, "ppick")}</div>${q.done ? resultHTML(q.ok, `<span class="jp">${esc(q.p[0])}</span> ${sayBtn(q.p[0])}`, `<div class="small muted">${esc(q.p[2])}</div>`) : ""}`, tabs);
};
ACTS.ppick = d => { const q = DR; if (q.done) return; q.picked = d.o; q.ok = d.o === q.ans; q.done = true; drillLog("phrases", q.ok); render(); };
document.addEventListener("keydown", e => {
  if (!DR || DR.done || !location.hash.startsWith("#drills/") || e.target.matches("input,textarea") || !/^[1-4]$/.test(e.key)) return;
  const o = DR.opts && DR.opts[+e.key - 1]; if (!o) return;
  if (DR.name === "listen") ACTS.lpick({ o }); else if (DR.name === "phrases") ACTS.ppick({ o });
});

// ---- Say it: speaking practice ----
function sayPool() {
  const known = ALL("vocab").filter(id => S.cards[id] && S.cards[id].reps).map(id => ITEMS[id]).filter(i => !/[～〜]/.test(i.r));
  const mine = Object.values(S.custom).filter(c => S.cards[c.id]).map(c => ({ w: c.w, r: c.r || c.w, e: c.e, src: c.src }));
  const phrases = PHRASES.map(p => ({ w: p[0], r: p[0], e: p[1] }));
  return known.length >= 10 ? [...known, ...known, ...mine, ...phrases.slice(0, 10)] : [...phrases, ...readableWords(80), ...mine];
}
DRILL_VIEWS.say = () => {
  if (!DR || DR.name !== "say") { const it = rnd(sayPool()); DR = { name: "say", it, heard: null }; }
  const q = DR, it = q.it, main = it.lv ? vMain(it) : it.w, shown = `<div class="jp huge2">${esc(main)}</div>${main !== it.r ? `<div class="jp muted">${esc(it.r)}</div>` : ""}`;
  const how = SPEECH ? `Tap <b>🎙</b> and say it. The app checks what it heard.` : `This browser can't recognise speech, so record yourself: listen to the model, record, then compare.`;
  drillShell("say", `<p class="small muted">${how} Say it out loud even when it feels silly: speaking is what makes words come out in conversation.</p>
    <div class="front">${shown}<div class="big-en">${esc(it.e)}</div>
      <div class="bar center">${sayBtn(it.r)} ${SPEECH ? `<button class="btn big" data-act="saymic">🎙 Say it</button>` : `<button class="btn big" data-act="sayrec">● Record (3 s)</button>`}</div>
      <div id="sayout" class="small">${q.out || ""}</div></div>
    ${q.done ? `<button class="btn big wide" data-act="dnext">Next <span class="k">Enter</span></button>` : !SPEECH && q.clip ? `<div class="grades three"><button class="g g1" data-act="sayself" data-g="0"><span>Not yet</span></button><button class="g g3" data-act="sayself" data-g="1"><span>Sounded right</span></button></div>` : `<div class="bar center"><button class="btn ghost sm" data-act="dnext">Skip</button></div>`}`);
};
ACTS.saymic = (d, el) => {
  const q = DR; el.classList.add("on"); $("#sayout").textContent = "Listening…";
  listenOnce((alts, err) => {
    el.classList.remove("on"); if (DR !== q) return;
    if (!alts) { $("#sayout").textContent = MIC_ERR[err] || `Couldn't listen (${err}).`; return; }
    const m = SAY.match(alts, q.it.r, q.it.w); q.done = true; q.ok = m.ok;
    q.out = m.ok ? `<div class="ans ok">✓ Sounds right</div>` : `<div class="ans bad">✗ Not quite</div><div>Heard: <span class="jp badtxt">${esc(m.heard)}</span> <span class="muted">(${m.score}% match)</span></div><div class="muted">Listen to the model ${sayBtn(q.it.r)} and try again with the mic.</div>`;
    drillLog("say", m.ok, "say:"); render();
  });
};
ACTS.sayrec = async () => {
  const q = DR; speak(q.it.r); $("#sayout").textContent = "Listen… then speak when recording starts";
  await new Promise(r => setTimeout(r, 1400 + q.it.r.length * 180));
  try { $("#sayout").innerHTML = `<b class="badtxt">● Recording…</b>`; q.clip = await recordClip(3000); } catch (e) { $("#sayout").textContent = e.message || "Microphone blocked."; return; }
  q.out = `<div>Compare: ${sayBtn(q.it.r)} model · <button class="btn ghost sm" data-act="playclip">▶ you</button></div>`; render(); new Audio(q.clip).play();
};
ACTS.playclip = () => DR && DR.clip && new Audio(DR.clip).play();
ACTS.sayself = d => { DR.done = true; DR.ok = d.g === "1"; drillLog("say", DR.ok, "say:"); render(); };

// ---- My cards: your own words, and lines saved from Watch ----
const hashId = s => { let h = 5381; for (const c of String(s)) h = ((h << 5) + h + c.codePointAt(0)) >>> 0; return h.toString(36); };
function saveCustom(c) { S.custom[c.id] = c; addCustom(c); introduce(c.id); CUSTOM_BY_W = null; save(); }
function deleteCustom(id) { if (S.custom[id] && S.custom[id].clip) clipDel(id); delete S.custom[id]; delete S.cards[id]; delete ITEMS[id]; CUSTOM_BY_W = null; save(); }
VIEWS.mine = deckArg => {
  const all = Object.values(S.custom), decks = [...new Set(all.map(c => c.deck || "My cards"))].sort();
  const deck = deckArg ? decodeURIComponent(deckArg) : null, list = all.filter(c => !deck || (c.deck || "My cards") === deck).sort((a, b) => (b.added || "").localeCompare(a.added || ""));
  const st = id => { const c = S.cards[id]; return !c ? "" : c.ivl >= 21 ? "s-mature" : c.ivl >= 1 ? "s-known" : "s-learn"; };
  app().innerHTML = `<section class="card"><h2>My cards</h2>
    <p class="small muted">Words from class, a textbook or a show. They join your daily reviews like every other card. Lines you save in <a href="#watch">Watch</a> land here too.</p>
    <form id="mineForm" class="setform">
      <label>Japanese <input name="w" class="search jp" required placeholder="e.g. 大丈夫 or いただきます" autocomplete="off"></label>
      <label>Reading <span class="small muted">(kana or romaji, optional when it's all kana)</span><input name="r" class="search jp" placeholder="e.g. daijoubu" autocomplete="off"><span id="mprev" class="small jp muted"></span></label>
      <label>Meaning <input name="e" class="search" required placeholder="e.g. it's okay; all right" autocomplete="off"></label>
      <label>Deck <input name="deck" class="search" list="mdecks" value="${esc(deck && !deck.startsWith("Watch:") ? deck : "My cards")}" autocomplete="off"><datalist id="mdecks">${decks.map(d => `<option value="${esc(d)}">`).join("")}</datalist></label>
      <label>Note <span class="small muted">(optional: where you saw it, a mnemonic…)</span><input name="note" class="search" autocomplete="off"></label>
      <button class="btn">+ Add card</button></form></section>
  <section class="card"><h2>${deck ? esc(deck) : "All decks"} <span class="muted small">${list.length}</span></h2>
    <div class="pills"><a class="pill sm ${deck ? "" : "on"}" href="#mine">All</a>${decks.map(d => `<a class="pill sm ${d === deck ? "on" : ""}" href="#mine/${encodeURIComponent(d)}">${esc(d)} <span class="muted">${all.filter(c => (c.deck || "My cards") === d).length}</span></a>`).join("")}</div>
    ${list.length ? `<div class="bar"><button class="btn" data-act="reviewIds" data-ids="${esc(list.map(c => c.id).join(","))}">Review ${deck ? "this deck" : "all"} now</button></div>
      <table class="vt">${list.map(c => `<tr class="${st(c.id)}"><td class="jp">${c.fu ? customRuby(c) : esc(c.w)}${c.r && c.r !== c.w && !c.fu ? `<div class="small muted">${esc(c.r)}</div>` : ""}</td><td>${esc(c.e || "")}${c.src ? `<div class="small muted">${esc(c.src)}</div>` : ""}</td><td>${clipBtn(ITEMS[c.id])}${sayBtn(c.r || c.w)}<button class="btn ghost sm" data-act="mdel" data-id="${esc(c.id)}" aria-label="Delete">✕</button></td></tr>`).join("")}</table>`
      : `<p class="muted">No cards yet. Add one above, or tap ☆ on a line in Watch.</p>`}</section>`;
  const f = $("#mineForm");
  f.r.addEventListener("input", () => ($("#mprev").textContent = /[a-z]/i.test(f.r.value) ? IME.toKana(f.r.value) : ""));
  f.addEventListener("submit", e => {
    e.preventDefault(); const w = f.w.value.trim(), e_ = f.e.value.trim(); if (!w || !e_) return;
    let r = f.r.value.trim(); r = /[a-z]/i.test(r) ? IME.toKana(r) : r || (HAS_KANJI.test(w) ? "" : w);
    if (!r && !confirm("No reading given. Audio will read the kanji as the voice guesses. Add anyway?")) return;
    const id = "c:" + hashId(w + "|" + r);
    if (S.custom[id] && !confirm("You already have this card. Replace it?")) return;
    saveCustom({ id, w, r, e: e_, deck: f.deck.value.trim() || "My cards", note: f.note.value.trim(), added: today() }); render();
  });
};
ACTS.mdel = d => { const c = S.custom[d.id]; if (c && confirm(`Delete "${c.w}" and its review history?`)) { deleteCustom(d.id); render(); } };

// ---- Guide ----
const guideFor = lv => GUIDE.filter(g => g.lv === lv);
const nextLesson = () => { const lvs = L() === 5 ? [5] : [5, 4]; return GUIDE.find(g => lvs.includes(g.lv) && !S.guide[g.id]); };
VIEWS.guide = id => {
  const g = GUIDE.find(x => x.id === id);
  if (!g) {
    app().innerHTML = `<section class="card"><h2>Guide</h2><p class="muted small">Short lessons that explain how Japanese works. Read them in order alongside your daily reviews; each ends with a quick check. <a href="#story">Story lessons</a> teach through a short skit with audio.</p>
      ${[5, 4].map(l => `<h3>N${l}</h3><div class="tests">${guideFor(l).map(x => { const r = S.guide[x.id]; return `<a class="tbtn" href="#guide/${x.id}"><b>${esc(x.t)}</b>${r ? `<span class="small oktxt">done${x.check ? ` · ${r.best}/${x.check.length}` : ""}</span>` : `<span class="small">not read yet</span>`}</a>`; }).join("")}</div>`).join("")}</section>`;
    return;
  }
  const qs = (g.check || []).map((c, k) => { if (!GQ[g.id + k]) GQ[g.id + k] = shuffle(c.slice(1)); return { q: c[0], a: c[1], opts: GQ[g.id + k] }; });
  const picks = GP[g.id] || (GP[g.id] = {});
  const all = qs.length && qs.every((x, k) => picks[k] !== undefined), score = qs.filter((x, k) => picks[k] === x.a).length;
  const i = GUIDE.indexOf(g), nx = GUIDE[i + 1];
  app().innerHTML = `<section class="card guide"><div class="spread small muted"><a href="#guide">← Guide</a><span class="tag">N${g.lv}</span></div><h2>${esc(g.t)}</h2>${g.body}
    ${qs.length ? `<h3>Check</h3>${qs.map((x, k) => `<div class="rq"><div><b>Q${k + 1}.</b> ${esc(x.q)}</div>${optsHTML(x.opts, x.a, picks[k] ?? null, "gqpick").replace(/data-o=/g, `data-q="${k}" data-o=`)}</div>`).join("")}` : ""}
    ${!qs.length || all ? `<div class="bar">${qs.length ? `<span class="ans ${score === qs.length ? "ok" : "bad"}">${score}/${qs.length}</span>` : ""}${!qs.length && !S.guide[g.id] ? `<button class="btn" data-act="gdone" data-id="${g.id}">Mark as read</button>` : ""}${nx ? `<a class="btn ${qs.length && !all ? "ghost" : ""}" href="#guide/${nx.id}">Next: ${esc(nx.t)}</a>` : ""}</div>` : ""}</section>`;
};
const GQ = {}, GP = {};
ACTS.gqpick = (d, el) => {
  const id = location.hash.split("/")[1], g = GUIDE.find(x => x.id === id); if (!g) return;
  const picks = GP[id] || (GP[id] = {}); if (picks[+d.q] !== undefined) return; picks[+d.q] = d.o;
  if (g.check.every((c, k) => picks[k] !== undefined)) { const sc = g.check.filter((c, k) => picks[k] === c[1]).length; const r = (S.guide[id] = S.guide[id] || { best: 0 }); r.best = Math.max(r.best, sc); logDay().gl = 1; save(); }
  const y = window.scrollY; render(); window.scrollTo(0, y);
};
ACTS.gdone = d => { S.guide[d.id] = { best: 0 }; logDay().gl = 1; save(); render(); };


// ---- Story lessons ----
const FURI_BR = /\[([^\]|]+)((?:\|[^\]|]*)+)\]/g;
const ST = { furi: null, en: false, tok: 0, on: false };
const stFuri = () => (ST.furi === null ? !!S.settings.furi : ST.furi);
const stMark = s => String(s).replace(FURI_BR, m => (stFuri() ? ruby(m) : plainJa(m))); // [漢字|かんじ] inside a string (HTML allowed)
const stJa = s => (stFuri() ? ruby(s) : plainJa(s)); // plain text with markup
const stEs = s => (stFuri() ? ruby(s) : esc(plainJa(s))); // plain text with markup, escaped
const stTitle = s => String(s).replace(FURI_BR, m => ruby(m));
const stDone = id => S.guide["story:" + id];
function stSync(i) {
  $$(".st-line").forEach(el => el.classList.toggle("st-on", i !== undefined && +el.dataset.i === i));
  const a = $("#stPlay"), b = $("#stStop"); if (a) a.hidden = ST.on; if (b) b.hidden = !ST.on;
}
function stStop() { ST.tok++; ST.on = false; try { if ("speechSynthesis" in window) speechSynthesis.cancel(); } catch (e) {} stSync(); }
const stVoice = (g, k, slow) => { const v = (CAST[g.skit[k][0]] || {}).voice || {}; return { pitch: v.pitch, rate: (v.rate || 1) * (+S.settings.rate || 1) * (slow ? 0.7 : 1) }; };
VIEWS.story = id => {
  if (ST.on && ST.gid !== id) stStop();
  const g = STORY.find(x => x.id === id);
  if (!g) {
    const doneN = STORY.filter(x => stDone(x.id)).length;
    app().innerHTML = `<section class="card"><h2>Story lessons</h2><p class="muted small">One course, 12 scenes: follow Mia, an exchange student, from her first hello to her goodbye. Each lesson has a short skit with audio, a key phrase, grammar, a sound tip, a culture note and a quick check. Also see the <a href="#guide">Guide</a>. ${doneN}/${STORY.length} done.</p>
      <div class="mm-chips">${Object.values(CAST).map(c => `<span class="mm-chip"><span class="jp">${esc(c.name)}</span> ${esc(c.en)}</span>`).join("")}</div>
      <div class="tests">${STORY.map(x => { const r = stDone(x.id); return `<a class="tbtn" href="#story/${x.id}"><b class="jp">${stTitle(x.t)}</b><span>${esc(x.en)}: ${esc(x.goal)}</span>${r ? `<span class="small oktxt">done${x.check ? ` · ${r.best}/${x.check.length}` : ""}</span>` : `<span class="small">not read yet</span>`}</a>`; }).join("")}</div></section>`;
    return;
  }
  const qs = (g.check || []).map((c, k) => { if (!GQ["story:" + g.id + k]) GQ["story:" + g.id + k] = shuffle(c.slice(1)); return { q: c[0], a: c[1], opts: GQ["story:" + g.id + k] }; });
  const key = "story:" + g.id, picks = GP[key] || (GP[key] = {});
  const all = qs.length && qs.every((x, k) => picks[k] !== undefined), score = qs.filter((x, k) => picks[k] === x.a).length;
  const nx = STORY[STORY.indexOf(g) + 1], voice = canSpeak();
  app().innerHTML = `<section class="card guide story"><div class="spread small muted"><a href="#story">← Story lessons</a><span class="tag">N${g.lv}</span></div>
    <h2 class="jp">${stTitle(g.t)}</h2><p><b>Goal:</b> ${stEs(g.goal)}</p>
    <h3>Skit</h3>
    <div class="bar"><button class="btn ghost sm" data-act="stfuri">Furigana: ${stFuri() ? "on" : "off"}</button><button class="btn ghost sm" data-act="sten">${ST.en ? "Hide English" : "Show English"}</button>
      ${voice ? `<span id="stPlay" ${ST.on ? "hidden" : ""}><button class="btn sm" data-act="stplay">&#9654; Play all</button> <button class="btn ghost sm" data-act="stplay" data-slow="1">Play slowly</button></span><button id="stStop" class="btn sm" data-act="ststop" ${ST.on ? "" : "hidden"}>&#9632; Stop</button>` : ""}</div>
    <div class="st-skit">${g.skit.map(([w, jp, en], k) => `<div class="st-line" data-i="${k}"><div class="st-who small muted">${esc((CAST[w] || {}).name || w)}${(CAST[w] || {}).en ? ` · ${esc(CAST[w].en)}` : ""}</div>
      <div class="jp st-jp">${stJa(jp)} ${voice ? `<button class="say" data-act="stline" data-i="${k}" title="Listen" aria-label="Listen">&#9654;</button>` : ""}</div>${ST.en ? `<div class="small muted">${stEs(en)}</div>` : ""}</div>`).join("")}</div>
    <h3>Key phrase</h3><div class="st-key"><div class="jp big-en">${stJa(g.key[0])} ${voice ? `<button class="say" data-act="stsay" data-t="${esc(readingOf(g.key[0]))}" title="Listen" aria-label="Listen">&#9654;</button>` : ""}</div><div>${stEs(g.key[1])}</div><div class="small muted">${stEs(g.key[2])}</div></div>
    <h3>Grammar</h3>${stMark(g.grammar)}<h3>Sound tip</h3>${stMark(g.sound)}<h3>Culture</h3>${stMark(g.culture)}
    <h3>Words</h3><table class="vt">${g.words.map(([jp, en]) => `<tr><td class="jp">${stJa(jp)}</td><td>${stEs(en)}</td><td>${voice ? `<button class="say" data-act="stsay" data-t="${esc(readingOf(jp))}" title="Listen" aria-label="Listen">&#9654;</button>` : ""}</td></tr>`).join("")}</table>
    ${qs.length ? `<h3>Check</h3>${qs.map((x, k) => `<div class="rq"><div><b>Q${k + 1}.</b> <span class="jp">${stJa(x.q)}</span></div>${optsHTML(x.opts, x.a, picks[k] ?? null, "stpick", stJa).replace(/data-o=/g, `data-q="${k}" data-o=`)}</div>`).join("")}` : ""}
    <div class="bar">${all ? `<span class="ans ${score === qs.length ? "ok" : "bad"}">${score}/${qs.length}</span><button class="btn ghost" data-act="stretry">Try again</button>` : ""}${!qs.length && !stDone(g.id) ? `<button class="btn" data-act="stfin" data-id="${g.id}">Mark as read</button>` : ""}${nx ? `<a class="btn ${qs.length && !all ? "ghost" : ""}" href="#story/${nx.id}">Next lesson: ${stTitle(nx.t)}</a>` : ""}</div></section>`;
};
const stGet = () => STORY.find(x => x.id === location.hash.split("/")[1]);
const stRerender = () => { const y = window.scrollY; render(); window.scrollTo(0, y); };
ACTS.stfuri = () => { ST.furi = !stFuri(); stRerender(); };
ACTS.sten = () => { ST.en = !ST.en; stRerender(); };
ACTS.stsay = d => { speak(d.t); };
ACTS.stline = d => { const g = stGet(); if (!g) return; const k = +d.i; stStop(); const v = stVoice(g, k, false); speakAsync(readingOf(g.skit[k][1]), { rate: v.rate, pitch: v.pitch }).catch(() => {}); };
ACTS.ststop = () => stStop();
ACTS.stplay = async d => {
  const g = stGet(); if (!g || !canSpeak()) return; stStop(); const tok = ++ST.tok; ST.on = true; ST.gid = g.id; stSync();
  try {
    for (let k = 0; k < g.skit.length; k++) {
      if (tok !== ST.tok) return; stSync(k);
      const v = stVoice(g, k, !!d.slow); await speakAsync(readingOf(g.skit[k][1]), { rate: v.rate, pitch: v.pitch });
      if (tok !== ST.tok) return; await new Promise(r => setTimeout(r, 350));
    }
  } catch (e) { /* speech failed: just stop */ }
  if (tok === ST.tok) { ST.on = false; stSync(); }
};
ACTS.stpick = d => {
  const g = stGet(); if (!g) return; const key = "story:" + g.id, picks = GP[key] || (GP[key] = {}); if (picks[+d.q] !== undefined) return; picks[+d.q] = d.o;
  if (g.check.every((c, k) => picks[k] !== undefined)) { const sc = g.check.filter((c, k) => picks[k] === c[1]).length; const r = (S.guide[key] = S.guide[key] || { best: 0 }); r.best = Math.max(r.best, sc); logDay().gl = 1; save(); }
  stRerender();
};
ACTS.stretry = () => { const g = stGet(); if (!g) return; delete GP["story:" + g.id]; g.check.forEach((c, k) => delete GQ["story:" + g.id + k]); stRerender(); };
ACTS.stfin = d => { S.guide["story:" + d.id] = { best: 0 }; logDay().gl = 1; save(); render(); };

// ---- Tests ----
let TEST = null;
function distract(pool, correct, n, key) {
  const seen = new Set([key(correct)]); const out = [];
  for (const x of shuffle(pool)) { const k = key(x); if (!seen.has(k)) { seen.add(k); out.push(x); } if (out.length >= n) break; }
  return out;
}
function mcq(sec, prompt, correct, wrongs, src, say) { const opts = shuffle([correct, ...wrongs]); return { sec, prompt, opts, ans: opts.indexOf(correct), src, say }; }
const vocabAt = lv => ORDER.vocab[lv].map(id => ITEMS[id]);
function qReading(pool, lv) {
  const ks = pool.filter(vKanjiTestable); if (!ks.length) return null; const it = rnd(ks);
  const all = vocabAt(lv).filter(v => v.r !== it.r); const near = all.filter(v => Math.abs(v.r.length - it.r.length) <= 1);
  return mcq("文字・語彙", `<span class="muted small">How is the underlined word read?</span><div class="jp lg"><u>${esc(it.w)}</u></div>`, it.r, distract(near.length > 10 ? near : all, it, 3, v => v.r).map(v => v.r), it.id);
}
function qWriting(pool, lv) {
  const ks = pool.filter(vKanjiTestable); if (!ks.length) return null; const it = rnd(ks);
  const all = vocabAt(lv).filter(vKanjiTestable).filter(v => v.w !== it.w); const near = all.filter(v => v.w.length === it.w.length);
  return mcq("文字・語彙", `<span class="muted small">Which is the kanji for:</span><div class="jp lg">${esc(it.r)}</div>`, it.w, distract(near.length > 6 ? near : all, it, 3, v => v.w).map(v => v.w), it.id);
}
function qMeaning(pool, lv) { if (!pool.length) return null; const it = rnd(pool); return mcq("文字・語彙", `<span class="muted small">Meaning?</span><div class="jp lg">${esc(vMain(it))}</div>`, it.e, distract(vocabAt(lv || it.lv), it, 3, v => v.e).map(v => v.e), it.id); }
function qKanji(pool) { if (!pool.length) return null; const it = rnd(pool); return mcq("文字・語彙", `<span class="muted small">Meaning of this kanji?</span><div class="jp xl">${it.k}</div>`, it.m, distract(ORDER.kanji[it.lv].map(id => ITEMS[id]), it, 3, k => k.m).map(k => k.m), it.id); }
function qGrammar(pool) { if (!pool.length) return null; const it = rnd(pool); const q = it.q[0]; return mcq("文法", `<div class="jp cloze">${clozeHTML(q[0])}</div><div class="muted small">${esc(q[3] || "")}</div>`, q[1], q[2], it.id); }
function qOrder(lv) {
  const o = orderQuestion(lv);
  const sent = `${esc(o.s.toks.slice(0, o.start).join(" "))} ${o.blank.map((_, i) => (i === o.star ? '<span class="blank">★</span>' : "＿＿")).join(" ")} ${esc(o.s.toks.slice(o.start + 4).join(" "))}${o.s.end}`;
  return mcq("文法", `<span class="muted small">Which word goes in ★?</span><div class="jp cloze">${sent}</div>`, o.blank[o.star], o.blank.filter((_, i) => i !== o.star), null);
}
function qListenWord(pool, lv) { if (!pool.length) return null; const it = rnd(pool); return mcq("聴解", `<span class="muted small">Listen. What does it mean?</span>`, it.e, distract(vocabAt(lv || it.lv), it, 3, v => v.e).map(v => v.e), it.id, it.r); }
function qListenSent(pool) { if (!pool.length) return null; const it = rnd(pool); const ex = rnd(it.ex); const others = pool.flatMap(g => g.ex).filter(e => e[1] !== ex[1]); return mcq("聴解", `<span class="muted small">Listen to the sentence. Which translation matches?</span>`, ex[1], pick(others, 3).map(e => e[1]), it.id, ex[0]); }
function qListenNum() { const q = numQuestion("listen"); const wrong = new Set(); let g = 0; while (wrong.size < 3 && g++ < 80) { const w = numQuestion("listen"); if (w.k === q.k && w.show !== q.show) wrong.add(w.show); } return mcq("聴解", `<span class="muted small">Listen. Which ${q.hint} did you hear?</span>`, q.show, [...wrong], null, q.ans[0]); }
function readingQs(lv, max) {
  const out = [];
  for (const r of shuffle(READINGS.filter(r => r.lv === lv))) { for (const q of r.q) { if (out.length >= max) break; out.push(mcq("読解", `<div class="jp passage sm furi-tap">${ruby(r.text)}</div><div class="jp"><b>${esc(q[0])}</b></div>`, q[1], q.slice(2), null)); } if (out.length >= max) break; }
  return out;
}
function qKana() { const pool = ORDER.kana[5].map(id => ITEMS[id]); const it = rnd(pool); return mcq("Kana", `<div class="jp huge">${it.ch}</div>`, it.r, distract(pool, it, 3, i => i.r).map(i => i.r), it.id); }
function build(n, gen) { const out = [], seen = new Set(); let tries = 0; while (out.length < n && tries++ < n * 25) { const q = gen(); if (q && q.opts.length >= 2 && !seen.has(q.prompt + q.opts[q.ans])) { seen.add(q.prompt + q.opts[q.ans]); out.push(q); } } return out; }
ACTS.test = d => {
  const kind = d.kind, lv = +(d.lv || L()); let qs = [], mins = 0;
  const learned = t => ALL(t).filter(id => S.cards[id]).map(id => ITEMS[id]);
  const lV = learned("vocab"), lK = learned("kanji"), lG = learned("grammar");
  if (kind === "kana") qs = build(40, qKana);
  else if (kind === "quick") {
    if (lV.length + lK.length + lG.length < 5) { alert("Learn a few vocab / kanji / grammar items first (Today → Learn), or try the Kana test."); return; }
    const gens = [];
    if (lV.length) gens.push(() => qMeaning(lV), () => qReading(lV, rnd(lV).lv));
    if (lK.length) gens.push(() => qKanji(lK));
    if (lG.length) gens.push(() => qGrammar(lG));
    if (canSpeak() && lV.length) gens.push(() => qListenWord(lV));
    qs = build(15, () => rnd(gens)());
  } else {
    mins = LV[lv].mock;
    const V = vocabAt(lv), G = ORDER.grammar[lv].map(id => ITEMS[id]), K = ORDER.kanji[lv].map(id => ITEMS[id]);
    qs = [...build(8, () => qReading(V, lv)), ...build(5, () => qWriting(V, lv)), ...build(5, () => qMeaning(V, lv)), ...build(3, () => qKanji(K)),
      ...build(12, () => qGrammar(G)), ...(lv >= 4 ? build(3, () => qOrder(lv)) : []), ...readingQs(lv, 4)];
    if (canSpeak()) qs.push(...build(4, () => qListenWord(V, lv)), ...build(3, () => qListenSent(G)), ...(lv >= 4 ? build(3, qListenNum) : []));
  }
  TEST = { kind, lv, qs, i: 0, picks: [], start: Date.now(), mins, feedback: kind !== "full" };
  go("#exam");
};
let timerH = null;
VIEWS.exam = () => {
  clearInterval(timerH);
  if (!TEST) return go("#test");
  if (TEST.i >= TEST.qs.length) return finishTest();
  const q = TEST.qs[TEST.i], answered = TEST.picks[TEST.i] !== undefined;
  app().innerHTML = `<section class="card session">
    <div class="spread small muted"><span>${TEST.kind === "full" ? `N${TEST.lv} mock · ` : ""}${q.sec} · Q${TEST.i + 1}/${TEST.qs.length}</span><span id="timer"></span></div>
    <div class="prog"><div style="width:${pct(TEST.i, TEST.qs.length)}%"></div></div>
    <div class="front">${q.prompt}${q.say ? `<div><button class="btn" data-say="${esc(q.say)}">&#9654; Play</button></div>` : ""}</div>
    <div class="opts">${q.opts.map((o, k) => { let cls = ""; if (answered) cls = k === q.ans ? "ok" : k === TEST.picks[TEST.i] ? "bad" : "";
      return `<button class="opt ${IS_JP.test(o) ? "jp" : ""} ${cls}" data-act="tpick" data-k="${k}" ${answered ? "disabled" : ""}><span class="k">${k + 1}</span>${esc(o)}</button>`; }).join("")}</div>
    ${answered ? `<button class="btn big wide" data-act="tnext">Next <span class="k">Enter</span></button>` : ""}
    <div class="bar"><a class="small muted" href="#test" data-act="tquit">Quit test</a>${TEST.kind === "full" ? ` <a class="small muted" href="#" data-act="tfinish">Submit now</a>` : ""}</div></section>`;
  if (q.say && !answered) setTimeout(() => speak(q.say), 250);
  if (TEST.mins) {
    const tick = () => { const left = TEST.mins * 60 - (Date.now() - TEST.start) / 1000; const el = $("#timer");
      if (left <= 0) { clearInterval(timerH); finishTest(); return; } if (el) el.textContent = `${Math.floor(left / 60)}:${z2(Math.floor(left % 60))}`; };
    tick(); timerH = setInterval(tick, 1000);
  }
};
ACTS.tpick = d => { TEST.picks[TEST.i] = +d.k; if (TEST.feedback) render(); else { TEST.i++; render(); } };
ACTS.tnext = () => { TEST.i++; render(); };
ACTS.tquit = () => { clearInterval(timerH); TEST = null; go("#test"); };
ACTS.tfinish = () => finishTest();
document.addEventListener("keydown", e => {
  if (location.hash !== "#exam" || !TEST || e.target.matches("input,textarea")) return;
  if (/^[1-4]$/.test(e.key) && TEST.picks[TEST.i] === undefined && +e.key <= TEST.qs[TEST.i].opts.length) ACTS.tpick({ k: +e.key - 1 });
  else if (e.key === "Enter" && TEST.picks[TEST.i] !== undefined) ACTS.tnext();
});
function finishTest() {
  clearInterval(timerH);
  const secs = {}, wrong = [];
  TEST.qs.forEach((q, i) => { const s = (secs[q.sec] = secs[q.sec] || [0, 0]); s[1]++; if (TEST.picks[i] === q.ans) s[0]++; else wrong.push(i); });
  const ok = Object.values(secs).reduce((a, s) => a + s[0], 0);
  const rec = { id: Date.now(), date: today(), kind: TEST.kind, lv: TEST.lv, sections: secs, pct: pct(ok, TEST.qs.length), mins: Math.round((Date.now() - TEST.start) / 60000) };
  S.tests.push(rec); save();
  const T = TEST; TEST = null;
  const wrongSrc = [...new Set(wrong.map(i => T.qs[i].src).filter(Boolean))];
  app().innerHTML = `<section class="card"><h2>Result: ${rec.pct}%</h2>
    <table class="vt">${Object.entries(secs).map(([k, s]) => `<tr><td>${k}</td><td>${s[0]}/${s[1]}</td><td>${pct(s[0], s[1])}%</td><td>${bar(pct(s[0], s[1]))}</td></tr>`).join("")}</table>
    <p class="muted small">Target: 70%+ in every section. Real N${T.lv} pass line: ${esc(LV[T.lv].pass)}.</p>
    ${wrong.length ? `<h3>Review your mistakes (${wrong.length})</h3><ol class="wrong">${wrong.map(i => { const q = T.qs[i];
      return `<li><div>${q.prompt}${q.say ? ` <span class="jp">${esc(q.say)}</span> ${sayBtn(q.say)}` : ""}</div><div class="small">Your answer: <span class="badtxt">${esc(q.opts[T.picks[i]] ?? "(none)")}</span> · Correct: <span class="oktxt">${esc(q.opts[q.ans])}</span></div></li>`; }).join("")}</ol>
      ${wrongSrc.length ? `<button class="btn" data-act="requeue" data-ids="${esc(wrongSrc.join(","))}">Add these ${wrongSrc.length} items to today's reviews</button>` : ""}` : "<p>Perfect score!</p>"}
    <div class="bar"><a class="btn ghost" href="#test">Back to tests</a></div></section>`;
}
ACTS.requeue = (d, el) => { d.ids.split(",").forEach(id => { if (!ITEMS[id]) return; introduce(id); S.cards[id].due = today(); }); save(); el.textContent = "Added ✓"; el.disabled = true; $("#dueBadge").textContent = dueIds().length || ""; };
const bar = p => `<span class="mbar"><span style="width:${p}%" class="${p >= 70 ? "good" : p >= 50 ? "mid" : "low"}"></span></span>`;
// N5 exam parts (question counts from the current format, approximate: check jlpt.jp) and where to practise each in the app
const EXAM_N5 = [
  ["言語知識（文字・語彙）", 20, [["漢字読み", "Kanji reading: pick the reading of an underlined word", 7, "#test", "mock: reading questions"], ["表記", "Orthography: pick the kanji/katakana for a word in hiragana", 5, "#drills/write/words", "Writing → Words"],
    ["文脈規定", "Fill the blank with the right word", 6, "#today", "daily vocab reviews"], ["言い換え類義", "Pick the sentence that means the same", 3, "#drills/sent", "Sentence reading"]]],
  ["言語知識（文法）・読解", 40, [["文法形式の判断", "Grammar fill-in (particles, forms)", 9, "#browse/grammar/5", "grammar cards"], ["文の組み立て", "Sentence order: which word goes in ★", 4, "#drills/order", "Sentence order"],
    ["文章の文法", "Grammar in a short text", 4, "#drills/read", "Reading"], ["内容理解（短文）", "Short passages (~80 characters)", 2, "#drills/read", "Reading"], ["内容理解（中文）", "Mid-length passage (~250 characters)", 2, "#drills/read", "Reading"], ["情報検索", "Find information in a notice or timetable", 1, "#drills/num", "Numbers & time"]]],
  ["聴解", 30, [["課題理解", "Listen and decide what the person will do next", 7, "#drills/sent/listen", "Listening sentences"], ["ポイント理解", "Listen for one specific point (time, place, reason)", 6, "#drills/num/listen", "Numbers: listen"],
    ["発話表現", "Look at a picture: what do you say?", 5, "#drills/phrases", "Survival phrases"], ["即時応答", "Hear a short line, pick the right reply", 6, "#drills/phrases/quiz", "Phrases quiz"]]]];
// N4 parts (approximate counts from the current format; check jlpt.jp)
const EXAM_N4 = [
  ["言語知識（文字・語彙）", 25, [["漢字読み", "Kanji reading: pick the reading of an underlined word", 7, "#test", "N4 mock: reading questions"], ["表記", "Orthography: pick the kanji for a word in hiragana", 5, "#drills/write/words", "Writing → Words"],
    ["文脈規定", "Fill the blank with the right word", 8, "#today", "daily vocab reviews"], ["言い換え類義", "Pick the sentence that means the same", 4, "#drills/sent", "Sentence reading"], ["用法", "Pick the sentence that uses the word correctly", 4, "#browse/vocab/4", "N4 words with examples"]]],
  ["言語知識（文法）・読解", 55, [["文法形式の判断", "Grammar fill-in: conditionals, passive/causative, keigo, giving and receiving", 13, "#browse/grammar/4", "N4 grammar cards"], ["文の組み立て", "Sentence order: which word goes in ★", 4, "#drills/order", "Sentence order"],
    ["文章の文法", "Grammar in a short text", 4, "#drills/read", "Reading"], ["内容理解（短文）", "Short passages (~100–200 characters): notes, emails, notices", 3, "#drills/read", "Reading"], ["内容理解（中文）", "Mid-length passage (~450 characters)", 3, "#drills/read", "Reading"], ["情報検索", "Find information in a notice, schedule or price list", 2, "#drills/read", "Reading (notices)"]]],
  ["聴解", 35, [["課題理解", "Listen and decide what the person will do first", 8, "#drills/jlisten", "JLPT listening"], ["ポイント理解", "Listen for the reason, time or detail; plans often change mid-conversation", 7, "#drills/jlisten", "JLPT listening"],
    ["発話表現", "Look at a picture: what do you say? (requests, offers, keigo)", 5, "#drills/jlisten", "JLPT listening"], ["即時応答", "Hear a short line, pick the right reply (casual and keigo)", 8, "#drills/jlisten", "JLPT listening"]]]];
const EXAM_PARTS = { 5: EXAM_N5, 4: EXAM_N4 };
function examFormatHTML(lv) {
  const scoring = `<p class="small">Scores are scaled, not raw: <b>${esc(LV[lv].pass)}</b>. You need the total <i>and</i> every section minimum, so a strong section can't save a very weak one.</p>`;
  if (!EXAM_PARTS[lv]) return `<p class="small">${LV[lv].secs.map(x => `<b>${x[0]}</b> ${x[1]} min`).join(" · ")}</p>${scoring}<p class="small muted">Question types are similar to N4 with more of each, plus summary listening (概要理解). Practise with the free samples on jlpt.jp and the 公式問題集 workbook.</p>`;
  return EXAM_PARTS[lv].map(([sec, min, parts]) => `<h3>${sec} <span class="muted small">${min} min</span></h3><table class="vt exam">${parts.map(([jp, en, n, h, where]) => `<tr><td class="jp">${jp}</td><td class="small">${esc(en)}</td><td class="small muted">~${n}</td><td class="small"><a href="${h}">${esc(where)}</a></td></tr>`).join("")}</table>`).join("") + scoring +
    `<p class="small muted">Answers are multiple choice on a mark sheet. There's no penalty for guessing, so never leave a blank. Listening plays each clip once; take notes.</p>`;
}
const OFFICIAL = [["Vocabulary (文字・語彙)", F.V], ["Grammar (文法)", F.G], ["Reading (読解)", F.R], ["Listening (聴解) questions", F.L], ["Answer sheet (正答表)", F.ans], ["Problem booklet (N5-mondai; may overlap with the files above)", F.mondai]];
VIEWS.test = () => {
  const hist = S.tests.slice().reverse().slice(0, 25), lv = L();
  app().innerHTML = `<section class="card"><h2>Practice tests</h2>
    <div class="tests">
      ${lv === 5 ? `<button class="tbtn" data-act="test" data-kind="kana"><b>Kana test</b><span>40 random kana · untimed · weeks 1–2 checkpoint</span></button>` : ""}
      <button class="tbtn" data-act="test" data-kind="quick"><b>Quick test</b><span>15 questions from everything you've learned · instant feedback</span></button>
      ${LEVELS.map(l => `<button class="tbtn ${l === lv ? "cur" : ""}" data-act="test" data-kind="full" data-lv="${l}"><b>N${l} full mock${l === lv ? " (your level)" : ""}</b><span>~${l >= 4 ? 45 : 37}${canSpeak() ? "+" : ""} questions: vocab, kanji, grammar${l >= 4 ? ", sentence order" : ""}, reading${canSpeak() ? ", listening" : ""} · ${LV[l].mock} min · results at the end</span></button>`).join("")}
      <a class="tbtn" href="#drills/jlisten"><b>N${lv <= 4 ? 4 : 5} listening mock (聴解)</b><span>${lv <= 4 ? 28 : 24} questions in the four real formats: conversations, situations and quick replies · each clip plays once · scored out of 60</span></a>
    </div>${canSpeak() ? "" : `<p class="small muted">Listening sections need a Japanese voice (see Settings).</p>`}</section>
  <details class="card fold"><summary><h2>How the N${lv} exam works</h2></summary>${examFormatHTML(lv)}</details>
  <section class="card"><h2>Official JLPT N5 sample test</h2>
    <p class="muted small">Take it in N5 weeks 12, 22 and 29. Timing: vocab 20 min, grammar + reading 40 min, listening 30 min. For N4–N1, use the free official sample questions on jlpt.jp and the 公式問題集 workbooks, and log scores below.</p>
    <ul class="files">${OFFICIAL.map(o => `<li><a href="${href(o[1])}" target="_blank" rel="noopener">${esc(o[0])}</a></li>`).join("")}</ul>
    <div class="audios">${[1, 2, 3, 4].map(n => `<div><span class="small">Listening part ${n}</span><audio controls preload="none" src="${href(F.q(n))}"></audio></div>`).join("")}
      <div><span class="small">Sample audio (full)</span><audio controls preload="none" src="${href(F.sample)}"></audio></div></div>
    <form id="offForm" class="offform">
      <label>Level <select name="lv">${LEVELS.map(l => `<option value="${l}" ${l === lv ? "selected" : ""}>N${l}</option>`).join("")}</select></label>
      <label>Vocab / language knowledge <input name="v1" type="number" min="0" placeholder="right"> / <input name="v2" type="number" min="1" placeholder="total"></label>
      <label>Grammar + reading <input name="g1" type="number" min="0" placeholder="right"> / <input name="g2" type="number" min="1" placeholder="total"></label>
      <label>Listening <input name="l1" type="number" min="0" placeholder="right"> / <input name="l2" type="number" min="1" placeholder="total"></label>
      <button class="btn">Log official / workbook score</button></form></section>
  <section class="card"><h2>History</h2>${hist.length ? `<table class="vt"><tr><th>Date</th><th>Test</th><th>Score</th><th></th></tr>${hist.map(t => `<tr><td>${fmtDate(t.date)}</td><td>${t.kind}${t.lv ? ` N${t.lv}` : ""}</td><td>${t.pct}%</td><td>${bar(t.pct)}</td></tr>`).join("")}</table>` : `<p class="muted">No tests yet.</p>`}</section>`;
  $("#offForm").addEventListener("submit", e => {
    e.preventDefault(); const f = new FormData(e.target); const n = k => +f.get(k) || 0;
    const secs = {}; [["文字・語彙", "v"], ["文法・読解", "g"], ["聴解", "l"]].forEach(([s, k]) => { if (n(k + "2")) secs[s] = [Math.min(n(k + "1"), n(k + "2")), n(k + "2")]; });
    if (!Object.keys(secs).length) return alert("Enter at least one section.");
    const ok = Object.values(secs).reduce((a, s) => a + s[0], 0), tot = Object.values(secs).reduce((a, s) => a + s[1], 0);
    S.tests.push({ id: Date.now(), date: today(), kind: "official", lv: +f.get("lv"), sections: secs, pct: pct(ok, tot) }); save(); render();
  });
};

// ---- Plan + roadmap ----
function levelStats(l) {
  const ids = TYPES.flatMap(t => ORDER[t][l]); const intro = introducedIn(ids).length, mat = matureIn(ids).length;
  const mocks = S.tests.filter(t => (t.kind === "full" || t.kind === "official") && (t.lv || 5) === l);
  return { n: ids.length, intro, mat, best: mocks.length ? Math.max(...mocks.map(t => t.pct)) : null };
}
VIEWS.plan = () => {
  const cw = weekNo(), tw = totalWeeks(), lv = L();
  const road = LEVELS.map(l => { const s = levelStats(l); const cur = l === lv;
    const ready = s.n && s.intro / s.n >= 0.95 && s.mat / s.n >= 0.5 && (s.best || 0) >= 70;
    return `<div class="lvrow ${cur ? "cur" : ""}"><div class="lvname">N${l}</div><div class="lvbody">
      <div class="small">${ORDER.vocab[l].length} words · ${ORDER.kanji[l].length} kanji · ${ORDER.grammar[l].length} grammar · ~${LV[l].hours} h cumulative</div>
      <div class="mbar stack wide"><span class="good" style="width:${pct(s.mat, s.n)}%"></span><span class="mid" style="width:${pct(s.intro - s.mat, s.n)}%"></span></div>
      <div class="small muted">${pct(s.intro, s.n)}% started · ${pct(s.mat, s.n)}% mature · best mock ${s.best ?? "—"}%${ready ? ' · <span class="oktxt">foundation solid ✓</span>' : ""}</div>
      <details class="small"><summary>What N${l} means · exam format</summary><p>${esc(LV[l].can)}</p><p>Sections: ${LV[l].secs.map(x => `${x[0]} ${x[1]} min`).join(" · ")}<br>Pass: ${esc(LV[l].pass)}</p></details></div>
      <div>${cur ? '<span class="tag">current</span>' : `<button class="btn ghost sm" data-act="setLevel" data-lv="${l}">${l < lv ? "Start" : "Switch"}</button>`}</div></div>`; }).join("");
  const weeks = [], ph = phasesFor(lv);
  for (let w = 1; w <= tw; w++) {
    const start = addDays(S.settings.start, (w - 1) * 7), p = phaseOf(w);
    const tasks = weekTasks(w); const doneN = tasks.filter((t, i) => S.tasks[`n${lv}w${w}-${i}`] || (lv === 5 && S.tasks[`w${w}-${i}`])).length;
    weeks.push(`<details class="week ${w === cw ? "cur" : ""} ${w < cw ? "past" : ""}" ${w === cw ? "open" : ""}><summary><b>W${w}</b> <span class="muted small">${fmtDate(start)}</span> <span class="tag">${p.id}·${esc(p.name)}</span> <span class="sp"></span><span class="small muted">${doneN}/${tasks.length}</span></summary>${weekTasksHTML(w)}</details>`);
  }
  app().innerHTML = `<section class="card"><h2>Roadmap N5 → N1</h2>
    <p class="small muted">Every level's cards stay in your reviews, so earlier levels keep getting consolidated as you climb. Move up when a level shows <b>foundation solid</b> (95% started, 50% mature, a mock at 70%+). Hours are rough cumulative study estimates for learners without a kanji background.</p>${road}</section>
  <section class="card"><h2>N${lv} plan: ${tw} weeks</h2>
    <p class="muted small">Start ${fmtDate(S.settings.start)} · exam ${fmtDate(S.settings.exam)} (change in Settings). Every day: reviews, then new items, then a drill or weekly task.</p>
    <table class="vt phases">${ph.map(p => `<tr class="${phaseOf(cw).id === p.id ? "cur" : ""}"><td><b>${p.id}</b></td><td><b>${esc(p.name)}</b><br><span class="small muted">W${p.weeks[0]}–${p.weeks[1]}</span></td><td class="small">${esc(p.goal)}</td></tr>`).join("")}</table></section>
  <section class="card">${weeks.join("")}</section>`;
};
ACTS.setLevel = d => {
  const l = +d.lv; const start = nextMonday(today()); const exam = nextExam(start, l <= 2 ? 240 : 150);
  if (!confirm(`Switch your plan to N${l}?\nStart ${start}, target exam ${exam} (first Sunday of July/December; check the official date).\nAll learned cards stay in your reviews.`)) return;
  S.history.push({ date: today(), from: L(), to: l });
  Object.assign(S.settings, { level: l, start, exam }); save(); computeUnlocks(); go("#today");
};

// ---- Stats ----
// ---- Weekly summary: this week vs last week, and whether you're on pace for the exam ----
function weekAgg(endDay) {
  const a = { r: 0, ok: 0, n: 0, sec: 0, days: 0, dr: 0 };
  for (let k = 0; k < 7; k++) { const Lg = S.log[addDays(endDay, -k)]; if (!Lg) continue; a.r += Lg.r || 0; a.ok += Lg.ok || 0; a.n += Lg.n || 0; a.sec += Lg.sec || 0; a.dr += Lg.dr || 0; if (active(Lg)) a.days++; }
  return a;
}
function paceInfo() {
  const sched = TYPES.flatMap(t => curIds(t)).filter(id => UNLOCK[id] <= effDay()), started = sched.filter(id => S.cards[id]).length, behind = sched.length - started;
  const all = TYPES.flatMap(t => curIds(t)), done = all.filter(id => S.cards[id]).length;
  return { behind, done, total: all.length, ok: behind <= 10 };
}
function weeklySummaryHTML(compact) {
  const wk = weekAgg(today()), prev = weekAgg(addDays(today(), -7)), pace = paceInfo(), ws = weakSpots(1)[0];
  if (compact && (!wk.days || ![0, 1].includes(new Date().getDay()))) return ""; // on Today: only Sunday/Monday, as a weekly check-in
  const delta = (a, b, unit = "") => (b ? `<small class="${a >= b ? "okt" : "badt"}">${a >= b ? "▲" : "▼"} ${Math.abs(a - b)}${unit}</small>` : "");
  const acc = pct(wk.ok, wk.r), accP = pct(prev.ok, prev.r);
  const body = `<div class="stats4"><div><b>${wk.days}/7</b><span>days studied</span></div><div><b>${wk.r}</b><span>reviews ${delta(wk.r, prev.r)}</span></div><div><b>${wk.r ? acc + "%" : "—"}</b><span>accuracy ${prev.r && wk.r ? delta(acc, accP, "%") : ""}</span></div><div><b>${wk.n}</b><span>new items ${delta(wk.n, prev.n)}</span></div></div>
    <p class="small">${pace.ok ? `<span class="oktxt">✓ On pace</span> for ${fmtDate(S.settings.exam)}` : `<span class="badtxt">${pace.behind} items behind</span> the plan. One extra Learn batch a day catches up`} · N${L()} material started: ${pace.done}/${pace.total} · ${Math.round(wk.sec / 60)} min this week${ws ? ` · weakest: <a href="${ws.link}">${esc(ws.name)}</a> (${ws.acc}%)` : ""}</p>`;
  return compact ? `<section class="card"><h2>Your week</h2>${body}<a class="small" href="#stats">More in Stats →</a></section>` : `<section class="card"><h2>This week</h2>${body}</section>`;
}
VIEWS.stats = () => {
  const nCards = Object.keys(S.cards).length;
  if (!nCards) {
    app().innerHTML = `<section class="card empty"><div class="burst" aria-hidden="true">📈</div><h2>Your stats start after your first review</h2><p class="muted">Learn your first kana row on Today. From then on you'll see your streak, accuracy, weak spots and a weekly summary here.</p><a class="btn" href="#today">Go to Today</a></section>`;
    return;
  }
  const showAll = !!S.settings.statsAll, lv = L();
  const rows = LEVELS.map(l => [...TYPES, "write"].filter(t => ORDER[t][l].length).map(t => {
    const ids = ORDER[t][l], n = ids.length, i = introducedIn(ids).length, k = knownIn(ids).length, m = matureIn(ids).length;
    if (!showAll && l < lv && !i) return "";
    return `<tr><td>N${l}</td><td><span class="tag t-${t}">${TYPE_LABEL[t]}</span></td><td>${i}/${n}</td><td>${m}</td><td><span class="mbar stack"><span class="good" style="width:${pct(m, n)}%"></span><span class="mid" style="width:${pct(k - m, n)}%"></span><span class="low" style="width:${pct(i - k, n)}%"></span></span></td></tr>`;
  }).join("")).join("");
  const mine = Object.keys(S.custom).filter(id => S.cards[id]);
  const mineRow = mine.length ? (() => { const i = mine.length, k = knownIn(mine).length, m = matureIn(mine).length; return `<tr><td></td><td><span class="tag t-custom">Mine</span></td><td>${i}</td><td>${m}</td><td><span class="mbar stack"><span class="good" style="width:${pct(m, i)}%"></span><span class="mid" style="width:${pct(k - m, i)}%"></span><span class="low" style="width:${pct(i - k, i)}%"></span></span></td></tr>`; })() : "";
  const days = []; for (let k = 29; k >= 0; k--) days.push(addDays(today(), -k));
  const maxR = Math.max(10, ...days.map(d => (S.log[d] || {}).r || 0));
  const last30 = days.reduce((a, d) => { const Lg = S.log[d]; if (Lg) { a.r += Lg.r; a.ok += Lg.ok; a.sec += Lg.sec; } return a; }, { r: 0, ok: 0, sec: 0 });
  const leeches = Object.entries(S.cards).filter(([id, c]) => ITEMS[id] && c.lapses >= 4).map(([id]) => id);
  const fc = []; for (let k = 0; k < 30; k++) { const d = addDays(today(), k); fc.push([d, Object.entries(S.cards).filter(([id, c]) => ITEMS[id] && (k ? c.due === d : c.due <= d)).length]); }
  const maxF = Math.max(10, ...fc.map(x => x[1]));
  const Rs = Object.values(S.cards).map(retrievNow).filter(x => x !== null);
  const mocks = S.tests.filter(t => t.kind === "full" || t.kind === "official" || t.kind === "listening").slice(-10);
  const drills = Object.entries(S.drills).filter(([k]) => DRILLS[k]);
  const ws = weakSpots(6);
  app().innerHTML = `${weeklySummaryHTML(false)}
  ${forecastHTML(false)}
  <section class="card"><h2>Memory</h2><div class="stats3"><div><b>${nCards}</b><span>cards</span></div><div><b>${Rs.length ? Math.round((100 * Rs.reduce((a, b) => a + b, 0)) / Rs.length) + "%" : "—"}</b><span>${Rs.length ? "est. recall now (FSRS)" : "recall: after your first reviews"}</span></div><div><b>${streak()}</b><span>day streak</span></div></div></section>
  ${immersionHTML()}
  <section class="card"><h2>Weak spots</h2>${ws.length ? `<p class="small muted">From your last 20 answers in each skill. Under 75% shows up here and becomes your drill of the day.</p>${ws.map(x => `<div class="row"><span>${esc(x.name)}</span><span class="sp"></span>${bar(x.acc)} <span class="small">${x.acc}%</span><a class="btn ghost sm" href="${x.link}">Practise</a></div>`).join("")}` : `<p class="muted">None right now. Skills show up here once you get under 75% in one (after at least 5 tries).</p>`}</section>
  <section class="card"><h2>Progress by level</h2><table class="vt"><tr><th></th><th></th><th>Started</th><th>Mature</th><th></th></tr>${rows}${mineRow}</table>
    <div class="legend small"><span class="s-mature">mature</span><span class="s-known">known</span><span class="s-learn">learning</span></div>
    <a href="#" class="small" data-act="statsAll">${showAll ? "Show only my level and below" : "Show harder levels too"}</a></section>
  <section class="card"><h2>Last 30 days</h2>
    <div class="stats3"><div><b>${last30.r}</b><span>reviews</span></div><div><b>${last30.r ? pct(last30.ok, last30.r) + "%" : "—"}</b><span>accuracy</span></div><div><b>${Math.round(last30.sec / 60)}</b><span>minutes</span></div></div>
    ${last30.r ? `<div class="chart">${days.map(d => { const r = (S.log[d] || {}).r || 0; return `<div title="${d}: ${r}"><span style="height:${pct(r, maxR)}%"></span></div>`; }).join("")}</div><div class="small muted spread"><span>${fmtDate(days[0])}</span><span>today</span></div>` : `<p class="small muted">Your review chart appears after your first reviews.</p>`}</section>
  <section class="card"><h2>Coming up: next 30 days</h2>
    <div class="chart fc">${fc.map(([d, n]) => `<div title="${d}: ${n} due"><span style="height:${pct(n, maxF)}%"></span></div>`).join("")}</div>
    <div class="small muted spread"><span>today ${fc[0][1]}</span><span>tomorrow ${fc[1][1]} · this week ${fc.slice(1, 8).reduce((a, x) => a + x[1], 0)}</span></div></section>
  <section class="card"><h2>Drills</h2>${drills.length ? `<table class="vt">${drills.map(([k, s]) => `<tr><td>${DRILLS[k][0]}</td><td>${s.n}</td><td>${pct(s.ok, s.n)}%</td><td>${bar(pct(s.ok, s.n))}</td></tr>`).join("")}</table>` : `<p class="muted">No drills yet. Try the <a href="#drills">drill of the day</a>.</p>`}</section>
  <section class="card"><h2>Mock and official scores</h2>${mocks.length ? `<table class="vt">${mocks.map(t => `<tr><td>${fmtDate(t.date)}</td><td>${t.kind} N${t.lv || 5}</td><td class="small">${Object.entries(t.sections).map(([k, s]) => `${k} ${pct(s[0], s[1])}%`).join(" · ")}</td><td>${bar(t.pct)}</td></tr>`).join("")}</table>` : `<p class="muted">Take a full mock on the <a href="#test">Test tab</a>. Aim for 70%+ before the exam.</p>`}</section>
  <section class="card"><h2>Leeches (failed 4+ times)</h2>${leeches.length ? `<p class="jp">${leeches.map(id => esc(itemShort(ITEMS[id]))).join(" · ")}</p><button class="btn" data-act="reviewIds" data-ids="${esc(leeches.join(","))}">Drill leeches now</button><p class="small muted">Tip: write a mnemonic, look at the stroke order, or make your own sentence with it.</p>` : `<p class="muted">None. Good.</p>`}</section>`;
};
ACTS.statsAll = () => { S.settings.statsAll = !S.settings.statsAll; save(); render(); };

// ---- Settings ----
VIEWS.settings = () => {
  const s = S.settings;
  app().innerHTML = `<section class="card"><h2>Settings</h2>
    <form id="setForm" class="setform">
      <label>Current level <select name="level">${LEVELS.map(l => `<option value="${l}" ${l === s.level ? "selected" : ""}>N${l}</option>`).join("")}</select></label>
      <label>Plan start (Monday of week 1) <input type="date" name="start" value="${s.start}"></label>
      <label>Exam date <input type="date" name="exam" value="${s.exam}"></label>
      <label>Target recall (FSRS desired retention): <b id="retv">${Math.round(s.retention * 100)}%</b> <input type="range" name="retention" min="0.8" max="0.95" step="0.01" value="${s.retention}"><span class="small muted">Higher means more reviews but fewer forgotten cards. 90% is the usual sweet spot.</span></label>
      <label>Theme <select name="theme">${THEMES.map(t => `<option value="${t[0]}" ${t[0] === s.theme ? "selected" : ""}>${t[1]} ${t[2]}</option>`).join("")}</select></label>
      <div class="thms" role="group" aria-label="Theme">${THEMES.map(([id, seal, name, note, c]) => `<button type="button" class="thm ${id === s.theme ? "on" : ""}" data-thm="${id}" style="--b:${c[0]};--t:${c[1]};--a:${c[2]};--ai:${c[3]}"><span class="sw">${seal}</span><b>${name}</b><span>${note}</span></button>`).join("")}</div>
      <label>Japanese display font <select name="jpfont"><option value="mincho" ${s.jpfont !== "gothic" ? "selected" : ""}>明朝 Mincho: brush-like serif, as in printed books and the JLPT</option><option value="gothic" ${s.jpfont === "gothic" ? "selected" : ""}>ゴシック Gothic: plain sans</option></select></label>
      <label class="chk"><input type="checkbox" name="tts" ${s.tts ? "checked" : ""}> Japanese text-to-speech ${JA_VOICE ? `<span class="oktxt small">(voice: ${esc(JA_VOICE.name)})</span>` : `<span class="badtxt small">(no Japanese voice found)</span>`}</label>
      <label>Speech rate <input type="range" name="rate" min="0.6" max="1.2" step="0.05" value="${s.rate}"> <button type="button" class="btn ghost" data-say="にほんごを べんきょうしています。">Test</button></label>
      <label class="chk"><input type="checkbox" name="writing" ${s.writing !== false ? "checked" : ""}> Writing cards: handwrite every kana and kanji you learn, checked stroke by stroke (strongly recommended)</label>
      <label class="chk"><input type="checkbox" name="furi" ${s.furi ? "checked" : ""}> Always show furigana in example sentences (off = tap a word to see its reading)</label>
      <label class="chk"><input type="checkbox" name="production" ${s.production ? "checked" : ""}> Both directions: words you know well (7+ days) sometimes show English first, so you practise producing them too</label>
      <label class="chk"><input type="checkbox" name="fx" ${s.fx !== false ? "checked" : ""}> Sound and vibration on answers</label>
      <label>Daily listening and reading goal (minutes) <input type="number" name="imGoal" min="0" max="240" step="5" value="${imGoal()}" style="width:100px"></label>
      <label>Daily review limit <span class="small muted">(0 = no limit). Extra due cards wait for the next day, most overdue first. Useful after a break.</span><input type="number" name="cap" min="0" max="999" step="10" value="${+s.cap || 0}" style="width:100px"></label>
      <button class="btn">Save settings</button>
    </form>
    ${JA_VOICE ? "" : `<p class="small muted">To get audio, install a Japanese voice. Android: Settings → System → Languages → Text-to-speech → Google → install Japanese voice data. Windows: Settings → Time & Language → Speech → Add voices → Japanese. Linux: Chrome usually has no offline Japanese voice; use your phone for listening drills.</p>`}</section>
  <section class="card"><h2>Daily reminder</h2>
    <p class="small muted">Pick a time, then add the reminder to your phone's calendar: it repeats every day with an alert and works even when the app is closed.</p>
    <div class="bar"><label>Time <input type="time" id="remT" value="${esc(s.remind || "19:00")}"></label><button class="btn" data-act="remIcs">Add to calendar (.ics)</button>
      ${"Notification" in window ? `<button class="btn ghost" data-act="remNote">${Notification.permission === "granted" ? "✓ Notifications on" : "Also notify while the app is open"}</button>` : ""}</div></section>
  ${talkSettingsHTML()}
  <section class="card"><h2>Sync between devices</h2>
    ${syncCardHTML()}</section>
  <section class="card"><h2>Install on your phone</h2>
    <p class="small muted">${/^https?:/.test(location.protocol) ? `Use the browser menu → <b>Add to Home screen</b> / <b>Install app</b>. It opens full-screen and works offline.` : `You opened the app as a file, which browsers can't install. To get a home-screen app that works offline, serve this folder over HTTPS (for example GitHub Pages, or <code>npm run serve</code> for localhost), open it in Chrome and choose <b>Install app</b>. Or use the Android app.`}</p></section>
  <section class="card"><h2>Backup and manual sync</h2>
    <p class="small muted">Progress is stored in this browser only. Export a JSON file into the <code>n5-dojo/progress/</code> folder next to this file so git syncs it, then Import on the other device. Import <b>merges</b>: the newer review of each card wins.</p>
    <div class="bar"><button class="btn" data-act="export">Export progress file</button><button class="btn ghost" data-act="copy">Copy as text</button>
      <label class="btn ghost">Import file<input type="file" id="impFile" accept=".json,application/json" hidden></label></div>
    <textarea id="impText" placeholder="…or paste exported JSON here" rows="3"></textarea><button class="btn ghost" data-act="importText">Import pasted text</button>
    <p class="small muted">Last export: ${S.lastExport ? esc(S.lastExport.replace("T", " ").slice(0, 16)) : "never"}</p></section>
  <section class="card"><h2>About the data</h2><p class="small muted">Vocabulary: japanese/jlpt_vocab.csv (JLPT lists by level, after J. Waller / tanos.co.uk). Kanji N4–N1: KANJIDIC via davidluzgouveia/kanji-data (EDRDG licence, CC BY-SA 4.0). Stroke order: KanjiVG © Ulrich Apel (CC BY-SA 3.0). Pitch accent: Kanjium by mifunetoshiro (CC BY-SA 4.0). Scheduler: FSRS-6 default parameters (open-spaced-repetition). Watch dictionary (Android app): JMdict © Electronic Dictionary Research and Development Group (EDRDG licence, CC BY-SA 4.0), via scriptin/jmdict-simplified; word splitting by kuromoji.js (Apache-2.0) with the IPADIC dictionary (© NAIST, IPADIC licence). N5 kanji notes, grammar explanations, reading passages and drills were written for this app. JLPT publishes no official vocabulary or grammar lists, so level placement is approximate.</p></section>
  <section class="card"><h2>Danger zone</h2><button class="btn danger" data-act="reset">Reset all progress</button></section>`;
  const f = $("#setForm"); f.retention.addEventListener("input", () => ($("#retv").textContent = Math.round(f.retention.value * 100) + "%"));
  // Themes and font preview (and save) the moment you pick them
  const pickTheme = t => { S.settings.theme = t; f.theme.value = t; save(); applyTheme(); document.querySelectorAll(".thm").forEach(b => b.classList.toggle("on", b.dataset.thm === t)); };
  f.theme.addEventListener("change", () => pickTheme(f.theme.value));
  document.querySelectorAll(".thm").forEach(b => b.addEventListener("click", () => pickTheme(b.dataset.thm)));
  f.jpfont.addEventListener("change", () => { S.settings.jpfont = f.jpfont.value; save(); applyTheme(); });
  f.addEventListener("submit", e => {
    e.preventDefault(); const fd = new FormData(f);
    if (!fd.get("start") || !fd.get("exam")) return alert("Both dates are required.");
    Object.assign(S.settings, { level: +fd.get("level"), start: fd.get("start"), exam: fd.get("exam"), tts: !!fd.get("tts"), production: !!fd.get("production"), writing: !!fd.get("writing"), furi: !!fd.get("furi"), fx: !!fd.get("fx"), cap: Math.max(0, +fd.get("cap") || 0), imGoal: Math.max(0, +fd.get("imGoal") || 0), rate: +fd.get("rate"), retention: +fd.get("retention"), theme: fd.get("theme"), jpfont: fd.get("jpfont") });
    save(); computeUnlocks(); applyTheme(); backfillWriting(); alert("Saved."); render();
  });
  talkSettingsWire();
  $("#remT").addEventListener("change", e => { S.settings.remind = e.target.value; save(); scheduleReminder(); });
  const sf = $("#syncForm"); if (sf) sf.addEventListener("submit", async e => { e.preventDefault(); const t = sf.token.value.trim(); if (!t) return; setSync({ token: t, gist: sf.gist.value.trim() || undefined, auto: true }); await ACTS.syncNow(); });
  const sa = $("#syncAuto"); if (sa) sa.addEventListener("change", e => { setSync(Object.assign(syncCfg(), { auto: e.target.checked })); });
  $("#impFile").addEventListener("change", e => { const file = e.target.files[0]; if (!file) return; const r = new FileReader(); r.onload = () => doImport(r.result); r.readAsText(file); });
};
const exportJSON = () => { S.lastExport = new Date().toISOString(); save(); return JSON.stringify(S); };
ACTS.export = () => {
  if (window.AndroidApp) { AndroidApp.saveFile(`n5-dojo-progress-${today()}.json`, exportJSON()); return render(); } // WebView ignores downloads
  const blob = new Blob([exportJSON()], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `n5-dojo-progress-${today()}.json`;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); render();
};
ACTS.copy = async () => { const t = exportJSON(); try { await navigator.clipboard.writeText(t); alert("Copied. Paste it into a file in the n5-dojo/progress/ folder"); } catch { $("#impText").value = t; $("#impText").select(); alert("Clipboard is blocked. The text is in the box below, so copy it manually."); } };
ACTS.importText = () => doImport($("#impText").value);
function doImport(txt) {
  let b; try { b = JSON.parse(txt); } catch { return alert("That isn't valid JSON."); }
  if (!b || typeof b.cards !== "object") return alert("That doesn't look like an N5 Dojo progress file.");
  const take = !Object.keys(S.cards).length || confirm("Also use the settings (level, start/exam dates) from the imported file?");
  const snap = JSON.stringify(S), custom0 = new Set(Object.keys(S.custom)); let n;
  try { n = mergeState(b, take); }
  catch (err) { // atomic: put everything back as it was
    for (const id of Object.keys(S.custom)) if (!custom0.has(id)) delete ITEMS[id];
    const old = JSON.parse(snap); for (const k of Object.keys(S)) delete S[k]; Object.assign(S, old);
    for (const id of Object.keys(S.custom)) if (ITEMS[id]) ITEMS[id].ctx = S.custom[id].ctx;
    CUSTOM_BY_W = null; SURFACE = null; try { save(); } catch {} computeUnlocks(); applyTheme(); return alert("That file could not be imported (it is damaged). Nothing was changed.");
  }
  alert(`Imported. ${n} cards updated.`); render();
}
/** Merge another device's progress into this one: the newer review of each card wins; logs, tests, tasks, drills and your own cards are combined. */
function mergeState(b, takeSettings) {
  b = migrate(b); let n = 0;
  for (const [id, c] of Object.entries(b.custom || {})) {
    if (!c || typeof c !== "object") continue;
    if (c.ctx) c.ctx = MINE.union([], c.ctx);
    if (!S.custom[id]) { S.custom[id] = c; addCustom(c); }
    else if (c.ctx && c.ctx.length) { S.custom[id].ctx = MINE.union(S.custom[id].ctx, c.ctx); if (ITEMS[id]) ITEMS[id].ctx = S.custom[id].ctx; }
  }
  S.mined = S.mined || {};
  for (const [id, xs] of Object.entries(b.mined || {})) { const u = MINE.union(S.mined[id], xs); if (u.length) S.mined[id] = u; }
  for (const [id, c] of Object.entries(b.cards)) { const a = S.cards[id]; if (!a || (c.last || 0) > (a.last || 0)) { S.cards[id] = c; n++; } }
  for (const [d, Lg] of Object.entries(b.log || {})) { const a = S.log[d] || { r: 0, ok: 0, n: 0, sec: 0 }; S.log[d] = Object.assign({}, Lg, a, { r: Math.max(a.r, Lg.r || 0), ok: Math.max(a.ok, Lg.ok || 0), n: Math.max(a.n, Lg.n || 0), sec: Math.max(a.sec, Lg.sec || 0), dr: Math.max(a.dr || 0, Lg.dr || 0) }); }
  const ids = new Set(S.tests.map(t => t.id)); (b.tests || []).forEach(t => { if (!ids.has(t.id)) S.tests.push(t); }); S.tests.sort((x, y) => x.id - y.id);
  for (const [k, v] of Object.entries(b.tasks || {})) if (v) S.tasks[k] = true;
  for (const [k, v] of Object.entries(b.drills || {})) { if (k === "conjOpt") continue; const a = S.drills[k]; if (!a || (v.n || 0) > a.n) S.drills[k] = v; }
  for (const [k, v] of Object.entries(b.read || {})) { const a = S.read[k]; if (!a || v.best > a.best) S.read[k] = v; }
  for (const [k, v] of Object.entries(b.guide || {})) { const a = S.guide[k]; if (!a || (v.best || 0) > (a.best || 0)) S.guide[k] = v; }
  for (const [k, v] of Object.entries(b.weak || {})) if (!S.weak[k] || v.length > S.weak[k].length) S.weak[k] = v;
  for (const [k, v] of Object.entries(b.kw || {})) if (!(S.kw = S.kw || {})[k]) S.kw[k] = v;
  for (const [d, Lg] of Object.entries(b.log || {})) { const a = S.log[d]; if (Lg.fz) a.fz = 1; if (Lg.im) { a.im = a.im || {}; for (const [k, v] of Object.entries(Lg.im)) a.im[k] = Math.max(a.im[k] || 0, v); } }
  if (b.freeze && (!S.freeze || (b.freeze.at || 0) > (S.freeze.at || 0))) S.freeze = b.freeze;
  if (takeSettings) Object.assign(S.settings, b.settings || {});
  save(); computeUnlocks(); applyTheme(); return n;
}

// ---- One-tap sync through a private GitHub Gist (token stays in this browser, never in the progress file) ----
const SYNC_KEY = "n5dojo.sync", GIST_FILE = "n5-dojo-progress.json";
const syncCfg = () => { try { return JSON.parse(localStorage.getItem(SYNC_KEY)) || {}; } catch { return {}; } };
const setSync = c => localStorage.setItem(SYNC_KEY, JSON.stringify(c));
function syncCardHTML() {
  const c = syncCfg();
  if (!c.token) return `<p class="small muted">Keep phone and laptop in step with one tap. Progress goes to a <b>secret GitHub Gist</b> in your account. You need a GitHub token with only the <b>gist</b> permission: github.com → Settings → Developer settings → Personal access tokens → Fine-grained → Account permissions → Gists: read and write.</p>
    <form id="syncForm" class="setform"><label>GitHub token <input name="token" type="password" autocomplete="off" placeholder="github_pat_…"></label>
    <label>Gist ID <span class="small muted">(leave empty on the first device; on the others paste the ID shown after the first sync)</span><input name="gist" autocomplete="off"></label><button class="btn">Connect and sync</button></form>
    <p class="small muted">The token is stored only in this browser and isn't included in exports.</p>`;
  return `<p class="small">Connected${c.gist ? ` · Gist ID <code>${esc(c.gist)}</code>` : ""}${c.last ? ` · last sync ${esc(c.last.replace("T", " ").slice(0, 16))}` : ""}</p>
    <div class="bar"><button class="btn" data-act="syncNow">Sync now</button><label class="chk small"><input type="checkbox" id="syncAuto" ${c.auto ? "checked" : ""}> sync when the app opens and after each session</label><button class="btn ghost sm" data-act="syncOff">Disconnect</button></div><p id="syncMsg" class="small muted"></p>`;
}
let SYNCING = null;
async function gistSync() {
  const c = syncCfg(); if (!c.token) throw new Error("Not connected.");
  const H = { Authorization: `Bearer ${c.token}`, Accept: "application/vnd.github+json" }, api = "https://api.github.com/gists";
  let n = 0;
  if (c.gist) {
    const r = await fetch(`${api}/${c.gist}`, { headers: H }); if (!r.ok) throw new Error(r.status === 404 ? "Gist not found: check the ID." : r.status === 401 ? "Token rejected: check it has gist access." : `GitHub error ${r.status}`);
    const f = (await r.json()).files[GIST_FILE];
    if (f) { const txt = f.truncated ? await (await fetch(f.raw_url)).text() : f.content; const remote = JSON.parse(txt); if (remote && remote.cards) n = mergeState(remote, false); }
  }
  const body = JSON.stringify({ description: "N5 Dojo progress (synced by the app)", files: { [GIST_FILE]: { content: JSON.stringify(S) } }, ...(c.gist ? {} : { public: false }) });
  const r = await fetch(c.gist ? `${api}/${c.gist}` : api, { method: c.gist ? "PATCH" : "POST", headers: Object.assign({ "Content-Type": "application/json" }, H), body });
  if (!r.ok) throw new Error(r.status === 401 ? "Token rejected: check it has gist access." : `GitHub error ${r.status}`);
  const g = await r.json(); setSync(Object.assign(syncCfg(), { gist: g.id, last: new Date().toISOString() })); S.lastExport = new Date().toISOString(); save();
  return n;
}
function autoSync() {
  const c = syncCfg(); if (!c.token || !c.auto || SYNCING || !navigator.onLine) return;
  SYNCING = gistSync().then(n => { if (n && !/^#(session|exam|watch|lesson)/.test(location.hash)) render(); }, e => console.warn("sync failed", e.message)).finally(() => (SYNCING = null));
}
ACTS.syncNow = async () => {
  const m = () => $("#syncMsg"); if (m()) m().textContent = "Syncing…";
  try { const n = await gistSync(); if (location.hash === "#settings") render(); setTimeout(() => { if (m()) m().textContent = `Synced ✓ ${n ? `(${n} cards updated from the other device)` : ""}`; }, 0); }
  catch (e) { if (location.hash === "#settings") render(); setTimeout(() => { if (m()) m().textContent = "Sync failed: " + e.message; }, 0); }
};
ACTS.syncOff = () => { if (confirm("Disconnect sync on this device? Your Gist stays on GitHub.")) { localStorage.removeItem(SYNC_KEY); render(); } };

// ---- Reminders: a repeating calendar event (works when the app is closed) + a notification while it's open ----
ACTS.remIcs = () => {
  const t = ($("#remT") || {}).value || S.settings.remind || "19:00"; S.settings.remind = t; save();
  const [h, m] = t.split(":"), d = addDays(today(), 1).replace(/-/g, ""), stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//N5 Dojo//Reminder//EN", "BEGIN:VEVENT", "UID:n5dojo-daily-reminder", `DTSTAMP:${stamp}`, `DTSTART:${d}T${h}${m}00`, "DURATION:PT30M", "RRULE:FREQ=DAILY",
    "SUMMARY:日本語: N5 Dojo", "DESCRIPTION:Reviews first\, then one new batch and the drill of the day. Even 5 minutes keeps the streak.", "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:PT0M", "DESCRIPTION:Time for Japanese", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  saveText("n5-dojo-reminder.ics", ics, "text/calendar");
};
ACTS.remNote = async () => { if (Notification.permission !== "granted") await Notification.requestPermission(); scheduleReminder(); render(); };
let remTimer = null;
function scheduleReminder() {
  clearTimeout(remTimer); if (!("Notification" in window) || Notification.permission !== "granted" || !S.settings.remind) return;
  const [h, m] = S.settings.remind.split(":").map(Number), at = new Date(); at.setHours(h, m, 0, 0); const ms = at - Date.now();
  if (ms < 0 || ms > 864e5) return;
  remTimer = setTimeout(() => {
    if (active(S.log[today()])) return; const due = dueIds().length, body = due ? `${due} cards are waiting. Even 5 minutes keeps your streak.` : "Learn something new and keep your streak going.";
    if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.ready.then(r => r.showNotification("日本語の時間です", { body, tag: "n5dojo" }));
    else new Notification("日本語の時間です", { body, tag: "n5dojo" });
  }, ms);
}
ACTS.reset = () => { if (prompt('Type "reset" to delete all progress in this browser.') === "reset") { localStorage.removeItem(KEY); S = DEFAULTS(); save(); computeUnlocks(); go("#today"); } };

// ---- Watch: learn from an episode (video + Japanese subtitles, optional English) ----
const PARTICLES = { は: ["wa", "topic marker: as for …"], が: ["ga", "subject marker"], を: ["o", "object marker"], に: ["ni", "to / at / in (place, time, target)"], で: ["de", "at / in / by means of"], へ: ["e", "toward"],
  と: ["to", "and / with / (quote) that"], も: ["mo", "also / too"], の: ["no", "'s (possessive) / explains (casual question)"], や: ["ya", "and (among others)"], か: ["ka", "question marker / or"], ね: ["ne", "isn't it? (asks for agreement)"],
  よ: ["yo", "I tell you (new information, emphasis)"], な: ["na", "emphasis (casual) / don't …"], ぜ: ["ze", "emphasis (rough, masculine)"], ぞ: ["zo", "emphasis (strong, masculine)"], わ: ["wa", "soft emphasis"], さ: ["sa", "filler / emphasis (casual)"],
  から: ["kara", "from / because"], まで: ["made", "until / up to"], より: ["yori", "than / from"], って: ["tte", "quote (\"…\" he said) / as for (casual)"], けど: ["kedo", "but / although"], のに: ["noni", "even though"], じゃ: ["ja", "casual では: じゃない = is not"],
  です: ["desu", "is / am (polite)"], でした: ["deshita", "was (polite)"], ます: ["masu", "polite verb ending"], ました: ["mashita", "polite past ending"], だ: ["da", "is (casual)"], だった: ["datta", "was (casual)"] };
let SURFACE = null; // surface form → vocab item, easiest and most frequent first
const wLook = s => {
  if (!SURFACE) { SURFACE = {}; ALL("vocab").forEach(id => { const i = ITEMS[id]; for (const f of [i.w, i.r]) { const k = f.replace(/[～〜]/g, ""); if (k && !SURFACE[k] && (f === i.w || [...k].length > 1)) SURFACE[k] = i; } }); }
  return PARTICLES[s] ? { p: s } : SURFACE[s];
};
const wVocab = w => { if (/助/.test(w.pos)) return null; for (const f of [...w.bases, w.t]) { const it = wLook(f); if (it && it.id) return it; } return null; };
const POS_CLS = { 名詞: "n", 代名詞: "n", 接頭詞: "n", 動詞: "v", 形容詞: "a", 連体詞: "a", 副詞: "d", 接続詞: "d", 助詞: "p", 助動詞: "p", 感動詞: "i", フィラー: "i" };
const POS_EN = { 名詞: "noun", 動詞: "verb", 形容詞: "i-adjective", 連体詞: "pre-noun adjective", 副詞: "adverb", 接続詞: "conjunction", 助詞: "particle", 助動詞: "auxiliary (ending)", 感動詞: "interjection", フィラー: "filler", 接頭詞: "prefix" };

// Full dictionary ships in the Android app's assets: kuromoji word splitter + trimmed JMdict (n5-dojo/dict_build.py).
// Without it (plain browser file) Watch falls back to the JLPT word list.
let NLP = null;
const loadNLP = () => NLP || (NLP = new Promise(res => {
  if (!window.AndroidApp && location.protocol === "file:") return res(null); // a plain file never has the dictionary next to it: don't request it
  const s = document.createElement("script"); s.src = "kuromoji.js"; s.onerror = () => res(null);
  s.onload = () => kuromoji.builder({ dicPath: "dict/" }).build((e, tok) => {
    if (e) return res(null);
    fetch("jmdict.json").then(r => r.json()).then(jm => {
      const idx = new Map(); jm.words.forEach((w, i) => { for (const f of [...w[0], ...w[1]]) { const a = idx.get(f); if (!a) idx.set(f, [i]); else if (a[a.length - 1] !== i) a.push(i); } });
      res({ tok, jm, idx });
    }, () => res(null));
  });
  document.head.appendChild(s);
}));

const WDEF = { rom: true, furi: true, en: "show", auto: false, rate: 1, mode: "video", kw: true, one: false, blind: false, loop: false, clip: true };
const WO = () => { const w = (S.settings.watch = S.settings.watch || {}); for (const k in WDEF) if (!(k in w)) w[k] = WDEF[k]; return w; }; // same object every call
// One session per mode (an episode, a song); each remembers its subtitles/lyrics, so reopening the app only needs the media again.
const wLoad = key => Object.assign({ url: "", name: "", sub: "", jp: [], en: [], off: 0 }, (() => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } })(), { key, cur: -1, held: -1, words: [] });
const WM = { video: wLoad("n5dojo.watch"), music: wLoad("n5dojo.listen") };
let W = WM[WO().mode] || WM.video, WNLP = null;
// Android's photo picker renames videos to digits ("1000000028.mp4"): then the subtitle file's name is the better title
const wFile = () => { const n = W.name || "", base = n.replace(/\.[^.]+$/, ""); return /^\d{8,}$/.test(base) && W.sub ? W.sub : n || W.sub || ""; };
let wUserAt = 0; // last time the learner scrolled or typed: playback never moves the page right after that
const wPhone = () => matchMedia("(max-width:640px)").matches;
const wSave = () => { try { localStorage.setItem(W.key, JSON.stringify({ sub: W.sub, jp: W.jp, en: W.en, off: W.off })); } catch { /* quota: subtitles just won't be remembered */ } };
const wMusic = () => W === WM.music;
const wTimed = (c = W.jp) => c.length > 0 && c.every(x => x.s != null); // plain lyrics have no timings until tapped along
const wNextSync = () => W.jp.findIndex(x => x.s == null);
function saveText(name, text, type = "text/plain") {
  if (window.AndroidApp) return AndroidApp.saveFile(name, text); // WebView ignores downloads
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

function wWords(text) {
  if (WNLP) return SUBS.group(WNLP.tok.tokenize(text));
  return SUBS.segment(text, wLook).map(x => { // fallback: greedy match against the JLPT list
    const p = x.it && x.it.p, r = x.it ? (p ? x.t : x.it.r.replace(/[～〜]/g, "")) : HAS_KANJI.test(x.t) ? "" : x.t;
    return { t: x.t, r, rom: p ? PARTICLES[p][0] : r && IME.toRomaji(r), pos: p ? "助詞" : x.it ? "名詞" : x.jp ? "?" : "記号", bases: x.it && !p ? [x.it.w] : [], notes: [] };
  });
}
/** Ruby over the kanji part only: 行こう/いこう → 行(い)こう, お腹/おなか → お腹(なか). */
function furiHTML(t, r) {
  if (!HAS_KANJI.test(t) || !r || r === t) return esc(t);
  const T = [...t], R = [...r], same = (a, b) => !HAS_KANJI.test(a) && IME.kata2hira(a) === b; let a = 0, b = 0;
  while (a < T.length - 1 && a < R.length - 1 && same(T[a], R[a])) a++;
  while (b < T.length - a - 1 && b < R.length - a - 1 && same(T[T.length - 1 - b], R[R.length - 1 - b])) b++;
  return `${esc(T.slice(0, a).join(""))}<ruby>${esc(T.slice(a, T.length - b).join(""))}<rt>${esc(R.slice(a, R.length - b).join(""))}</rt></ruby>${esc(T.slice(T.length - b).join(""))}`;
}
// ---- Word knowledge: every word in a show, song or text is known, learning or new, from your cards plus words you mark ----
// S.kw[key] = 1 (I know this) or 2 (ignore: a name, a sound effect). key = dictionary form.
const kwKey = w => (w.bases && w.bases[0] && w.bases[0] !== "*" ? w.bases[0] : w.t);
let CUSTOM_BY_W = null;
const customFor = k => { if (!CUSTOM_BY_W) { CUSTOM_BY_W = {}; Object.values(S.custom).forEach(c => { if (!c.fu) CUSTOM_BY_W[c.w] = c; }); } return CUSTOM_BY_W[k]; };
function kwStatus(w) {
  if (!w || w.pos === "記号" || !IS_JP.test(w.t)) return null;
  if (/助/.test(w.pos) || ["感動詞", "フィラー", "接頭詞"].includes(w.pos)) return null; // particles, endings, interjections aren't vocabulary
  const h = w.toks && w.toks[0]; if (h && (h.pos_detail_1 === "固有名詞" || h.pos_detail_1 === "数" || h.pos_detail_1 === "非自立" || h.pos_detail_1 === "接尾")) return null; // names, numbers, helper words
  if (w.pos === "?" && !HAS_KANJI.test(w.t)) return null; // without the dictionary, unmatched kana runs are usually endings
  const k = kwKey(w), m = (S.kw || {})[k]; if (m === 2) return null; if (m === 1) return "known";
  const v = wVocab(w), c = v ? S.cards[v.id] : customFor(k) && S.cards[customFor(k).id];
  if (c) return c.reps && c.ivl >= 7 ? "known" : "learning";
  if (!HAS_KANJI.test(w.t) && [...w.t].length === 1) return null; // single kana: mostly fragments
  return "new";
}
const kwSet = (k, v) => { S.kw = S.kw || {}; if (v) S.kw[k] = v; else delete S.kw[k]; save(); };
/** lines: arrays of words → { cov, per-line statuses, new words by count } */
function kwStats(lines) {
  const per = lines.map(ws => ws.map(kwStatus)), all = per.flat(), freq = new Map();
  lines.forEach((ws, i) => ws.forEach((w, j) => { if (per[i][j] !== "new") return; const k = kwKey(w), f = freq.get(k) || { k, n: 0, w, line: i }; f.n++; freq.set(k, f); }));
  return { cov: KNOW.coverage(all), per, fresh: [...freq.values()].sort((a, b) => b.n - a.n || a.line - b.line) };
}
const covBar = c => `<span class="covbar" title="known ${c.knownPct}% · learning ${c.pct - c.knownPct}% · new ${100 - c.pct}%"><span class="kk" style="width:${c.knownPct}%"></span><span class="kl" style="width:${c.pct - c.knownPct}%"></span></span>`;
/** The "you know N% of this" panel with the new words to learn first; act prefix lets each view refresh itself. */
function kwPanelHTML(st, what) {
  const c = st.cov; if (!c.n) return "";
  const top = st.fresh.slice(0, 40);
  return `<details class="kwp"><summary><b>You know ${c.pct}%</b> of the words in this ${what} ${covBar(c)} <span class="small muted">${c.new} new · ${st.fresh.length} different</span></summary>
    <p class="small muted">Green = known (7+ day interval or marked), yellow = learning, orange underline = new. Above ~90% a ${what} is comfortable; 75–90% is a good stretch. Lines with exactly one new word are marked <span class="one">1 new</span>: the easiest new words to learn.</p>
    ${top.length ? `<div class="small"><b>New words, most frequent first</b></div><div class="kwlist">${top.map(f => { const v = wVocab(f.w);
      return `<div class="kwrow"><span class="jp">${esc(kwKey(f.w))}</span><span class="small muted">${f.n}× ${v ? `· N${v.lv} · ${esc(v.e.split(";")[0])}` : ""}</span><span class="sp"></span>${v ? `<button class="pill sm" data-act="kwlearn" data-id="${esc(v.id)}">+ Learn</button>` : ""}<button class="pill sm" data-act="kwmark" data-k="${esc(f.k)}" data-v="1" title="I already know this">Know</button><button class="pill sm" data-act="kwmark" data-k="${esc(f.k)}" data-v="2" title="A name or noise: don't count it">Ignore</button></div>`; }).join("")}</div>` : ""}</details>`;
}
let KW_REFRESH = () => {}; // set by the open view (Watch or Reader) to redraw colours and the panel
ACTS.kwmark = d => { kwSet(d.k, +d.v); KW_REFRESH(); };
ACTS.kwlearn = d => { introduce(d.id); save(); KW_REFRESH(); };
function wTok(w, li, wi, st) {
  if (w.pos === "記号" || !IS_JP.test(w.t)) return `<span class="tok">${esc(w.t)}</span>`;
  st = st === undefined ? kwStatus(w) : st;
  return `<span class="tok w-${POS_CLS[w.pos] || "x"}${st ? " kw-" + st : ""}" data-w="${li}.${wi}"><small class="rom">${esc(w.rom) || "&nbsp;"}</small><span class="jw">${furiHTML(w.t, w.r)}</span></span>`;
}
function wLines() {
  const box = $("#wlines"); W.cur = -1;
  const en = wTimed() && wTimed(W.en) ? SUBS.align(W.jp, W.en) : W.jp.map((_, i) => (W.en[i] ? W.en[i].t : "")); // untimed translations pair line by line
  W.words = W.jp.map(c => wWords(c.t)); W.enA = en;
  const st = kwStats(W.words), pan = $("#wkw"); if (pan) pan.innerHTML = kwPanelHTML(st, wMusic() ? "song" : "episode");
  box.innerHTML = W.jp.map((c, i) => { const one = KNOW.oneNew(st.per[i]);
    return `<div class="wl ${one ? "one-new" : ""}" data-i="${i}"><button class="wstar ${S.custom[wLineId(i)] ? "on" : ""}" data-save="${i}" aria-label="Save this line as a card" title="Save as a card">${S.custom[wLineId(i)] ? "★" : "☆"}</button>${one ? `<span class="one">1 new</span>` : ""}<div class="toks jp">${W.words[i].map((w, j) => wTok(w, i, j, st.per[i][j])).join("")}</div>${en[i] ? `<div class="en">${esc(en[i])}</div>` : ""}</div>`; }).join("")
    || (wMusic()
      ? `<div class="wempty"><b>How it works</b><ol><li>Pick a song (mp3, m4a, flac…) from your phone.</li><li>Add the <b>Japanese lyrics</b>. A synced .lrc file plays along by itself (search "&lt;song&gt; lrc", e.g. lrclib.net). Plain lyrics work too: pick a .txt file or paste them, then tap along once to time them.</li><li>An English translation is optional: .lrc, or plain text with one line per Japanese line.</li><li>Tap a line to replay it. Tap a word for its meaning, dictionary form and grammar.</li></ol></div>`
      : `<div class="wempty"><b>How it works</b><ol><li>Get <b>Japanese</b> subtitles for your episode: an .srt or .ass file (search "&lt;anime&gt; japanese subtitles", e.g. Jimaku or Kitsunekko).</li><li>Pick the video and the subtitle file above. English subtitles are optional.</li><li>Tap a line to replay it. Tap a word for its meaning, dictionary form and grammar.</li></ol></div>`);
}
function wOpts() {
  const o = WO(), box = $("#wlines"); if (!box) return;
  box.classList.toggle("kw-off", !o.kw); box.classList.toggle("only-one", !!o.one); box.classList.toggle("blind", !!o.blind); box.classList.toggle("fixing", !!o.fix && wTimed());
  box.classList.toggle("no-rom", !o.rom); box.classList.toggle("no-furi", !o.furi); box.classList.toggle("en-blur", o.en === "blur"); box.classList.toggle("en-hide", o.en === "hide");
  $$("[data-wo]").forEach(b => { const k = b.dataset.wo; b.classList.toggle("on", k === "en" ? o.en !== "hide" : !!o[k]); b.setAttribute("aria-pressed", String(k === "en" ? o.en !== "hide" : !!o[k])); });
  $('[data-wo="en"]').textContent = { show: "English", blur: "English: blurred", hide: "English: off" }[o.en];
  $$("[data-wr]").forEach(b => b.classList.toggle("on", +b.dataset.wr === o.rate));
  $("#wrate").value = o.rate; $("#wrv").textContent = String(o.rate) + "×"; const spd = $("#wspd"); if (spd) { spd.textContent = o.rate + "×"; spd.classList.toggle("on", o.rate !== 1); }
  $("#woff").textContent = (W.off > 0 ? "+" : "") + W.off.toFixed(2) + "s";
  const v = $("#wvid"); if (v) v.playbackRate = o.rate;
}
function wSheet(w) {
  const sh = $("#wsheet"), v = wVocab(w), n = WNLP, part = /助/.test(w.pos) && PARTICLES[w.t];
  const ents = n && !part ? [...new Set(w.bases.flatMap(b => n.idx.get(b) || []))].slice(0, 3).map(i => n.jm.words[i]) : [];
  const tag = c => (n.jm.tags[c] || c).replace(/ \(.*\)$/, "");
  const head = ents[0] ? (ents[0][0][0] || ents[0][1][0]) : v ? v.w : w.bases[0];
  sh.innerHTML = `<div class="spread"><div><div class="jp sh-w">${furiHTML(w.t, w.r)}</div><div class="muted">${esc(w.rom)}${POS_EN[w.pos] ? ` · ${POS_EN[w.pos]}` : ""}</div></div>
    <div class="sh-act">${sayBtn(w.r || w.t)}<button class="btn ghost sm" data-act="wclose" aria-label="Close">✕</button></div></div>
    ${head && head !== w.t ? `<div class="sh-base">Dictionary form <b class="jp">${esc(head)}</b>${ents[0] && ents[0][0].length ? ` <span class="jp muted">${esc(ents[0][1][0])}</span>` : ""}</div>` : ""}
    ${w.notes.length ? `<div class="sh-h">Grammar in this word</div><ul class="sh-notes">${w.notes.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
    ${part ? `<div class="sh-h">Particle</div><p>${esc(part[1])}</p>` : ""}
    ${ents.map((e, k) => `<div class="sh-ent">${k ? `<div class="sh-h jp">${esc(e[0][0] || e[1][0])} ${e[0].length ? esc(e[1][0]) : ""}</div>` : `<div class="sh-h">Meaning${e[2] ? ` <span class="tag">common word</span>` : ""}</div>`}
      <ol>${e.slice(3).map((s, si, ss) => `<li>${s[0].length && (!si || s[0].join() !== ss[si - 1][0].join()) ? `<span class="sh-pos">${esc(s[0].map(tag).join(", "))}</span> ` : ""}${esc(s[2])}${s[1].length ? ` <span class="small muted">(${esc(s[1].map(tag).join(", "))})</span>` : ""}</li>`).join("")}</ol></div>`).join("")}
    ${!ents.length && v ? `<div class="sh-h">Meaning</div><p>${esc(v.e)}</p>` : ""}
    ${!ents.length && !v && !part ? `<p class="muted small">${n ? "Not in the dictionary. Often a name, a sound effect or slang." : "Not in the JLPT word list. The Android app has the full dictionary."}</p>` : ""}
    ${v ? `<div class="bar">${S.cards[v.id] ? `<span class="tag">In your cards · N${v.lv}</span>` : `<button class="btn" data-act="wadd" data-id="${esc(v.id)}">+ Add to my cards</button><span class="small muted">JLPT N${v.lv} word</span>`}</div>`
      : ents[0] && !customFor(kwKey(w)) ? `<div class="bar"><button class="btn" data-act="wcustom">+ Add to my cards</button><span class="small muted">not a JLPT list word</span></div>` : ""}
    ${W.selCtx && !part && !/助/.test(w.pos) ? mineBarHTML(w, v, ents[0]) : ""}
    ${kwStatus(w) || (S.kw || {})[kwKey(w)] ? `<div class="bar small"><span class="muted">This word:</span>${[[1, "I know it"], [2, "Ignore (name, noise)"], [0, "Reset"]].map(([x, l]) => `<button class="pill sm ${((S.kw || {})[kwKey(w)] || 0) === x ? "on" : ""}" data-act="wkw" data-v="${x}">${l}</button>`).join("")}</div>` : ""}`;
  W.selEnt = ents[0] || null;
  sh.classList.add("open"); sh.scrollTop = 0; W.sel = w;
}
// "Save with sentence": keep the word together with the sentence it appeared in (W.selCtx, set by the tap handler of Reader, Watch, Music or a book)
const mineTarget = (w, e) => { const head = e ? e[0][0] || e[1][0] : w.t, r = e ? e[1][0] || w.r || head : w.r || w.t; return { head, r, id: "c:" + hashId(head + "|" + r) }; };
function mineBarHTML(w, v, e) {
  const x = W.selCtx, sent = plainJa(x.sentence), long = [...sent].length > MINE.MAXLEN, t = mineTarget(w, e), tc = v ? null : S.custom[t.id] || customFor(kwKey(w)), have = v ? (S.mined[v.id] || []).some(c => c.k === hashId(sent)) : tc && (tc.ctx || []).some(c => c.k === hashId(sent));
  const ask = !v && !e && !tc;
  const msg = W.shMsg || (long ? "This sentence is over 120 characters, so only the word will be saved." : ""); W.shMsg = "";
  return `<div class="bar mine-bar">${ask ? `<input id="shread" class="search jp" value="${esc(t.r)}" aria-label="Reading" placeholder="reading"><input id="shmean" class="search" aria-label="Meaning" placeholder="meaning in English" autocomplete="off">` : ""}
    <button class="btn" data-act="wmine">${have ? "Saved with this sentence ✓" : "Save with sentence"}</button></div>${msg ? `<p class="small muted" id="shmsg">${esc(msg)}</p>` : ""}`;
}
ACTS.wmine = () => {
  const w = W.sel, x = W.selCtx; if (!w || !x) return;
  const v = wVocab(w), e = W.selEnt, t = mineTarget(w, e), long = [...plainJa(x.sentence)].length > MINE.MAXLEN;
  const ctx = long ? null : { k: hashId(plainJa(x.sentence)), fu: x.fu, h: x.h, en: x.en || "", src: x.src || "", at: today() }; if (ctx && x.m) ctx.m = x.m;
  if (long) W.shMsg = "This sentence is over 120 characters, so only the word was saved.";
  if (v) { introduce(v.id); if (ctx) { S.mined = S.mined || {}; S.mined[v.id] = MINE.union(S.mined[v.id], [ctx]); } save(); }
  else {
    let c = S.custom[t.id] || customFor(kwKey(w));
    if (!c) {
      let r = t.r, m = e ? e.slice(3).map(y => y[2]).slice(0, 2).join("; ") : "";
      if (!m) { const mi = $("#shmean"), ri = $("#shread"); m = mi ? mi.value.trim() : ""; if (ri && ri.value.trim()) r = ri.value.trim(); if (!m) { W.shMsg = "Type a meaning first (a dictionary isn't available here)."; wSheet(w); const f = $("#shmean"); if (f) f.focus(); return; } }
      const id = "c:" + hashId(t.head + "|" + r);
      c = S.custom[id]; if (!c) { saveCustom({ id, w: t.head, r, e: m, deck: "Words from shows", src: x.src || "", added: today() }); c = S.custom[id]; }
    }
    if (ctx) { c.ctx = MINE.union(c.ctx, [ctx]); if (ITEMS[c.id]) ITEMS[c.id].ctx = c.ctx; }
    introduce(c.id); CUSTOM_BY_W = null; save();
  }
  wSheet(w); KW_REFRESH();
};
ACTS.wadd = d => { introduce(d.id); save(); wSheet(W.sel); KW_REFRESH(); };
ACTS.wkw = d => { kwSet(kwKey(W.sel), +d.v); wSheet(W.sel); KW_REFRESH(); };
// a word from the full dictionary (not on the JLPT lists) becomes one of your own cards
ACTS.wcustom = () => {
  const w = W.sel, e = W.selEnt; if (!w || !e) return;
  const head = e[0][0] || e[1][0], r = e[1][0] || w.r, id = "c:" + hashId(head + "|" + r);
  if (!S.custom[id]) { saveCustom({ id, w: head, r, e: e.slice(3).map(x => x[2]).slice(0, 2).join("; "), deck: "Words from shows", src: wFile() || W.title || "", added: today() }); CUSTOM_BY_W = null; }
  wSheet(w); KW_REFRESH();
};
// Save a subtitle/lyric line as your own sentence card (with readings from the word splitter and the aligned English)
const wLineId = i => "s:" + hashId(W.jp[i] ? W.jp[i].t : "");
const mmss = t => `${Math.floor(t / 60)}:${z2(Math.floor(t % 60))}`;
function wSaveLine(i, v) {
  const c = W.jp[i]; if (!c) return; const id = wLineId(i);
  if (S.custom[id]) { if (confirm("Remove this line from your cards?")) deleteCustom(id); }
  else {
    const words = W.words[i] || [], name = (wFile() || (wMusic() ? "song" : "episode")).replace(/\.[^.]+$/, "");
    saveCustom({ id, w: c.t, r: words.map(x => (x.r || (HAS_KANJI.test(x.t) ? "" : x.t))).join("") || c.t, fu: words.map(x => [x.t, x.r || ""]), e: (W.enA || [])[i] || "", deck: `${wMusic() ? "Music" : "Watch"}: ${name}`, src: `${name}${c.s != null ? " · " + mmss(c.s) : ""}`, added: today() });
    // keep the actor's (or singer's) real voice with the card: replay the line once and record it
    if (v && W.url && c.s != null && c.e != null && WO().clip && canClip(v)) {
      const st = $("#wstat"); if (st) st.textContent = "Saving the line's audio…";
      captureClip(v, c.s + W.off, c.e + W.off).then(blob => { if (blob && S.custom[id]) { clipPut(id, blob); S.custom[id].clip = 1; ITEMS[id].clip = 1; save(); } if (st) st.textContent = blob ? "Saved with its audio ✓" : "Saved (audio couldn't be recorded here)"; });
    }
  }
  const b = $(`.wstar[data-save="${i}"]`); if (b) { const on = !!S.custom[id]; b.classList.toggle("on", on); b.textContent = on ? "★" : "☆"; }
}
ACTS.wclose = () => { $("#wsheet").classList.remove("open"); W.selCtx = null; };
// Auto-timing: decode the file's audio here on the device, keep the voice band (250–3500 Hz), measure loudness every 30 ms,
// then let ALIGN place the lines on the stretches of speech. Nothing is uploaded.
async function wAutoTime(url, lines, song) {
  const AC = window.AudioContext || window.webkitAudioContext, OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!AC || !OAC) throw new Error("This browser can't analyse audio.");
  const buf = await (await fetch(url)).arrayBuffer();
  if (buf.byteLength > 700e6) throw new Error("This file is too big to analyse on the phone. Tap lines to fix the timing instead.");
  let ac; try { ac = new AC({ sampleRate: 16000 }); } catch (e) { ac = new AC(); }
  let audio; try { audio = await ac.decodeAudioData(buf); } catch (e) { throw new Error("Couldn't read the sound of this file (try .mp4, .webm, .mp3 or .m4a). You can still tap lines to fix the timing."); } finally { if (ac.close) ac.close(); }
  const off = new OAC(1, audio.length, audio.sampleRate), src = off.createBufferSource(), hp = off.createBiquadFilter(), lp = off.createBiquadFilter();
  src.buffer = audio; hp.type = "highpass"; hp.frequency.value = 250; lp.type = "lowpass"; lp.frequency.value = 3500;
  src.connect(hp); hp.connect(lp); lp.connect(off.destination); src.start();
  const d = (await off.startRendering()).getChannelData(0), sr = audio.sampleRate, hop = 0.03, step = Math.round(sr * hop), n = Math.floor(d.length / step), raw = new Float32Array(n);
  for (let i = 0; i < n; i++) { let e = 0; for (let j = i * step, J = j + step; j < J; j++) e += d[j] * d[j]; raw[i] = Math.sqrt(e / step); }
  const env = raw.map((x, i) => (raw[Math.max(0, i - 2)] + raw[Math.max(0, i - 1)] + x + raw[Math.min(n - 1, i + 1)] + raw[Math.min(n - 1, i + 2)]) / 5);
  return ALIGN.fit(lines, ALIGN.segments(env, hop), audio.duration, song);
}

VIEWS.watch = () => {
  const o = WO(), mu = wMusic(), subs = mu ? ".lrc,.txt,.srt,.vtt,.ass,.ssa" : ".srt,.vtt,.ass,.ssa,.lrc", ck = b => (b ? "✓ " : "");
  const syncing = W.jp.length > 0 && !wTimed();
  const title = wFile().replace(/\.[^.]+$/, "") || (mu ? "No song yet" : "No video yet"), ready = !!(W.url && W.jp.length);
  const tile = (on, icon, name, sub, input) => `<label class="wfile ${on ? "on" : ""}"><i>${on ? "✓" : icon}</i><b>${name}</b><span>${sub}</span>${input}</label>`;
  app().innerHTML = `<section class="card wcard ${mu ? "is-music" : "is-video"}">
    <div class="wmode" role="tablist"><button class="tg ${mu ? "" : "on"}" data-wm="video" role="tab" aria-selected="${!mu}">🎬 Video</button><button class="tg ${mu ? "on" : ""}" data-wm="music" role="tab" aria-selected="${mu}">🎵 Music</button></div>
    <details class="wsrc" ${ready ? "" : "open"}><summary><span class="wnow"><b class="jp">${mu && W.url ? "Files" : esc(title)}</b><span class="small muted" id="wstat"></span></span><span class="wsrc-btn">${ready ? "Change files" : "Files"}</span></summary>
      <div class="wfiles">${tile(W.url, mu ? "♪" : "▶", mu ? "Song" : "Video", W.url ? esc(wFile() || "loaded") : mu ? "mp3, m4a, flac…" : "mp4, mkv, webm", `<input type="file" id="wfv" accept="${mu ? "audio/*,.mp3,.m4a,.aac,.flac,.ogg,.opus,.wav" : "video/*,.mkv"}" hidden>`)}
        ${tile(W.jp.length, "あ", `Japanese ${mu ? "lyrics" : "subtitles"}`, W.jp.length ? `${W.jp.length} lines` : mu ? ".lrc or plain text" : ".srt, .ass, .vtt", `<input type="file" id="wfj" accept="${subs}" hidden>`)}
        ${tile(W.en.length, "A", "English", W.en.length ? "added" : "optional", `<input type="file" id="wfe" accept="${subs}" hidden>`)}</div>
      ${mu && W.url && !W.jp.length ? `<div class="note small">An audiobook or a graded reader's narration (like Tadoku's)? <a href="#reader">Reader → Books with audio</a> shows its pages and turns them with the audio.</div>` : ""}
      ${mu ? `<details class="wpaste"><summary class="small">Paste lyrics instead</summary><textarea id="wptxt" class="jp" rows="6" placeholder="Paste the lyrics here, one line per line (with or without [00:12.34] timings)"></textarea>
        <div class="bar"><button class="btn sm" data-wp="jp">Use as Japanese lyrics</button><button class="btn ghost sm" data-wp="en">Use as English translation</button></div></details>` : `<details class="wpaste wfind" ${W.url || W.jp.length ? "" : "open"}><summary class="small">Where to find videos and subtitles</summary>${watchFindHTML()}</details>`}
    </details>
    <div class="wpin">${mu && W.url ? `<div class="wart"><div class="wdisc" aria-hidden="true"><span>♪</span></div><div class="wart-t"><b class="jp">${esc(title)}</b><span class="small muted">${W.jp.length ? `${W.jp.length} lines${W.en.length ? " · English" : ""}` : "add the lyrics to read along"}</span></div></div>` : ""}
    <video id="wvid" class="wvid ${mu ? "audio" : ""}" ${mu ? "" : "controls"} playsinline ${W.url ? `src="${W.url}"` : "hidden"}></video>
    ${W.url ? `<div class="wbar">${mu ? `<div class="wseek"><span id="wt0">0:00</span><input type="range" id="wseek" min="0" max="1000" value="0" aria-label="Position"><span id="wt1">0:00</span></div>` : ""}
      <div class="wtrans"><button class="wic" data-wc="replay" aria-label="Replay line" title="Replay this line">↺</button><button class="wic" data-wc="prev" aria-label="Previous line" title="Previous line">⏮</button>
        <button class="wplay" id="wpp" aria-label="Play">▶</button><button class="wic" data-wc="next" aria-label="Next line" title="Next line">⏭</button><button class="wic wspd" id="wspd" title="Speed (tap to change)">1×</button></div></div>` : ""}</div>
    ${syncing ? `<div class="wtap"><div class="small"><b>These ${mu ? "lyrics" : "lines"} have no timings yet.</b> <b>Auto-time</b> listens to the ${mu ? "song" : "video"} and places every line in a few seconds; then just watch, and if a line is off, tap it the moment you hear it start: it and every line after it move together.</div>
      <div class="wctl"><button class="btn wtap-go" data-ws="auto">✨ Auto-time</button></div>
      <details class="small"><summary class="muted">Or time them by hand</summary><div class="wctl"><button class="btn sm" data-ws="mark">● Line starts <span id="wsn"></span></button><button class="btn ghost sm" data-ws="undo">↶ Undo</button></div><span class="muted">Play, and tap the moment each highlighted line begins.</span></details></div>` : ""}
    ${W.fixed ? `<div class="note small" id="wfixnote">${esc(W.fixed)}</div>` : ""}
    <div class="wtools" role="toolbar" aria-label="Practice"><button class="wtool tg" data-wo="loop" title="Repeat the current line until you turn this off"><i>🔁</i>Loop</button><button class="wtool tg" data-wo="auto" title="Pause after every line"><i>⏸</i>Auto-pause</button>
      <button class="wtool tg" data-wo="blind" title="Hide each line until you tap it: listen first, then check"><i>👂</i>Hear first</button><button class="wtool" data-wc="shadow" title="Play the line, then record yourself saying it, then hear both"><i>🎙</i>Shadow</button>
      <button class="wtool" data-wc="dict" title="Hear the line and type what you hear"><i>✎</i>Dictation</button><button class="wtool tg" data-wo="one" title="Show only lines with exactly one new word"><i>①</i>1-new</button>${W.jp.length ? `<button class="wtool tg" data-wo="fix" title="Timing off? Tap a line the moment you hear it start: it and every later line move to match"><i>🎯</i>Fix timing</button>` : ""}</div>
    <div id="wdict" class="wdict" hidden></div>
    <details class="wmore"><summary><span>Aa</span> Display, speed and timing</summary><div class="wpanel">
      <div class="wrow"><span class="wlab">Show</span><button class="pill sm tg" data-wo="rom">Romaji</button><button class="pill sm tg" data-wo="furi">Furigana</button><button class="pill sm tg" data-wo="en">English</button><button class="pill sm tg" data-wo="kw" title="Colour words: known, learning, new">Colours</button><button class="pill sm tg" data-wo="clip" title="Starring a line also saves its real audio with the card">Save audio</button></div>
      <div class="wrow wspeed"><span class="wlab">Speed</span>${[0.5, 0.75, 1, 1.25, 1.5].map(r => `<button class="pill sm tg" data-wr="${r}">${r}×</button>`).join("")}<input type="range" id="wrate" min="0.25" max="2" step="0.05" aria-label="Playback speed"><b id="wrv"></b></div>
      <div class="wrow"><span class="wlab">Timing</span><span class="wsync">${mu ? "Lyrics" : "Subtitles"} <button class="pill sm" data-wc="early" aria-label="Show ${mu ? "lyrics" : "subtitles"} earlier">−</button><span id="woff"></span><button class="pill sm" data-wc="late" aria-label="Show ${mu ? "lyrics" : "subtitles"} later">+</button></span>
      ${wTimed() && W.url ? `<button class="pill sm" data-ws="auto" title="Ignore the current timings and place every line from the audio">✨ Auto-time</button>` : ""}
      ${wTimed() ? `<button class="pill sm" data-ws="redo" title="Clear the timings and tap along again">Re-time by tapping</button>${mu ? `<button class="pill sm" data-ws="lrc" title="Save the timed lyrics as an .lrc file">Save .lrc</button>` : ""}` : ""}</div></div></details>
    <div id="wkw"></div><div id="wlines" class="wlines"></div></section><div id="wsheet" class="wsheet" role="dialog" aria-label="Word details"></div>`;
  const v = $("#wvid"), box = $("#wlines");
  const stat = t => ($("#wstat").textContent = t || [W.name && wFile() || (W.sub && !W.url ? `${W.sub}: pick the ${mu ? "song" : "video"} again` : ""), W.jp.length && `${W.jp.length} lines`].filter(Boolean).join(" · "));
  const fit = () => {
    if (!box.isConnected) return;
    const nav = $("nav"), nb = nav && getComputedStyle(nav).position === "fixed" ? nav.offsetHeight : 0, top = $(".top"), pin = $(".wpin");
    const stuck = wPhone() && pin ? (top ? top.offsetHeight : 0) + pin.offsetHeight : 0; // phones: the player stays pinned under the header, the lines get what is left above the tab bar
    document.documentElement.style.setProperty("--wtop", (top ? top.offsetHeight : 0) + "px");
    box.style.height = Math.max(stuck ? 150 : 260, stuck ? innerHeight - stuck - nb - 16 : innerHeight - box.getBoundingClientRect().top - window.scrollY - nb - 14) + "px";
  };
  const useText = (txt, key, name) => {
    let cues = SUBS.parse(txt); // timed: .srt/.vtt/.ass/.lrc
    if (!cues.length && (mu || /\.(txt|lrc)$/i.test(name))) cues = SUBS.plain(txt); // plain lyrics: timed later by tapping along
    if (!cues.length) return alert(mu ? "No lyrics found. Use .lrc, plain text, .srt or .ass." : "No subtitle lines found in that file. Use .srt, .vtt or .ass.");
    W[key] = cues;
    if (key === "jp") { W.sub = name; W.off = 0; }
    wSave(); VIEWS.watch();
  };
  const readSubs = (inp, key) => inp.addEventListener("change", async () => { const f = inp.files[0]; if (f) useText(await f.text(), key, f.name); });
  readSubs($("#wfj"), "jp"); readSubs($("#wfe"), "en");
  $$(".wcard [data-wp]").forEach(b => b.addEventListener("click", () => { const t = $("#wptxt").value; if (t.trim()) useText(t, b.dataset.wp, "Pasted lyrics"); }));
  $$(".wcard [data-wm]").forEach(b => b.addEventListener("click", () => {
    if (b.dataset.wm === o.mode) return;
    v.pause(); ACTS.wclose(); o.mode = b.dataset.wm; W = WM[o.mode]; save(); VIEWS.watch(); // each mode keeps its own media and lyrics
  }));
  $("#wfv").addEventListener("change", e => { const f = e.target.files[0]; if (!f) return; if (W.url) URL.revokeObjectURL(W.url); W.url = URL.createObjectURL(f); W.name = f.name; VIEWS.watch(); });
  v.addEventListener("error", () => { if (W.url) stat(mu ? "This audio format can't play here. Try .mp3 or .m4a." : "This video format can't play here. Try .mp4 or .webm."); });
  v.addEventListener("loadedmetadata", fit);

  const cueAt = t => { if (syncing) return wNextSync(); let i = -1; for (let k = 0; k < W.jp.length && W.jp[k].s + W.off <= t; k++) if (t < W.jp[k].e + W.off) i = k; return i; };
  const lastStarted = t => { let i = 0; if (syncing) return Math.max(0, wNextSync() - 1); for (let k = 0; k < W.jp.length && W.jp[k].s + W.off <= t; k++) i = k; return i; };
  let shTok = 0; // bumped by any user action, so a shadowing run in progress never pauses the video after you've taken over
  const seek = (i, stop) => { if (!W.jp[i] || W.jp[i].s == null || !W.url) return; shTok++; W.held = -1; W.stopAt = stop ? i : -1; if (WO().loop) W.loopI = i; v.currentTime = W.jp[i].s + W.off + 0.01; v.play(); };
  W.loopI = -1; W.stopAt = -1;
  // listening time counts toward your daily study (and the streak); real time while playing, not media time
  let lastT = 0; v.addEventListener("timeupdate", () => { const now = Date.now(); if (!v.paused && lastT && now - lastT < 3000) imLog(mu ? "m" : "w", (now - lastT) / 1000); lastT = v.paused ? 0 : now; });
  v.addEventListener("pause", () => { lastT = 0; imFlush(); });
  const update = () => {
    const t = v.currentTime, i = cueAt(t);
    if (WO().loop && !syncing && W.loopI >= 0 && W.jp[W.loopI] && W.jp[W.loopI].e != null && !v.paused && t >= W.jp[W.loopI].e + W.off - 0.05) { v.currentTime = W.jp[W.loopI].s + W.off + 0.01; return; }
    if (W.stopAt >= 0 && W.jp[W.stopAt] && !v.paused && t >= W.jp[W.stopAt].e + W.off - 0.05) { v.pause(); W.held = W.stopAt; W.stopAt = -1; }
    if (WO().auto && !syncing && W.cur >= 0 && W.held !== W.cur && !v.paused && t >= W.jp[W.cur].e + W.off - 0.08) { v.pause(); W.held = W.cur; }
    if (i === W.cur) return; W.cur = i;
    $$(".wl.on", box).forEach(e => e.classList.remove("on"));
    const el = i >= 0 && box.querySelector(`[data-i="${i}"]`);
    if (el) { el.classList.add("on"); box.scrollTo({ top: el.offsetTop - box.clientHeight / 3, behavior: "smooth" }); }
    if (el && wPhone() && !v.paused && Date.now() - wUserAt > 8000 && document.activeElement !== $("#wdin")) { // the line list runs under the tab bar: bring it up under the pinned player (it is sized to fit there)
      const top = $(".top"), pin = $(".wpin"), want = (top ? top.offsetHeight : 0) + (pin ? pin.offsetHeight : 0) + 6, r = box.getBoundingClientRect(), nav = $("nav"), nb = nav && getComputedStyle(nav).position === "fixed" ? nav.offsetHeight : 0;
      if (r.bottom > innerHeight - nb + 4 || r.top < want - 2) window.scrollBy({ top: r.top - want, behavior: "smooth" });
    }
  };
  const tick = () => { if (!v.isConnected) return; update(); if (!v.paused) requestAnimationFrame(tick); };
  v.addEventListener("play", tick); v.addEventListener("seeked", update);

  $$(".wcard [data-wc]").forEach(b => b.addEventListener("click", () => {
    const c = b.dataset.wc, t = v.currentTime, i = W.cur >= 0 ? W.cur : lastStarted(t);
    if (c === "replay") seek(i);
    if (c === "prev") seek(Math.max(0, i - 1));
    if (c === "next") seek(Math.min(W.jp.length - 1, W.cur >= 0 || !W.jp.length || W.jp[i].s + W.off > t ? i + 1 : i));
    if (c === "early" || c === "late") { W.off = Math.round((W.off + (c === "late" ? 0.25 : -0.25)) * 100) / 100; wSave(); W.cur = -2; update(); }
    if (c === "shadow") shadow(i);
    if (c === "dict") dictate(i);
    wOpts();
  }));
  // Speed: presets or the slider (0.25×–2×), remembered across videos and songs; the browser keeps the pitch natural.
  const setRate = r => { o.rate = Math.min(2, Math.max(0.25, Math.round(r * 100) / 100)); save(); wOpts(); };
  $$(".wcard [data-wr]").forEach(b => b.addEventListener("click", () => setRate(+b.dataset.wr)));
  $("#wrate").addEventListener("input", e => setRate(+e.target.value));
  v.addEventListener("loadedmetadata", () => { v.playbackRate = o.rate; }); // a new source resets the rate
  // transport: big play/pause, seek bar (music), speed chip that steps through the presets
  const pp = $("#wpp"), sk = $("#wseek"), mmss = x => (isFinite(x) ? `${Math.floor(x / 60)}:${z2(Math.floor(x % 60))}` : "0:00");
  const ppIcon = () => { if (pp) { pp.textContent = v.paused ? "▶" : "❚❚"; pp.setAttribute("aria-label", v.paused ? "Play" : "Pause"); pp.classList.toggle("on", !v.paused); } const d = $(".wdisc"); if (d) d.classList.toggle("spin", !v.paused); };
  if (pp) pp.addEventListener("click", () => { shTok++; if (v.paused) { const c = W.jp[W.cur]; W.held = c && c.e != null && v.currentTime >= c.e + W.off - 0.25 ? W.cur : -1; v.play().catch(() => {}); } else v.pause(); });
  ["play", "pause", "ended"].forEach(ev => v.addEventListener(ev, ppIcon));
  let dragging = false;
  const seekUI = () => { if (!sk || dragging || !sk.isConnected) return; sk.value = v.duration ? Math.round((1000 * v.currentTime) / v.duration) : 0; sk.style.setProperty("--p", sk.value / 10 + "%"); $("#wt0").textContent = mmss(v.currentTime); $("#wt1").textContent = mmss(v.duration); };
  if (sk) { sk.addEventListener("input", () => { dragging = true; sk.style.setProperty("--p", sk.value / 10 + "%"); $("#wt0").textContent = mmss((sk.value / 1000) * v.duration); });
    sk.addEventListener("change", () => { dragging = false; if (v.duration) v.currentTime = (sk.value / 1000) * v.duration; }); v.addEventListener("timeupdate", seekUI); v.addEventListener("loadedmetadata", seekUI); }
  const sp = $("#wspd"); if (sp) sp.addEventListener("click", () => { const P = [0.5, 0.75, 1, 1.25, 1.5]; setRate(P.find(r => r > o.rate + 0.001) || P[0]); });
  ppIcon();
  $$(".wcard [data-wo]").forEach(b => b.addEventListener("click", () => {
    const k = b.dataset.wo; if (k === "en") o.en = { show: "blur", blur: "hide", hide: "show" }[o.en]; else o[k] = !o[k];
    if (k === "loop") W.loopI = o.loop ? (W.cur >= 0 ? W.cur : lastStarted(v.currentTime)) : -1;
    if (k === "blind") $$(".wl.rev", box).forEach(e => e.classList.remove("rev"));
    if (k === "fix") { W.fixed = null; const n = $("#wfixnote"); if (n) n.textContent = o.fix ? "Fix timing: play, and tap a line the moment you hear it start. It and every later line move to match." : "Timing saved."; if (n && !o.fix) setTimeout(() => { n.hidden = true; }, 2500); }
    save(); wOpts();
  }));
  // Tap-along timing for plain lyrics: each tap stamps the highlighted line's start (and the previous line's end).
  const syncUI = () => { const k = wNextSync(), n = $("#wsn"); if (n) n.textContent = `${Math.max(0, k)}/${W.jp.length}`; W.cur = -2; update(); };
  $$(".wcard [data-ws]").forEach(b => b.addEventListener("click", () => {
    const c = b.dataset.ws, k = wNextSync(), t = Math.round((v.currentTime - W.off) * 1000) / 1000;
    if (c === "auto") {
      if (!W.url) return alert(`Pick the ${mu ? "song" : "video"} first.`);
      b.disabled = true; const label = b.innerHTML; b.textContent = "Listening to the audio…"; v.pause();
      wAutoTime(W.url, W.jp.map(x => x.t), mu).then(cues => {
        cues.forEach((c2, k) => { W.jp[k].s = c2.s; W.jp[k].e = c2.e; }); W.off = 0; WO().fix = true; save(); wSave();
        W.fixed = `Timed ${cues.length} lines from the audio. Play it: when a line is off, tap that line the moment you hear it start (🎯 Fix timing is on). Turn Fix timing off when it's right.`;
        VIEWS.watch(); const nv = $("#wvid"); if (nv) nv.addEventListener("loadedmetadata", () => { nv.currentTime = Math.max(0, cues[0].s - 0.5); }, { once: true });
      }).catch(err => { b.disabled = false; b.innerHTML = label; alert(err.message || "Couldn't analyse the audio."); });
      return;
    }
    if (c === "mark") {
      if (!W.url) return alert(`Pick the ${mu ? "song" : "video"} first, then play it and tap along.`);
      if (v.paused) { v.play(); return; } // first tap just starts playback
      if (k > 0 && t <= W.jp[k - 1].s) return; // can't start before the previous line
      W.jp[k].s = t; if (k > 0) W.jp[k - 1].e = t;
      if (k === W.jp.length - 1) { W.jp[k].e = Math.round(Math.min(isFinite(v.duration) ? v.duration - W.off : Infinity, t + 8) * 1000) / 1000; wSave(); return VIEWS.watch(); } // last line: done
      wSave(); syncUI();
    }
    if (c === "undo" && k !== 0) {
      const i = (k < 0 ? W.jp.length : k) - 1, back = W.jp[i].s;
      W.jp[i].s = W.jp[i].e = null; if (i > 0) W.jp[i - 1].e = null;
      wSave(); if (W.url) v.currentTime = Math.max(0, back + W.off - 2); syncUI();
    }
    if (c === "redo" && confirm("Clear the timings and time the lines again by tapping along?")) { W.jp.forEach(x => (x.s = x.e = null)); W.off = 0; wSave(); v.pause(); v.currentTime = 0; VIEWS.watch(); }
    if (c === "lrc") saveText((W.sub || wFile() || "lyrics").replace(/\.[^.]+$/, "") + ".lrc", SUBS.toLRC(W.jp.map(x => ({ ...x, s: Math.max(0, x.s + W.off), e: Math.max(0, x.e + W.off) }))));
  }));
  // Shadowing: hear the line, then say it while it records, then hear yourself and the original again
  const shadow = async i => {
    const cue = W.jp[i]; if (!cue || cue.s == null || !W.url) return alert(`Pick the ${mu ? "song" : "video"} and timed ${mu ? "lyrics" : "subtitles"} first.`);
    const dur = Math.max(1, (cue.e - cue.s) / (v.playbackRate || 1)), tok = ++shTok, alive = () => tok === shTok && v.isConnected;
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const stopAtEnd = () => { v.pause(); W.held = i; W.cur = i; }; // stay on this line; Play then carries on to the next one
    W.held = i; W.stopAt = -1; stat("Listen…"); v.currentTime = cue.s + W.off + 0.01;
    try { await v.play(); } catch (e) { return stat("Press ▶ once, then try Shadow again."); }
    await sleep(dur * 1000); if (!alive()) return; stopAtEnd();
    try {
      stat("● Your turn: say the line"); const clip = await recordClip(dur * 1000 + 1200); if (!alive()) return;
      stat("You:"); const a = new Audio(clip);
      await new Promise(res => { a.onended = res; a.onerror = res; a.play().catch(res); setTimeout(res, dur * 1000 + 3000); }); if (!alive()) return;
      stat("Original:"); v.currentTime = cue.s + W.off + 0.01; W.held = i; await v.play().catch(() => {});
      await sleep(dur * 1000 + 300); if (!alive()) return; stopAtEnd(); stat("Done. ▶ continues, ↻ Shadow again");
      setTimeout(() => alive() && stat(), 4000);
    } catch (err) { stopAtEnd(); stat(err.message || "Microphone blocked: allow it in site settings."); }
  };
  // Dictation on a real line: hear it (stops at the end of the line), type it in kana or romaji, see how close you got
  const dictate = i => {
    const cue = W.jp[i], box2 = $("#wdict"); if (!cue || cue.s == null || !W.url) return alert(`Pick the ${mu ? "song" : "video"} and timed ${mu ? "lyrics" : "subtitles"} first.`);
    const target = (W.words[i] || []).map(w => (w.pos === "記号" ? "" : w.r || w.t)).join("");
    box2.hidden = false; box2.dataset.i = i;
    box2.innerHTML = `<div class="small"><b>Dictation:</b> type what you hear (romaji or kana). <button class="pill sm" data-dx="again">↻ Hear again</button> <button class="pill sm" data-dx="close">✕</button></div>
      <input id="wdin" class="kin" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="type, then Enter"><div id="wdprev" class="jp preview"></div><div id="wdres"></div>`;
    $$(".wl.rev", box).forEach(e => e.classList.remove("rev"));
    const inp = $("#wdin"); inp.focus(); seek(i, true);
    inp.addEventListener("input", () => ($("#wdprev").textContent = IME.toKana(inp.value)));
    inp.addEventListener("keydown", ev => {
      if (ev.key !== "Enter" || !inp.value.trim()) return; ev.preventDefault();
      // particles: typing は/へ/を the way they sound (wa, e, o) is not a listening mistake
      const pn = s => SAY.norm(s).replace(/は/g, "わ").replace(/へ/g, "え").replace(/を/g, "お");
      const got = pn(IME.toKana(inp.value)), want = pn(target), sc = Math.round(SAY.similar(got, want) * 100), ok = sc >= 85;
      drillLog("dict", ok, "listen:show");
      $("#wdres").innerHTML = `<div class="ans ${ok ? "ok" : "bad"}">${ok ? "✓" : "✗"} ${sc}% match</div><div class="jp">${esc(cue.t)}</div><div class="jp small muted">${esc(target)}</div>`;
      const el = box.querySelector(`[data-i="${i}"]`); if (el) el.classList.add("rev");
    });
  };
  $("#wdict").addEventListener("click", e => { const b = e.target.closest("[data-dx]"); if (!b) return; if (b.dataset.dx === "close") { $("#wdict").hidden = true; return; } seek(+$("#wdict").dataset.i, true); });
  box.addEventListener("click", e => {
    const sv = e.target.closest("[data-save]"); if (sv) { wSaveLine(+sv.dataset.save, v); return; }
    const fx = WO().fix && wTimed() && e.target.closest(".wl");
    if (fx) { // "this line starts now": move it and every later line, keep playing
      const i = +fx.dataset.i, t = Math.round((v.currentTime - W.off) * 1000) / 1000, d = t - W.jp[i].s;
      W.jp = ALIGN.shift(W.jp, i, t); wSave(); W.cur = -2; update();
      const n = $("#wfixnote") || (() => { const x = document.createElement("div"); x.id = "wfixnote"; x.className = "note small"; $("#wdict").before(x); return x; })();
      n.textContent = `Line ${i + 1} now starts at ${Math.floor(t / 60)}:${z2(Math.floor(t % 60))} (${d >= 0 ? "+" : "−"}${Math.abs(d).toFixed(1)} s); the ${W.jp.length - i - 1} lines after it moved too.`;
      return;
    }
    const bl = e.target.closest(".blind .wl:not(.rev)"); if (bl) { bl.classList.add("rev"); return; } // hear first: the first tap only reveals the line
    const tk = e.target.closest("[data-w]");
    if (tk) { const [i, j] = tk.dataset.w.split(".").map(Number); if (!v.paused) v.pause(); const ln = W.jp[i], nm = (wFile() || (wMusic() ? "song" : "episode")).replace(/\.[^.]+$/, ""); W.selCtx = { sentence: ln.t, fu: W.words[i].map(x => [x.t, x.r || ""]), h: j, en: (W.enA || [])[i] || "", src: `${nm}${ln.s != null ? " · " + mmss(ln.s) : ""}`, m: ln.s != null && ln.e != null ? { kind: wMusic() ? "music" : "video", f: wFile(), s: ln.s, e: ln.e } : undefined }; wSheet(W.words[i][j]); return; }
    const en = e.target.closest(".en-blur .en"); if (en) { en.classList.toggle("rev"); return; }
    const l = e.target.closest(".wl"); if (l) { ACTS.wclose(); seek(+l.dataset.i); }
  });

  KW_REFRESH = () => { const y = box.scrollTop; wLines(); wOpts(); box.scrollTop = y; if (W.cur >= 0) { const el = box.querySelector(`[data-i="${W.cur}"]`); if (el) el.classList.add("on"); } };
  if (!window.__wUser) { window.__wUser = 1; ["wheel", "touchmove", "keydown"].forEach(ev => addEventListener(ev, () => { wUserAt = Date.now(); }, { passive: true })); }
  window.onresize = fit;
  if (window.ResizeObserver && $(".wpin")) new ResizeObserver(() => fit()).observe($(".wpin")); // the pinned player can change height (artwork, subtitles loading)
  wLines(); wOpts(); stat(); fit(); if (syncing) syncUI();
  if (!WNLP) {
    stat("Loading dictionary…");
    loadNLP().then(n => { if (!$("#wlines")) return; WNLP = n; stat(); if (n) { wLines(); if (syncing) syncUI(); } wOpts(); });
  }
};

