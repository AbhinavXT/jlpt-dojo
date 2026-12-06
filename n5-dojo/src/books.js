// ---------- Books with audio: a graded reader's pages (images) + its narration, read along page by page ----------
// Made for free graded readers such as Tadoku's (pages as images, one MP3 per book). Files stay in this browser (IndexedDB), never in exports.
const BK_KEY = "n5dojo.books";
const bkList = () => { try { return JSON.parse(localStorage.getItem(BK_KEY)) || []; } catch { return []; } };
const bkSave = a => { try { localStorage.setItem(BK_KEY, JSON.stringify(a)); return true; } catch { alert("This browser's storage is full: delete a book first."); return false; } };
const bkGet = id => bkList().find(b => b.id === id);
const bkPut = b => bkSave(bkList().map(x => (x.id === b.id ? b : x)));
/** Page texts: blank-line-separated blocks, or "--- " lines between pages. */
const bkPages = text => String(text || "").replace(/\r/g, "").replace(/^\s*-{3,}.*$/gm, "\n").split(/\n\s*\n/).map(x => x.trim()).filter(Boolean);
const natCmp = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });

function booksHTML() {
  const bs = bkList();
  return `<section class="card" id="bkCard"><h2>Books with audio</h2>
    <p class="small muted">A graded reader's pages plus its narration, like the free books on <a href="https://tadoku.org/japanese/free-books-en/" target="_blank" rel="noopener">Tadoku</a> (save the page images from <i>Read for free</i>, and the book's MP3). Tap along once to mark the page turns; after that the audio turns the pages for you. Add the text too and every word gets its colour and meaning.</p>
    ${bs.length ? bs.map(b => `<div class="row"><a href="#book/${encodeURIComponent(b.id)}" class="jp">${esc(b.title)}</a><span class="small muted">${b.pages} pages${b.audio ? " · audio" : ""}${b.times && b.times.length ? " · timed" : ""}</span><span class="sp"></span><button class="btn ghost sm" data-act="bkDel" data-id="${esc(b.id)}" aria-label="Delete">✕</button></div>`).join("") : ""}
    <details class="wpaste" ${bs.length ? "" : "open"}><summary class="small">Add a book</summary>
      <form id="bkForm" class="setform"><label>Title <input name="t" class="search jp" placeholder="e.g. おばあちゃんがいない" autocomplete="off"></label>
        <label>Page images <span class="small muted">(pick them all at once; they're ordered by file name)</span><input type="file" name="img" accept="image/*" multiple required></label>
        <label>Narration <span class="small muted">(optional: the book's MP3)</span><input type="file" name="aud" accept="audio/*,.mp3,.m4a"></label>
        <label>Text <span class="small muted">(optional: one block per page, separated by a blank line)</span><textarea name="x" class="jp" rows="4" placeholder="Page 1 text&#10;&#10;Page 2 text"></textarea></label>
        <button class="btn">Add book</button><span class="small muted" id="bkstat"></span></form></details>
    <p class="small muted">Tadoku's books are free for personal reading (CC BY-NC-ND); keep them for your own study.</p></section>`;
}
function booksWire() {
  const f = $("#bkForm"); if (!f) return;
  f.addEventListener("submit", async e => {
    e.preventDefault();
    const imgs = [...f.img.files].sort((a, b) => natCmp(a.name, b.name)); if (!imgs.length) return;
    const id = "bk" + Date.now().toString(36), aud = f.aud.files[0], st = $("#bkstat");
    st.textContent = "Saving…";
    for (let i = 0; i < imgs.length; i++) if ((await clipPut(`${id}:p${i}`, imgs[i])) === null && !window.indexedDB) return alert("This browser can't store files.");
    if (aud) await clipPut(`${id}:a`, aud);
    const title = f.t.value.trim() || (aud ? aud.name : imgs[0].name).replace(/\.[^.]+$/, "").replace(/^f\d+[a-z]-/, "");
    const b = { id, title, pages: imgs.length, audio: !!aud, text: f.x.value.trim() ? bkPages(f.x.value) : [], times: [], added: today() };
    if (bkSave([b, ...bkList()])) go("#book/" + id);
  });
}
ACTS.bkDel = async d => {
  const b = bkGet(d.id); if (!b || !confirm(`Delete "${b.title}" and its files from this browser?`)) return;
  for (let i = 0; i < b.pages; i++) await clipDel(`${b.id}:p${i}`); await clipDel(`${b.id}:a`);
  bkSave(bkList().filter(x => x.id !== b.id)); render();
};
{
  const reader = VIEWS.reader;
  VIEWS.reader = id => { reader(id); if (id) return; const first = $(".card"); if (first) { first.insertAdjacentHTML("afterend", booksHTML()); booksWire(); } };
}

