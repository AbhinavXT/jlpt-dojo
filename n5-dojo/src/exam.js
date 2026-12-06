// ---------- Exam readiness forecast, the JLPT-style listening mock, importing/exporting your own cards, sharing text in ----------

// ---- Exam forecast: what you'd score on exam day if you keep your current pace ----
const FC_SKILL = { vocab: "Vocabulary and kanji", grammar: "Grammar", reading: "Reading", listening: "Listening" };
// how well a card is known: mature 95%, known 85%, still learning 60%, added but never reviewed 30%
const cardMastery = c => (!c ? 0 : !c.reps ? 0.3 : c.ivl >= 21 ? 0.95 : c.ivl >= 1 ? 0.85 : 0.6);
function forecastData() {
  const lv = L(), lvs = LEVELS.filter(l => l >= lv), dl = Math.max(0, daysToExam()), left = Math.max(0, dl - 7); // the last week is for reviews only
  const ids = t => lvs.flatMap(l => ORDER[t][l]);
  const set = list => {
    const started = list.filter(id => S.cards[id]), recent = started.filter(id => S.cards[id].added && diffDays(S.cards[id].added, today()) < 14).length;
    return { total: list.length, started: started.length, mastery: started.reduce((a, id) => a + cardMastery(S.cards[id]), 0), perDay: recent / 14, list };
  };
  const V = set([...ids("vocab"), ...ids("kanji")]), G = set(ids("grammar"));
  const k = (x, days) => FORECAST.project(Object.assign({}, x, { daysLeft: days }));
  // listening skill from your answers in listening drills and mocks (last 20 per kind)
  const lbits = Object.entries(S.weak || {}).filter(([t]) => t.startsWith("listen:")).map(x => x[1]).join("");
  const la = lbits.length >= 10 ? [...lbits].filter(b => b === "1").length / lbits.length : null;
  const rd = S.drills.read && S.drills.read.n >= 5 ? S.drills.read.ok / S.drills.read.n : null;
  const skillsAt = days => {
    const v = k(V, days), g = k(G, days);
    const out = { vocab: FORECAST.correct(v), grammar: FORECAST.correct(g) };
    out.reading = FORECAST.correct(v * 0.6 + g * 0.4); if (rd !== null) out.reading = 0.6 * out.reading + 0.4 * rd;
    out.listening = FORECAST.correct((v * 0.6 + g * 0.4) * (la === null ? 0.8 : Math.max(0.4, la)));
    return out;
  };
  const now = skillsAt(0), exam = skillsAt(left);
  // blend in recent mock results (they measure you directly), scaled up by how much you'll grow until the exam
  const MOCK = { "文字・語彙": ["vocab"], "文法": ["grammar"], "文法・読解": ["grammar", "reading"], "読解": ["reading"], "聴解": ["listening"] };
  const mk = {}; let mocks = 0;
  S.tests.filter(t => ["full", "official", "listening"].includes(t.kind) && (t.lv || 5) === lv && diffDays(t.date, today()) <= 60).forEach(t => {
    mocks++;
    for (const [sec, [ok, n]] of Object.entries(t.sections || {})) { const ks = MOCK[sec] || (sec.startsWith("聴解") ? ["listening"] : []); ks.forEach(x => { const m = (mk[x] = mk[x] || [0, 0]); m[0] += ok; m[1] += n; }); }
  });
  for (const [x, [ok, n]] of Object.entries(mk)) if (n >= 5) exam[x] = 0.5 * exam[x] + 0.5 * Math.min(1, (ok / n) * (exam[x] / Math.max(0.25, now[x])));
  return { lv, dl, left, V, G, la, rd, mocks, now, exam, score: FORECAST.score(lv, exam) };
}
function forecastAdvice(f) {
  const out = [], need = x => Math.ceil((x.total - x.started) / Math.max(1, f.left - 21)); // finish new material 3 weeks before the exam
  for (const [x, name, t] of [[f.V, "words and kanji", "vocab"], [f.G, "grammar points", "grammar"]]) {
    if (x.started >= x.total) continue;
    const n = need(x), pace = Math.round(x.perDay * 10) / 10, done = x.perDay > 0 ? addDays(today(), Math.ceil((x.total - x.started) / x.perDay)) : null;
    out.push({ t, gap: 1 - f.exam[t], html: `<b>${FC_SKILL[t]}:</b> ${x.started}/${x.total} ${name} started. ${n > x.perDay ? `Learn about <b>${n} a day</b> to finish 3 weeks before the exam (you average ${pace}).` : `At your pace (${pace} a day) you'll have them all by ${fmtDate(done)}.`}` });
  }
  out.push({ t: "listening", gap: 1 - f.exam.listening, html: `<b>Listening:</b> ${f.la === null ? "not enough listening answers yet to judge. " : `${Math.round(f.la * 100)}% right in recent listening practice. `}<a href="#drills/jlisten">JLPT listening practice</a> and 15 minutes of <a href="#handsfree">hands-free</a> or <a href="#watch">Watch</a> a day.` });
  out.push({ t: "reading", gap: 1 - f.exam.reading, html: `<b>Reading:</b> ${f.rd === null ? "" : `${Math.round(f.rd * 100)}% in reading drills. `}A passage a day in <a href="#drills/read">Reading</a> or the <a href="#reader">Reader</a>.` });
  return out.sort((a, b) => b.gap - a.gap);
}
function forecastHTML(compact) {
  if (Object.keys(S.cards).length < 30 || daysToExam() < 0) return compact ? "" : `<section class="card"><h2>Exam forecast</h2><p class="muted small">Appears once you have 30 cards: a rough estimate of your JLPT score on exam day at your current pace.</p></section>`;
  const f = forecastData(), sc = f.score, margin = sc.total - sc.need;
  const verdict = sc.pass ? (margin >= 20 ? `<span class="oktxt">On track to pass</span>` : `<span class="midtxt">Just above the pass line</span>`) : `<span class="badtxt">Below the pass line</span>`;
  if (compact) {
    if (![0, 3].includes(new Date().getDay()) && sc.pass && margin >= 20) return ""; // on Today: every Sunday and Wednesday, or always when it's tight
    const tip = forecastAdvice(f)[0];
    return `<section class="card"><h2>Exam forecast</h2><p>${verdict}: about <b>${sc.total}/${sc.max}</b> on ${fmtDate(S.settings.exam)} (pass ${sc.need}).</p>${tip ? `<p class="small">${tip.html}</p>` : ""}<a class="small" href="#stats">Details in Stats →</a></section>`;
  }
  const row = s => `<div class="row"><span>${esc(s.name)}</span><span class="sp"></span><span class="mbar fcbar"><span class="${s.ok ? (s.pts >= s.min + 15 ? "good" : "mid") : "low"}" style="width:${pct(s.pts, s.max)}%"></span><i style="left:${pct(s.min, s.max)}%" title="section minimum"></i></span><b class="small">${s.pts}/${s.max}</b></div>`;
  return `<section class="card fc"><h2>Exam forecast: N${f.lv} on ${fmtDate(S.settings.exam)}</h2>
    <p>${verdict}: about <b>${sc.total}/${sc.max}</b>. Pass needs ${sc.need} and every section's minimum (the tick on each bar).</p>
    ${sc.secs.map(row).join("")}
    <h3>What would raise it most</h3><ol class="small">${forecastAdvice(f).slice(0, 3).map(a => `<li>${a.html}</li>`).join("")}</ol>
    <p class="small muted">A rough estimate, not a promise: what you know now, what you'll add at your pace over the last 2 weeks, and guessing on the rest (the exam has no penalty for it)${f.mocks ? `, blended with your ${f.mocks} recent mock${f.mocks > 1 ? "s" : ""}` : `. Take a <a href="#test">full mock</a> and the <a href="#drills/jlisten">listening mock</a> to make it more accurate`}. Real JLPT scores are scaled, so expect ±10 points.</p></section>`;
}

// ---- JLPT-style listening (聴解): the four N5/N4 question types, as a timed mock or as practice ----
const LPART = { task: ["課題理解", "Task: what will they do?", 7], point: ["ポイント理解", "Point: listen for one detail", 6], utter: ["発話表現", "Utterance: what do you say?", 5], quick: ["即時応答", "Quick response: pick the reply", 6] };
// N5 uses the N5 set; N4 and above use the N4 set (N3+ add a summary part the app doesn't have yet). Mock sizes follow the real tests.
const lvListen = () => (L() >= 5 ? 5 : 4);
const LSET = () => (lvListen() === 5 ? LISTENING : LISTENING4);
const LCOUNT = { 5: { task: 7, point: 6, utter: 5, quick: 6 }, 4: { task: 8, point: 7, utter: 5, quick: 8 } };
const lmTotal = () => Object.values(LCOUNT[lvListen()]).reduce((a, b) => a + b, 0);
const LPITCH = { F: 1.25, M: 0.8, N: 1 };
const LNUM = ["いち", "に", "さん", "よん"];
let LM = null;
function lmQuestion(part, it) {
  const opts = shuffle(it.opts.map((o, k) => ({ o, k })));
  return { part, it, opts: opts.map(x => x.o), ans: opts.findIndex(x => x.k === 0) };
}
ACTS.lmStart = d => {
  if (!canSpeak()) return alert("Listening needs a Japanese voice. Settings explains how to install one.");
  const parts = d.part ? [d.part] : Object.keys(LPART);
  const qs = parts.flatMap(p => pick(LSET()[p], d.part ? 5 : LCOUNT[lvListen()][p]).map(it => lmQuestion(p, it)));
  LM = { lv: lvListen(), mode: d.part ? "practice" : "exam", qs, i: 0, picks: [], token: 0, phase: "play", start: Date.now(), seen: {} };
  go("#lmock");
};
const lmAlive = tok => LM && LM.token === tok && location.hash === "#lmock";
const lmSay = (t, who = "N") => speakAsync(t, { pitch: LPITCH[who], rate: Math.min(1, S.settings.rate + 0.05) });
const wait = ms => new Promise(r => setTimeout(r, ms));
async function lmPlay() {
  const tok = ++LM.token, q = LM.qs[LM.i], it = q.it;
  LM.phase = "play"; lmPaint();
  const steps = [];
  if (!LM.seen[q.part] && LM.mode === "exam") { LM.seen[q.part] = 1; steps.push([`もんだい${["task", "point", "utter", "quick"].indexOf(q.part) + 1}。`, "N"]); }
  if (q.part === "task" || q.part === "point") { steps.push([it.intro, "N"], ...it.lines.map(([w, t]) => [t, w]), [it.q, "N"]); }
  else if (q.part === "utter") { steps.push([it.q, "N"], ...q.opts.map((o, k) => [`${LNUM[k]}、${o}`, "N"])); }
  else { steps.push([it.line[1], it.line[0]], ...q.opts.map((o, k) => [`${LNUM[k]}、${o}`, it.line[0] === "M" ? "F" : "M"])); }
  for (const [t, who] of steps) { if (!lmAlive(tok)) return; await lmSay(t, who); await wait(450); }
  if (!lmAlive(tok)) return;
  LM.phase = "answer"; LM.deadline = Date.now() + (LM.mode === "exam" ? 12000 : 0); lmPaint();
  if (LM.mode === "exam") {
    const h = setInterval(() => {
      if (!lmAlive(tok) || LM.phase !== "answer") return clearInterval(h);
      const left = Math.ceil((LM.deadline - Date.now()) / 1000), el = $("#lmleft"); if (el) el.textContent = `${Math.max(0, left)} s`;
      if (left <= 0) { clearInterval(h); ACTS.lmPick({ k: -1 }); }
    }, 250);
  }
}
const lmTranscript = q => {
  const it = q.it;
  const lines = q.part === "utter" ? [["N", it.q]] : q.part === "quick" ? [it.line] : [["N", it.intro], ...it.lines, ["N", it.q]];
  return `<div class="lmtx small">${lines.map(([w, t]) => `<div><span class="tag">${w === "F" ? "女" : w === "M" ? "男" : "　"}</span> <span class="jp">${esc(t)}</span> ${sayBtn(t)}</div>`).join("")}${it.en ? `<div class="muted">${esc(it.en)}</div>` : ""}</div>`;
};
function lmPaint() {
  const box = $("#lmbox"); if (!box || !LM) return;
  const q = LM.qs[LM.i], it = q.it, picked = LM.picks[LM.i], done = picked !== undefined, P = LPART[q.part];
  const printed = q.part === "task" || q.part === "point" || (done && LM.mode === "practice");
  box.innerHTML = `<div class="spread small muted"><span>${P[0]} · ${esc(P[1])}</span><span>Q${LM.i + 1}/${LM.qs.length}</span></div>
    <div class="prog"><div style="width:${pct(LM.i, LM.qs.length)}%"></div></div>
    <div class="front">${q.part === "utter" ? `<div class="lmpic" aria-hidden="true">${it.pic}</div><div class="big-en">${esc(it.sit)}</div>` : ""}
      ${q.part === "task" || q.part === "point" ? `<div class="jp">${LM.phase === "play" && !done ? `<span class="muted small">Read the choices while you listen.</span>` : `<b>${esc(it.q)}</b>`}</div>` : ""}
      <div class="small muted">${LM.phase === "play" ? "🔊 Listening…" : done ? "" : `Choose an answer${LM.mode === "exam" ? ` <span id="lmleft"></span>` : ""}`}</div>
      <div class="opts">${q.opts.map((o, k) => { const cls = done && LM.mode === "practice" ? (k === q.ans ? "ok" : k === picked ? "bad" : "") : done && k === picked ? "on" : "";
        return `<button class="opt ${printed ? "jp" : ""} ${cls}" data-act="lmPick" data-k="${k}" ${LM.phase !== "answer" || done ? "disabled" : ""}><span class="k">${k + 1}</span>${printed ? esc(o) : "　"}</button>`; }).join("")}</div></div>
    ${done && LM.mode === "practice" ? `<div class="ans ${picked === q.ans ? "ok" : "bad"}">${picked === q.ans ? "✓ Right" : `✗ It was ${q.ans + 1}: <span class="jp">${esc(q.opts[q.ans])}</span>`}</div>${lmTranscript(q)}<div class="bar"><button class="btn ghost" data-act="lmReplay">↻ Hear it again</button><button class="btn big" data-act="lmNext">Next</button></div>` : ""}
    ${!done && LM.mode === "practice" && LM.phase === "answer" ? `<div class="bar"><button class="btn ghost sm" data-act="lmReplay">↻ Hear it again</button></div>` : ""}`;
}
ACTS.lmPick = d => {
  if (!LM || LM.picks[LM.i] !== undefined || LM.phase !== "answer") return;
  const q = LM.qs[LM.i], k = +d.k, ok = k === q.ans; if (k >= q.opts.length) return; LM.picks[LM.i] = k;
  if (LM.mode === "practice") { drillLog("jlisten", ok, "listen:jlpt"); speechSynthesis.cancel(); LM.token++; lmPaint(); return; }
  weakLog("listen:jlpt", ok); const Lg = logDay(); Lg.dr = (Lg.dr || 0) + 1; save();
  lmPaint(); setTimeout(() => ACTS.lmNext(), 500);
};
ACTS.lmNext = () => { if (!LM) return; LM.i++; if (LM.i >= LM.qs.length) return lmFinish(); lmPlay(); };
ACTS.lmReplay = () => { if (!LM) return; const keep = LM.picks[LM.i]; LM.token++; if (keep !== undefined) { const tok = LM.token; (async () => { const it = LM.qs[LM.i].it, q = LM.qs[LM.i]; const lines = q.part === "quick" ? [it.line] : q.part === "utter" ? [["N", it.q]] : it.lines; for (const [w, t] of lines) { if (!lmAlive(tok)) return; await lmSay(t, w); await wait(350); } })(); } else lmPlay(); };
ACTS.lmQuit = () => { if (LM) LM.token++; speechSynthesis.cancel(); LM = null; go("#drills/jlisten"); };
function lmFinish() {
  speechSynthesis.cancel(); LM.token++;
  const secs = {}; LM.qs.forEach((q, i) => { const k = "聴解・" + LPART[q.part][0], s = (secs[k] = secs[k] || [0, 0]); s[1]++; if (LM.picks[i] === q.ans) s[0]++; });
  const ok = Object.values(secs).reduce((a, s) => a + s[0], 0), n = LM.qs.length, scaled = Math.round((60 * ok) / n);
  const T0lv = LM.lv || 5;
  if (LM.mode === "exam") { S.tests.push({ id: Date.now(), date: today(), kind: "listening", lv: T0lv, sections: secs, pct: pct(ok, n), mins: Math.round((Date.now() - LM.start) / 60000) }); imLog("a", (Date.now() - LM.start) / 1000); save(); fx("done"); }
  const T = LM; LM = null;
  const wrong = T.qs.map((q, i) => [q, i]).filter(([q, i]) => T.picks[i] !== q.ans);
  app().innerHTML = `<section class="card"><h2>${T.mode === "exam" ? `Listening: ${scaled}/60` : `${ok}/${n} right`}</h2>
    ${T.mode === "exam" ? `<p>${scaled >= 19 ? `<span class="oktxt">Above the section minimum (19/60)</span>` : `<span class="badtxt">Below the section minimum (19/60)</span>`}. A real pass also needs 80/180 overall.</p>` : ""}
    <table class="vt">${Object.entries(secs).map(([k, s]) => `<tr><td class="jp">${k.replace("聴解・", "")}</td><td>${s[0]}/${s[1]}</td><td>${bar(pct(s[0], s[1]))}</td></tr>`).join("")}</table>
    ${wrong.length ? `<h3>Listen again to what you missed (${wrong.length})</h3><ol class="wrong">${wrong.map(([q, i]) => `<li><div class="small">Your answer: <span class="badtxt">${T.picks[i] >= 0 ? esc(q.opts[T.picks[i]]) : "(no answer)"}</span> · Correct: <span class="oktxt jp">${esc(q.opts[q.ans])}</span></div>${lmTranscript(q)}</li>`).join("")}</ol>` : "<p>Every answer right!</p>"}
    <div class="bar"><a class="btn" href="#drills/jlisten">Back</a><a class="btn ghost" href="#stats">Exam forecast</a></div></section>`;
}
VIEWS.lmock = () => {
  if (!LM) return go("#drills/jlisten");
  app().innerHTML = `<section class="card session"><div id="lmbox"></div><div class="bar"><a class="small muted" href="#" data-act="lmQuit">Quit</a></div></section>`;
  if (LM.picks[LM.i] === undefined && LM.phase === "play") lmPlay(); else lmPaint();
};
document.addEventListener("keydown", e => {
  if (location.hash !== "#lmock" || !LM || e.target.matches("input,textarea")) return;
  if (/^[1-4]$/.test(e.key)) ACTS.lmPick({ k: +e.key - 1 });
  else if (e.key === "Enter" && LM.mode === "practice" && LM.picks[LM.i] !== undefined) ACTS.lmNext();
});
DRILL_VIEWS.jlisten = () => {
  const lv = lvListen(), c = LCOUNT[lv], last = S.tests.filter(t => t.kind === "listening" && (t.lv || 5) === lv).slice(-3).reverse();
  drillShell("jlisten", `${canSpeak() ? "" : noVoice()}
    <p class="small">The N${lv} listening section has four kinds of question. You hear each conversation <b>once</b>; in parts 3 and 4 even the choices are only spoken, never printed. Women and men are told apart by voice pitch.${lv === 4 ? " N4 conversations are longer and use casual speech and keigo; listen for the change of plan near the end." : ""}</p>
    ${L() < 4 ? `<p class="small muted">There's no N${L()} set yet, so this uses the N4 questions. N${L()} also has a summary part (概要理解).</p>` : ""}
    <div class="tests"><button class="tbtn cur" data-act="lmStart"><b>N${lv} listening mock</b><span>${lmTotal()} questions like the real exam (${c.task} + ${c.point} + ${c.utter} + ${c.quick}), about ${lv === 5 ? 15 : 20} minutes · no replays · 12 seconds to answer · scored out of 60</span></button>
    ${Object.entries(LPART).map(([k, [jp, en]]) => `<button class="tbtn" data-act="lmStart" data-part="${k}"><b><span class="jp">${jp}</span> · ${esc(en)}</b><span>Practice: 5 questions, replay as often as you like, transcript and translation after each</span></button>`).join("")}</div>
    ${last.length ? `<h3>Recent mocks</h3><table class="vt">${last.map(t => `<tr><td>${fmtDate(t.date)}</td><td>${Math.round(t.pct * 0.6)}/60</td><td>${bar(t.pct)}</td></tr>`).join("")}</table>` : ""}
    <p class="small muted">Questions written for this app in the format of the official N${lv} samples. For the real thing, the official sample audio is under <a href="#test">Test</a>.</p>`);
};

// ---- Import your own cards from a spreadsheet or Anki, and export them ----
let IMP = null;
function importHTML() {
  return `<details class="card fold" id="impCard" ${IMP ? "open" : ""}><summary><h2>Import from Anki or a spreadsheet</h2></summary>
    <p class="small muted">A CSV or TSV file with one card per line: Japanese, reading and meaning in any order. From Anki: <b>File → Export → Notes in Plain Text</b> (furigana like <span class="jp">日本[にほん]</span> is understood). Words already in the course become those cards, with their audio, kanji and examples.</p>
    <div class="bar"><label class="btn ghost">Choose file<input type="file" id="impCsv" accept=".csv,.tsv,.txt,text/csv,text/plain" hidden></label><button class="btn ghost" data-act="mexport">Export my cards (.tsv for Anki)</button></div>
    <textarea id="impPaste" class="jp" rows="3" placeholder="…or paste lines here, e.g.&#10;猫,ねこ,cat"></textarea><button class="btn ghost sm" data-act="impPaste">Read pasted lines</button>
    <div id="impBox"></div></details>`;
}
function impLoad(text, name) {
  const rows = CARDIO.parse(text).filter(r => r.some(Boolean));
  if (!rows.length) return alert("No lines found.");
  const g = CARDIO.guess(rows);
  IMP = { rows, w: g.w, r: g.r, e: g.e, note: -1, header: g.header, deck: (name || "Imported").replace(/\.[^.]+$/, "").slice(0, 40), perDay: 20 };
  impPaint();
}
function impPlan() {
  const out = [], seen = new Set(); let skip = 0, dup = 0;
  for (const row of IMP.rows.slice(IMP.header ? 1 : 0)) {
    const raw = (row[IMP.w] || "").trim(); if (!raw || !IS_JP.test(raw)) { skip++; continue; }
    const fu = CARDIO.furigana(raw); let r = IMP.r >= 0 ? (row[IMP.r] || "").trim() : "";
    r = r ? (/[a-z]/i.test(r) && !IS_JP.test(r) ? IME.toKana(r.toLowerCase()) : CARDIO.furigana(r).w) : fu.r || (HAS_KANJI.test(fu.w) ? "" : fu.w);
    const e = IMP.e >= 0 ? (row[IMP.e] || "").trim() : "", note = IMP.note >= 0 ? (row[IMP.note] || "").trim() : "";
    const key = fu.w + "|" + r; if (seen.has(key)) { dup++; continue; } seen.add(key);
    const built = (VOCAB_BY_READING[r] || []).find(i => i.w === fu.w) || (!r && ALL("vocab").map(id => ITEMS[id]).find(i => i.w === fu.w));
    if (built) { if (S.cards[built.id]) dup++; else out.push({ built: built.id }); continue; }
    const id = "c:" + hashId(fu.w + "|" + r); if (S.custom[id]) { dup++; continue; }
    if (!e) { skip++; continue; }
    out.push({ card: { id, w: fu.w, r, e, deck: IMP.deck || "Imported", note, added: today() } });
  }
  return { out, skip, dup };
}
function impPaint() {
  const box = $("#impBox"); if (!box || !IMP) return;
  const n = Math.max(...IMP.rows.slice(0, 50).map(r => r.length)), col = (name, k, opt) => `<label>${name} <select data-imp="${k}">${opt ? `<option value="-1">(none)</option>` : ""}${[...Array(n).keys()].map(i => `<option value="${i}" ${IMP[k] === i ? "selected" : ""}>Column ${i + 1}: ${esc((IMP.rows[IMP.header ? 1 : 0] || [])[i] || "").slice(0, 20)}</option>`).join("")}</select></label>`;
  const plan = impPlan(), nb = plan.out.filter(x => x.built).length, nc = plan.out.length - nb;
  box.innerHTML = `<div class="setform">${col("Japanese", "w")}${col("Reading", "r", 1)}${col("Meaning", "e", 1)}${col("Note", "note", 1)}
    <label class="chk"><input type="checkbox" data-imp="header" ${IMP.header ? "checked" : ""}> The first line is a header</label>
    <label>Deck <input class="search" data-imp="deck" value="${esc(IMP.deck)}"></label>
    <label>New cards a day <span class="small muted">(they're spread out so your reviews don't pile up)</span><input type="number" min="1" max="500" data-imp="perDay" value="${IMP.perDay}" style="width:100px"></label></div>
    <table class="vt small">${IMP.rows.slice(IMP.header ? 1 : 0, (IMP.header ? 1 : 0) + 5).map(r => `<tr><td class="jp">${esc(r[IMP.w] || "")}</td><td class="jp">${esc(IMP.r >= 0 ? r[IMP.r] || "" : "")}</td><td>${esc(IMP.e >= 0 ? r[IMP.e] || "" : "")}</td></tr>`).join("")}</table>
    <p class="small">${nc} new card${nc === 1 ? "" : "s"}${nb ? ` + ${nb} from the course` : ""}${plan.dup ? ` · ${plan.dup} you already have` : ""}${plan.skip ? ` · ${plan.skip} skipped (no Japanese or no meaning)` : ""}${plan.out.length ? ` · spread over ${Math.ceil(plan.out.length / IMP.perDay)} day${plan.out.length > IMP.perDay ? "s" : ""}` : ""}</p>
    <div class="bar"><button class="btn" data-act="impGo" ${plan.out.length ? "" : "disabled"}>Import ${plan.out.length}</button><button class="btn ghost" data-act="impCancel">Cancel</button></div>`;
  $$("[data-imp]", box).forEach(el => el.addEventListener("change", () => { const k = el.dataset.imp; IMP[k] = k === "header" ? el.checked : k === "deck" ? el.value.trim() : k === "perDay" ? Math.max(1, +el.value || 20) : +el.value; impPaint(); }));
}
ACTS.impPaste = () => impLoad($("#impPaste").value, "Imported");
ACTS.impCancel = () => { IMP = null; $("#impBox").innerHTML = ""; };
ACTS.impGo = () => {
  const { out } = impPlan(), per = IMP.perDay;
  out.forEach((x, i) => {
    const id = x.built || x.card.id;
    if (x.card) { S.custom[id] = x.card; addCustom(x.card); }
    S.cards[id] = { due: addDays(today(), Math.floor(i / per)), ivl: 0, s: 0, d: 0, reps: 0, lapses: 0, last: 0, lastDay: null, added: today() };
  });
  CUSTOM_BY_W = null; save(); const deck = IMP.deck; IMP = null;
  alert(`Imported ${out.length} cards. ${Math.min(per, out.length)} are in today's reviews; the rest arrive ${per} a day.`);
  go("#mine/" + encodeURIComponent(deck)); render();
};
ACTS.mexport = () => {
  const cs = Object.values(S.custom); if (!cs.length) return alert("You have no cards of your own yet.");
  const f = x => String(x || "").replace(/[\t\n\r]+/g, " ");
  saveText(`n5-dojo-my-cards-${today()}.tsv`, "#separator:tab\n#html:false\n#columns:Japanese\tReading\tMeaning\tDeck\tNote\n" + cs.map(c => [c.w, c.r, c.e, c.deck || "My cards", c.note || c.src].map(f).join("\t")).join("\n") + "\n", "text/tab-separated-values");
};
{
  const mine = VIEWS.mine;
  VIEWS.mine = a => {
    mine(a); app().insertAdjacentHTML("beforeend", importHTML()); impPaint();
    $("#impCsv").addEventListener("change", async e => { const file = e.target.files[0]; if (file) impLoad(await file.text(), file.name); });
  };
}

// ---- Share text into the Reader: from the phone's share menu (installed web app or Android app) ----
let SHARE_NOTE = null;
function shareIn(title, text, url) {
  title = String(title || "").trim(); text = String(text || "").trim(); url = String(url || "").trim();
  if (!url) { const m = /https?:\/\/\S+/.exec(text); if (m) { url = m[0]; if (!IS_JP.test(text.replace(url, "").replace(title, ""))) text = text.replace(url, "").trim(); } }
  const body = text.replace(url, "").trim();
  if (IS_JP.test(body) && body.replace(/\s/g, "").length > 15) {
    const item = { id: "u" + hashId(body.slice(0, 2000) + Date.now()), title: (title || body.replace(/\s+/g, "").slice(0, 16) + "…").slice(0, 80), text: body.slice(0, 60000), added: today(), url };
    if (rdSave([item, ...rdTexts()].slice(0, 30))) { location.hash = "#reader/" + encodeURIComponent(item.id); return; }
  }
  SHARE_NOTE = { title: title || body, url };
  location.hash = "#reader";
}
{
  const reader = VIEWS.reader;
  VIEWS.reader = id => {
    reader(id); if (id) return;
    const card = $("#rdForm") && $("#rdForm").closest(".card");
    if (SHARE_NOTE && card) {
      const n = SHARE_NOTE; SHARE_NOTE = null;
      card.insertAdjacentHTML("afterbegin", `<div class="note">You shared ${n.url ? `a link: <a href="${esc(n.url)}" target="_blank" rel="noopener">${esc(n.title || n.url)}</a>` : "something without enough Japanese text"}. Open it, select the article text, copy it and paste it below${navigator.clipboard && navigator.clipboard.readText ? " (or tap <b>Paste</b>)" : ""}. Sharing a <b>text selection</b> instead of the link opens it here straight away.</div>`);
      if (n.title && IS_JP.test(n.title)) $("#rdForm").t.value = n.title.slice(0, 80);
    }
    if (navigator.clipboard && navigator.clipboard.readText && $("#rdForm")) {
      const b = document.createElement("button"); b.type = "button"; b.className = "btn ghost"; b.textContent = "📋 Paste"; b.dataset.act = "rdPaste";
      $("#rdForm .bar").appendChild(b);
    }
  };
}
ACTS.rdPaste = async () => {
  try { const t = await navigator.clipboard.readText(); if (!t || !IS_JP.test(t)) return alert("The clipboard has no Japanese text."); $("#rdForm").x.value = t; $("#rdForm").x.focus(); }
  catch { alert("This browser won't let the app read the clipboard. Long-press the box and choose Paste."); }
};
// web share target: the installed app opens n5-dojo.html?title=…&text=…&url=…
function takeShared() {
  const q = new URLSearchParams(location.search);
  if (q.has("text") || q.has("url") || q.has("title")) { history.replaceState(null, "", location.pathname + (location.hash || "#reader")); shareIn(q.get("title"), q.get("text"), q.get("url")); }
  if (window.AndroidApp && typeof AndroidApp.takeShared === "function") { const j = AndroidApp.takeShared(); if (j) { try { const o = JSON.parse(j); shareIn(o.title, o.text, ""); } catch { /* ignore a bad payload */ } } }
}
window.dojoShared = () => { takeShared(); render(); }; // the Android app calls this when something is shared while it's open
