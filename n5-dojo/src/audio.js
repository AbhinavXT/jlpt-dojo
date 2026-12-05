// ---------- Hands-free audio reviews and the pitch accent drill ----------

// ---- Hands-free: your own cards as an audio course. Prompt, a pause to answer out loud, the answer, the answer again. ----
// "speak" mode: English → you say the Japanese. "listen" mode: Japanese → you say the meaning.
// Due cards are graded only when you (or the mic check) say whether you knew it; otherwise they stay due.
const HF_DEF = { mode: "speak", gap: 4, mic: false, sent: true };
const HFO = () => { const o = (S.settings.hf = S.settings.hf || {}); for (const k in HF_DEF) if (!(k in o)) o[k] = HF_DEF[k]; return o; };
let HF = null;
// readings can carry notes like "(を) とお" or "～": speak only the word
const hfJp = it => String(it.r || it.w).replace(/[(（][^)）]*[)）]/g, "").replace(/[～〜]/g, "").trim() || it.w;
const hfMeaning = e => String(e || "").split(/[;；]/).slice(0, 2).join(", ").replace(/\(.*?\)/g, "").trim();
function hfPool() {
  const ok = id => { const it = ITEMS[id]; return it && (it.type === "vocab" || (it.type === "custom" && it.e && (it.r || it.w))); };
  const due = dueIds().filter(ok).slice(0, 40);
  if (due.length >= 5) return { ids: shuffle(due), due: true };
  const recent = Object.keys(S.cards).filter(id => ok(id) && S.cards[id].reps).sort((a, b) => (S.cards[b].last || 0) - (S.cards[a].last || 0)).slice(0, 40);
  return { ids: shuffle([...due, ...recent.filter(id => !due.includes(id))]).slice(0, 30), due: false, nDue: due.length };
}
VIEWS.handsfree = () => {
  const o = HFO(), en = !!EN_VOICE;
  if (HF && HF.running) return hfDraw();
  const pool = hfPool();
  app().innerHTML = `<section class="card"><h2>Hands-free review</h2>
    <p class="small muted">For walking, commuting or chores. The app reads a prompt, waits while you answer out loud, then gives the answer twice${o.sent ? " and an example sentence" : ""}. Your screen stays on while it plays; headphone buttons pause and skip.</p>
    ${!canSpeak() ? `<div class="note">Hands-free needs a Japanese voice. <a href="#settings">How to install one</a>.</div>` : ""}
    <form id="hfForm" class="setform">
      <label>Direction <select name="mode"><option value="speak" ${o.mode === "speak" ? "selected" : ""}>Hear the meaning, say the Japanese (speaking)</option><option value="listen" ${o.mode === "listen" ? "selected" : ""}>Hear the Japanese, say the meaning (listening)</option></select></label>
      ${en ? "" : `<p class="small muted">No English voice found, so English prompts are shown on screen instead of read aloud.</p>`}
      <label>Pause to answer: <b id="hfgv">${o.gap} s</b> <input type="range" name="gap" min="2" max="10" step="1" value="${o.gap}"></label>
      <label class="chk"><input type="checkbox" name="sent" ${o.sent ? "checked" : ""}> Add an example sentence after each word</label>
      ${SPEECH ? `<label class="chk"><input type="checkbox" name="mic" ${o.mic ? "checked" : ""}> Check my answer with the microphone (speaking direction) and grade due cards</label>` : ""}
      <button class="btn big" ${pool.ids.length && canSpeak() ? "" : "disabled"}>▶ Start: ${pool.ids.length} ${pool.due ? "due cards" : "recent words"}</button></form>
    ${pool.ids.length ? "" : `<p class="muted">Learn a few words first: hands-free uses your own vocabulary and saved sentences.</p>`}
    ${!pool.due && pool.ids.length ? `<p class="small muted">Not many cards are due, so this plays words you studied recently as practice (they aren't graded).</p>` : ""}</section>`;
  const f = $("#hfForm");
  f.gap.addEventListener("input", () => ($("#hfgv").textContent = f.gap.value + " s"));
  f.addEventListener("submit", e => {
    e.preventDefault(); Object.assign(o, { mode: f.mode.value, gap: +f.gap.value, sent: f.sent.checked, mic: !!(f.mic && f.mic.checked) }); save();
    hfStart(pool);
  });
};
function hfDraw() {
  const q = HF, it = ITEMS[q.ids[q.i]], shown = q.show || {};
  app().innerHTML = `<section class="card hf"><div class="spread small muted"><span>${q.i + 1} / ${q.ids.length}${q.due ? " · due cards" : " · practice"}</span><span>${q.ok} ✓ · ${q.miss} ✗</span></div>
    <div class="prog"><div style="width:${pct(q.i, q.ids.length)}%"></div></div>
    <div class="hfstage">${it ? `${shown.en ? `<div class="big-en">${esc(hfMeaning(it.e))}</div>` : ""}${shown.jp ? `<div class="jp huge2">${esc(it.type === "vocab" ? vMain(it) : it.w)}</div><div class="jp muted">${esc(it.r || "")}</div>` : ""}<div class="small muted">${esc(q.phase || "")}</div><div class="small">${q.heard || ""}</div>` : ""}</div>
    <div class="grades three"><button class="g g1" data-act="hfmark" data-v="0"><span>✗ Missed</span></button><button class="g g3" data-act="hfmark" data-v="1"><span>✓ Knew it</span></button></div>
    <div class="bar center"><button class="btn" data-act="hfpause">${q.paused ? "▶ Resume" : "❚❚ Pause"}</button><button class="btn ghost" data-act="hfnext">Skip ›</button><button class="btn ghost" data-act="hfstop">■ Stop</button></div></section>`;
}
const SILENCE = (() => { // 1 s of silent WAV: playing it keeps the media session (lock screen / headphone buttons) attached to the page
  const n = 8000, b = new ArrayBuffer(44 + n), v = new DataView(b), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); v.setUint32(4, 36 + n, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, "data"); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
  return () => URL.createObjectURL(new Blob([b], { type: "audio/wav" }));
})();
async function hfStart(pool) {
  HF = { ids: pool.ids, due: pool.due, i: 0, ok: 0, miss: 0, running: true, paused: false, verdict: {}, t0: Date.now() };
  try { HF.lock = navigator.wakeLock && await navigator.wakeLock.request("screen"); } catch { /* not allowed: fine */ }
  try { HF.bg = new Audio(SILENCE()); HF.bg.loop = true; HF.bg.volume = 0.01; await HF.bg.play(); } catch { HF.bg = null; }
  if ("mediaSession" in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: "Hands-free review", artist: "N5 Dojo" });
    const set = (a, f) => { try { navigator.mediaSession.setActionHandler(a, f); } catch { /* unsupported action */ } };
    set("play", () => ACTS.hfpause()); set("pause", () => ACTS.hfpause()); set("nexttrack", () => ACTS.hfnext()); set("stop", () => ACTS.hfstop());
  }
  go("#handsfree"); hfLoop();
}
const hfAlive = q => HF === q && q.running;
const hfWait = (q, ms) => new Promise(res => { const t0 = Date.now(); const h = setInterval(() => { if (!hfAlive(q) || q.skip) { clearInterval(h); return res(); } if (q.paused) return; if (Date.now() - t0 >= ms) { clearInterval(h); res(); } }, 100); });
const hfPaused = q => new Promise(res => { const h = setInterval(() => { if (!hfAlive(q) || !q.paused || q.skip) { clearInterval(h); res(); } }, 150); });
async function hfLoop() {
  const q = HF, o = HFO();
  while (hfAlive(q) && q.i < q.ids.length) {
    const id = q.ids[q.i], it = ITEMS[id], t0 = (q.itemT0 = Date.now()); q.skip = false; q.heard = ""; q.show = {};
    if (!it) { q.i++; continue; }
    const jp = hfJp(it), mean = hfMeaning(it.e), step = async (fn) => { if (q.paused) await hfPaused(q); if (!hfAlive(q) || q.skip) return false; await fn(); return hfAlive(q) && !q.skip; };
    const sayEn = async () => { q.show.en = true; hfRedraw(q); if (!(await speakAsync(mean, { lang: "en" }))) await hfWait(q, 1500); };
    const sayJp = async (rate) => { q.show.jp = true; hfRedraw(q); await speakAsync(jp, { rate }); };
    const ex = o.sent && it.type === "vocab" && (EXAMPLES[`${it.w}|${it.r}`] || []).find(([fu]) => canHear(bare(fu)) || vocabKnownN() > 150);
    const ok = await step(async () => {
      q.phase = o.mode === "speak" ? "What's the Japanese?" : "What does it mean?"; hfRedraw(q);
      if (o.mode === "speak") await sayEn(); else await sayJp();
    }) && await step(async () => {
      q.phase = "Say it out loud…"; hfRedraw(q);
      if (o.mode === "speak" && o.mic && SPEECH) {
        const alts = await new Promise(res => { listenOnce(a => res(a)); setTimeout(() => { try { REC && REC.stop(); } catch { /* ignore */ } }, o.gap * 1000 + 1500); });
        if (alts && hfAlive(q)) { const m = SAY.match(alts, jp, it.w); if (q.verdict[id] === undefined) q.verdict[id] = m.ok; q.heard = m.ok ? `<span class="oktxt">✓ heard it</span>` : `<span class="badtxt">heard: ${esc(m.heard)}</span>`; }
      } else await hfWait(q, o.gap * 1000);
    }) && await step(async () => {
      q.phase = ""; if (o.mode === "speak") { await sayJp(); await hfWait(q, 600); await sayJp(Math.max(0.6, S.settings.rate - 0.15)); }
      else { await sayEn(); await hfWait(q, 400); await sayJp(); }
    }) && await step(async () => { if (ex) { await hfWait(q, 700); q.phase = ex[1]; hfRedraw(q); await speakAsync(plainJa(ex[0])); } await hfWait(q, 900); });
    if (!hfAlive(q)) return; // stopped: hfEnd logged the time
    imLog("a", (Date.now() - t0) / 1000); q.itemT0 = 0;
    hfVerdict(q, id); q.i++; hfRedraw(q);
    if (!ok && !q.skip) break;
  }
  if (HF === q) hfEnd(q);
}
function hfVerdict(q, id) {
  const v = q.verdict[id]; if (v === undefined) return;
  if (v) q.ok++; else q.miss++;
  if (q.due && S.cards[id] && S.cards[id].due <= today()) grade(id, v ? 3 : 1);
}
const hfRedraw = q => { if (HF === q && location.hash === "#handsfree") hfDraw(); };
function hfEnd(q) {
  q.running = false; speechSynthesis.cancel();
  if (q.itemT0) { imLog("a", (Date.now() - q.itemT0) / 1000); q.itemT0 = 0; }
  imFlush();
  try { q.lock && q.lock.release(); } catch { /* already released */ }
  if (q.bg) { q.bg.pause(); URL.revokeObjectURL(q.bg.src); }
  if ("mediaSession" in navigator) ["play", "pause", "nexttrack", "stop"].forEach(a => { try { navigator.mediaSession.setActionHandler(a, null); } catch { /* ignore */ } });
  const graded = q.ok + q.miss;
  if (location.hash === "#handsfree") app().innerHTML = `<section class="card center done-card"><div class="burst" aria-hidden="true">🎧</div><h2>Hands-free done</h2>
    <p>${q.i} item${q.i === 1 ? "" : "s"} · ${Math.round((Date.now() - q.t0) / 60000)} min${graded ? ` · ${q.ok} knew, ${q.miss} missed${q.due ? " (graded)" : ""}` : ""}</p>
    ${q.due && graded < q.i ? `<p class="small muted">Cards you didn't mark stay due for your normal review.</p>` : ""}
    <div class="bar center"><a class="btn" href="#today">Back to Today</a><button class="btn ghost" data-act="hfagain">Another round</button></div></section>`;
  HF = null; autoSync();
}
ACTS.hfmark = d => { if (!HF) return; const id = HF.ids[HF.i]; if (id) HF.verdict[id] = d.v === "1"; HF.heard = d.v === "1" ? `<span class="oktxt">✓ marked as known</span>` : `<span class="badtxt">✗ marked as missed</span>`; hfDraw(); };
ACTS.hfpause = () => { if (!HF) return; HF.paused = !HF.paused; if (HF.paused) speechSynthesis.cancel(); if ("mediaSession" in navigator) navigator.mediaSession.playbackState = HF.paused ? "paused" : "playing"; hfDraw(); };
ACTS.hfnext = () => { if (!HF) return; HF.skip = true; speechSynthesis.cancel(); };
ACTS.hfstop = () => { if (!HF) return; const q = HF; q.running = false; speechSynthesis.cancel(); hfEnd(q); };
ACTS.hfagain = () => { HF = null; render(); };

// ---- Pitch accent drill: say a word with が after it, see your pitch curve over the expected high/low pattern ----
function pitchPool() {
  const has = it => PITCH[`${it.w}|${it.r}`] && !/[～〜]/.test(it.r);
  const known = ALL("vocab").filter(id => S.cards[id] && S.cards[id].reps).map(id => ITEMS[id]).filter(has);
  return known.length >= 8 ? known : [...known, ...ORDER.vocab[5].slice(0, 120).map(id => ITEMS[id]).filter(has)];
}
DRILL_VIEWS.pitch = () => {
  if (!DR || DR.name !== "pitch") { const it = rnd(pitchPool()); DR = { name: "pitch", it }; }
  const q = DR, it = q.it, a = PITCH[`${it.w}|${it.r}`], n = +String(a).split(",")[0], m = ACCENT.morae(it.r), p = ACCENT.pattern(n, m.length);
  q.expect = [...p.morae, p.particle]; q.morae = [...m, "が"];
  const rec = !!(navigator.mediaDevices && window.MediaRecorder);
  drillShell("pitch", `<p class="small muted">Say the word <b>with が after it</b>, the way it's marked: high morae are drawn high. The app draws your voice's pitch over the pattern and checks every rise and fall. ${canSpeak() ? "Listen first; synthetic voices sometimes get pitch wrong, so trust the pattern." : ""}</p>
    <div class="front"><div class="jp huge2">${esc(vMain(it))}</div><div class="big-en">${esc(it.e.split(";")[0])}</div>${pitchHTML(it)}
      <div class="bar center">${sayBtn(it.r + "が")} ${rec ? `<button class="btn big" data-act="pitchrec">● Record</button>` : `<span class="badtxt small">Recording isn't supported in this browser.</span>`}</div>
      <div id="pitchout">${q.out || ""}</div></div>
    <div class="bar center"><button class="btn ghost" data-act="dnext">Next word <span class="k">Enter</span></button></div>`);
};
ACTS.pitchrec = async (d, el) => {
  const q = DR, ms = 1300 + q.morae.length * 380, out = $("#pitchout");
  el.disabled = true; out.innerHTML = `<b class="badtxt">● Recording… say <span class="jp">${esc(q.it.r)}が</span></b>`;
  let url; try { url = await recordClip(ms); } catch (e) { out.textContent = e.message || "Microphone blocked: allow it in the site settings."; el.disabled = false; return; }
  out.textContent = "Analysing…";
  try {
    const AC = window.AudioContext || window.webkitAudioContext, ac = ACX || (ACX = new AC());
    const buf = await ac.decodeAudioData(await (await fetch(url)).arrayBuffer());
    const tr = PITCHA.track(buf.getChannelData(0), buf.sampleRate), st = PITCHA.semis(tr.f0), mm = PITCHA.moraMeans(st, q.morae.length);
    q.clip = url;
    if (!mm) { q.out = `<p class="badtxt">Couldn't hear a voice. Speak a little louder and closer to the mic.</p>`; render(); return; }
    const sc = PITCHA.score(mm.means, q.expect), n = q.expect.findIndex((h, i) => i && !h && q.expect[i - 1]);
    const want = n > 0 ? `a drop after <b class="jp">${esc(q.morae[n - 1])}</b>` : "no drop inside the word (stays up onto が)";
    const got = sc.drop ? `your pitch fell most after <b class="jp">${esc(q.morae[sc.drop - 1])}</b>` : "no clear drop";
    drillLog("pitch", sc.ok, "pitch:");
    q.out = `${pitchSVG(st, mm, q)}<div class="ans ${sc.ok ? "ok" : "bad"}">${sc.total ? (sc.ok ? "✓ Pattern matches" : `✗ ${sc.good}/${sc.total} rises and falls right`) : "Couldn't measure the pattern: try again a bit slower"}</div>
      <p class="small">Expected ${want}; ${got}.${sc.steps.filter(s => !s.ok).map(s => ` Between <span class="jp">${esc(q.morae[s.i - 1])}</span> and <span class="jp">${esc(q.morae[s.i])}</span> it should go ${s.want}.`).join("")}</p>
      <div class="bar center"><button class="btn ghost sm" data-act="playclip">▶ you</button>${sayBtn(q.it.r + "が")}</div>`;
    render();
  } catch (e) { out.textContent = "Couldn't analyse the recording (" + (e.message || e) + ")."; el.disabled = false; }
};
/** Your pitch (line) over the expected pattern (dashed steps), one column per mora. */
function pitchSVG(st, mm, q) {
  const W = 320, H = 120, a = mm.start, b = mm.end, M = q.morae.length, x = i => ((i - a) / Math.max(1, b - a)) * W, y = s => H / 2 - Math.max(-9, Math.min(9, s)) * (H / 22);
  let path = "", pen = false; for (let i = a; i < b; i++) { if (st[i] == null) { pen = false; continue; } path += `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(st[i]).toFixed(1)}`; pen = true; }
  const cw = W / M, exp = q.expect.map((h, i) => `${i ? "L" : "M"}${(i * cw).toFixed(1)},${y(h ? 3 : -3)}L${((i + 1) * cw).toFixed(1)},${y(h ? 3 : -3)}`).join("");
  return `<svg class="pitchsvg" viewBox="0 -14 ${W} ${H + 18}" role="img" aria-label="Your pitch compared with the expected pattern">
    ${q.morae.map((m, i) => `<rect x="${i * cw}" y="0" width="${cw}" height="${H}" class="${i % 2 ? "odd" : ""}"/><text x="${i * cw + cw / 2}" y="-2" text-anchor="middle">${esc(m)}</text>`).join("")}
    <path d="${exp}" class="exp"/><path d="${path}" class="you"/></svg><div class="small muted center">dashed: expected high/low · solid: your voice</div>`;
}
