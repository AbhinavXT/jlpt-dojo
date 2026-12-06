// End-to-end test with Playwright (Chromium). Run: node n5-dojo/tests/e2e.js [screenshotDir]
// Uses a fake Japanese voice so listening features are exercised headlessly.
"use strict";
const { chromium } = require("playwright");
const path = require("path"), fs = require("fs");
const URL = "file://" + path.resolve(__dirname, "..", "..", "n5-dojo.html");
const SHOTS = process.argv[2]; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const fakeVoice = () => {
  const v = { lang: "ja-JP", name: "Fake JA", voiceURI: "fake", default: true, localService: true };
  window.__spoken = [];
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  const en = { lang: "en-US", name: "Fake EN", voiceURI: "fake-en", default: false, localService: true };
  Object.defineProperty(window, "speechSynthesis", { value: { getVoices: () => [v, en], speak: u => { window.__spoken.push(u.text); if (u.onend) setTimeout(() => u.onend(), 5); }, cancel() {}, onvoiceschanged: null }, configurable: true });
};
let step = 0; const log = m => console.log(`${++step}. ${m}`);
const errs = [];
(async () => {
  const b = await chromium.launch(process.env.E2E_CHANNEL ? { channel: process.env.E2E_CHANNEL } : {}); // E2E_CHANNEL=chrome uses an installed Google Chrome
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 } });
  await ctx.addInitScript(fakeVoice);
  const p = await ctx.newPage();
  p.on("pageerror", e => errs.push("pageerror: " + e.message));
  p.on("console", m => { if (m.type() === "error") errs.push("console: " + m.text()); });
  p.on("dialog", d => d.accept(d.type() === "prompt" ? "reset" : undefined));
  const go = async h => { await p.goto(URL + h); await p.waitForTimeout(80); };
  const shot = async n => SHOTS && p.screenshot({ path: path.join(SHOTS, n + ".png"), fullPage: true });
  const ev = (f, a) => p.evaluate(f, a);
  const settle = () => p.waitForFunction(() => document.querySelector(".opt") && new Promise(r => setTimeout(() => r(true), 120))); // let the #exam hashchange land before answering
  // handwrite a character on the pad by tracing KanjiVG's own stroke samples with the mouse
  const write = async (ch, { reverseFirst = false } = {}) => {
    await p.waitForSelector("#wpad canvas");
    const S = await ev(c => strokeSamples(c).map(s => s.pts), ch);
    const r = await p.$eval("#wpad canvas", c => { const b = c.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width }; });
    const P = q => [r.x + (q[0] / 109) * r.w, r.y + (q[1] / 109) * r.w];
    for (let i = 0; i < S.length; i++) {
      const tries = reverseFirst && i === 0 ? [S[0].slice().reverse(), S[0]] : [S[i]];
      for (const pts of tries) { await p.mouse.move(...P(pts[0])); await p.mouse.down(); for (const q of pts.slice(1)) await p.mouse.move(...P(q)); await p.mouse.up(); }
    }
  };

  // 1. migration from v1 state
  await p.goto(URL);
  await ev(() => localStorage.setItem("n5dojo.v1", JSON.stringify({ v: 1, settings: { start: "2026-11-30", exam: "2027-07-04" }, cards: { "kh:あ": { due: "2026-11-01", ivl: 3, ef: 2.3, reps: 2, lapses: 0, last: Date.now() - 864e5 * 4, added: "2026-11-01" } }, log: {}, tests: [], tasks: { "w1-0": true } })));
  await p.reload(); await go("#today");
  const mig = await ev(() => S.cards["kh:あ"]);
  if (!(mig.s > 0 && mig.d >= 1 && !("ef" in mig))) throw new Error("migration failed " + JSON.stringify(mig));
  if (!(await p.$eval('[data-task="n5w1-0"]', e => e.checked))) throw new Error("old task ticks not carried over");
  log("v1 → v2 migration OK"); await shot("01-today");

  // 2. kana lesson + typed review
  await p.click('[data-act=learn][data-type=kana]'); await p.waitForSelector("#app svg.strk"); await shot("02-kana-lesson");
  if ((await p.$$("#app svg.strk")).length < 5) throw new Error("stroke SVGs missing in kana lesson");
  await p.click('[data-act=pad]'); await p.waitForSelector(".overlay canvas");
  const box = await p.$eval(".overlay canvas", c => { const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width }; });
  await p.mouse.move(box.x + 20, box.y + 20); await p.mouse.down(); await p.mouse.move(box.x + box.w - 20, box.y + box.w / 2, { steps: 8 }); await p.mouse.up();
  await shot("03-writing-pad"); await p.click('[data-p=close]');
  await p.click("[data-act=lessonDone]");
  let sawWrite = false;
  for (let i = 0; i < 40; i++) {
    await p.waitForFunction(() => !SES || (location.hash === "#session" && document.querySelector(".session")));
    const it = await ev(() => SES && SES.q.length ? ITEMS[SES.q[0]] : null); if (!it) break;
    if (it.type === "kana") { await p.waitForSelector("#kin"); await p.fill("#kin", i === 2 ? "xx" : it.r); await p.press("#kin", "Enter"); await p.keyboard.press("Enter"); }
    else if (it.type === "write") {
      await write(it.ch, { reverseFirst: i % 4 === 1 }); await p.waitForSelector("[data-act=next]");
      const wr = await ev(() => SES.wres); if (!wr || wr.grade < 2) throw new Error("writing card graded wrong: " + JSON.stringify(wr));
      if (!sawWrite) { await shot("02b-write-card"); sawWrite = true; } await p.click("[data-act=next]");
    } else { await p.click("[data-act=flip]"); await p.click('[data-act=grade][data-g="3"]'); }
  }
  if (!(await p.textContent("#app h2")).includes("Session done")) throw new Error("kana session did not finish");
  log("kana lesson, stroke animation, writing pad, typed review OK");

  // 3. learn vocab / kanji / grammar (hidden behind "learn ahead anyway" during the kana weeks)
  await go("#today");
  if (await p.$("[data-act=learn][data-type=vocab]")) throw new Error("vocab 'learn ahead' should be hidden during the kana weeks");
  if (!(await p.$(".next .btn"))) throw new Error("Today should show a Continue button");
  await p.click("[data-act=showAhead]");
  for (const t of ["vocab", "kanji", "grammar"]) {
    await go("#today"); await p.click(`[data-act=learn][data-type=${t}]`); await p.waitForSelector("[data-act=lessonDone]"); await p.click("[data-act=lessonDone]");
    for (let i = 0; i < 20; i++) {
      await p.waitForFunction(() => !SES || (location.hash === "#session" && document.querySelector(".session") && (ITEMS[SES.q[0]].type !== "grammar" || SES.qa)));
      const it = await ev(() => SES && SES.q.length ? ITEMS[SES.q[0]] : null); if (!it) break;
      if (it.type === "write") { await write(it.ch); await p.waitForSelector("[data-act=next]"); await p.click("[data-act=next]"); continue; }
      if (it.type === "grammar") { const a = await ev(() => SES.qa[1]); await p.click(`.opt[data-o="${a}"]`); if (i === 0) await shot("04-grammar-card"); await p.click("[data-act=next]"); }
      else { await p.click("[data-act=flip]"); if (i === 0) await shot(`04-${t}-back`); await p.click('[data-act=grade][data-g="3"]'); }
    }
  }
  log("vocab / kanji / grammar lessons + FSRS grading OK");
  const st = await ev(() => Object.values(S.cards).filter(c => c.reps > 0 && c.s > 0 && c.due > today()).length);
  if (st < 10) throw new Error("FSRS scheduled too few cards: " + st);

  // 4. browse
  for (const h of ["#browse/kana", "#browse/vocab/5", "#browse/vocab/1", "#browse/kanji/5", "#browse/kanji/1", "#browse/grammar/4", "#browse/grammar/1", "#kanji/%E6%9B%B8", "#kana/%E3%81%82"]) {
    await go(h); if (!(await p.$("#app .card"))) throw new Error("browse view empty " + h);
  }
  await go("#browse/vocab/5"); await p.fill("#vq", "mizu"); const rows = await p.$$eval("#vlist tr", r => r.length); if (rows < 1) throw new Error("romaji search found nothing");
  await p.check("#vall"); await p.fill("#vq", "economy");
  if ((await p.$$eval("#vlist tr", r => r.length)) < 1) throw new Error("all-level search failed");
  await go("#browse/kanji/1"); const n1 = await p.$$eval(".kcell", c => c.length); if (n1 < 1000) throw new Error("N1 kanji grid " + n1);
  await go("#kanji/%E6%9B%B8"); await shot("05-kanji-detail");
  log(`browse OK (N1 kanji grid ${n1})`);

  if (!sawWrite) throw new Error("no writing cards appeared in the kana lesson session");
  log("writing cards: traced + graded inside review sessions OK");
  // 4b. guide + new drills
  await go("#guide"); if ((await p.$$("#app .tbtn")).length < 15) throw new Error("guide list too short");
  await go("#guide/particles"); const gq = await ev(() => GUIDE.find(g => g.id === "particles").check.map(c => c[1]));
  for (let k = 0; k < gq.length; k++) await p.click(`.opt[data-q="${k}"][data-o="${gq[k]}"]`);
  if (!(await ev(() => S.guide.particles && S.guide.particles.best === 3))) throw new Error("guide check not recorded");
  await shot("05b-guide");
  // 4c. story lessons + sound pairs + kanji memory parts
  await go("#story"); if ((await p.$$("#app .tbtn")).length !== 12) throw new Error("story list should show 12 lessons");
  await go("#story/s01"); if (/\[[^\]]*\|/.test(await p.textContent("#app"))) throw new Error("story lesson shows raw furigana brackets");
  for (const sid of await ev(() => STORY.map(g => g.id))) { await go("#story/" + sid); if (/\[[^\]]*\|/.test(await p.textContent("#app"))) throw new Error("story " + sid + " shows raw furigana brackets"); }
  await go("#story/s01");
  if (!(await p.$$("#app .st-line")).length) throw new Error("story skit missing");
  await p.click("[data-act=sten]"); if (!(await p.textContent("#app .st-skit")).match(/[A-Za-z]{4}/)) throw new Error("show English did nothing");
  await p.click("[data-act=stplay]"); await p.waitForTimeout(200); await p.click("[data-act=ststop]");
  const sq = await ev(() => STORY.find(g => g.id === "s01").check.map(c => c[1]));
  for (let k = 0; k < sq.length; k++) await p.click(`.opt[data-q="${k}"][data-o="${sq[k]}"]`);
  if (!(await ev(() => S.guide["story:s01"] && S.guide["story:s01"].best === STORY[0].check.length))) throw new Error("story check not recorded");
  await go("#story"); if (!/done/.test(await p.textContent('#app a[href="#story/s01"]'))) throw new Error("story progress not shown on list");
  await shot("05c-story");
  await go("#drills/sounds"); await p.click(".snd-opt"); await p.waitForSelector("[data-act=dnext]");
  if (!(await ev(() => S.drills.sounds && S.drills.sounds.n === 1))) throw new Error("sound pair answer not logged");
  await go("#kanji/" + encodeURIComponent("日")); if (!/Memory parts/.test(await p.textContent("#app"))) throw new Error("kanji memory parts missing");
  // stage gating: with only a few kana learned, sentence drills are locked and word drills use known kana only
  await go("#drills/sent/read"); if (!(await p.textContent("#app")).includes("unlocks as you learn")) throw new Error("sentence drill should be locked for a beginner");
  const words1 = await ev(() => readableWords().map(i => i.r)); const kana1 = await ev(() => [...knownSets().h]);
  if (!words1.length || !words1.every(w => [...w].every(c => kana1.includes(c) || "ゃゅょっ".includes(c)))) throw new Error("readable words use unknown kana: " + words1.slice(0, 5));
  await go("#drills/listen/sounds"); await p.waitForFunction(() => DR && DR.name === "listen");
  const lopts = await ev(() => DR.opts); if (!lopts.every(o => kana1.includes(o))) throw new Error("listening options use unlearned kana " + lopts);
  await p.click(`.opt[data-o="${await ev(() => DR.ans)}"]`); if (!(await ev(() => DR.ok))) throw new Error("listen sounds");
  await go("#drills/kread/words"); await p.waitForFunction(() => DR && DR.name === "kread");
  const kw = await ev(() => DR.it.r); await p.fill("#din", await ev(w => [...w].map(c => KANA_R[c] || c).join(""), kw)); await p.press("#din", "Enter");
  if (!(await ev(() => DR.ok))) throw new Error("kana word reading judged wrong for " + kw);
  await go("#drills/kread/speed"); await p.click("[data-act=sprint]");
  for (let i = 0; i < 5; i++) { const a = await ev(() => DR.cur.ans[0]); await p.fill("#din", a); await p.waitForTimeout(30); }
  const sprintN = await ev(() => DR.n); if (sprintN < 5) throw new Error("sprint counted " + sprintN);
  await ev(() => { DR.end = Date.now() - 1; }); await p.waitForTimeout(400); if (!(await ev(() => S.drills.sprint && S.drills.sprint.best >= 5))) throw new Error("sprint best not saved");
  await go("#drills/phrases/quiz"); await p.waitForFunction(() => DR && DR.name === "phrases"); await p.click(`.opt[data-o="${(await ev(() => DR.ans)).replace(/"/g, '\\"')}"]`);
  await go("#drills/phrases/list"); await shot("05e-phrases");
  log(`beginner stage OK: sentences locked, ${words1.length} readable words, listening ladder, kana words, sprint (${sprintN}), phrases`);
  // learn all kana + 40 words, then sentence drills unlock
  await ev(() => { [...ORDER.kana[5], ...ORDER.vocab[5].slice(0, 40)].forEach(id => { introduce(id); Object.assign(S.cards[id], { reps: 1, ivl: 2, s: 2, d: 5, lastDay: today(), due: addDays(today(), 2) }); }); save(); KS_KEY = ""; });
  await go("#drills/sent/read"); await p.waitForFunction(() => DR && DR.name === "sent");
  const furi = await ev(() => [...document.querySelectorAll(".sentence ruby")].map(r => ({ cls: r.className, vis: getComputedStyle(r.querySelector("rt")).visibility, k: [...r.childNodes][0].textContent })));
  for (const f of furi) { const known = await ev(c => [...c].every(x => knownSets().kanji.has(x)), f.k); if ((f.cls === "k") !== known || (f.cls === "u" && f.vis !== "visible") || (f.cls === "k" && f.vis !== "hidden")) throw new Error("adaptive furigana wrong: " + JSON.stringify(f)); }
  const rbk = await p.$(".sentence ruby.k"); if (rbk) { await rbk.click(); if (!(await ev(() => !!document.querySelector(".sentence ruby.k.show")))) throw new Error("tap-to-reveal furigana"); }
  await p.keyboard.press(" "); await p.click('[data-act=sgrade][data-g="2"]'); await shot("05c-sentence");
  await go("#drills/write/words"); await p.waitForFunction(() => DR && DR.name === "write");
  const wchars = await ev(() => DR.chars);
  for (const c of wchars) { await write(c); await p.waitForTimeout(500); }
  if (!(await ev(() => DR.done && DR.ok))) throw new Error("word writing drill failed for " + wchars.join(""));
  await shot("05d-write-word");
  const exN = await ev(() => ORDER.vocab[5].filter(id => EXAMPLES[ITEMS[id].w + "|" + ITEMS[id].r]).length);
  if (exN < 400) throw new Error("too few N5 example sentences: " + exN);
  log(`guide, sentence reading (furigana tap), word writing (${wchars.join("")}) OK; N5 words with examples: ${exN}`);

  // 5. drills
  await go("#drills"); await shot("06-drills");
  const next = async () => { await p.click("[data-act=dnext]"); await p.waitForFunction(() => DR && !DR.done); };
  await go("#drills/conj");
  for (let i = 0; i < 6; i++) { const a = await ev(() => DR.ans[0]); await p.fill("#din", i % 3 === 2 ? "zzz" : a); await p.press("#din", "Enter");
    if ((await ev(() => DR.ok)) !== (i % 3 !== 2)) throw new Error("conjugation judged wrongly"); if (i === 0) await shot("07-conj"); await next(); }
  await go("#drills/num/read");
  for (let i = 0; i < 8; i++) { const a = await ev(() => DR.ans[0]); await p.fill("#din", a); await p.press("#din", "Enter"); if (!(await ev(() => DR.ok))) throw new Error("num read"); await next(); }
  await go("#drills/num/listen");
  for (let i = 0; i < 8; i++) { const q = await ev(() => ({ show: DR.show, k: DR.k })); await p.fill("#din", q.k === "date" ? q.show.replace("月", "/").replace("日", "") : q.show); await p.press("#din", "Enter");
    if (!(await ev(() => DR.ok))) throw new Error("listen answer judged wrong: " + JSON.stringify(q)); if (i === 0) await shot("08-num-listen"); await next(); }
  await go("#drills/dict"); await p.waitForFunction(() => DR && DR.name === "dict");
  for (let i = 0; i < 3; i++) { const r = await ev(() => DR.it.r); await p.fill("#din", r); await p.press("#din", "Enter"); if (!(await ev(() => DR.ok))) throw new Error("dictation"); await next(); }
  await go("#drills/order"); await p.waitForFunction(() => DR && DR.name === "order");
  for (let i = 0; i < 4; i++) { const blank = await ev(() => DR.blank); for (const tok of blank) { const k = await ev(t => DR.pool.indexOf(t), tok); if (k < 0) throw new Error("order state " + JSON.stringify(await ev(() => ({ hash: location.hash, name: DR && DR.name, blank: DR && DR.blank, pool: DR && DR.pool, picked: DR && DR.picked })))); await p.click(`[data-act=opick][data-k="${k}"]`); }
    if (!(await ev(() => DR.ok))) throw new Error("order drill correct answer judged wrong"); if (i === 0) await shot("09-order"); await next(); }
  await go("#drills/kana");
  for (let i = 0; i < 8; i++) { const m = await ev(() => DR.mode); if (m === "mc") { const a = await ev(() => DR.ans); await p.click(`.opt[data-o="${a}"]`); if (!(await ev(() => DR.ok))) throw new Error("kana mc"); }
    else { const w = await ev(() => DR.it.w); await p.fill("#din", "xx"); await p.press("#din", "Enter"); } await next(); }
  await go("#drills/read"); await go("#drills/read/0");
  const qs = await ev(() => DR.qs.map(q => q.a)); for (let k = 0; k < qs.length; k++) await p.click(`.opt[data-q="${k}"][data-o="${qs[k]}"]`);
  await p.click("[data-act=ren]"); await shot("10-reading");
  const dr = await ev(() => S.drills); for (const k of ["conj", "num", "dict", "order", "kana", "read", "write", "sent", "listen", "kread", "phrases"]) if (!dr[k] || !dr[k].n) throw new Error("drill not logged " + k);
  log("all 6 drills OK " + JSON.stringify(Object.fromEntries(Object.entries(dr).filter(([k]) => k !== "conjOpt").map(([k, v]) => [k, `${v.ok}/${v.n}`]))));

  // 6. tests
  await go("#test"); await p.click('[data-kind=quick]'); await settle(); for (let i = 0; i < 15; i++) { await p.click(".opt"); await p.click("[data-act=tnext]"); }
  for (const lv of [5, 4, 3, 2, 1]) {
    await go("#test"); await p.click(`[data-kind=full][data-lv="${lv}"]`); await settle();
    const info = await ev(() => ({ n: TEST.qs.length, secs: [...new Set(TEST.qs.map(q => q.sec))], bad: TEST.qs.filter(q => q.ans < 0 || new Set(q.opts).size !== q.opts.length).length }));
    if (info.n < 25 || info.bad) throw new Error(`mock N${lv} malformed ${JSON.stringify(info)}`);
    if (lv === 5) await shot("11-mock-q");
    for (let i = 0; i < info.n; i++) await p.keyboard.press("1");
    if (lv === 5) { await shot("12-mock-result"); const btn = await p.$("[data-act=requeue]"); if (btn) await btn.click(); }
    log(`N${lv} mock: ${info.n} questions, sections ${info.secs.join(" ")}`);
  }
  await go("#test"); await p.click('[data-kind=kana]'); if ((await ev(() => TEST.qs.length)) !== 40) throw new Error("kana test size");
  await go("#test"); await p.fill("[name=v1]", "20"); await p.fill("[name=v2]", "33"); await p.click("#offForm button");

  // 7. stats, plan, level switch, gaps
  await go("#stats"); await shot("13-stats");
  await go("#plan"); await shot("14-plan");
  await p.click('[data-act=setLevel][data-lv="4"]'); await p.waitForTimeout(100);
  const lvNow = await ev(() => ({ lv: S.settings.level, start: S.settings.start, exam: S.settings.exam }));
  if (lvNow.lv !== 4) throw new Error("level switch failed");
  await go("#today"); await shot("15-today-n4");
  const gapRow = await p.$('a[href="#gaps"]'); if (!gapRow) throw new Error("foundation gaps row missing");
  await go("#gaps"); await p.click('[data-act=learn][data-type=vocab][data-gap="1"]'); const lessonLv = await ev(() => ITEMS[LESSON[0]].lv); if (lessonLv !== 5) throw new Error("gap lesson should be N5");
  await go("#today"); await p.click('[data-act=learn][data-type=grammar]').catch(() => p.click('[data-act=learn][data-type=grammar][data-ahead="1"]'));
  const gl = await ev(() => LESSON.length && ITEMS[LESSON[0]].lv); if (gl !== 4) throw new Error("N4 grammar lesson expected, got " + gl);
  await go("#plan"); await shot("16-plan-n4");
  if (!/Theme: /.test(await p.textContent("details.week.cur, details.week >> nth=0"))) throw new Error("N4 plan weeks should have a theme");
  await go("#drills/conj/hon"); const kg = await ev(() => ({ f: DR.f, ans: DR.ans })); if (kg.f !== "hon" || !kg.ans || !kg.ans[0]) throw new Error("keigo drill " + JSON.stringify(kg));
  await p.fill("input.kin", kg.ans[0]); await p.keyboard.press("Enter"); if (!(await ev(() => DR.ok))) throw new Error("keigo answer not accepted");
  await go("#test"); await p.click("text=How the N4 exam works"); if (!(await p.isVisible("text=用法"))) throw new Error("N4 exam format table missing");
  log(`level switch → N4 OK (start ${lvNow.start}, exam ${lvNow.exam}); gaps + N4 lessons OK`);

  // 8. settings, export/import merge
  await go("#settings"); await p.selectOption("[name=theme]", "dark"); await p.click("#setForm button.btn:not(.ghost)");
  if ((await ev(() => document.documentElement.getAttribute("data-theme"))) !== "dark") throw new Error("theme");
  await shot("17-settings-dark");
  const [dl] = await Promise.all([p.waitForEvent("download"), p.click("[data-act=export]")]);
  const exp = JSON.parse(fs.readFileSync(await dl.path(), "utf8"));
  const p2 = await ctx.newPage(); p2.on("dialog", d => d.accept()); p2.on("pageerror", e => errs.push("p2: " + e.message));
  await p2.goto(URL + "#settings"); await p2.evaluate(() => { localStorage.clear(); });
  const n = await p.evaluate(() => Object.keys(S.cards).length);
  log(`export OK (${Object.keys(exp.cards).length} cards, ${exp.tests.length} tests); in-page cards ${n}`);

  // 8b. Watch → Music: song + pasted plain lyrics, tap-along timing, English by line, .lrc export, modes kept apart
  const wav = (() => { const sr = 8000, n = sr * 20, b = Buffer.alloc(44 + n * 2); b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40); return b; })();
  await go("#watch");
  if (!(await p.$(".wfind[open] a[href*='jimaku']")) || !(await p.$(".wfind .wcode"))) throw new Error("Watch should show where to find videos and subtitles before anything is loaded");
  await p.click("[data-wm=music]");
  if (await p.$(".wfind")) throw new Error("the video sources belong to video mode, not music");
  if (!(await p.$(".wvid.audio"))) throw new Error("music mode should use the audio player");
  await p.setInputFiles("#wfv", { name: "song.wav", mimeType: "audio/wav", buffer: wav });
  await p.click(".wpaste summary"); await p.fill("#wptxt", "[Verse]\n君の名は\n\n空を見る\n終わり"); await p.click("[data-wp=jp]");
  if ((await p.$$(".wl")).length !== 3 || !(await p.$(".wtap"))) throw new Error("plain lyrics should load untimed with the tap-along bar");
  await p.setInputFiles("#wfe", { name: "en.txt", mimeType: "text/plain", buffer: Buffer.from("Your name\nLook at the sky\nThe end\n") });
  await p.waitForFunction(() => document.querySelectorAll(".wl .en").length === 3, null, { timeout: 5000 }).catch(() => {}); // the file is read asynchronously
  if ((await p.$$eval(".wl .en", e => e.map(x => x.textContent))).join("|") !== "Your name|Look at the sky|The end") throw new Error("untimed English should pair line by line");
  if (!(await p.$(".wtap [data-ws=auto]"))) throw new Error("untimed lyrics should offer Auto-time first");
  await p.click(".wtap details summary"); // timing by hand is folded under Auto-time
  const tap = async () => { await p.click("[data-ws=mark]"); await p.waitForTimeout(350); };
  await tap(); await tap(); await tap(); // play, line 1, line 2
  if ((await p.textContent("#wsn")) !== "2/3") throw new Error("tap counter");
  await p.click("[data-ws=undo]"); await p.waitForTimeout(900); // undo rewinds 2 s (to 0 here): let playback pass line 1's start before tapping again
  if ((await p.textContent("#wsn")) !== "1/3") throw new Error("undo");
  await tap(); await tap();
  if (await p.$(".wtap")) throw new Error("tap-along should finish after the last line");
  const lyr = await ev(() => W.jp.map(x => [x.s, x.e]));
  if (!lyr.every(([a, z], i) => a != null && z > a && (!i || a >= lyr[i - 1][1]))) throw new Error("bad timings " + JSON.stringify(lyr));
  await p.click(".wmore summary");
  const [lrcDl] = await Promise.all([p.waitForEvent("download"), p.click("[data-ws=lrc]")]);
  const lrcTxt = fs.readFileSync(await lrcDl.path(), "utf8");
  if (!/^\[00:\d\d\.\d\d\]君の名は\n/.test(lrcTxt) || lrcDl.suggestedFilename() !== "Pasted lyrics.lrc") throw new Error("lrc export: " + lrcTxt);
  await p.click("#wspd"); if ((await ev(() => S.settings.watch.rate)) !== 1.25 || (await p.textContent("#wspd")) !== "1.25×") throw new Error("speed chip steps to the next preset");
  await p.click("#wpp"); await p.waitForFunction(() => !$("#wvid").paused && $("#wpp").textContent === "❚❚"); await p.click("#wpp"); await p.waitForFunction(() => $("#wvid").paused);
  if (!(await p.$(".wart .wdisc")) || !(await p.$("#wseek"))) throw new Error("music player card");
  await p.click("[data-wr='0.75']");
  if ((await ev(() => [$("#wvid").playbackRate, S.settings.watch.rate].join())) !== "0.75,0.75") throw new Error("speed preset");
  await p.fill("#wrate", "1.6");
  if ((await ev(() => $("#wvid").playbackRate)) !== 1.6 || (await p.textContent("#wrv")) !== "1.6×") throw new Error("speed slider");
  await shot("17b-watch-music");
  await p.click("[data-wm=video]"); if ((await p.$$(".wl")).length || (await p.$(".wvid.audio"))) throw new Error("video mode should keep its own session");
  await p.click("[data-wm=music]"); if ((await p.$$(".wl")).length !== 3) throw new Error("music session lost after switching modes");
  log("Watch → Music: pasted lyrics timed by tapping (with undo), English by line, .lrc export, speed presets + slider, modes kept apart");

  // 8c. v5: phone tab bar + More, My cards, saved Watch lines, weak spots, stats, exam format, reminders, merge of custom cards
  await go("#today");
  if (!(await p.isVisible("nav a.more")) || (await p.isVisible('nav a[href="#stats"]'))) throw new Error("phone layout: More tab visible, Stats inside More");
  await p.click("nav a.more"); await p.waitForSelector(".mtile"); if ((await p.$$(".mtile")).length < 6) throw new Error("More tiles");
  if (!(await ev(() => document.querySelector("nav a.more").classList.contains("on")))) throw new Error("More tab should be highlighted");
  await shot("19-more");
  await p.click('.mtile[href="#mine"]'); await p.fill("[name=w]", "大丈夫"); await p.fill("[name=r]", "daijoubu"); await p.fill("[name=e]", "it's okay"); await p.fill("[name=deck]", "Class"); await p.click("#mineForm button");
  const cid = await ev(() => Object.keys(S.custom).find(k => S.custom[k].w === "大丈夫"));
  if (!cid || (await ev(id => S.custom[id].r, cid)) !== "だいじょうぶ" || !(await ev(id => !!S.cards[id] && ITEMS[id].type === "custom", cid))) throw new Error("custom card not created " + cid);
  await shot("20-my-cards");
  await go("#watch"); await p.click(".wstar[data-save='0']");
  const sid = await ev(() => Object.keys(S.custom).find(k => k.startsWith("s:")));
  if (!sid || !(await ev(id => S.custom[id].deck.startsWith("Music:") && S.custom[id].fu.length > 0 && S.custom[id].e === "Your name", sid))) throw new Error("saving a lyric line as a card " + JSON.stringify(await ev(id => S.custom[id], sid)));
  await go("#mine"); await p.click("[data-act=reviewIds]");
  for (let i = 0; i < 6; i++) { const it = await ev(() => SES && SES.q.length ? ITEMS[SES.q[0]] : null); if (!it) break; if (it.type !== "custom") throw new Error("deck review should only have my cards"); await p.click("[data-act=flip]"); if (i === 0) await shot("21-custom-review"); await p.click('[data-act=grade][data-g="3"]'); }
  if (!(await p.textContent("#app h2")).includes("Session done")) throw new Error("custom review did not finish");
  // weak spots → focused drills and the drill of the day
  await ev(() => { S.weak = { "conj:te": "0010010011", "kana:ね": "0101100" }; save(); });
  await go("#today"); if (!(await p.textContent(".card.plan")).includes("weak spot")) throw new Error("drill of the day should pick a weak spot");
  await go("#drills/conj/te"); if ((await ev(() => DR.focus + ":" + DR.f)) !== "te:te") throw new Error("conj focus");
  await go("#drills/kana/" + encodeURIComponent("ね")); if (!(await ev(() => DR.focus === "ね" && DR.mode === "mc"))) throw new Error("kana focus");
  await p.click(`.opt[data-o="${await ev(() => DR.ans)}"]`); if (!(await ev(() => S.weak["kana:" + DR.ch]))) throw new Error("kana answers should be tagged");
  await go("#drills/say"); if (!(await p.$(".huge2"))) throw new Error("say drill"); await shot("22-say");
  await go("#stats"); for (const h of ["This week", "Weak spots", "Coming up"]) if (!(await p.textContent("#app")).includes(h)) throw new Error("stats missing " + h);
  await shot("23-stats");
  await go("#test"); await p.click("details.fold summary"); if (!(await p.textContent("details.fold")).includes("Scores are scaled")) throw new Error("exam format");
  if (!(await ev(() => examFormatHTML(5))).includes("文の組み立て")) throw new Error("N5 exam parts");
  await go("#settings"); const [ics] = await Promise.all([p.waitForEvent("download"), p.click("[data-act=remIcs]")]);
  const icsTxt = fs.readFileSync(await ics.path(), "utf8"); if (!/RRULE:FREQ=DAILY/.test(icsTxt) || !/BEGIN:VALARM/.test(icsTxt)) throw new Error("reminder .ics");
  if (!(await p.$("#syncForm"))) throw new Error("sync form");
  // pitch accent + verb forms on a word lesson
  await ev(() => { LESSON = ["v:食べる|たべる"]; go("#lesson"); }); await p.waitForSelector("#app .pitch");
  const lw = await p.textContent("#app .winfo");
  if (!lw || !lw.includes("たべて")) throw new Error("pitch / verb forms on the lesson: " + lw);
  // import merges custom cards into a fresh browser
  const full = await ev(() => JSON.stringify(S));
  await p2.goto(URL + "#settings"); await p2.fill("#impText", full); await p2.click("[data-act=importText]");
  if (!(await p2.evaluate(id => !!S.custom[id] && ITEMS[id] && ITEMS[id].type === "custom", cid))) throw new Error("import should bring custom cards");
  // grammar contrasts, pitch contour, kanji builder
  await go("#browse/grammar/5"); await p.evaluate(() => document.querySelectorAll("details").forEach(d => (d.open = true)));
  if (!(await p.evaluate(() => [...document.querySelectorAll(".gv-box")].some(b => /Compare/.test(b.textContent) && b.querySelector(".jp") && b.querySelector(".gv-ex")) && /Common mistake/.test(document.body.textContent)))) throw new Error("grammar browse should show Compare blocks and a Common mistake callout");
  await ev(() => { LESSON = ["v:学生|がくせい"]; go("#lesson"); }); await p.waitForSelector("#app .pitch svg.pcv");
  if ((await p.evaluate(() => document.querySelectorAll(".pitch svg.pcv circle").length)) !== 5) throw new Error("がくせい pitch drawing should have 4 morae + particle dots");
  await go("#drills/build"); await p.waitForSelector(".kb-chip");
  await p.evaluate(() => { DR.parts.forEach(c => document.querySelector(`.kb-chip[data-c="${c}"]`).click()); });
  await p.click('[data-act="kbgo"]'); await p.waitForSelector(".mm-box");
  if (!(await p.evaluate(() => DR.ok && /ok/.test(document.querySelector(".ans").className) && document.querySelector("#kbans").textContent === DR.k))) throw new Error("kanji builder: the right parts should be marked correct and reveal the kanji");
  log("grammar Compare + Common mistake, pitch contour SVG, kanji builder drill");
  log("v5: More tab, My cards + deck review, saved lyric line, weak-spot focus drills, Say it, stats, exam format, reminder .ics, pitch + verb forms, custom-card import");

  // 8d. v2.2: word knowledge in Watch, Reader, hands-free, pitch drill, conversation partner, typed grammar, streak freeze, immersion time
  await go("#watch");
  await p.waitForSelector("#wkw .kwp"); if (!/You know \d+%/.test(await p.textContent("#wkw summary"))) throw new Error("coverage panel in Watch");
  const nNew = await ev(() => document.querySelectorAll(".wl .tok.kw-new").length); if (!nNew) throw new Error("new words should be marked");
  await p.click("#wkw summary"); const kk = await p.getAttribute(".kwrow [data-act=kwmark][data-v='1']", "data-k");
  await p.click(`.kwrow [data-act=kwmark][data-v='1'][data-k="${kk}"]`);
  if ((await ev(k => S.kw[k], kk)) !== 1 || (await ev(() => document.querySelectorAll(".wl .tok.kw-new").length)) >= nNew) throw new Error("marking a word known should recolour");
  await p.click("[data-wo=blind]"); if (!(await ev(() => $("#wlines").classList.contains("blind")))) throw new Error("hear-first mode");
  await p.click(".wl[data-i='1'] .toks"); if (!(await ev(() => document.querySelector(".wl[data-i='1']").classList.contains("rev")))) throw new Error("first tap should reveal the line");
  await p.click("[data-wo=blind]"); await p.click("[data-wo=loop]"); if (!(await ev(() => S.settings.watch.loop))) throw new Error("loop toggle"); await p.click("[data-wo=loop]");
  await p.click("[data-wo=one]"); await p.click("[data-wo=one]");
  await shot("24-watch-coverage");
  // Reader: paste a text, colours + coverage, tap a word, support levels, save a sentence, read aloud; built-in passage
  await go("#reader"); await p.fill("#rdForm [name=t]", "テスト"); await p.fill("#rdForm [name=x]", "わたしは 毎朝 六時に おきます。\n\n電車で 学校へ 行きます。猫が好きです。"); await p.click("#rdForm button");
  await p.waitForSelector("#rdtext .rs"); if ((await p.$$("#rdtext .rs")).length !== 3) throw new Error("reader should split 3 sentences");
  if (!(await p.$("#rdkw .kwp"))) throw new Error("reader coverage panel");
  await p.click("#rdtext .tok[data-w]"); await p.waitForSelector("#wsheet.open"); await p.click("[data-act=wclose]");
  await p.click("[data-rs=hard]"); if (!(await p.$("#rdtext.sup-hard")) || (await p.$("#rdkw .kwp"))) throw new Error("harder support hides colours");
  await p.click("[data-rs=easy]"); if (!(await p.$("#rdtext.sup-easy ruby"))) throw new Error("easier support shows furigana");
  await p.click("[data-rsave='1']"); if (!(await ev(() => Object.values(S.custom).some(c => c.deck === "Reader: テスト" && c.w.startsWith("電車"))))) throw new Error("reader sentence card");
  await ev(() => (window.__spoken = [])); await p.click("[data-rd=all]"); await p.waitForFunction(() => window.__spoken.length >= 3, null, { timeout: 8000 });
  await shot("25-reader");
  await go("#reader/b0"); if (!(await p.$("#rdtext .tok"))) throw new Error("built-in passage in reader");
  // sentence cards: save a word with its sentence, see it highlighted in a review, keep it through export -> import
  await go("#reader"); await p.fill("#rdForm [name=t]", "ぽぽ"); await p.fill("#rdForm [name=x]", "ぽぽんたは 走ります。"); await p.click("#rdForm button");
  await p.waitForSelector("#rdtext .rs"); await p.click("#rdtext .tok[data-w]"); await p.waitForSelector("#wsheet.open [data-act=wmine]");
  if (await p.$("#shmean")) { await p.fill("#shmean", "test meaning"); }
  await p.click("[data-act=wmine]"); await p.waitForTimeout(100);
  const mid = await ev(() => { const c = Object.values(S.custom).find(x => x.ctx && x.ctx.length); return c ? c.id : null; });
  if (!mid || !(await ev(i => S.cards[i] && S.custom[i].ctx[0].fu.length > 0 && S.custom[i].ctx[0].src === "ぽぽ", mid))) throw new Error("save with sentence: " + mid);
  await ev(i => { startSession([i], "learn"); }, mid); await p.waitForSelector(".sentence mark.mine-hl");
  await p.click("[data-act=flip]"); await p.waitForSelector(".mine-back");
  if (!(await ev(() => window.__spoken.length > 0))) throw new Error("sentence audio on flip");
  const ctxState = await ev(() => JSON.stringify(S));
  const c3 = await b.newContext({ viewport: { width: 420, height: 900 } }); await c3.addInitScript(fakeVoice);
  const p3 = await c3.newPage(); p3.on("dialog", d => d.accept()); p3.on("pageerror", e => errs.push("p3: " + e.message));
  await p3.goto(URL + "#settings");
  await p3.evaluate(([i, st]) => { const c = JSON.parse(st).custom[i]; const mine = Object.assign({}, c, { ctx: [{ k: "zz", fu: [["別", "べつ"]], h: 0, en: "", src: "other", at: "2000-01-01" }] }); S.custom[i] = mine; addCustom(mine); S.cards[i] = { due: today(), ivl: 9, s: 9, d: 5, reps: 5, lapses: 0, last: Date.now() + 1e9, lastDay: today(), added: today() }; save(); }, [mid, ctxState]);
  await p3.fill("#impText", ctxState); await p3.click("[data-act=importText]"); await p3.waitForTimeout(200);
  const merged = await p3.evaluate(i => ({ n: S.custom[i].ctx.length, ks: S.custom[i].ctx.map(x => x.k), reps: S.cards[i].reps, it: ITEMS[i].ctx.length }), mid);
  if (merged.n !== 2 || !merged.ks.includes("zz") || merged.reps !== 5 || merged.it !== 2) throw new Error("import merge of sentences: " + JSON.stringify(merged));
  await c3.close(); await go("#reader");
  // built-in word: sentence goes to S.mined, no second card
  const bid = "v:食べる|たべる"; await ev(i => { introduce(i); save(); }, bid);
  await go("#reader/b0"); await p.waitForSelector("#wsheet", { state: "attached" });
  await ev(() => { const w = wWords("食べる")[0]; W.sel = w; W.selCtx = { sentence: "毎日 食べます。", fu: [["毎日", "まいにち"], ["食べる", "たべる"]], h: 1, en: "I eat every day.", src: "test" }; wSheet(w); });
  if (await p.$("#shmean")) throw new Error("built-in word should not ask for a meaning");
  await p.click("[data-act=wmine]");
  if (!(await ev(i => (S.mined[i] || []).length === 1 && !Object.values(S.custom).some(c => c.w === "食べる"), bid))) throw new Error("built-in word should be mined without a duplicate card");
  await ev(i => { startSession([i], "learn"); }, bid); await p.click("[data-act=flip]"); await p.waitForSelector(".exs mark.mine-hl");
  // Reader list: Known % and the Read next sort
  await go("#reader"); await p.waitForFunction(() => document.querySelectorAll(".rdk b").length > 3, null, { timeout: 15000 });
  await p.click("[data-act=rdSort]"); await p.waitForTimeout(300);
  const pcts = await ev(() => [...document.querySelectorAll(".rdl-row:has(> .tag) .rdk b")].map(b => parseInt(b.textContent)));
  const wantOrd = await ev(l => MINE.readNextSort(l.map(pct => ({ pct }))).map(x => x.pct), pcts);
  if (pcts.length < 5 || JSON.stringify(pcts) !== JSON.stringify(wantOrd)) throw new Error("read-next order " + pcts.join());
  log(`sentence cards: saved with sentence, highlighted in review, kept through import; Reader list Known % (${pcts.length} shown) and Read next sort`);
  await p.click("[data-act=rdSort]");
  // hands-free review (fake voices end at once): English prompt, Japanese answer, a mark, stop
  await ev(() => { S.settings.hf = { mode: "speak", gap: 2, mic: false, sent: false }; save(); window.__spoken = []; });
  await go("#handsfree"); await p.click("#hfForm button"); await p.waitForSelector(".hf");
  await p.waitForFunction(() => window.__spoken.length >= 3, null, { timeout: 15000 });
  const first = await ev(() => ITEMS[HF.ids[0]]); const sp = await ev(() => window.__spoken.slice(0, 3));
  if (!sp[0] || /[぀-ヿ一-龯]/.test(sp[0]) || sp[1] !== (await ev(it => hfJp(it), first))) throw new Error("hands-free order: " + JSON.stringify(sp));
  await p.click("[data-act=hfmark][data-v='1']"); await shot("26-handsfree"); await p.click("[data-act=hfstop]");
  if (!(await p.textContent("#app")).includes("Hands-free done")) throw new Error("hands-free end");
  if (!(await ev(() => (S.log[today()].im || {}).a > 0))) throw new Error("hands-free time should be logged");
  // pitch drill: the view, and the analysis + drawing on a synthetic low-high-high voice (heiban word + が)
  await go("#drills/pitch"); await p.waitForSelector(".pitch"); await shot("27-pitch");
  const svgOk = await ev(() => { const sr = 16000, x = []; let ph = 0; [[0, .1], [150, .2], [210, .2], [210, .2], [0, .1]].forEach(([f, d]) => { for (let i = 0; i < d * sr; i++) { if (f) { ph += 2 * Math.PI * f / sr; x.push(.3 * Math.sin(ph)); } else x.push(0); } });
    const tr = PITCHA.track(Float32Array.from(x), sr), st = PITCHA.semis(tr.f0), mm = PITCHA.moraMeans(st, 3), q = { morae: ["さ", "け", "が"], expect: [false, true, true] };
    return PITCHA.score(mm.means, q.expect).ok && /class="you"/.test(pitchSVG(st, mm, q)); });
  if (!svgOk) throw new Error("pitch analysis in page");
  // typed grammar: a well-known grammar card asks you to type the blank
  const gid = await ev(() => ORDER.grammar[5].find(id => /^[ぁ-んー]{1,8}$/.test(ITEMS[id].q[0][1])));
  await ev(id => { introduce(id); Object.assign(S.cards[id], { ivl: 10, s: 10, d: 5, reps: 3, due: today(), lastDay: addDays(today(), -10), last: Date.now() - 864e6 }); save(); }, gid);
  await ev(id => ACTS.reviewIds({ ids: id }), gid); await p.waitForSelector("#gin");
  await p.fill("#gin", await ev(id => IME.toRomaji(ITEMS[id].q[0][1]), gid)); await p.press("#gin", "Enter");
  if (!(await ev(() => SES.lastOk))) throw new Error("typed grammar answer judged wrong"); await p.keyboard.press("Enter");
  // streak freeze: studied 2 and 3 days ago, missed yesterday, 1 freeze → covered
  await ev(() => { const a = addDays(today(), -3), b = addDays(today(), -2), y = addDays(today(), -1); S.log[a] = { r: 5, ok: 5, n: 0, sec: 60 }; S.log[b] = { r: 5, ok: 5, n: 0, sec: 60 }; delete S.log[y]; S.freeze = { n: 1, at: 0 }; S.created = addDays(today(), -30); save(); });
  await go("#today"); if (!(await ev(() => S.log[addDays(today(), -1)].fz === 1 && S.freeze.n === 0 && streak() >= 2))) throw new Error("streak freeze " + JSON.stringify(await ev(() => [S.freeze, streak()])));
  if (!(await p.textContent(".hero")).includes("streak freeze")) throw new Error("freezes on Today");
  // conversation partner (API mocked): set up the key, open a scene, reply with feedback, save a word
  const reqs = [];
  await p.route("https://api.anthropic.com/v1/messages", async route => {
    const req = route.request(); reqs.push({ h: req.headers(), b: JSON.parse(req.postData()) });
    const turn = reqs.length, body = { reply_ja: turn === 1 ? "こんにちは！お名前は？" : "そうですか。どこから来ましたか？", reply_kana: "こんにちは！おなまえは？", reply_en: "Hello! What's your name?", hint_en: "Say your name.",
      feedback: turn === 1 ? { ok: true, corrected_ja: "", explanation_en: "" } : { ok: false, corrected_ja: "わたしはアビです。", explanation_en: "Use は after わたし." }, new_words: [{ w: "名前", r: "なまえ", e: "name" }] };
    await route.fulfill({ status: 200, headers: { "content-type": "application/json", "access-control-allow-origin": "*" }, body: JSON.stringify({ id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-5", stop_reason: "end_turn", content: [{ type: "thinking", thinking: "", signature: "x" }, { type: "text", text: JSON.stringify(body) }] }) });
  });
  await go("#talk"); await p.fill("#aiForm [name=key]", "sk-ant-test"); await p.click("#aiForm button");
  await p.click("[data-act=talkGo][data-id=intro]"); await p.waitForSelector(".tmsg.ai:not(.busy)");
  await p.fill("#tin", "watashi ga abi desu"); await p.press("#tin", "Enter");
  await p.waitForSelector(".tfix"); if (!(await p.textContent(".tfix")).includes("わたしはアビです")) throw new Error("conversation feedback");
  const r0 = reqs[0];
  if (r0.h["x-api-key"] !== "sk-ant-test" || r0.h["anthropic-dangerous-direct-browser-access"] !== "true" || r0.b.model !== "claude-opus-5-5" || r0.b.output_config.format.type !== "json_schema" || r0.b.fallbacks !== "default") throw new Error("API request shape " + JSON.stringify(r0));
  if (reqs[1].b.messages.length !== 3 || reqs[1].b.messages[1].content[0].type !== "thinking" || reqs[1].b.messages[2].content !== "わたしがあびです") throw new Error("conversation history " + JSON.stringify(reqs[1].b.messages));
  await p.click("[data-act=talkWord][data-i='0'][data-j='0']"); if (!(await ev(() => Object.values(S.cards).length && (VOCAB_BY_READING["なまえ"] || []).some(v => S.cards[v.id])))) throw new Error("save word from conversation");
  await shot("28-talk");
  if ((await ev(() => JSON.stringify(S))).includes("sk-ant-test")) throw new Error("the API key must not be in the progress state");
  await go("#settings"); if (!(await p.textContent("#app")).includes("Conversation partner")) throw new Error("settings: conversation");
  await go("#stats"); if (!(await p.textContent("#app")).includes("Listening and reading")) throw new Error("stats: immersion");
  // merge brings word marks, immersion time and freezes from another device
  await ev(() => mergeState({ cards: {}, kw: { テスト語: 2 }, log: { "2026-01-02": { r: 0, ok: 0, n: 0, sec: 0, im: { w: 600 } } }, freeze: { n: 2, at: 99 } }, false));
  if (!(await ev(() => S.kw["テスト語"] === 2 && S.log["2026-01-02"].im.w === 600 && S.freeze.at === 99))) throw new Error("merge of v2.2 data");
  log("v2.2: Watch coverage + word marks + hear-first/loop, Reader (support levels, sentence cards, read-all), hands-free, pitch analysis, typed grammar, streak freeze, conversation (mocked API), immersion stats, merge");

  // 8z. v2.3: listening mock, exam forecast, card import/export, share into the Reader
  await go("#drills/jlisten"); await p.click("[data-act=lmStart][data-part=quick]");
  for (let i = 0; i < 5; i++) {
    await p.waitForSelector(".opt:not([disabled])", { timeout: 8000 }); await p.click(".opt >> nth=0");
    await p.waitForSelector(".lmtx"); if (i === 0 && !(await ev(() => window.__spoken.some(t => /^いち、/.test(t))))) throw new Error("quick-response choices should be spoken");
    await p.click("[data-act=lmNext]");
  }
  await p.waitForSelector("text=right");
  await p.click("text=Back"); await p.click("[data-act=lmStart]:not([data-part])");
  const lm = await ev(() => ({ n: LM.qs.length, lv: LM.lv, lvSet: S.settings.level, n4: LM.qs.every(q => Object.values(LISTENING4).some(a => a.includes(q.it))) }));
  const want = lm.lvSet >= 5 ? 24 : 28; if (lm.n !== want) throw new Error(`N${lm.lvSet} listening mock should have ${want} questions, has ${lm.n}`);
  if (lm.lvSet <= 4 && !(lm.lv === 4 && lm.n4)) throw new Error("at N4 the listening mock should use the N4 questions");
  for (let i = 0; i < want; i++) { await p.waitForSelector(".opt:not([disabled])", { timeout: 8000 }); await p.keyboard.press(String(1 + (i % 3))); await p.waitForTimeout(650); }
  await p.waitForSelector("text=/Listening: \\d+\\/60/");
  if (!(await ev(() => S.tests.some(t => t.kind === "listening" && Object.keys(t.sections).length === 4 && t.lv === (S.settings.level >= 5 ? 5 : 4))))) throw new Error("listening mock should be saved with its 4 parts");
  await shot("29-listening-result");
  await go("#stats"); if (!(await p.$(".fc .fcbar")) || !/about \d+\/180/.test(await p.textContent(".fc"))) throw new Error("exam forecast on Stats");
  await shot("30-forecast");
  await go("#mine"); await p.click("#impCard summary");
  await p.setInputFiles("#impCsv", { name: "Genki 3.txt", mimeType: "text/plain", buffer: Buffer.from("#separator:tab\n#html:true\n猫\tねこ\tcat\n雨[あめ]\t\train\n猫舌[ねこじた]\t\t<i>can&#39;t take hot food</i>\nとけい\ttokei\twatch; clock\n") });
  await p.waitForSelector("[data-act=impGo]:not([disabled])");
  if (!/2 new cards \+ \d+ from the course/.test(await p.textContent("#impBox"))) throw new Error("import plan: " + await p.textContent("#impBox"));
  await p.fill("[data-imp=perDay]", "1"); await p.dispatchEvent("[data-imp=perDay]", "change");
  await p.click("[data-act=impGo]");
  const imp = await ev(() => Object.values(S.custom).filter(c => c.deck === "Genki 3").map(c => [c.w, c.r, c.e, S.cards[c.id].due]));
  if (imp.length !== 2 || !imp.some(c => c[0] === "猫舌" && c[1] === "ねこじた" && c[2] === "can't take hot food") || !imp.some(c => c[0] === "とけい" && c[1] === "とけい")) throw new Error("imported cards " + JSON.stringify(imp));
  if (new Set(imp.map(c => c[3])).size !== 2) throw new Error("imported cards should be spread one a day");
  await p.click("#impCard summary"); const [tsv] = await Promise.all([p.waitForEvent("download"), p.click("[data-act=mexport]")]);
  if (!fs.readFileSync(await tsv.path(), "utf8").includes("猫舌\tねこじた\tcan't take hot food\tGenki 3")) throw new Error("tsv export");
  await p.goto(URL.replace("n5-dojo.html", "n5-dojo.html?title=" + encodeURIComponent("天気") + "&text=" + encodeURIComponent("きょうは いい 天気です。あしたは 雨が ふります。") + "&url=" + encodeURIComponent("https://example.com/a")));
  await p.waitForSelector("#rdtext"); if (!(await p.textContent("h2")).includes("天気") || /title=/.test(await ev(() => location.href))) throw new Error("shared text should open in the Reader");
  await p.goto(URL.replace("n5-dojo.html", "n5-dojo.html?text=" + encodeURIComponent("https://www3.nhk.or.jp/news/easy/x.html")));
  await p.waitForSelector("#rdForm"); if (!(await p.$(".note a[href*='nhk']"))) throw new Error("a shared link should explain how to bring the text in");

  // books with audio: page images + narration, tap-along page timing, text with word colours
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
  await go("#reader"); await p.fill("#bkForm [name=t]", "おばあちゃん");
  await p.setInputFiles("#bkForm [name=img]", [{ name: "f0116s02-x.jpg", mimeType: "image/png", buffer: png }, { name: "f0116s01-x.jpg", mimeType: "image/png", buffer: png }]);
  await p.setInputFiles("#bkForm [name=aud]", { name: "f0116a-x.wav", mimeType: "audio/wav", buffer: wav });
  await p.fill("#bkForm [name=x]", "きょうは いい 天気です。\n\nおばあちゃんが いません。");
  await p.click("#bkForm button"); await p.waitForSelector("#bkimg[src^='blob:']");
  if ((await p.textContent("#bkp")) !== "Page 1 / 2" || !(await p.$("#bktext [data-w]"))) throw new Error("book page 1 with its text");
  await p.click("[data-bk=next]"); await p.waitForFunction(() => document.querySelector("#bkp").textContent === "Page 2 / 2" && document.querySelector("#bktext").textContent.includes("おばあちゃん"));
  await p.click("[data-bk=sync]"); await p.click("[data-bk=mark]"); await p.waitForTimeout(900); await p.click("[data-bk=mark]");
  await p.waitForSelector("[data-bk=pause]");
  const times = await ev(() => bkList()[0].times); if (times.length !== 2 || times[0] !== 0 || !(times[1] > 0.2)) throw new Error("page times " + JSON.stringify(times));
  await shot("31-book");
  await go("#reader"); await p.click("[data-act=bkDel]"); await p.waitForTimeout(200);
  if ((await ev(() => bkList().length)) !== 0) throw new Error("book delete");
  log("v2.3: JLPT listening practice + 24-question mock, exam forecast, Anki/CSV import (spread, course matches) + TSV export, share into the Reader, books with audio");

  // 9. desktop screenshots
  const d = await b.newPage({ viewport: { width: 1200, height: 900 } }); await d.addInitScript(fakeVoice);
  d.on("pageerror", e => errs.push("desk: " + e.message));
  await d.goto(URL + "#today"); if (SHOTS) await d.screenshot({ path: path.join(SHOTS, "18-desktop.png"), fullPage: true });

  if (errs.length) { console.log("ERRORS:\n" + errs.join("\n")); process.exit(1); }
  // Watch: auto-pause stops at each line end and ▶ carries on (it used to pause again at once); shadowing ends on its line and ▶ continues
  {
    const bw = await chromium.launch(Object.assign(process.env.E2E_CHANNEL ? { channel: process.env.E2E_CHANNEL } : {}, { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"] }));
    const wc = await bw.newContext({ viewport: { width: 390, height: 800 }, permissions: ["microphone"] }); const q = await wc.newPage(); q.on("pageerror", e => errs.push("watch: " + e.message));
    const sr = 8000, n = sr * 30, tone = Buffer.alloc(44 + n * 2); tone.write("RIFF", 0); tone.writeUInt32LE(36 + n * 2, 4); tone.write("WAVEfmt ", 8); tone.writeUInt32LE(16, 16); tone.writeUInt16LE(1, 20); tone.writeUInt16LE(1, 22); tone.writeUInt32LE(sr, 24); tone.writeUInt32LE(sr * 2, 28); tone.writeUInt16LE(2, 32); tone.writeUInt16LE(16, 34); tone.write("data", 36); tone.writeUInt32LE(n * 2, 40);
    for (let i = 0; i < n; i++) tone.writeInt16LE(Math.round(2000 * Math.sin((i * 2 * Math.PI * 440) / sr)), 44 + i * 2);
    const srt = "1\n00:00:00,500 --> 00:00:02,000\nこんにちは。\n\n2\n00:00:02,500 --> 00:00:04,000\n元気ですか。\n\n3\n00:00:04,500 --> 00:00:06,000\nはい。\n";
    await q.goto(URL + "#watch"); await q.setInputFiles("#wfv", { name: "clip.wav", mimeType: "audio/wav", buffer: tone }); await q.waitForTimeout(200);
    await q.setInputFiles("#wfj", { name: "jp.srt", mimeType: "text/plain", buffer: Buffer.from(srt) }); await q.waitForTimeout(400);
    await q.evaluate(() => { WO().auto = true; save(); });
    const vs = () => q.evaluate(() => { const v = document.querySelector("#wvid"); return { t: v.currentTime, paused: v.paused, cur: W.cur }; });
    await q.click("#wpp"); await q.waitForFunction(() => document.querySelector("#wvid").paused && W.cur === 0, null, { timeout: 6000 });
    await q.click("#wpp"); await q.waitForTimeout(900); let s1 = await vs();
    if (s1.paused || s1.t < 2.2) throw new Error("after an auto-pause, ▶ must carry on to the next line: " + JSON.stringify(s1));
    await q.waitForFunction(() => document.querySelector("#wvid").paused && W.cur === 1, null, { timeout: 6000 });
    await q.click("[data-wc=shadow]"); await q.waitForFunction(() => /Done/.test(document.querySelector("#wstat").textContent), null, { timeout: 15000 });
    await q.click("#wpp"); await q.waitForTimeout(900); s1 = await vs();
    if (s1.paused || s1.t < 4.2) throw new Error("after shadowing, ▶ must carry on: " + JSON.stringify(s1));
    await bw.close(); log("Watch: ▶ continues after auto-pause and after shadowing (play → record → you → original)");
  }
  // Watch → Auto-time: untimed lines placed on the speech found in the audio; then one tap in Fix timing moves a line and all later ones
  {
    const bw = await chromium.launch(process.env.E2E_CHANNEL ? { channel: process.env.E2E_CHANNEL } : {});
    const q = await (await bw.newContext({ viewport: { width: 390, height: 800 } })).newPage(); q.on("pageerror", e => errs.push("autotime: " + e.message));
    const sr = 16000, dur = 16, n = sr * dur, a = Buffer.alloc(44 + n * 2), talk = [[1, 2.5], [4, 5], [7, 9.5], [12, 13.5]];
    a.write("RIFF", 0); a.writeUInt32LE(36 + n * 2, 4); a.write("WAVEfmt ", 8); a.writeUInt32LE(16, 16); a.writeUInt16LE(1, 20); a.writeUInt16LE(1, 22); a.writeUInt32LE(sr, 24); a.writeUInt32LE(sr * 2, 28); a.writeUInt16LE(2, 32); a.writeUInt16LE(16, 34); a.write("data", 36); a.writeUInt32LE(n * 2, 40);
    for (let i = 0; i < n; i++) { const t = i / sr, on = talk.some(([x, y]) => t >= x && t < y); a.writeInt16LE(Math.round((on ? 9000 : 60) * Math.sin(2 * Math.PI * 900 * t) * (on ? 0.6 + 0.4 * Math.sin(2 * Math.PI * 5 * t) : 1)), 44 + i * 2); }
    await q.goto(URL + "#watch"); await q.click("[data-wm=music]");
    await q.setInputFiles("#wfv", { name: "talk.wav", mimeType: "audio/wav", buffer: a }); await q.waitForTimeout(200);
    await q.click(".wpaste summary"); await q.fill("#wptxt", "こんにちは\n元気？\nきょうはいい天気ですね\nさようなら"); await q.click("[data-wp=jp]");
    await q.click(".wtap [data-ws=auto]"); await q.waitForFunction(() => W.jp.every(x => x.s != null), null, { timeout: 15000 });
    const cues = await q.evaluate(() => W.jp.map(x => [x.s, x.e]));
    cues.forEach(([s0], i) => { if (Math.abs(s0 - talk[i][0]) > 0.25) throw new Error(`auto-time: line ${i + 1} should start near ${talk[i][0]} s, got ${s0} (${JSON.stringify(cues)})`); });
    if (!(await q.evaluate(() => WO().fix && document.querySelector("#wlines").classList.contains("fixing")))) throw new Error("Fix timing should be on after auto-timing");
    await q.evaluate(() => { const v = document.querySelector("#wvid"); v.currentTime = 7.6; }); await q.waitForTimeout(150);
    await q.click('.wl[data-i="2"]'); const fixed = await q.evaluate(() => W.jp.map(x => x.s));
    if (Math.abs(fixed[2] - 7.6) > 0.05 || Math.abs(fixed[3] - (cues[3][0] + 7.6 - cues[2][0])) > 0.05 || fixed[1] !== cues[1][0]) throw new Error("fix timing should move that line and the later ones only: " + JSON.stringify(fixed));
    if (!/Line 3 now starts/.test(await q.textContent("#wfixnote"))) throw new Error("fix timing should say what moved");
    await bw.close(); log(`Watch: Auto-time placed 4 lines on the speech (${cues.map(c => c[0]).join(", ")} s); one Fix-timing tap moved line 3 and after`);
  }
  // ---- v2.8 acceptance checks: import rollback + idempotence, kanji builder, grammar Compare, pitch approx label, story stop, phone layout ----
  {
    const c4 = await b.newContext({ viewport: { width: 420, height: 900 } }); await c4.addInitScript(fakeVoice);
    const p4 = await c4.newPage(); p4.on("dialog", d => d.accept()); p4.on("pageerror", e => errs.push("p4: " + e.message));
    await p4.goto(URL + "#settings");
    const canon = () => p4.evaluate(() => { const srt = v => Array.isArray(v) ? v.map(srt) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map(k => [k, srt(v[k])])) : v; return JSON.stringify(srt({ cards: S.cards, custom: S.custom, mined: S.mined, items: Object.keys(ITEMS).filter(k => ITEMS[k].type === "custom").sort() })); });
    const full4 = () => p4.evaluate(() => { const srt = v => Array.isArray(v) ? v.map(srt) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map(k => [k, srt(v[k])])) : v; return JSON.stringify(srt(S)); });
    const imp = async obj => { await p4.fill("#impText", typeof obj === "string" ? obj : JSON.stringify(obj)); await p4.click("[data-act=importText]"); await p4.waitForTimeout(150); };
    const ctxA = (k, at) => ({ k, fu: [["基", "もと"]], h: 0, en: "", src: "s", at });
    const card = (last) => ({ due: "2026-12-01", ivl: 3, s: 3, d: 5, reps: 2, lapses: 0, last, lastDay: "2026-11-01", added: "2026-11-01" });
    await p4.evaluate(([cx, cd]) => { const c = { id: "c:base", w: "基", r: "もと", e: "base", ctx: [cx] }; S.custom[c.id] = c; addCustom(c); S.cards[c.id] = cd; S.mined["v:食べる|たべる"] = [cx]; save(); }, [ctxA("a", "2026-01-01"), card(1000)]);
    const before = await canon();
    // 1a. merging throws part-way (a null card after a valid custom card and mined sentence were already merged): everything is put back
    await imp({ v: 3, cards: { "zz:bad": null }, custom: { "c:new": { id: "c:new", w: "新", r: "しん", e: "new", ctx: [ctxA("n", "2026-02-01")] } }, mined: { "v:new|x": [ctxA("q", "2026-02-01")] }, log: { "2026-01-01": null } });
    if ((await canon()) !== before) throw new Error("import rollback: a failing merge changed cards/custom/mined");
    if (await p4.evaluate(() => !!ITEMS["c:new"] || !!S.custom["c:new"])) throw new Error("import rollback: a half-imported custom card was left behind");
    // 1b. malformed entries are dropped, the valid parts still merge
    await imp({ v: 3, cards: { "c:base": card(5), "ok:1": card(2000) }, custom: { "c:base": { id: "c:base", w: "基", r: "もと", e: "base", ctx: "oops" }, "c:n2": { id: "c:n2", w: "二", r: "に", e: "two", ctx: "oops" } },
      mined: { "v:y|y": [null, 5], "v:食べる|たべる": [null, 5, ctxA("m2", "2026-03-01")] } });
    const m = await p4.evaluate(() => ({ ok1: !!S.cards["ok:1"], baseCtx: S.custom["c:base"].ctx.length, n2: !!S.custom["c:n2"] && Array.isArray(S.custom["c:n2"].ctx || []), y: S.mined["v:y|y"], mk: (S.mined["v:食べる|たべる"] || []).map(x => x.k).sort(), baseLast: S.cards["c:base"].last }));
    if (!m.ok1 || m.baseCtx !== 1 || !m.n2 || (m.y && m.y.length) || m.mk.join() !== "a,m2") throw new Error("import with malformed entries should drop only the bad parts: " + JSON.stringify(m));
    // 2. the same valid backup twice gives an identical state
    const good = { v: 3, settings: {}, cards: { "v:aa|bb": card(3000) }, custom: { "c:v2": { id: "c:v2", w: "二", r: "に", e: "two", ctx: [ctxA("v", "2026-04-01")] } }, mined: { "v:cc|dd": [ctxA("w", "2026-04-02")] }, log: { "2026-01-02": { r: 5, ok: 4, n: 1, sec: 30 } }, tests: [{ id: 7, date: "2026-01-02" }], tasks: { t1: true }, drills: { conj: { n: 3, ok: 2 } }, read: {}, guide: {}, weak: { "kana:あ": "101" } };
    await imp(good); const once = await full4(); await imp(good); const twice = await full4();
    if (once !== twice) throw new Error("importing the same backup twice changed the state the second time");
    if (!(await p4.evaluate(() => !!S.cards["v:aa|bb"] && !!S.custom["c:v2"]))) throw new Error("valid backup was not merged");
    await c4.close();
    log("import: failing merge rolls back everything, malformed entries dropped while valid parts merge, same backup twice is idempotent");

    // 3. Kanji builder
    await go("#drills/build"); await p.waitForSelector(".kb-chip");
    const kb = await ev(() => {
      const bad = [], seen = new Set(); const click = c => document.querySelector(`.kb-chip[data-c="${c}"]`).click();
      for (let i = 0; i < 20; i++) {
        DR = null; render(); const k = DR.k, parts = DR.parts.slice(); seen.add(k);
        if (new Set(KANJI_MNEMO[k].p.map(x => x[0])).size < 2 || parts.length < 2) bad.push(`${k}: fewer than 2 parts`);
        if (!parts.every(c => DR.pool.includes(c))) bad.push(`${k}: a part is missing from the choices`);
        const d0 = S.drills.build ? { n: S.drills.build.n, ok: S.drills.build.ok } : { n: 0, ok: 0 };
        if (i % 3 === 0) { const w = DR.pool.find(c => !parts.includes(c)); click(w); document.querySelector('[data-act="kbgo"]').click(); if (DR.ok !== false) bad.push(`${k}: a wrong part was accepted`); if (!document.querySelector(`.kb-chip[data-c="${w}"].bad`)) bad.push(`${k}: wrong chip not marked`); const dd = S.drills.build; if (dd.ok !== d0.ok || dd.n !== d0.n + 1) bad.push(`${k}: wrong answer scored as correct`); }
        else if (i % 3 === 1) { parts.slice(0, -1).forEach(click); document.querySelector('[data-act="kbgo"]').click(); if (DR.ok !== false) bad.push(`${k}: an incomplete set was accepted`); const dd = S.drills.build; if (dd.ok !== d0.ok) bad.push(`${k}: incomplete set scored as correct`); }
        else { parts.slice().reverse().forEach(click); document.querySelector('[data-act="kbgo"]').click(); if (DR.ok !== true) bad.push(`${k}: the right set in reverse order was rejected`); const dd = S.drills.build; if (dd.ok !== d0.ok + 1) bad.push(`${k}: correct answer not scored`); }
      }
      return { bad, kinds: seen.size };
    });
    if (kb.bad.length) throw new Error("kanji builder: " + kb.bad.join("; "));
    log(`kanji builder: 20 rounds, wrong/incomplete sets marked wrong and unscored, right set accepted in any order, only 2+ part kanji (${kb.kinds} different)`);

    // 4. Grammar Compare / Common mistake
    const gv = await ev(() => {
      const gs = Object.values(ITEMS).filter(i => i.type === "grammar"), has = gs.filter(i => GRAMMAR_VS[i.p]), none = gs.find(i => !GRAMMAR_VS[i.p]);
      const withVs = has.find(i => (GRAMMAR_VS[i.p].vs || []).length), withWarn = has.find(i => GRAMMAR_VS[i.p].warn);
      const html = i => (i ? grammarCard(i, true) : "");
      return { cmp: !!withVs && /Compare/.test(html(withVs)), warn: !!withWarn && /Common mistake/.test(html(withWarn)), noneCmp: !none || /Compare/.test(html(none)), noneWarn: !none || /Common mistake/.test(html(none)), hasN: has.length, none: none && none.p };
    });
    if (!gv.cmp || !gv.warn || gv.noneCmp || gv.noneWarn || gv.hasN < 5) throw new Error("grammar Compare/mistake: " + JSON.stringify(gv));
    log(`grammar: points with a contrast show Compare + Common mistake; "${gv.none}" (no contrast) shows neither`);

    // 5. Pitch: hand-written N5 list is labelled approximate, dictionary data is not
    const pt = await ev(() => {
      const vs = Object.values(ITEMS).filter(i => i.type === "vocab" && i.lv === 5);
      const dict = vs.find(i => PITCH[`${i.w}|${i.r}`] !== undefined && pitchHTML(i)), own = vs.find(i => PITCH[`${i.w}|${i.r}`] === undefined && pitchHTML(i));
      return { dict: dict ? [dict.w, /\(approx\.\)/.test(pitchHTML(dict))] : null, own: own ? [own.w, /\(approx\.\)/.test(pitchHTML(own))] : null };
    });
    if (!pt.dict || pt.dict[1]) throw new Error("pitch: a dictionary (PITCH) word must not say approx: " + JSON.stringify(pt));
    if (pt.own && !pt.own[1]) throw new Error("pitch: a word only in the hand-written N5 list must say (approx.): " + JSON.stringify(pt));
    if (!pt.own) throw new Error("pitch: no N5 word found that is only in PITCH_N5 (check cannot run)");
    log(`pitch: ${pt.own[0]} (N5 list only) is labelled approx., ${pt.dict[0]} (dictionary) is not`);

    // 6. Story: Play all, then leave the page: playback stops and Stop is not stuck on return
    await go("#story/s01"); await p.waitForSelector("[data-act=stplay]");
    await ev(() => { speechSynthesis.speak = u => { window.__spoken.push(u.text); }; }); // never finishes on its own
    await p.click("[data-act=stplay]:not([data-slow])"); await p.waitForFunction(() => ST.on);
    if (await p.evaluate(() => document.querySelector("#stStop").hidden)) throw new Error("story: Stop should show while playing");
    await go("#today"); await p.waitForTimeout(100);
    if (await ev(() => ST.on)) throw new Error("story: playback state still on after leaving the page");
    await go("#story/s01"); await p.waitForSelector("#stStop", { state: "attached" });
    const stv = await ev(() => ({ stop: document.querySelector("#stStop").hidden, play: document.querySelector("#stPlay").hidden, on: ST.on }));
    if (!stv.stop || stv.play || stv.on) throw new Error("story: after returning, Stop should be hidden and Play all visible: " + JSON.stringify(stv));
    log("story: Play all stops when you leave the page; Stop is not stuck on return");
  }
  // phone layout: no page wider than a 360px screen (that also drags the fixed tab bar away), writing-pad layers lined up with the canvas
  {
    const m = await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true }); await m.addInitScript(fakeVoice);
    const q = await m.newPage(); q.on("pageerror", e => errs.push("phone: " + e.message));
    const wide = [];
    for (const h of ["#today", "#more", "#settings", "#handsfree", "#browse/vocab", "#browse/kanji", "#drills", "#drills/conj", "#drills/write", "#drills/say", "#drills/jlisten", "#drills/sounds", "#drills/build", "#browse/grammar/5", "#story", "#story/s01", "#guide/keigo", "#test", "#plan", "#stats", "#watch", "#reader", "#talk"]) {
      await q.goto(URL + h); await q.waitForTimeout(120); await q.evaluate(() => document.querySelectorAll("details").forEach(d => (d.open = true)));
      const over = await q.evaluate(() => { const vw = document.documentElement.clientWidth; const el = [...document.querySelectorAll("main *")].find(e => e.getBoundingClientRect().right > vw + 1 && !e.closest(".wtools,.wlines,.guide table,nav,.tlog,.kwlist,.passage.sm")); return el ? `${el.tagName}.${el.className} ${Math.round(el.getBoundingClientRect().right)}px` : ""; });
      if (over) wide.push(`${h}: ${over}`);
    }
    await q.goto(URL + "#today"); await q.evaluate(() => { LESSON = ["v:学生|がくせい", "v:先生|せんせい"]; go("#lesson"); await_(); function await_() {} }); await q.waitForTimeout(150);
    { const o = await q.evaluate(() => { const vw = document.documentElement.clientWidth; return [...document.querySelectorAll("main *")].some(e => e.getBoundingClientRect().right > vw + 1); }); if (o) wide.push("#lesson (vocab with pitch): wider than the screen"); }
    // Reader list with Known % bars (after the async coverage fill, and after the Read next sort) and the builder's result state
    await q.goto(URL + "#reader"); await q.waitForFunction(() => document.querySelectorAll(".rdk b").length > 3, null, { timeout: 15000 });
    for (const sorted of [false, true]) {
      if (sorted) { await q.click("[data-act=rdSort]"); await q.waitForTimeout(400); }
      const o = await q.evaluate(() => { const vw = document.documentElement.clientWidth; const el = [...document.querySelectorAll("main *")].find(e => e.getBoundingClientRect().right > vw + 1 && !e.closest(".wtools,.wlines,.guide table,nav,.tlog,.kwlist,.passage.sm")); return el ? `${el.tagName}.${el.className} ${Math.round(el.getBoundingClientRect().right)}px` : ""; });
      if (o) wide.push(`#reader list with Known % bars${sorted ? " (Read next)" : ""}: ${o}`);
    }
    await q.goto(URL + "#drills/build"); await q.waitForSelector(".kb-chip");
    await q.evaluate(() => { DR.parts.forEach(c => document.querySelector(`.kb-chip[data-c="${c}"]`).click()); document.querySelector('[data-act="kbgo"]').click(); });
    { const o = await q.evaluate(() => { const vw = document.documentElement.clientWidth; const el = [...document.querySelectorAll("main *")].find(e => e.getBoundingClientRect().right > vw + 1); return el ? `${el.tagName}.${el.className}` : ""; }); if (o) wide.push("#drills/build result: " + o); }
    if (wide.length) throw new Error("wider than a 360px phone screen:\n  " + wide.join("\n  "));
    await q.goto(URL + "#drills/write");
    const lay = await q.evaluate(() => { const c = document.querySelector(".wpad canvas").getBoundingClientRect(); return [...document.querySelectorAll(".wpad svg")].map(s => { const st = getComputedStyle(s), r = s.getBoundingClientRect(); return Math.abs(r.left - c.left) + Math.abs(r.width - c.width) + parseFloat(st.paddingLeft) + parseFloat(st.paddingRight) + parseFloat(st.borderLeftWidth); }); });
    if (!lay.length || lay.some(x => x > 0.5)) throw new Error("writing-pad layers must sit exactly on the canvas: " + lay);
    // Watch on a phone: scrolled down to the lines, the player is still in view and the active line sits above the tab bar
    {
      const sr = 8000, n = sr * 30, tone = Buffer.alloc(44 + n * 2); tone.write("RIFF", 0); tone.writeUInt32LE(36 + n * 2, 4); tone.write("WAVEfmt ", 8); tone.writeUInt32LE(16, 16); tone.writeUInt16LE(1, 20); tone.writeUInt16LE(1, 22); tone.writeUInt32LE(sr, 24); tone.writeUInt32LE(sr * 2, 28); tone.writeUInt16LE(2, 32); tone.writeUInt16LE(16, 34); tone.write("data", 36); tone.writeUInt32LE(n * 2, 40);
      const lines = Array.from({ length: 12 }, (_, i) => `${i + 1}\n00:00:${String(i * 2).padStart(2, "0")},000 --> 00:00:${String(i * 2 + 1).padStart(2, "0")},500\n行${i + 1}です。\n`).join("\n");
      await q.goto(URL + "#watch"); await q.setInputFiles("#wfv", { name: "1000000028.wav", mimeType: "audio/wav", buffer: tone }); await q.waitForTimeout(200);
      await q.setInputFiles("#wfj", { name: "Show ep1.srt", mimeType: "text/plain", buffer: Buffer.from(lines) }); await q.waitForTimeout(400);
      if (!/Show ep1/.test(await q.textContent(".wnow b"))) throw new Error("digit-only video name should fall back to the subtitle name");
      await q.evaluate(() => { const v = document.querySelector("#wvid"); v.currentTime = 9; v.dispatchEvent(new Event("timeupdate")); window.scrollTo(0, document.body.scrollHeight); });
      await q.waitForTimeout(400);
      const g = await q.evaluate(() => { const nb = document.querySelector("nav").getBoundingClientRect().top, pin = document.querySelector(".wpin").getBoundingClientRect(), box = document.querySelector("#wlines").getBoundingClientRect(), on = document.querySelector(".wl.on"); return { nb, pinTop: pin.top, pinBottom: pin.bottom, boxBottom: box.bottom, on: on ? on.getBoundingClientRect().bottom : null }; });
      if (g.pinBottom <= 0 || g.pinTop < 0 || g.pinTop > 120) throw new Error("watch on phone: player should stay pinned in view: " + JSON.stringify(g));
      if (g.boxBottom > g.nb + 1) throw new Error("watch on phone: line list runs under the tab bar: " + JSON.stringify(g));
      if (g.on === null || g.on > g.nb) throw new Error("watch on phone: active line should be above the tab bar: " + JSON.stringify(g));
    }
    await m.close(); log("phone layout: no page wider than 360px; writing-pad guide and ink line up with the canvas");
  }
  console.log("\nE2E: all checks passed, no page errors");
  await b.close();
})().catch(e => { console.log("E2E FAILED:", e.message, errs.length ? "\n" + errs.join("\n") : ""); process.exit(1); });
