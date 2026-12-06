// ---------- Immersion: listening/reading time, streak freezes, saved audio clips, the Reader, free sources ----------

// ---- time spent listening and reading (seconds per day, by kind) ----
const IM_KIND = { w: "Watching", m: "Music", a: "Hands-free audio", r: "Reading", t: "Conversation" };
let imDirty = 0;
function imLog(kind, sec) {
  if (!(sec > 0)) return;
  const Lg = logDay(), im = (Lg.im = Lg.im || {}); im[kind] = Math.round(((im[kind] || 0) + sec) * 10) / 10;
  if ((imDirty += sec) >= 15) imFlush();
}
function imFlush() { if (imDirty) { imDirty = 0; save(); } }
window.addEventListener("pagehide", imFlush);
const imGoal = () => Math.max(0, +S.settings.imGoal || 15); // minutes a day
const imMinToday = () => Math.round(imSec(S.log[today()]) / 60);
/** Count time on a page (Reader, conversation) while it's visible and you've touched it in the last 90 s. */
function activeTimer(kind, stillHere) {
  let lastTouch = Date.now(), lastTick = Date.now();
  const touch = () => (lastTouch = Date.now());
  ["pointerdown", "keydown", "scroll", "wheel"].forEach(e => document.addEventListener(e, touch, { passive: true, capture: true }));
  const h = setInterval(() => {
    const now = Date.now();
    if (!stillHere()) { clearInterval(h); ["pointerdown", "keydown", "scroll", "wheel"].forEach(e => document.removeEventListener(e, touch, { capture: true })); imFlush(); return; }
    if (document.visibilityState === "visible" && now - lastTouch < 90000) imLog(kind, Math.min(10, (now - lastTick) / 1000));
    lastTick = now;
  }, 5000);
}

// ---- streak freezes: earn one for every 7 days in a row (keep up to 2); a freeze covers a missed day automatically ----
function streakUpkeep() {
  const F = (S.freeze = S.freeze || { n: 0, at: 0 });
  // 1. cover missed days between your last study day and today, if you have enough freezes
  let d = addDays(today(), -1), gap = [];
  while (gap.length <= 3 && !active(S.log[d]) && !(S.log[d] && S.log[d].fz) && d >= (S.created || today())) { gap.push(d); d = addDays(d, -1); }
  if (gap.length && gap.length <= F.n && active(S.log[d])) { gap.forEach(g => { S.log[g] = Object.assign(S.log[g] || { r: 0, ok: 0, n: 0, sec: 0 }, { fz: 1 }); }); F.n -= gap.length; F.used = (F.used || 0) + gap.length; save(); }
  // 2. award: every 7 more days in a row
  const s = streak(); if (s < F.at) F.at = 0;
  if (s - F.at >= 7) { F.at = s; if (F.n < 2) F.n++; save(); }
}
const freezeHTML = () => { const n = (S.freeze || {}).n || 0; return `<span class="small muted" title="A streak freeze covers one missed day. You earn one every 7 days in a row (up to 2).">🧊 ${n} streak freeze${n === 1 ? "" : "s"}</span>`; };

