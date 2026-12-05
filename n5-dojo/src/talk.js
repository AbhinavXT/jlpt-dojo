// ---------- Conversation partner (optional): role-plays at your level through the Claude API, with your own API key ----------
// The key stays in this browser's localStorage under its own name: it is never in progress exports or Gist sync.
// The page has no server and no build step for npm packages, so it calls the Messages API with fetch.
const AI_KEY = "n5dojo.ai", TALK_KEY = "n5dojo.talk";
const AI_MODELS = [["claude-opus-5-5", "Claude Opus 5.5 (best replies)"], ["claude-sonnet-5-5", "Claude Sonnet 5.5 (faster, cheaper)"], ["claude-haiku-5-5", "Claude Haiku 5.5 (cheapest)"]];
const aiCfg = () => { try { return JSON.parse(localStorage.getItem(AI_KEY)) || {}; } catch { return {}; } };
const setAi = c => localStorage.setItem(AI_KEY, JSON.stringify(c));
const SCENES = [
  ["intro", "Introduce yourself", "You are a friendly Japanese university student meeting the learner at a language exchange. Ask their name, where they're from, their job or studies and hobbies."],
  ["cafe", "Order at a café", "You are a café clerk in Tokyo. Greet the customer, take their order (drinks, food, size, eat in or take out), say the price and thank them."],
  ["konbini", "At a convenience store", "You are a convenience-store clerk. Ask about a bag, heating food, chopsticks, point card and payment."],
  ["station", "Buy a train ticket", "You are a station staff member. Help the learner get to a station: which line, which platform, the price and how long it takes."],
  ["directions", "Ask for directions", "You are a passer-by in a Japanese town. The learner asks the way to a place (post office, bank, station). Give simple directions with landmarks."],
  ["hotel", "Hotel check-in", "You are a hotel receptionist. Check in the learner: name, reservation, number of nights, breakfast time, room number."],
  ["doctor", "At the doctor", "You are a doctor at a small clinic. Ask what's wrong, since when, temperature, and give simple advice."],
  ["plans", "Weekend plans with a friend", "You are the learner's Japanese friend. Ask what they're doing this weekend and invite them somewhere (movie, karaoke, lunch). Agree on a time and place."],
  ["free", "Free conversation", "You are a friendly Japanese conversation partner. Chat about daily life, food, hobbies and the learner's week. Follow the learner's lead."]
];
let TALK = null;
const talkLoad = () => { try { return JSON.parse(localStorage.getItem(TALK_KEY)); } catch { return null; } };
const talkSave = () => { try { localStorage.setItem(TALK_KEY, JSON.stringify(TALK)); } catch { /* full: the chat just won't survive a reload */ } };
function talkContext() {
  const words = ALL("vocab").filter(id => S.cards[id] && S.cards[id].reps).sort((a, b) => S.cards[b].ivl - S.cards[a].ivl).slice(0, 250).map(id => ITEMS[id].w);
  const grammar = ALL("grammar").filter(id => S.cards[id]).map(id => ITEMS[id].p).slice(0, 80);
  return { level: L(), words, grammar };
}
VIEWS.talk = () => {
  const c = aiCfg();
  if (!c.key) {
    app().innerHTML = `<section class="card"><h2>Conversation partner</h2>
      <p>Practise real conversations: ordering at a café, asking the way, chatting with a friend. Your partner speaks at your level, uses the words you know, corrects each message and suggests what to say next. Speak with the mic or type in kana or romaji.</p>
      <p class="small muted">This uses the Claude API, so it needs internet and your own Anthropic API key (create one at console.anthropic.com → API keys; usage is billed to that account, roughly a cent or less per message with the cheaper models). The key is saved only in this browser and never included in exports or sync. Your messages are sent to Anthropic to get the replies.</p>
      <form id="aiForm" class="setform"><label>API key <input name="key" class="search" type="password" autocomplete="off" placeholder="sk-ant-…" required></label>
        <label>Model <select name="model">${AI_MODELS.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join("")}</select></label>
        <button class="btn">Save and start</button></form></section>`;
    $("#aiForm").addEventListener("submit", e => { e.preventDefault(); const f = e.target; setAi({ key: f.key.value.trim(), model: f.model.value }); render(); });
    return;
  }
  TALK = TALK || talkLoad();
  if (!TALK) {
    app().innerHTML = `<section class="card"><h2>Conversation partner</h2><p class="small muted">Pick a situation. Your partner starts; answer in Japanese (romaji is fine, it turns into kana). Level: N${L()}. <a href="#settings">Model and key in Settings</a></p>
      <div class="tests">${SCENES.map(([id, t, d]) => `<a class="tbtn" href="#" data-act="talkGo" data-id="${id}"><b>${esc(t)}</b><span>${esc(d.replace(/^You are /, "Your partner is "))}</span></a>`).join("")}</div></section>`;
    return;
  }
  talkDraw();
};
ACTS.talkGo = d => { const sc = SCENES.find(s => s[0] === d.id); TALK = { scene: sc[0], title: sc[1], msgs: [], view: [], started: today() }; talkSave(); talkDraw(); talkSend(null); };
ACTS.talkEnd = () => { if (TALK && TALK.view.length > 2 && !confirm("End this conversation?")) return; TALK = null; localStorage.removeItem(TALK_KEY); speechSynthesis.cancel(); render(); };
function talkDraw() {
  const t = TALK;
  app().innerHTML = `<section class="card talk"><div class="spread"><h2>${esc(t.title)}</h2><button class="btn ghost sm" data-act="talkEnd">End</button></div>
    <div id="tlog" class="tlog">${t.view.map((m, i) => talkMsgHTML(m, i)).join("")}${t.busy ? `<div class="tmsg ai busy">…</div>` : ""}</div>
    ${t.err ? `<div class="note">${esc(t.err)} <button class="btn ghost sm" data-act="talkRetry">Try again</button></div>` : ""}
    <form id="tform" class="tform"><textarea id="tin" class="jp" rows="2" placeholder="Answer in Japanese (romaji works)" ${t.busy ? "disabled" : ""}></textarea><div id="tprev" class="jp small muted"></div>
      <div class="bar">${SPEECH ? `<button type="button" class="btn ghost" data-act="talkMic">🎙 Speak</button>` : ""}<button class="btn" ${t.busy ? "disabled" : ""}>Send</button>
      <span class="small muted">Tap Japanese to hear it again · English is blurred: tap to reveal</span></div></form></section>`;
  const log = $("#tlog"); log.scrollTop = log.scrollHeight;
  const inp = $("#tin"), toKana = v => (/[a-z]/i.test(v) && !IS_JP.test(v) ? IME.toKana(v).replace(/\s+/g, "") : v); // romaji words → kana without the spaces
  inp.addEventListener("input", () => ($("#tprev").textContent = /[a-z]/i.test(inp.value) && !IS_JP.test(inp.value) ? IME.toKana(inp.value) : ""));
  inp.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#tform").requestSubmit(); } });
  $("#tform").addEventListener("submit", e => { e.preventDefault(); const v = toKana(inp.value.trim()); if (v && !t.busy) talkSend(v); });
  log.addEventListener("click", e => { const r = e.target.closest(".tenb"); if (r) r.classList.toggle("rev"); });
  if (!t.timer) { t.timer = true; activeTimer("t", () => TALK === t && !!$("#tlog")); }
  if (!t.busy) inp.focus();
}
function talkMsgHTML(m, i) {
  if (m.role === "user") {
    const f = m.fb;
    return `<div class="tmsg me"><div class="jp">${esc(m.text)}</div>${f ? (f.ok ? `<div class="small oktxt">✓ Natural</div>` : `<div class="tfix small"><div>Better: <span class="jp"><b>${esc(f.corrected_ja)}</b></span> ${sayBtn(f.corrected_ja)} <button class="pill sm" data-act="talkCard" data-i="${i}">☆ Card</button></div><div class="muted">${esc(f.explanation_en)}</div></div>`) : ""}</div>`;
  }
  const r = m.r;
  return `<div class="tmsg ai"><div class="jp"><span data-say="${esc(r.reply_ja)}" class="tsay">${esc(r.reply_ja)}</span> ${sayBtn(r.reply_ja)}</div>
    ${r.reply_kana && r.reply_kana !== r.reply_ja ? `<div class="jp small muted">${esc(r.reply_kana)}</div>` : ""}<div class="small tenb">${esc(r.reply_en)}</div>
    ${r.new_words.length ? `<div class="small">${r.new_words.map((w, j) => `<button class="pill sm" data-act="talkWord" data-i="${i}" data-j="${j}" title="${esc(w.e)}">+ <span class="jp">${esc(w.w)}</span> ${esc(w.e)}</button>`).join(" ")}</div>` : ""}
    ${r.hint_en && i === TALK.view.length - 1 ? `<div class="small muted">Idea: ${esc(r.hint_en)}</div>` : ""}</div>`;
}
ACTS.talkMic = (d, el) => { el.classList.add("on"); listenOnce((alts, err) => { el.classList.remove("on"); if (alts) { const inp = $("#tin"); inp.value = (inp.value ? inp.value + " " : "") + alts[0]; inp.focus(); } else if (err !== "no-speech") alert(MIC_ERR[err] || `Couldn't listen (${err}).`); }); };
ACTS.talkRetry = () => { if (!TALK) return; const last = TALK.pending; TALK.err = ""; talkSend(last === undefined ? null : last, true); };
ACTS.talkWord = d => {
  const w = TALK.view[+d.i].r.new_words[+d.j], v = (VOCAB_BY_READING[IME.kata2hira(w.r)] || []).find(x => x.w === w.w);
  if (v) { introduce(v.id); save(); alert(`Added ${w.w} (JLPT N${v.lv}) to your cards.`); return; }
  const id = "c:" + hashId(w.w + "|" + w.r); if (S.custom[id]) return alert("Already in your cards.");
  saveCustom({ id, w: w.w, r: w.r, e: w.e, deck: "Conversation", src: TALK.title, added: today() }); alert(`Added ${w.w} to My cards.`);
};
ACTS.talkCard = d => {
  const m = TALK.view[+d.i], f = m.fb, id = "c:" + hashId(f.corrected_ja);
  if (S.custom[id]) return alert("Already in your cards.");
  saveCustom({ id, w: f.corrected_ja, r: f.corrected_ja, e: `(you said: ${m.text}) ${f.explanation_en}`.slice(0, 300), deck: "Conversation", src: TALK.title, added: today() }); alert("Saved to My cards → Conversation.");
};
/** One turn: send the learner's text (null = let the partner open), show the reply with feedback on the learner's message. */
async function talkSend(text, retry) {
  const t = TALK, c = aiCfg(); if (!t) return;
  if (!retry) {
    if (text != null) t.view.push({ role: "user", text });
    t.msgs.push({ role: "user", content: text == null ? "(The conversation starts now. Open it in Japanese, in your role.)" : text });
  }
  t.pending = text; t.busy = true; t.err = ""; talkDraw();
  const sc = SCENES.find(s => s[0] === t.scene), body = {
    model: c.model || AI_MODELS[0][0], max_tokens: 4000,
    system: TUTOR.system(Object.assign(talkContext(), { scenario: sc ? sc[2] : SCENES[8][2] })),
    messages: t.msgs, output_config: { effort: "low", format: { type: "json_schema", schema: TUTOR.SCHEMA } }
  };
  const fallback = !/haiku/.test(body.model); // a declined request is retried on another model by the API itself
  if (fallback) body.fallbacks = "default";
  let res, data;
  try {
    const call = b => fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: Object.assign({ "content-type": "application/json", "x-api-key": c.key, "anthropic-version": "2026-10-21", "anthropic-dangerous-direct-browser-access": "true" }, b.fallbacks ? { "anthropic-beta": "server-side-fallback-2026-07-01" } : {}), body: JSON.stringify(b) });
    res = await call(body);
    if (res.status === 400 && fallback) { const b2 = Object.assign({}, body); delete b2.fallbacks; const r2 = await call(b2); if (r2.ok) res = r2; } // fall back to a plain request if fallbacks aren't accepted
    data = await res.json();
  } catch { return talkFail(t, "No connection. The conversation partner needs internet."); }
  if (!res.ok) {
    const msg = (data && data.error && data.error.message) || res.statusText;
    return talkFail(t, res.status === 401 ? "The API key was rejected. Check it in Settings → Conversation partner." : res.status === 429 ? "Too many requests right now (rate limit). Wait a moment." : res.status === 529 || res.status >= 500 ? "The API is busy. Try again in a moment." : `API error ${res.status}: ${msg}`);
  }
  if (data.stop_reason === "refusal") return talkFail(t, "The model declined to answer that. Try saying it another way.");
  const r = TUTOR.parse((data.content || []).filter(b => b.type === "text").map(b => b.text).join(""));
  if (!r) return talkFail(t, data.stop_reason === "max_tokens" ? "The reply was cut off. Try again." : "The reply couldn't be read. Try again.");
  if (TALK !== t) return;
  t.msgs.push({ role: "assistant", content: data.content }); // the whole content, unchanged, as the API expects
  const lastUser = [...t.view].reverse().find(m => m.role === "user"); if (lastUser && text != null) lastUser.fb = r.feedback;
  t.view.push({ role: "ai", r }); t.busy = false; t.pending = undefined; talkSave();
  if (location.hash === "#talk") talkDraw();
  speak(r.reply_ja);
}
function talkFail(t, msg) {
  if (TALK !== t) return;
  t.busy = false; t.err = msg; talkSave(); if (location.hash === "#talk") talkDraw();
}
function talkSettingsHTML() {
  const c = aiCfg();
  return `<section class="card"><h2>Conversation partner</h2>
    <p class="small muted">Optional, needs internet and your own Anthropic API key. The key stays in this browser only (not in exports or sync).</p>
    ${c.key ? `<form id="aiSet" class="setform"><label>Model <select name="model">${AI_MODELS.map(([v, l]) => `<option value="${v}" ${v === (c.model || AI_MODELS[0][0]) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
      <div class="bar"><button class="btn">Save</button><button type="button" class="btn ghost danger" data-act="aiForget">Remove my key</button></div></form>`
      : `<a class="btn ghost" href="#talk">Set up</a>`}</section>`;
}
function talkSettingsWire() {
  const f = $("#aiSet"); if (f) f.addEventListener("submit", e => { e.preventDefault(); setAi(Object.assign(aiCfg(), { model: f.model.value })); alert("Saved."); });
}
ACTS.aiForget = () => { if (confirm("Remove the API key from this browser?")) { localStorage.removeItem(AI_KEY); render(); } };