let BK = null;
const BK_URLS = []; const bkFree = () => { while (BK_URLS.length) URL.revokeObjectURL(BK_URLS.pop()); };
VIEWS.book = async id => {
  id = decodeURIComponent(id || ""); const b = bkGet(id); if (!b) return go("#reader");
  if (!BK || BK.id !== id) { bkFree(); BK = { id, page: 0, syncing: false, pauseEach: !!S.settings.bkPause, imgs: [] }; }
  const audio = b.audio ? await clipGet(`${id}:a`) : null;
  if (location.hash !== "#book/" + encodeURIComponent(id)) return;
  const timed = b.times && b.times.length === b.pages;
  app().innerHTML = `<section class="card bkcard"><div class="spread small muted"><a href="#reader">← Reader</a><span id="bkp"></span></div>
    <h2 class="jp">${esc(b.title)}</h2>
    <div class="bkpage"><button class="bknav" data-bk="prev" aria-label="Previous page">‹</button><img id="bkimg" alt="Page"><button class="bknav" data-bk="next" aria-label="Next page">›</button></div>
    ${audio ? `<audio id="bka" preload="auto"></audio>
      <div class="wbar"><div class="wseek"><span id="bk0">0:00</span><input type="range" id="bkseek" min="0" max="1000" value="0" aria-label="Position"><span id="bk1">0:00</span></div>
        <div class="wtrans"><button class="wic" data-bk="play" aria-label="Play this page from its start" title="This page again">↺</button><button class="wic" data-bk="prev" aria-label="Previous page">⏮</button>
          <button class="wplay" id="bkpp" data-bk="pp" aria-label="Play">▶</button><button class="wic" data-bk="next" aria-label="Next page">⏭</button><button class="wic wspd" data-bk="rate" title="Speed">${S.settings.bkRate || 1}×</button></div></div>
      ${BK.syncing ? `<div class="wtap"><div class="small"><b>Time the pages:</b> play, then tap <b>Page turns</b> the moment each new page starts.</div><div class="wctl"><button class="btn wtap-go" data-bk="mark">● Page turns</button><button class="btn ghost sm" data-bk="cancel">Cancel</button></div></div>`
        : `<div class="wtools"><button class="wtool" data-bk="sync"><i>⏱</i>${timed ? "Re-time pages" : "Time the pages"}</button>${timed ? `<button class="wtool tg ${BK.pauseEach ? "on" : ""}" data-bk="pause" aria-pressed="${BK.pauseEach}"><i>⏸</i>Pause each page</button>` : ""}</div>`}`
      : `<p class="small muted">No narration for this book.</p>${canSpeak() && b.text.length ? `<div class="bar center"><button class="btn" data-bk="play">▶ Read this page aloud</button></div>` : ""}`}
    <div id="bktext" class="rdtext jp"></div></section>
    <div id="wsheet" class="wsheet" role="dialog" aria-label="Word details"></div>`;
  const a = $("#bka"), img = $("#bkimg");
  if (a && audio) { const u = URL.createObjectURL(audio); BK_URLS.push(u); a.src = u; a.playbackRate = S.settings.bkRate || 1; }
  const pageAt = t => { let p = 0; (b.times || []).forEach((s, i) => { if (t + 0.05 >= s) p = i; }); return p; };
  const endOf = p => (b.times[p + 1] != null ? b.times[p + 1] : Infinity);
  let words = [], bsents = [];
  const show = async p => {
    BK.page = Math.max(0, Math.min(b.pages - 1, p)); $("#bkp").textContent = `Page ${BK.page + 1} / ${b.pages}`;
    if (!BK.imgs[BK.page]) { const blob = await clipGet(`${id}:p${BK.page}`); if (blob) { BK.imgs[BK.page] = URL.createObjectURL(blob); BK_URLS.push(BK.imgs[BK.page]); } }
    if (img) img.src = BK.imgs[BK.page] || "";
    const t = b.text[BK.page] || "", box = $("#bktext"); if (!box) return;
    if (!t) { box.innerHTML = ""; return; }
    const sents = bsents = rdSplit(t).flat(); words = sents.map(x => wWords(x)); const st = kwStats(words), known = knownSets().kanji;
    box.innerHTML = sents.map((s, li) => `<span class="rs">${words[li].map((w, j) => rdTok(w, li, j, st.per[li] ? st.per[li][j] : null, "normal", known)).join("")}</span>`).join("");
  };
  KW_REFRESH = () => show(BK.page);
  if (!WNLP) loadNLP().then(n => { WNLP = n; if ($("#bktext")) show(BK.page); });
  await show(BK.page);
  const playPage = async () => {
    if (a && timed) { a.currentTime = b.times[BK.page]; BK.stopAt = BK.pauseEach ? endOf(BK.page) : null; a.play().catch(() => {}); return; }
    if (a) { a.play().catch(() => {}); return; }
    for (const s of rdSplit(b.text[BK.page] || "").flat()) { if (!(await speakAsync(s))) break; }
  };
  $(".bkcard").addEventListener("click", e => {
    const t = e.target.closest("[data-bk]"); const tk = e.target.closest("[data-w]");
    if (tk && words.length) { const [li, j] = tk.dataset.w.split(".").map(Number); W.selCtx = { sentence: bsents[li], fu: words[li].map(x => [x.t, x.r || ""]), h: j, en: "", src: b.title }; wSheet(words[li][j]); return; }
    if (!t) return;
    const k = t.dataset.bk;
    if (k === "pp") { if (a.paused) { BK.stopAt = null; a.play().catch(() => {}); } else a.pause(); return; }
    if (k === "rate") { const P = [0.75, 0.9, 1], r = P.find(x => x > (S.settings.bkRate || 1) + 0.001) || P[0]; S.settings.bkRate = a.playbackRate = r; save(); t.textContent = r + "×"; t.classList.toggle("on", r !== 1); return; }
    if (k === "prev" || k === "next") { const p = BK.page + (k === "next" ? 1 : -1); show(p); if (a && timed && !a.paused) { a.currentTime = b.times[BK.page]; BK.stopAt = BK.pauseEach ? endOf(BK.page) : null; } }
    else if (k === "play") playPage();
    else if (k === "pause") { BK.pauseEach = S.settings.bkPause = !BK.pauseEach; save(); render(); }
    else if (k === "sync") { BK.syncing = true; BK.marks = [0]; show(0); render(); }
    else if (k === "cancel") { BK.syncing = false; render(); }
    else if (k === "mark") {
      if (a.paused) { if (BK.marks.length === 1) a.currentTime = 0; a.play().catch(() => {}); return; }
      BK.marks.push(Math.max(BK.marks[BK.marks.length - 1] + 0.3, a.currentTime - 0.2)); show(BK.marks.length - 1);
      if (BK.marks.length >= b.pages) { b.times = BK.marks; bkPut(b); BK.syncing = false; render(); }
    }
  });
  if (img) {
    let x0 = null; img.addEventListener("pointerdown", e => (x0 = e.clientX));
    img.addEventListener("pointerup", e => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 40) $(`[data-bk=${dx < 0 ? "next" : "prev"}]`).click(); });
  }
  if (a) {
    const pp = $("#bkpp"), sk = $("#bkseek"), mmss = x => (isFinite(x) ? `${Math.floor(x / 60)}:${z2(Math.floor(x % 60))}` : "0:00"); let drag = false;
    const ui = () => { if (pp) { pp.textContent = a.paused ? "▶" : "❚❚"; pp.setAttribute("aria-label", a.paused ? "Play" : "Pause"); } if (sk && !drag && sk.isConnected) { sk.value = a.duration ? Math.round((1000 * a.currentTime) / a.duration) : 0; sk.style.setProperty("--p", sk.value / 10 + "%"); $("#bk0").textContent = mmss(a.currentTime); $("#bk1").textContent = mmss(a.duration); } };
    ["play", "pause", "ended", "timeupdate", "loadedmetadata"].forEach(ev => a.addEventListener(ev, ui));
    if (sk) { sk.addEventListener("input", () => { drag = true; sk.style.setProperty("--p", sk.value / 10 + "%"); }); sk.addEventListener("change", () => { drag = false; if (a.duration) { BK.stopAt = null; a.currentTime = (sk.value / 1000) * a.duration; } }); }
    const rb = $("[data-bk=rate]"); if (rb) rb.classList.toggle("on", (S.settings.bkRate || 1) !== 1);
  }
  if (a) a.addEventListener("timeupdate", () => {
    if (BK.syncing) return;
    if (BK.stopAt != null && a.currentTime >= BK.stopAt - 0.05) { a.pause(); BK.stopAt = null; return; }
    if (timed) { const p = pageAt(a.currentTime); if (p !== BK.page) show(p); }
  });
  // time: narration playing counts as listening, otherwise looking at the page counts as reading
  let touch = Date.now(); const tch = () => (touch = Date.now()); document.addEventListener("pointerdown", tch, { passive: true });
  const h = setInterval(() => {
    if (!$(".bkcard") || !BK || BK.id !== id) { clearInterval(h); document.removeEventListener("pointerdown", tch); imFlush(); if (a) a.pause(); return; }
    if (a && !a.paused) imLog("a", 5); else if (document.visibilityState === "visible" && Date.now() - touch < 90000) imLog("r", 5);
  }, 5000);
};