// ---- saved audio clips (the real line from a show or song), kept in this browser's IndexedDB ----
let CLIPDB = null;
const clipDB = () => CLIPDB || (CLIPDB = new Promise((res, rej) => { if (!window.indexedDB) return rej(new Error("no IndexedDB")); const r = indexedDB.open("n5dojo-clips", 1); r.onupgradeneeded = () => r.result.createObjectStore("clips"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
const clipTx = (mode, f) => clipDB().then(db => new Promise((res, rej) => { const tx = db.transaction("clips", mode), q = f(tx.objectStore("clips")); tx.oncomplete = () => res(q && q.result); tx.onerror = () => rej(tx.error); })).catch(() => null);
const clipPut = (id, blob) => clipTx("readwrite", st => st.put(blob, id));
const clipGet = id => clipTx("readonly", st => st.get(id));
const clipDel = id => clipTx("readwrite", st => st.delete(id));
const canClip = v => !!(v && (v.captureStream || v.mozCaptureStream) && window.MediaRecorder);
/** Play [s, e] of a media element at normal speed and record its sound. Resolves to a Blob, or null. */
async function captureClip(v, s, e) {
  try {
    const stream = (v.captureStream || v.mozCaptureStream).call(v), tracks = stream.getAudioTracks(); if (!tracks.length) return null;
    const rec = new MediaRecorder(new MediaStream(tracks)), parts = [], rate = v.playbackRate;
    rec.ondataavailable = ev => ev.data.size && parts.push(ev.data);
    const done = new Promise(r => (rec.onstop = () => r(parts.length ? new Blob(parts, { type: rec.mimeType || "audio/webm" }) : null)));
    v.playbackRate = 1; v.currentTime = Math.max(0, s); await v.play(); rec.start();
    await new Promise(r => setTimeout(r, Math.min(15000, Math.max(500, (e - s) * 1000 + 200))));
    rec.stop(); v.pause(); v.playbackRate = rate; return await done;
  } catch { return null; }
}
let CLIP_AUDIO = null;
async function playClip(id) { const b = await clipGet(id); if (!b) return false; if (CLIP_AUDIO) CLIP_AUDIO.pause(); CLIP_AUDIO = new Audio(URL.createObjectURL(b)); CLIP_AUDIO.onended = () => URL.revokeObjectURL(CLIP_AUDIO.src); await CLIP_AUDIO.play().catch(() => {}); return true; }
ACTS.clip = d => playClip(d.id);
const clipBtn = it => (it && it.clip ? `<button class="btn ghost sm" data-act="clip" data-id="${esc(it.id)}" title="The original line from the show or song">▶ original</button>` : "");

// ---- free listening and reading by level (all free to use; links open outside the app) ----
const SOURCES = [
  { lv: [5], t: "Comprehensible Japanese (YouTube)", u: "https://www.youtube.com/@cijapanese", d: "Complete-beginner videos with pictures and gestures, no subtitles needed. Start here for listening." },
  { lv: [5, 4], t: "Nihongo con Teppei for Beginners (podcast)", u: "https://nihongoconteppei.com/", d: "Short, slow everyday talk. One a day while walking." },
  { lv: [5, 4], t: "Tadoku free graded readers", u: "https://tadoku.org/japanese/en/free-books-en/", d: "Free picture books in levels 0–5. Level 0–1 fits N5; read in the Reader by pasting the text." },
  { lv: [5, 4], t: "Erin's Challenge! (Japan Foundation)", u: "https://www.erin.jpf.go.jp/en/", d: "Video lessons of school life with subtitles you can switch between Japanese and English." },
  { lv: [5, 4, 3], t: "NHK World: Easy Japanese", u: "https://www3.nhk.or.jp/nhkworld/lesson/en/", d: "Free audio lessons and dialogues from NHK." },
  { lv: [4, 3], t: "NHK News Web Easy", u: "https://www3.nhk.or.jp/news/easy/", d: "Real news in simple Japanese with furigana and audio. Paste an article into the Reader to see how much you know." },
  { lv: [4, 3], t: "Satori Reader (some free stories)", u: "https://www.satorireader.com/", d: "Graded stories with audio and notes." },
  { lv: [3, 2], t: "Nihongo con Teppei (intermediate)", u: "https://nihongoconteppei.com/", d: "Natural-speed monologues on everyday topics." },
  { lv: [3, 2, 1], t: "Anime and dramas with Japanese subtitles", u: "#watch", d: "Use Watch: it tells you how much of an episode you know before you start." },
  { lv: [2, 1], t: "NHK News Web", u: "https://www3.nhk.or.jp/news/", d: "Regular news. Read a few articles a week." },
  { lv: [2, 1], t: "Aozora Bunko", u: "https://www.aozora.gr.jp/", d: "Free classic literature (out of copyright). Paste chapters into the Reader." }
];
function sourcesHTML(lv) {
  const rows = SOURCES.filter(x => x.lv.includes(lv)).concat(SOURCES.filter(x => !x.lv.includes(lv) && x.lv.includes(lv - 1)));
  return `<div class="srcs">${rows.map(x => `<a class="src" href="${esc(x.u)}" ${x.u[0] === "#" ? "" : 'target="_blank" rel="noopener"'}><b>${esc(x.t)}</b> <span class="tag">${x.lv.map(l => "N" + l).join("–")}</span><span class="small muted">${esc(x.d)}</span></a>`).join("")}</div>`;
}

// ---- Watch: where to get videos and Japanese subtitle files ----
const WATCH_FIND = {
  subs: [
    { t: "Jimaku", u: "https://jimaku.cc/", d: "The main archive of Japanese subtitles for anime, by show and episode." },
    { t: "Kitsunekko", u: "https://kitsunekko.net/dirlist.php?dir=subtitles%2Fjapanese%2F", d: "Older archive of Japanese anime subtitles." },
    { t: "YouTube captions with yt-dlp", u: "https://github.com/yt-dlp/yt-dlp", d: "For videos with Japanese captions. Captions someone made by hand beat auto-generated ones.", code: "yt-dlp --list-subs URL\nyt-dlp --write-subs --sub-langs ja --convert-subs srt --skip-download URL" }
  ],
  start: [
    { t: "Comprehensible Japanese", u: "https://www.youtube.com/@cijapanese", d: "Complete-beginner videos with pictures and gestures. Pure listening: no subtitles needed. Start here." },
    { t: "Erin's Challenge!", u: "https://www.erin.jpf.go.jp/en/", d: "Short everyday scenes from the Japan Foundation, with Japanese subtitles on the site." },
    { t: "Chi's Sweet Home", d: "3-minute episodes in simple language. The easiest anime to start Watch with." },
    { t: "Shirokuma Café", d: "Calm, everyday conversation at a relaxed pace." },
    { t: "Yuru Camp", d: "Slow and gentle, with everyday vocabulary." }
  ]
};
function watchFindHTML() {
  const row = x => `<${x.u ? `a class="src" href="${esc(x.u)}" target="_blank" rel="noopener"` : 'div class="src"'}><b>${esc(x.t)}</b><span class="small muted">${esc(x.d)}</span>${x.code ? `<code class="wcode">${esc(x.code)}</code>` : ""}</${x.u ? "a" : "div"}>`;
  return `<h3 class="small">Japanese subtitle files (.srt, .vtt, .ass)</h3><div class="srcs">${WATCH_FIND.subs.map(row).join("")}</div>
    <h3 class="small">Good to start with</h3><div class="srcs">${WATCH_FIND.start.map(row).join("")}</div>
    <p class="small muted">Use a video you're allowed to keep (a disc, a download you're entitled to, or a free channel that allows it). A subtitle file must match the video it was timed for; if lines come a little early or late, fix it under <b>Sync</b>. Early in N5 most lines will be new: pick the episode with the highest known share and study its <b>1 new</b> lines.</p>`;
}

// ---- Reader: any Japanese text (or the built-in passages) with tap-to-look-up, word colours and read-aloud ----
const RD_KEY = "n5dojo.reader";
const rdTexts = () => { try { return JSON.parse(localStorage.getItem(RD_KEY)) || []; } catch { return []; } };
const rdSave = a => { try { localStorage.setItem(RD_KEY, JSON.stringify(a)); return true; } catch { alert("This browser's storage is full: delete an old text first."); return false; } };
const RD_BUILTIN = () => READINGS.map((r, i) => ({ id: "b" + i, title: r.t, text: r.text, en: r.en, lv: r.lv, builtin: true }));
const rdFind = id => RD_BUILTIN().find(x => x.id === id) || rdTexts().find(x => x.id === id);
/** Split text into sentences (keeps the ending punctuation); blank lines become paragraph breaks. */
const rdSplit = text => String(text).replace(/\r/g, "").split(/\n\s*\n/).map(p => (p.replace(/\n/g, "").match(/[^。！？!?]+[。！？!?」』）)]*|[^。！？!?]+$/g) || []).map(x => x.trim()).filter(Boolean)).filter(p => p.length);
let RD = null;
// Known share of each passage in the list: computed lazily, kept in memory only (re-computed when your cards or marks change)
let RD_SORT = false; const RD_COV = new Map();
const rdStamp = () => `${Object.keys(S.cards).length}:${Object.keys(S.kw || {}).length}:${Object.values(S.log || {}).reduce((n, d) => n + (d.r || 0), 0)}:${WNLP ? 1 : 0}`;
function rdCov(x) {
  const st = rdStamp(), c = RD_COV.get(x.id); if (c && c.st === st) return c.cov;
  const cov = kwStats(rdSplit(plainJa(x.text)).flat().map(t => wWords(t))).cov; RD_COV.set(x.id, { st, cov }); return cov;
}
const rdCovCell = x => { const c = RD_COV.get(x.id); return c && c.st === rdStamp() ? (c.cov.n ? `<span class="small">Known <b>${c.cov.pct}%</b></span>${covBar(c.cov)}` : `<span class="small muted">no words</span>`) : `<span class="small muted">…</span>`; };
// sorts what is already computed (the idle fill below computes the rest and re-sorts as it goes); never computes passages itself
const rdOrder = xs => { if (!RD_SORT) return xs; const st = rdStamp(); const it = xs.map(x => { const c = RD_COV.get(x.id); return { x, pct: c && c.st === st && c.cov.n ? c.cov.pct : undefined }; }); return MINE.readNextSort(it).map(o => o.x); };
VIEWS.reader = id => {
  if (id) return rdOpen(decodeURIComponent(id));
  RD = null; const mine = rdOrder(rdTexts()), lv = L();
  app().innerHTML = `<section class="card"><h2>Reader</h2>
    <p class="small muted">Paste any Japanese text (a news article, a graded reader, a manga chapter you typed) or open a passage below. Every word is coloured by whether you know it, tap one for its meaning, hear each sentence, and save sentences as cards. Reading time counts toward your day.</p>
    <form id="rdForm" class="setform"><label>Title <input name="t" class="search" placeholder="e.g. NHK Easy: weather" autocomplete="off"></label>
      <label>Japanese text <textarea name="x" class="jp" rows="6" required placeholder="Paste Japanese here"></textarea></label>
      <div class="bar"><button class="btn">Open in Reader</button><label class="btn ghost">Open a .txt file<input type="file" id="rdFile" accept=".txt,text/plain" hidden></label></div></form></section>
  ${mine.length ? `<section class="card"><h2>Your texts</h2>${mine.map(x => `<div class="row rdl-row"><a href="#reader/${encodeURIComponent(x.id)}" class="jp">${esc(x.title)}</a><span class="small muted">${fmtDate(x.added)}</span><span class="rdk" data-cov="${esc(x.id)}">${rdCovCell(x)}</span><span class="sp"></span><button class="btn ghost sm" data-act="rdDel" data-id="${esc(x.id)}" aria-label="Delete">✕</button></div>`).join("")}</section>` : ""}
  <section class="card"><h2>Graded passages</h2><p class="small muted">Written for this app, N5 to N1. Choose Easier, Normal or Harder support when you open one. "Known" counts words you know or are learning; around 90% is comfortable.</p>
    <div class="bar"><button class="pill sm tg ${RD_SORT ? "on" : ""}" data-act="rdSort" aria-pressed="${RD_SORT}">Read next</button><span class="small muted">${RD_SORT ? "Sorted: closest to 90% known first" : "Sort by how much you already know"}</span></div>
    ${RD_SORT ? rdOrder(RD_BUILTIN()).map(x => `<div class="row rdl-row"><span class="tag">N${x.lv}</span><a href="#reader/${x.id}" class="jp">${esc(x.title)}</a><span class="rdk" data-cov="${x.id}">${rdCovCell(x)}</span></div>`).join("")
      : LEVELS.map(l => { const xs = RD_BUILTIN().filter(x => x.lv === l); return xs.length ? `<div class="rdl-grp"><span class="tag">N${l}</span>${xs.map(x => `<div class="row rdl-row"><a href="#reader/${x.id}" class="jp">${esc(x.title)}</a><span class="rdk" data-cov="${x.id}">${rdCovCell(x)}</span></div>`).join("")}</div>` : ""; }).join("")}</section>
  <section class="card"><h2>Free things to read and listen to</h2><p class="small muted">For N${lv} and just below. Paste texts into the Reader; use Watch for videos with subtitle files.</p>${sourcesHTML(lv)}</section>`;
  const pend = [...RD_BUILTIN(), ...rdTexts()].filter(x => !$(`[data-cov="${x.id}"]`) ? false : $(`[data-cov="${x.id}"]`).textContent === "…");
  let did = 0; const fill = () => { if (!$("#rdForm")) return; const x = pend.shift(); if (!x) { if (did && RD_SORT) render(); return; } did++; rdCov(x); const el = $(`[data-cov="${x.id}"]`); if (el) el.innerHTML = rdCovCell(x); setTimeout(fill, 0); };
  setTimeout(fill, 0);
  const f = $("#rdForm"), add = (title, text) => {
    if (!IS_JP.test(text)) return alert("That doesn't contain any Japanese.");
    const item = { id: "u" + hashId(text.slice(0, 2000) + Date.now()), title: title || text.replace(/\s+/g, "").slice(0, 16) + "…", text: text.slice(0, 60000), added: today() };
    if (rdSave([item, ...rdTexts()].slice(0, 30))) go("#reader/" + encodeURIComponent(item.id));
  };
  f.addEventListener("submit", e => { e.preventDefault(); add(f.t.value.trim(), f.x.value.trim()); });
  $("#rdFile").addEventListener("change", async e => { const file = e.target.files[0]; if (file) add(file.name.replace(/\.[^.]+$/, ""), (await file.text()).trim()); });
};
ACTS.rdSort = () => { RD_SORT = !RD_SORT; render(); };
ACTS.rdDel = d => { if (confirm("Delete this text?")) { rdSave(rdTexts().filter(x => x.id !== d.id)); render(); } };
// support: easy = furigana on every kanji, English shown, slower audio; normal = furigana only on kanji you haven't learned; hard = no furigana, no colours, no English
function rdOpen(id) {
  const doc = rdFind(id); if (!doc) return go("#reader");
  if (!RD || RD.id !== id) RD = { id, doc, paras: rdSplit(doc.text), words: null, sup: S.settings.rdSup || "normal", showEn: false };
  const sup = RD.sup;
  app().innerHTML = `<section class="card rdcard"><div class="spread small muted"><a href="#reader">← Reader</a><span id="rdstat"></span></div>
    <h2 class="jp">${esc(doc.title)} ${doc.lv ? `<span class="tag">N${doc.lv}</span>` : ""}</h2>
    <div class="wctl small"><span class="muted">Support</span>${[["easy", "Easier"], ["normal", "Normal"], ["hard", "Harder"]].map(([k, l]) => `<button class="pill sm tg ${sup === k ? "on" : ""}" data-rs="${k}" aria-pressed="${sup === k}">${l}</button>`).join("")}
      <span class="sp"></span>${canSpeak() ? `<span class="rdplay"><button class="btn sm" data-rd="all">▶ Read all</button><button class="btn ghost sm" data-rd="stop" aria-label="Stop reading">■</button></span>` : ""}</div>
    <div id="rdkw"></div><div id="rdtext" class="rdtext jp sup-${sup}"></div>
    ${doc.en ? `<details class="small" ${sup === "easy" ? "open" : ""}><summary>English translation</summary><p>${esc(doc.en)}</p></details>` : ""}</section>
    <div id="wsheet" class="wsheet" role="dialog" aria-label="Word details"></div>`;
  const box = $("#rdtext"), stat = t => ($("#rdstat").textContent = t || "");
  const draw = () => {
    const flat = RD.words.flat(), st = sup === "hard" ? null : kwStats(flat);
    $("#rdkw").innerHTML = st ? kwPanelHTML(st, "text") : "";
    let k = 0; const known = knownSets().kanji;
    box.innerHTML = RD.paras.map((p, pi) => `<p>${p.map((sent, si) => { const ws = RD.words[pi][si], per = st ? st.per[k] : null, li = k++, sid = "r:" + hashId(sent);
      return `<span class="rs ${RD.cur === li ? "on" : ""}" data-l="${li}">${ws.map((w, j) => rdTok(w, li, j, per ? per[j] : null, sup, known)).join("")}<button class="rsb" data-rp="${li}" aria-label="Hear this sentence">▶</button><button class="rsb ${S.custom[sid] ? "on" : ""}" data-rsave="${li}" aria-label="Save sentence as a card">${S.custom[sid] ? "★" : "☆"}</button></span>`; }).join("")}</p>`).join("");
  };
  const tokenise = () => { RD.words = RD.paras.map(p => p.map(x => wWords(x))); RD.flat = RD.words.flat(); RD.sents = RD.paras.flat(); };
  KW_REFRESH = () => { const y = window.scrollY; draw(); window.scrollTo(0, y); };
  if (!WNLP) { stat("Loading dictionary…"); loadNLP().then(n => { WNLP = n; if (!$("#rdtext") || !RD || RD.id !== id) return; stat(""); tokenise(); draw(); }); }
  tokenise(); draw();
  $$(".rdcard [data-rs]").forEach(b => b.addEventListener("click", () => { RD.sup = S.settings.rdSup = b.dataset.rs; save(); rdOpen(id); }));
  let reading = false;
  const sayLine = async li => { RD.cur = li; $$(".rs.on", box).forEach(e => e.classList.remove("on")); const el = box.querySelector(`[data-l="${li}"]`); if (el) { el.classList.add("on"); el.scrollIntoView({ block: "center", behavior: "smooth" }); } return speakAsync(RD.sents[li], { rate: sup === "easy" ? Math.min(S.settings.rate, 0.75) : undefined }); };
  $$(".rdcard [data-rd]").forEach(b => b.addEventListener("click", async () => {
    if (b.dataset.rd === "stop") { reading = false; speechSynthesis.cancel(); return; }
    reading = true; for (let li = Math.max(0, RD.cur || 0); li < RD.sents.length && reading && $("#rdtext"); li++) { await sayLine(li); await new Promise(r => setTimeout(r, 250)); }
    reading = false;
  }));
  box.addEventListener("click", e => {
    const p = e.target.closest("[data-rp]"); if (p) { reading = false; sayLine(+p.dataset.rp); return; }
    const sv = e.target.closest("[data-rsave]"); if (sv) { rdSaveSent(+sv.dataset.rsave, doc); draw(); return; }
    const tk = e.target.closest("[data-w]"); if (tk) { const [li, j] = tk.dataset.w.split(".").map(Number); const ws = RD.flat[li]; W.selCtx = { sentence: RD.sents[li], fu: ws.map(x => [x.t, x.r || ""]), h: j, en: "", src: doc.title }; wSheet(ws[j]); }
  });
  activeTimer("r", () => !!$("#rdtext") && RD && RD.id === id);
}
function rdTok(w, li, wi, st, sup, known) {
  if (w.pos === "記号" || !IS_JP.test(w.t)) return `<span class="tok">${esc(w.t)}</span>`;
  const showFuri = sup === "easy" || (sup === "normal" && [...w.t].some(c => HAS_KANJI.test(c) && !known.has(c)));
  return `<span class="tok${st ? " kw-" + st : ""}" data-w="${li}.${wi}">${showFuri ? furiHTML(w.t, w.r) : esc(w.t)}</span>`;
}
function rdSaveSent(li, doc) {
  const sent = RD.sents[li], ws = RD.flat[li] || [], id = "r:" + hashId(sent);
  if (S.custom[id]) { if (confirm("Remove this sentence from your cards?")) deleteCustom(id); return; }
  saveCustom({ id, w: sent, r: ws.map(x => (x.r || (HAS_KANJI.test(x.t) ? "" : x.t))).join("") || sent, fu: ws.map(x => [x.t, x.r || ""]), e: "", deck: `Reader: ${doc.title}`.slice(0, 60), src: doc.title, added: today() });
}

// ---- immersion summary (Stats) and today's row (Today) ----
function immersionHTML() {
  const days = []; for (let k = 13; k >= 0; k--) days.push(addDays(today(), -k));
  const tot = {}, all = Object.values(S.log); let study = 0, imAll = 0;
  all.forEach(Lg => { study += Lg.sec || 0; Object.entries(Lg.im || {}).forEach(([k, v]) => { tot[k] = (tot[k] || 0) + v; imAll += v; }); });
  const wk = days.slice(-7).reduce((a, d) => a + imSec(S.log[d]), 0), maxD = Math.max(imGoal() * 60, ...days.map(d => imSec(S.log[d])));
  const goalH = parseInt(String(LV[L()].hours).replace(/[^0-9–]/g, ""), 10) || 0, hours = (study + imAll) / 3600;
  return `<section class="card"><h2>Listening and reading</h2>
    <div class="stats3"><div><b>${Math.round(wk / 60)}</b><span>min this week</span></div><div><b>${(imAll / 3600).toFixed(1)}</b><span>hours in total</span></div><div><b>${hours.toFixed(1)}</b><span>hours of all study${goalH ? ` of ~${goalH} for N${L()}` : ""}</span></div></div>
    ${imAll ? `<div class="chart im">${days.map(d => { const v = imSec(S.log[d]); return `<div title="${d}: ${Math.round(v / 60)} min"><span style="height:${pct(v, maxD)}%"></span></div>`; }).join("")}</div><div class="small muted spread"><span>${fmtDate(days[0])}</span><span>daily goal ${imGoal()} min</span><span>today</span></div>
      <p class="small">${Object.entries(tot).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${IM_KIND[k] || k} <b>${Math.round(v / 60)}</b> min`).join(" · ")}</p>`
      : `<p class="small muted">Time in <a href="#watch">Watch</a>, the <a href="#reader">Reader</a>, <a href="#handsfree">hands-free audio</a> and <a href="#talk">conversation</a> shows up here. Five minutes of it also counts as a study day for your streak.</p>`}
    ${goalH ? `<div class="mbar wide"><span class="mid" style="width:${Math.min(100, pct(hours, goalH))}%"></span></div><p class="small muted">Rough total study time to reach N${L()} without a kanji background: ${LV[L()].hours} hours. Listening and reading count.</p>` : ""}</section>`;
}
function immersionRow() {
  const m = imMinToday(), g = imGoal();
  return `<h3>4 · Listen and read <span class="muted small">~${g} min</span></h3>
    <div class="row"><span>${m >= g ? `<b>${m} min</b> today ✓` : `<b>${m}</b> of ${g} min today`}</span><span class="sp"></span><a class="btn ghost sm" href="#handsfree">Hands-free</a><a class="btn ghost sm" href="#reader">Read</a><a class="btn ghost sm" href="#watch">Watch</a></div>`;
}
