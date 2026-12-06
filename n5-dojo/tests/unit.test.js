// Unit + data-integrity tests. Run: node n5-dojo/tests/unit.test.js
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const SRC = path.join(__dirname, "..", "src");
const { FSRS, IME, CONJ, NUM, STAGE, SUBS, SAY, ACCENT, PITCHV, PITCHA, KNOW, MINE, TUTOR, FORECAST, CARDIO, ALIGN } = require(path.join(SRC, "core.js"));

let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; } catch (e) { fail++; console.log("FAIL:", name, "\n   ", e.message); } };
const eq = (a, b, msg = "") => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg} expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); };
const ok = (c, msg) => { if (!c) throw new Error(msg); };

// load data files into a sandbox
const ctx = {}; vm.createContext(ctx);
for (const f of ["data_kana.js", "data_kanji.js", "data_grammar.js", "data_grammar_up.js", "data_words.js", "data_reading.js", "data_reading2.js", "data_reading3.js", "data_order.js", "data_phrases.js", "data_mnemonics.js", "data_guide.js", "data_n4notes.js", "data_listening.js", "data_kanjimnemo.js", "data_story.js", "data_sounds.js", "data_grammar_vs.js", "data_pitch.js", "curriculum.js"])
  vm.runInContext(fs.readFileSync(path.join(SRC, f), "utf8") + `\n;globalThis.__=Object.assign(globalThis.__||{}, {${{
    "data_kana.js": "KANA_GROUPS,KANA_NOTES", "data_kanji.js": "KANJI", "data_grammar.js": "GRAMMAR", "data_grammar_up.js": "GRAMMAR_UP",
    "data_words.js": "VERBS,ADJS", "data_reading.js": "READINGS", "data_order.js": "ORDER_SENTENCES", "data_phrases.js": "PHRASES", "data_reading2.js": "READINGS", "data_reading3.js": "READINGS", "data_mnemonics.js": "MNEMO", "data_guide.js": "GUIDE", "data_n4notes.js": "N4_NOTES", "data_listening.js": "LISTENING,LISTENING4", "data_kanjimnemo.js": "KANJI_MNEMO", "data_story.js": "CAST,STORY", "data_sounds.js": "SOUND_PAIRS,SOUND_TIPS,CONTRAST", "data_grammar_vs.js": "GRAMMAR_VS", "data_pitch.js": "PITCH_N5", "curriculum.js": "PACING,PHASES,WEEKS,F" }[f]}});`, ctx);
const D = ctx.__;
const KANJI_UP = JSON.parse(fs.readFileSync(path.join(SRC, "data", "kanji_levels.json"), "utf8"));
const STROKES = JSON.parse(fs.readFileSync(path.join(SRC, "data", "strokes.json"), "utf8"));

// ---- MINE (sentences saved with words) ----
t("MINE.union: newest first, cap 3, order-independent, idempotent, by sentence key", () => {
  const c = (k, at) => ({ k, at, fu: [[k, ""]], h: 0 });
  const A = [c("a", "2026-01-01"), c("b", "2026-01-03")], B = [c("c", "2026-01-02"), c("a", "2026-01-01"), c("d", "2026-01-04")];
  const u = MINE.union(A, B); eq(u.map(x => x.k), ["d", "b", "c"]);
  eq(MINE.union(B, A), u); eq(MINE.union(u, u), u); eq(MINE.union(u, A), u);
  eq(MINE.union(undefined, null), []); eq(MINE.union([c("a", "2026-02-01")], [c("a", "2026-01-01")])[0].at, "2026-02-01");
});
t("MINE.union drops malformed entries and never throws; merging twice is idempotent", () => {
  const good = { k: "g", fu: [["a", ""]], h: 0, at: "2026-01-01" };
  const bad = ["str", null, 5, {}, { fu: [["a", ""]] }, { k: 7, fu: [["a", ""]] }, { k: "x", fu: "abc" }, { k: "y", fu: [null] }, { k: "z", fu: [["a", ""]], at: 20260101 }];
  const u = MINE.union([good], bad);
  eq(u.map(x => x.k).sort(), ["g", "z"]); eq(MINE.union(u, bad), u); eq(MINE.union(MINE.union(u, u), u), u);
  eq(MINE.union("junk", { k: "q" }), []);
});
t("MINE.highlight tolerates bad input", () => {
  eq(MINE.highlight("abc", 0), ""); eq(MINE.highlight(null, 0), ""); eq(MINE.highlight([null, ["<b>", ""]], 1).includes("&lt;b&gt;"), true);
});
t("MINE.highlight marks the target token", () => {
  const h = MINE.highlight([["私", "わたし"], ["は", ""], ["<猫>", "ねこ"]], 2);
  ok(h.includes('<mark class="mine-hl"><ruby>&lt;猫&gt;<rt>ねこ</rt></ruby></mark>') && h.startsWith("<ruby>私<rt>わたし</rt></ruby>は<mark"), h);
  eq(MINE.highlight([["a", ""]], 5), "a");
});
t("MINE.readNextSort: closest to 90 from below, then above, then unknown", () => {
  const l = [{ id: 1, pct: 95 }, { id: 2, pct: 40 }, { id: 3 }, { id: 4, pct: 88 }, { id: 5, pct: 91 }, { id: 6, pct: 90 }];
  eq(MINE.readNextSort(l).map(x => x.id), [6, 4, 2, 5, 1, 3]);
});

// ---- PITCHV + pitch / grammar-contrast data ----
t("PITCHV.morae joins small kana, keeps っ ん ー", () => { eq(PITCHV.morae("きょう"), ["きょ", "う"]); eq(PITCHV.morae("がっこう").length, 4); eq(PITCHV.morae("ラーメン").length, 4); });
t("PITCHV.pattern examples", () => {
  eq(PITCHV.pattern("がくせい", 0), { m: ["L", "H", "H", "H"], particle: "H" });
  eq(PITCHV.pattern("せんせい", 3), { m: ["L", "H", "H", "L"], particle: "L" });
  eq(PITCHV.pattern("あめ", 1), { m: ["H", "L"], particle: "L" });
  eq(PITCHV.pattern("はし", 2), { m: ["L", "H"], particle: "L" });
});
t("PITCH_N5: every accent number fits the mora count", () => {
  const bad = Object.entries(D.PITCH_N5).filter(([k, n]) => !(Number.isInteger(n) && n >= 0 && n <= PITCHV.morae(k.split("|")[0]).length)); ok(!bad.length, JSON.stringify(bad.slice(0, 5)));
});
t("GRAMMAR_VS: every key is a real grammar pattern, entries well formed", () => {
  const pats = new Set([...D.GRAMMAR.map(g => g.p), ...(D.GRAMMAR_UP[4] || []).map(r => r[0])]);
  const bad = Object.keys(D.GRAMMAR_VS).filter(k => !pats.has(k)); ok(!bad.length, "unknown keys: " + bad.slice(0, 5).join(" | "));
  Object.entries(D.GRAMMAR_VS).forEach(([k, v]) => ok(Array.isArray(v.vs) && v.vs.every(x => x[0] && x[1]), "bad vs " + k));
});

// ---- IME ----
t("IME basics", () => {
  const cases = { kyou: "きょう", gakkou: "がっこう", konnichiha: "こんにちは", onna: "おんな", "kon'ya": "こんや", shinbun: "しんぶん", matcha: "まっちゃ",
    "ko-hi-": "こーひー", tsukue: "つくえ", chotto: "ちょっと", jitensha: "じてんしゃ", hon: "ほん", sanpo: "さんぽ", ryokou: "りょこう", minna: "みんな", fun: "ふん", nyuugaku: "にゅうがく" };
  for (const [k, v] of Object.entries(cases)) eq(IME.toKana(k), v, k);
});
t("IME norm compares kana/katakana/romaji", () => { eq(IME.norm("コーヒー"), IME.norm("ko-hi-")); eq(IME.norm(" たべます "), "たべます"); });

t("IME toRomaji (Hepburn, っ, ー, katakana)", () => {
  const cases = { すいてる: "suiteru", がっこう: "gakkou", ちょっと: "chotto", マッチャ: "matcha", コーヒー: "koohii", しんぶん: "shinbun", じてんしゃ: "jitensha", いっしょ: "issho" };
  for (const [k, v] of Object.entries(cases)) eq(IME.toRomaji(k), v, k);
});

// ---- subtitles (Watch) ----
t("SUBS parses srt, vtt and ass", () => {
  eq(SUBS.parse("1\r\n00:00:01,500 --> 00:00:03,000\r\n<i>お腹</i>\r\nすいてる\r\n\r\n2\r\n00:00:04,000 --> 00:00:05,000\r\nうん\r\n"), [{ s: 1.5, e: 3, t: "お腹 すいてる" }, { s: 4, e: 5, t: "うん" }]);
  eq(SUBS.parse("WEBVTT\n\n01:02.250 --> 01:03.000\nいちご"), [{ s: 62.25, e: 63, t: "いちご" }]);
  const ass = "[Script Info]\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\nDialogue: 0,0:00:05.00,0:00:06.00,Default,,0,0,0,,{\\an8}いいえ、いちご\\Nは\nDialogue: 0,0:00:01.50,0:00:03.00,Default,,0,0,0,,うん";
  eq(SUBS.parse(ass), [{ s: 1.5, e: 3, t: "うん" }, { s: 5, e: 6, t: "いいえ、いちご は" }]);
  eq(SUBS.parse("nothing here"), []);
});
t("SUBS parses .lrc lyrics, plain lyrics, and writes .lrc", () => {
  const L = "[ti:Song]\n[offset:+500]\n[00:10.50]夜に<00:11.00>駆ける\n[00:15.00][01:00.00]サビ\n[00:20.25]\n[00:30.00]最後";
  eq(SUBS.parse(L), [{ s: 10, e: 14.5, t: "夜に駆ける" }, { s: 14.5, e: 19.75, t: "サビ" }, { s: 29.5, e: 59.5, t: "最後" }, { s: 59.5, e: 65.5, t: "サビ" }]);
  eq(SUBS.parse("[01:02:30]うん"), [{ s: 62.3, e: 68.3, t: "うん" }]);
  eq(SUBS.plain("\uFEFF[Chorus]\r\n君の名は\r\n\r\n  空  \n（間奏）"), [{ s: null, e: null, t: "君の名は" }, { s: null, e: null, t: "空" }]);
  const cues = [{ s: 1.5, e: 4, t: "あ" }, { s: 61.25, e: 65.004, t: "い" }];
  eq(SUBS.toLRC(cues), "[00:01.50]あ\n[01:01.25]い\n[01:05.00]\n");
  eq(SUBS.parse(SUBS.toLRC(cues)), [{ s: 1.5, e: 61.25, t: "あ" }, { s: 61.25, e: 65, t: "い" }]);
});
t("SUBS aligns English by overlap and segments greedily", () => {
  eq(SUBS.align([{ s: 1, e: 3 }, { s: 10, e: 11 }], [{ s: 0, e: 1.5, t: "A" }, { s: 1.5, e: 4, t: "B" }]), ["B", ""]);
  const d = { いいえ: 1, いい: 9, いちご: 2, は: 3 };
  eq(SUBS.segment("いいえ、いちごはABC猫", s => d[s]), [{ t: "いいえ", it: 1 }, { t: "、", jp: false }, { t: "いちご", it: 2 }, { t: "は", it: 3 }, { t: "ABC", jp: false }, { t: "猫", jp: true }]);
});

t("SUBS.group joins kuromoji tokens into words with grammar notes", () => {
  // real kuromoji 0.1.2 (IPADIC) output: [surface, pos, pos_detail_1, basic_form, reading]
  const FX = {"お腹すいてる":[["お腹","名詞","一般","お腹","オナカ"],["すい","動詞","自立","すう","スイ"],["てる","動詞","非自立","てる","テル"]],"何してんの？":[["何","名詞","代名詞","何","ナニ"],["し","動詞","自立","する","シ"],["てん","動詞","非自立","てる","テン"],["の","助詞","終助詞","の","ノ"],["？","記号","一般","？","？"]],"買ってきた":[["買っ","動詞","自立","買う","カッ"],["て","助詞","接続助詞","て","テ"],["き","動詞","非自立","くる","キ"],["た","助動詞","*","た","タ"]],"行かなければならない":[["行か","動詞","自立","行く","イカ"],["なけれ","助動詞","*","ない","ナケレ"],["ば","助詞","接続助詞","ば","バ"],["なら","動詞","非自立","なる","ナラ"],["ない","助動詞","*","ない","ナイ"]],"これは田中さんの本じゃないよ":[["これ","名詞","代名詞","これ","コレ"],["は","助詞","係助詞","は","ハ"],["田中","名詞","固有名詞","田中","タナカ"],["さん","名詞","接尾","さん","サン"],["の","助詞","連体化","の","ノ"],["本","名詞","一般","本","ホン"],["じゃ","助詞","副助詞","じゃ","ジャ"],["ない","助動詞","*","ない","ナイ"],["よ","助詞","終助詞","よ","ヨ"]]};
  const g = s => SUBS.group(FX[s].map(([surface_form, pos, pos_detail_1, basic_form, reading]) => ({ surface_form, pos, pos_detail_1, basic_form, reading })));
  const hungry = g("お腹すいてる");
  eq(hungry.map(w => w.t), ["お腹", "すいてる"]);
  eq(hungry[1].bases, ["すく", "すう"], "すいて can only come from すく");
  ok(/ている/.test(hungry[1].notes[0]), "ている note");
  eq(hungry[1].rom, "suiteru");
  eq(g("何してんの？")[1].bases, ["する"]);
  const came = g("買ってきた")[0];
  eq([came.t, came.bases[0]], ["買ってきた", "買う"]);
  ok(!came.notes.some(n => /て form/.test(n)) && came.notes.some(n => /てくる/.test(n)) && came.notes.some(n => /past/.test(n)), came.notes.join(" | "));
  const must = g("行かなければならない");
  eq(must.length, 1); ok(must[0].notes[0].includes("must"), "must note");
  const book = g("これは田中さんの本じゃないよ");
  eq(book.map(w => w.t), ["これ", "は", "田中さん", "の", "本", "じゃ", "ない", "よ"]);
  eq(book[1].rom, "wa"); ok(/Mr/.test(book[2].notes[0]), "さん note");
});

// ---- conjugation ----
const V = (v, c, f, exp) => eq(CONJ.verb(v, c, f)[0], exp, `${v} ${f}`);
t("godan te/ta forms", () => {
  V("かく", "u", "te", "かいて"); V("およぐ", "u", "te", "およいで"); V("はなす", "u", "te", "はなして"); V("まつ", "u", "te", "まって"); V("しぬ", "u", "te", "しんで");
  V("あそぶ", "u", "te", "あそんで"); V("のむ", "u", "te", "のんで"); V("かえる", "u", "te", "かえって"); V("かう", "u", "te", "かって"); V("いく", "iku", "te", "いって"); V("いく", "iku", "ta", "いった");
});
t("negatives / masu", () => { V("かう", "u", "nai", "かわない"); V("ある", "aru", "nai", "ない"); V("ある", "aru", "nakatta", "なかった"); V("たべる", "ru", "masu", "たべます"); V("のむ", "u", "masendeshita", "のみませんでした"); V("する", "suru", "nai", "しない"); V("くる", "kuru", "nai", "こない"); });
t("N4 forms", () => { V("かく", "u", "pot", "かける"); V("たべる", "ru", "pot", "たべられる"); V("する", "suru", "pot", "できる"); V("いく", "iku", "vol", "いこう"); V("みる", "ru", "ba", "みれば"); V("よむ", "u", "pass", "よまれる"); V("いう", "u", "caus", "いわせる"); V("くる", "kuru", "caus", "こさせる"); V("もってくる", "kuru", "te", "もってきて"); V("べんきょうする", "suru", "vol", "べんきょうしよう"); });
t("N4 forms: causative-passive, command, prohibition, keigo", () => {
  V("たべる", "ru", "cpass", "たべさせられる"); V("のむ", "u", "cpass", "のませられる"); eq(CONJ.verb("のむ", "u", "cpass")[1], "のまされる"); eq(CONJ.verb("はなす", "u", "cpass").length, 1);
  V("する", "suru", "cpass", "させられる"); V("くる", "kuru", "cpass", "こさせられる");
  V("いく", "iku", "imp", "いけ"); V("たべる", "ru", "imp", "たべろ"); V("する", "suru", "imp", "しろ"); V("くる", "kuru", "imp", "こい"); V("くれる", "ru", "imp", "くれ"); V("のむ", "u", "proh", "のむな");
  V("いく", "iku", "hon", "いらっしゃる"); V("いく", "iku", "hum", "まいる"); V("たべる", "ru", "hon", "めしあがる"); V("みる", "ru", "hum", "はいけんする"); V("まつ", "u", "hon", "おまちになる"); V("まつ", "u", "hum", "おまちする");
  V("せつめいする", "suru", "hum", "せつめいいたす"); ok(CONJ.verb("せつめいする", "suru", "hum").includes("ごせつめいする")); eq(CONJ.verb("ねる", "ru", "hum"), null); eq(CONJ.verb("はれる", "ru", "hon"), null);
  for (const lv of [5, 4]) for (const [cls, str] of Object.entries(D.VERBS[lv])) for (const v of str.split(/\s+/).filter(Boolean)) for (const f of ["hon", "hum"]) { const r = CONJ.verb(v, cls, f); if (r) ok(r.every(x => /^[぀-ゟ]+$/.test(x)), `${v} ${f} ${r}`); }
});
t("adjectives", () => { eq(CONJ.adj("いい", "i", "past")[0], "よかった"); eq(CONJ.adj("たかい", "i", "neg")[0], "たかくない"); eq(CONJ.adj("しずか", "na", "attr")[0], "しずかな"); eq(CONJ.adj("きれい", "na", "pastpol")[0], "きれいでした"); });
t("every drill word conjugates in every applicable form", () => {
  for (const lv of [5, 4]) {
    for (const [cls, str] of Object.entries(D.VERBS[lv])) for (const v of str.split(/\s+/).filter(Boolean)) {
      ok(/[うくぐすつぬぶむる]$/.test(v), `bad verb ending ${v}`);
      if (cls === "ru") ok(/[いきぎしじちぢにひびぴみりえけげせぜてでねへべぺめれ]る$/.test(v), `ru-verb must end in -iru/-eru: ${v}`);
      for (const f of Object.keys(CONJ.VFORMS)) { const r = CONJ.verb(v, cls, f); if (cls === "aru" && ["pot", "pass", "caus", "want", "cpass", "imp", "proh"].includes(f) || ["hon", "hum"].includes(f)) continue; ok(r && r[0] && /^[぀-ゟ]+$/.test(r[0]), `${v}/${cls}/${f} -> ${r}`); }
    }
    for (const [cls, str] of Object.entries(D.ADJS[lv])) for (const a of str.split(/\s+/).filter(Boolean)) {
      if (cls === "i") ok(a.endsWith("い"), `i-adj ${a}`);
      for (const f of Object.keys(CONJ.AFORMS)) ok(CONJ.adj(a, cls, f), `${a} ${f}`);
    }
  }
});

// ---- numbers ----
t("number readings", () => {
  const n = { 4: "よん", 14: "じゅうよん", 300: "さんびゃく", 600: "ろっぴゃく", 800: "はっぴゃく", 1000: "せん", 3000: "さんぜん", 8000: "はっせん", 10000: "いちまん", 36000: "さんまんろくせん", 10000000: "いっせんまん", 19: "じゅうきゅう", 99: "きゅうじゅうきゅう" };
  for (const [k, v] of Object.entries(n)) eq(NUM.read(+k), v, k);
});
t("time, dates, counters, yen", () => {
  eq(NUM.time(4, 0), ["よじ"]); eq(NUM.time(9, 0), ["くじ"]); eq(NUM.time(7, 0), ["しちじ"]); ok(NUM.time(3, 30).includes("さんじはん"), "はん");
  eq(NUM.time(1, 1)[0], "いちじいっぷん"); eq(NUM.time(2, 10)[0], "にじじゅっぷん"); eq(NUM.time(2, 3)[0], "にじさんぷん"); eq(NUM.time(5, 46)[0], "ごじよんじゅうろっぷん");
  eq(NUM.day(1), ["ついたち"]); eq(NUM.day(14), ["じゅうよっか"]); eq(NUM.day(20), ["はつか"]); eq(NUM.day(24), ["にじゅうよっか"]); eq(NUM.day(17), ["じゅうしちにち"]); eq(NUM.day(29), ["にじゅうくにち"]);
  eq(NUM.counter("nin", 1), ["ひとり"]); eq(NUM.counter("hon", 3), ["さんぼん"]); eq(NUM.counter("hon", 6), ["ろっぽん"]); eq(NUM.counter("satsu", 8)[0], "はっさつ"); eq(NUM.counter("hiki", 3), ["さんびき"]); eq(NUM.counter("hai", 3), ["さんばい"]);
  eq(NUM.yen(4), ["よえん"]); eq(NUM.yen(104), ["ひゃくよえん"]); eq(NUM.yen(40), ["よんじゅうえん"]);
  for (const k of Object.keys(NUM.C)) for (let i = 1; i <= 10; i++) ok(NUM.counter(k, i).length, `counter ${k} ${i}`);
});

// ---- FSRS ----
t("FSRS behaves sensibly", () => {
  let c = {}; c = FSRS.review(c, 3, 0); ok(c.ivl >= 1 && c.ivl <= 4, "first good 1-4d: " + c.ivl);
  const g = FSRS.review(c, 3, c.ivl), e = FSRS.review(c, 4, c.ivl), h = FSRS.review(c, 2, c.ivl), a = FSRS.review(c, 1, c.ivl);
  ok(e.ivl >= g.ivl && g.ivl >= h.ivl, `easy>=good>=hard ${e.ivl} ${g.ivl} ${h.ivl}`); eq(a.ivl, 0); eq(a.lapses, 1); ok(a.s < g.s, "lapse lowers stability");
  ok(Math.abs(FSRS.R(0, 5) - 1) < 1e-9, "R(0)=1"); ok(Math.abs(FSRS.R(5, 5) - 0.9) < 1e-6, "R(S)=0.9");
  const capped = FSRS.review(g, 3, g.ivl, { maxIvl: 5 }); ok(capped.ivl <= 5, "max interval respected");
  const hi = FSRS.review(c, 3, c.ivl, { retention: 0.95 }), lo = FSRS.review(c, 3, c.ivl, { retention: 0.8 }); ok(hi.ivl < lo.ivl, "higher retention → shorter interval");
});

// ---- data integrity ----
t("kana table: unique chars, romaji present", () => {
  const seen = new Set(); D.KANA_GROUPS.forEach(g => g.rows.forEach(r => { ok(r.length >= 3, "row " + r); ok(!seen.has(r[0]) && !seen.has(r[1]), "dup " + r[0]); seen.add(r[0]); seen.add(r[1]); }));
  eq(seen.size, 208);
});
t("N5 kanji: 102 unique, all fields", () => { eq(D.KANJI.length, 102); eq(new Set(D.KANJI.map(k => k[0])).size, 102); D.KANJI.forEach(k => ok(k.length === 7 && k.every(x => x), "kanji row " + k[0])); });
t("upper kanji: no overlap with N5, valid levels", () => { const n5 = new Set(D.KANJI.map(k => k[0])); KANJI_UP.forEach(k => { ok(!n5.has(k[0]), "overlap " + k[0]); ok([1, 2, 3, 4].includes(k[1]), "level " + k[0]); ok(k[2], "meaning " + k[0]); }); ok(KANJI_UP.length > 2000, "count"); });
t("stroke data for all kana and N5 kanji", () => {
  D.KANA_GROUPS.forEach(g => g.rows.forEach(r => [r[0], r[1]].forEach(ch => { if (ch.length === 1) ok(STROKES[ch] && STROKES[ch].length, "strokes " + ch); })));
  D.KANJI.forEach(k => ok(STROKES[k[0]] && STROKES[k[0]].length, "strokes " + k[0]));
  ok(STROKES["一"].length === 1 && STROKES["日"].length === 4 && STROKES["書"].length === 10, "stroke counts");
});
t("N5 grammar: answer not among distractors, 3 distractors, cloze marker", () => {
  D.GRAMMAR.forEach(g => g.q.forEach(q => { ok(q[0].includes("＿＿"), "no blank: " + g.p); ok(!q[2].includes(q[1]), "answer in distractors: " + g.p); eq(q[2].length, 3, g.p); ok(g.ex.length, "examples " + g.p); }));
});
t("N4–N1 grammar: key appears in example, distractors distinct", () => {
  let n = 0;
  for (const [lv, rows] of Object.entries(D.GRAMMAR_UP)) rows.forEach(r => {
    n++; ok(r.length >= 5 && r.slice(0, 5).every(Boolean), `row N${lv} ${r[0]}`); ok(r[2].includes(r[4]), `key not in example: N${lv} ${r[0]} (${r[4]})`);
    if (r[5]) { ok(!r[5].includes(r[4]), "answer in distractors " + r[0]); eq(new Set(r[5]).size, r[5].length, "dup distractors " + r[0]); }
  });
  ok(n >= 200, "grammar count " + n);
});
t("unique grammar patterns per level", () => { eq(new Set(D.GRAMMAR.map(g => g.p)).size, D.GRAMMAR.length); for (const rows of Object.values(D.GRAMMAR_UP)) eq(new Set(rows.map(r => r[0])).size, rows.length); });
t("reading passages: answers distinct from distractors", () => {
  D.READINGS.forEach(r => { ok(r.text && r.en && [5, 4, 3, 2, 1].includes(r.lv), r.t); r.q.forEach(q => { ok(q.length === 5, "4 options " + q[0]); eq(new Set(q.slice(1)).size, 4, "dup options " + q[0]); }); });
});
t("sentence-order items: 5+ unique chunks", () => {
  D.ORDER_SENTENCES.forEach(([lv, txt, en]) => { const c = txt.split("|"); ok(c.length >= 5, "too short: " + txt); eq(new Set(c).size, c.length, "dup chunk: " + txt); ok(en && [5, 4].includes(lv), txt); });
  ok(D.ORDER_SENTENCES.length >= 40, "count");
});
t("curriculum covers 31 weeks and links real files", () => {
  for (let w = 1; w <= 31; w++) ok(D.WEEKS[w] && D.WEEKS[w].length, "week " + w);
  const JP = path.join(__dirname, "..", "..");
  const files = new Set(); Object.values(D.WEEKS).forEach(ts => ts.forEach(x => x[1] && files.add(x[1])));
  // copyrighted study files are local-only (listed in .gitignore, absent in CI): a link must point to a real file or to one of those
  const localOnly = fs.readFileSync(path.join(JP, ".gitignore"), "utf8").split("\n").map(l => l.trim()).filter(l => l && !l.startsWith("#"));
  const isLocalOnly = f => localOnly.some(l => f === l || (l.endsWith("/") && f.startsWith(l)));
  files.forEach(f => ok(fs.existsSync(path.join(JP, f)) || isLocalOnly(f), "missing file " + f));
});
t("vocab CSV parses for all levels", () => {
  const csv = fs.readFileSync(path.join(__dirname, "..", "..", "jlpt_vocab.csv"), "utf8");
  for (const l of ["N5", "N4", "N3", "N2", "N1"]) ok(csv.includes("," + l), l);
});

// ---- v3: writing, reading, lessons ----
global.esc = s => String(s);
const W = require(path.join(SRC, "writer.js"));
t("furigana: ruby, plain text, reading", () => {
  eq(W.plainJa("[説明|せつ|めい]している"), "説明している"); eq(W.readingOf("[説明|せつ|めい]している"), "せつめいしている");
  ok(W.ruby("[日本|にほん]").includes("<rt>にほん</rt>"), "group ruby"); ok(W.ruby("[説明|せつ|めい]").split("<ruby>").length === 3, "per-char ruby");
  eq(W.ruby("[7|]"), "7");
});
t("stroke grader geometry", () => {
  const line = (x1, y1, x2, y2) => Array.from({ length: 24 }, (_, i) => [x1 + ((x2 - x1) * i) / 23, y1 + ((y2 - y1) * i) / 23]);
  const exp = line(20, 50, 90, 50), L = 70;
  ok(W.WGEO.compare(W.WGEO.resample(line(22, 53, 88, 48)), exp, L).ok, "near-identical stroke accepted");
  eq(W.WGEO.compare(W.WGEO.resample(line(90, 50, 20, 50)), exp, L).why, "dir", "reversed stroke");
  ok(!W.WGEO.compare(W.WGEO.resample(line(55, 10, 55, 95)), exp, L).ok, "vertical vs horizontal rejected");
  ok(!W.WGEO.compare(W.WGEO.resample(line(20, 90, 90, 90)), exp, L).ok, "shifted stroke rejected");
  eq(W.WGEO.resample([[1, 1], [9, 1]], 5).length, 5);
});
t("mnemonics cover every basic kana", () => { D.KANA_GROUPS.slice(0, 5).forEach(g => g.rows.forEach(r => { if (!/[がぎぐげござじずぜぞガギグゲゴザジズゼゾ]/.test(r[0])) { ok(D.MNEMO[r[0]], "mnemonic " + r[0]); ok(D.MNEMO[r[1]], "mnemonic " + r[1]); } })); });
t("guide lessons: unique ids, valid checks", () => {
  eq(new Set(D.GUIDE.map(g => g.id)).size, D.GUIDE.length);
  D.GUIDE.forEach(g => { ok(g.body && g.t && [5, 4].includes(g.lv), g.id); (g.check || []).forEach(c => { eq(c.length, 5, g.id); eq(new Set(c.slice(1)).size, 4, "dup options " + g.id); }); });
  ok(D.GUIDE.filter(g => g.lv === 5).length >= 12 && D.GUIDE.filter(g => g.lv === 4).length >= 6, "lesson counts");
});
t("N4 notes match N4 grammar patterns", () => { const pats = new Set(D.GRAMMAR_UP[4].map(r => r[0])); const keys = Object.keys(D.N4_NOTES); keys.forEach(k => ok(pats.has(k), "unknown pattern " + k)); ok(keys.length >= pats.size - 2, `notes ${keys.length}/${pats.size}`); });
t("passages: furigana markup well-formed", () => {
  D.READINGS.forEach(r => { const plain = W.plainJa(r.text); ok(!/[\[\]|]/.test(plain), "unbalanced markup in " + r.t); });
  ok(D.READINGS.filter(r => r.lv === 5).length >= 13 && D.READINGS.filter(r => r.lv === 4).length >= 20, "passage counts");
});
t("example + graded sentence data", () => {
  const ex = JSON.parse(fs.readFileSync(path.join(SRC, "data", "examples.json"), "utf8")), sen = JSON.parse(fs.readFileSync(path.join(SRC, "data", "sentences.json"), "utf8"));
  ok(Object.keys(ex).length > 2000, "examples"); ok(sen[5].length >= 1000 && sen[4].length >= 1000, "graded sentences");
  Object.values(ex).slice(0, 300).forEach(v => v.forEach(([fu, en]) => ok(fu && en && !/[\[\]]/.test(W.plainJa(fu)), "bad example " + fu)));
  const parts = JSON.parse(fs.readFileSync(path.join(SRC, "data", "parts.json"), "utf8")); ok(parts["休"] && parts["休"].length === 2, "parts 休 = 亻 + 木");
});

t("learner stage: readable() only passes known kana/kanji", () => {
  const ks = { h: new Set([..."あいうえおかきくけこ"]), k: new Set(), kanji: new Set(), yoonH: false, yoonK: false };
  ok(STAGE.readable("かお", ks) && STAGE.readable("あおい。", ks), "known kana + punctuation");
  ok(!STAGE.readable("かさ", ks) && !STAGE.readable("コーヒー", ks) && !STAGE.readable("何", ks) && !STAGE.readable("3じ", ks), "unknown kana / katakana / kanji / digits");
  ok(!STAGE.readable("きょう", ks), "yoon needs the combination lesson");
  ks.h.add("よ"); ks.h.add("つ"); ks.yoonH = true; ok(STAGE.readable("きょう", ks) && STAGE.readable("こっか", ks), "small kana map to their base kana");
  ks.k = new Set([..."コヒ"]); ok(STAGE.readable("コーヒー", ks), "long mark with katakana");
  ks.kanji.add("日"); ok(STAGE.readable("日", ks), "known kanji");
});
t("phrases and starter sentences", () => {
  ok(D.PHRASES.length >= 35, "phrase count"); D.PHRASES.forEach(p => ok(p.length === 3 && p.every(Boolean), "phrase " + p[0]));
  eq(new Set(D.PHRASES.map(p => p[1])).size, D.PHRASES.length, "unique meanings (quiz options)");
  const sen = JSON.parse(fs.readFileSync(path.join(SRC, "data", "sentences.json"), "utf8")); ok(sen.s && sen.s.length >= 2000, "starter pool");
  ok(sen.s.filter(x => !/\[/.test(x[0])).length > 300, "kana-only starter sentences exist");
});

// ---- speaking check ----
t("SAY.match: words exact, sentences fuzzy, kana/katakana/punctuation ignored", () => {
  ok(SAY.match(["たべる"], "たべる", "食べる").ok, "kana match");
  ok(SAY.match(["食べる"], "たべる", "食べる").ok, "kanji form match");
  ok(SAY.match(["コーヒー"], "こーひー", "コーヒー").ok, "katakana vs hiragana");
  ok(!SAY.match(["たべた"], "たべる", "食べる").ok, "wrong form must fail for a word");
  ok(!SAY.match(["おばさん"], "おばあさん", "").ok, "long vowel matters");
  ok(SAY.match(["明日、学校へ行きます。"], "あしたがっこうにいきます", "明日学校に行きます").ok, "a sentence with one particle different passes");
  ok(!SAY.match(["今日は雨です"], "あしたがっこうにいきます", "明日学校に行きます").ok, "a different sentence fails");
  eq(SAY.match(["x", "たべる"], "たべる", "").heard, "たべる", "reports the best guess");
  eq(SAY.similar("", "あ"), 0);
});
// ---- pitch accent ----
t("ACCENT morae and patterns", () => {
  eq(ACCENT.morae("きょうしつ"), ["きょ", "う", "し", "つ"]);
  eq(ACCENT.morae("シャツ"), ["シャ", "ツ"]);
  eq(ACCENT.pattern(0, 3), { morae: [false, true, true], particle: true }, "heiban");
  eq(ACCENT.pattern(1, 3), { morae: [true, false, false], particle: false }, "atamadaka");
  eq(ACCENT.pattern(2, 3), { morae: [false, true, false], particle: false }, "nakadaka");
  eq(ACCENT.pattern(3, 3), { morae: [false, true, true], particle: false }, "odaka");
  eq([0, 1, 2, 3].map(n => ACCENT.name(n, 3)), ["heiban", "atamadaka", "nakadaka", "odaka"]);
});
t("pitch.json covers most vocab with valid accents", () => {
  const P = JSON.parse(fs.readFileSync(path.join(SRC, "data", "pitch.json"), "utf8")), keys = Object.keys(P);
  ok(keys.length > 5000, "coverage " + keys.length);
  keys.forEach(k => { ok(/^\d+(,\d+)*$/.test(P[k]), "accent " + k); const [w, r] = k.split("|"); ok(w && r, "key " + k); ok(+P[k].split(",")[0] <= ACCENT.morae(r.replace(/[～〜]/g, "")).length, "accent beyond word length " + k); });
  eq(P["箸|はし"], "1"); eq(P["橋|はし"], "2"); eq(P["雨|あめ"], "1"); eq(P["飴|あめ"], "0");
});

// ---- pitch tracking (pitch accent drill) ----
const tone = (segs, sr = 44100) => { const out = []; let ph = 0; for (const [f, d] of segs) for (let i = 0; i < d * sr; i++) { if (f) { ph += 2 * Math.PI * f / sr; out.push(0.3 * Math.sin(ph) + 0.1 * Math.sin(2 * ph)); } else out.push(0); } return Float32Array.from(out); };
t("PITCHA finds the pitch of a tone", () => {
  for (const f of [110, 180, 260]) { const tr = PITCHA.track(tone([[f, 0.5]]), 44100), m = PITCHA.median(tr.f0); ok(Math.abs(m - f) / f < 0.03, `${f} Hz → ${m}`); }
  ok(PITCHA.track(new Float32Array(44100), 44100).f0.every(v => v == null), "silence is unvoiced");
});
t("PITCHA scores rises and falls per mora", () => {
  const x = tone([[0, 0.15], [150, 0.25], [220, 0.25], [220, 0.25], [140, 0.25], [0, 0.15]]), tr = PITCHA.track(x, 44100), mm = PITCHA.moraMeans(PITCHA.semis(tr.f0), 4);
  eq(mm.means.length, 4);
  const naka = PITCHA.score(mm.means, [false, true, true, false]); ok(naka.ok && naka.total === 2, "L-H-H-L matches " + JSON.stringify(naka)); eq(naka.drop, 3);
  const atama = PITCHA.score(mm.means, [true, false, false, false]); ok(!atama.ok && atama.steps[0].want === "down", "H-L-L-L does not match");
  eq(PITCHA.moraMeans([null, null, 1], 3), null);
});
t("PITCHA.clean fixes octave jumps", () => { const c = PITCHA.clean([150, 150, 300, 150, 150, 150, 75, 150]); ok(c.every(v => Math.abs(v - 150) < 1), JSON.stringify(c)); });

// ---- word knowledge ----
t("KNOW coverage and one-new lines", () => {
  eq(KNOW.coverage(["known", "known", "learning", "new", null]), { known: 2, learning: 1, new: 1, n: 4, pct: 75, knownPct: 50 });
  eq(KNOW.coverage([null]).pct, 0);
  ok(KNOW.oneNew(["known", "new", null]), "one new of two"); ok(!KNOW.oneNew(["new"]), "a lone word isn't a mining line"); ok(!KNOW.oneNew(["new", "new", "known"]), "two new");
});

// ---- conversation partner ----
t("TUTOR.parse reads the reply, tolerating fences and missing fields", () => {
  const r = TUTOR.parse('```json\n{"reply_ja":" こんにちは ","reply_kana":"こんにちは","reply_en":"Hello","hint_en":"","feedback":{"ok":false,"corrected_ja":"わたしは","explanation_en":"x"},"new_words":[{"w":"名前","r":"なまえ","e":"name"},{"w":"x"}]}\n```');
  eq(r.reply_ja, "こんにちは"); eq(r.feedback.ok, false); eq(r.new_words.length, 1);
  eq(TUTOR.parse('{"reply_ja":"はい"}').feedback.ok, true);
  eq(TUTOR.parse("no json"), null); eq(TUTOR.parse('{"reply_ja":""}'), null); eq(TUTOR.parse("{bad json}"), null);
});
t("TUTOR schema and system prompt", () => {
  const sc = TUTOR.SCHEMA; eq(sc.additionalProperties, false); eq(sc.required.slice().sort(), Object.keys(sc.properties).sort());
  eq(sc.properties.feedback.required.slice().sort(), Object.keys(sc.properties.feedback.properties).sort());
  const sys = TUTOR.system({ level: 5, scenario: "café clerk", words: ["水", "本"], grammar: ["N です"] });
  ok(sys.includes("JLPT N5") && sys.includes("café clerk") && sys.includes("水、本") && sys.includes("です/ます"), sys);
  ok(!TUTOR.system({ level: 2, scenario: "x", words: [], grammar: [] }).includes("Words the learner"), "no empty word list");
});

// ---- exam forecast ----
t("FORECAST scores with the real pass rules", () => {
  eq(FORECAST.correct(0), 0.25); eq(FORECAST.correct(1), 1); eq(FORECAST.correct(0.5, 3), 0.5 + 0.5 / 3);
  const hi = FORECAST.score(5, { vocab: 0.8, grammar: 0.8, reading: 0.8, listening: 0.8 });
  eq([hi.total, hi.max, hi.need, hi.pass], [144, 180, 80, true]);
  const lowL = FORECAST.score(5, { vocab: 1, grammar: 1, reading: 1, listening: 0.3 }); // 120 + 18: total passes, listening under 19
  eq([lowL.total, lowL.pass, lowL.secs[1].ok], [138, false, false]);
  eq(FORECAST.score(3, { vocab: 0.5, grammar: 0.5, reading: 0.5, listening: 0.5 }).secs.length, 3);
  eq(FORECAST.project({ total: 100, mastery: 40, started: 50, perDay: 2, daysLeft: 10, avgNew: 1 }), 0.6);
  eq(FORECAST.project({ total: 100, mastery: 90, started: 95, perDay: 5, daysLeft: 100, avgNew: 1 }), 0.95, "capped at what's left");
});
// ---- card import ----
t("CARDIO parses Anki plain text, CSV quotes and furigana", () => {
  const a = CARDIO.parse("#separator:tab\n#html:true\n#columns:Front\tBack\n日本[にほん]\t<b>Japan</b>[sound:a.mp3]\n猫\tcat<br>kitty\n");
  eq(a, [["日本[にほん]", "Japan"], ["猫", "cat; kitty"]]);
  eq(CARDIO.furigana(a[0][0]), { w: "日本", r: "にほん" });
  eq(CARDIO.furigana("お 茶[ちゃ]を 飲[の]む"), { w: "お茶を飲む", r: "おちゃをのむ" });
  const c = CARDIO.parse('Word,Reading,Meaning\r\n大丈夫,だいじょうぶ,"okay, all right"\r\n"二行","にぎょう","line one\nline two"\r\n');
  eq(c[1], ["大丈夫", "だいじょうぶ", "okay, all right"]); eq(c[2][2], "line one\nline two");
  eq(CARDIO.guess(c), { w: 0, r: 1, e: 2, header: true });
  eq(CARDIO.guess(CARDIO.parse("cat;ねこ;猫\ndog;いぬ;犬")), { w: 2, r: 1, e: 0, header: false });
});
// ---- listening questions ----
for (const [name, L, need] of [["LISTENING", D.LISTENING, [7, 6, 5, 6]], ["LISTENING4", D.LISTENING4, [8, 7, 5, 8]]]) t(name + ": every question is complete and in the right shape", () => {
  ["task", "point", "utter", "quick"].forEach((k, i) => ok(L[k].length >= need[i], `enough ${k} for one mock`));
  for (const k of ["task", "point"]) L[k].forEach((q, i) => { ok(q.intro && q.q && q.lines.length >= 2 && q.en, `${k}${i} fields`); eq(q.opts.length, 4, `${k}${i}`); ok(new Set(q.opts).size === 4, `${k}${i} distinct`); q.lines.forEach(l => ok(["F", "M"].includes(l[0]) && /[ぁ-ん]/.test(l[1]), `${k}${i} line`)); ok(q.intro.endsWith(q.q), `${k}${i}: the question is asked in the intro`); });
  L.utter.forEach((q, i) => { ok(q.pic && q.sit && q.q, `utter${i}`); eq(q.opts.length, 3); });
  L.quick.forEach((q, i) => { ok(["F", "M"].includes(q.line[0]), `quick${i}`); eq(q.opts.length, 3); ok(new Set(q.opts).size === 3); });
});

// ---- auto-timing ----
t("ALIGN: finds speech, spreads lines over it, and shifts from a line on", () => {
  const hop = 0.03, env = new Float32Array(Math.round(20 / hop)).fill(0.01);
  const talk = [[1, 3], [4, 4.8], [6, 9], [12, 14]]; talk.forEach(([a, b]) => { for (let i = Math.round(a / hop); i < Math.round(b / hop); i++) env[i] = 0.5; });
  env[Math.round(10 / hop)] = 0.5; // a click, too short to be speech
  const segs = ALIGN.segments(env, hop);
  eq(segs.length, 4, "4 stretches of speech"); ok(Math.abs(segs[0][0] - 1) < 0.05 && Math.abs(segs[2][1] - 9) < 0.05, JSON.stringify(segs));
  const lines = ["こんにちは", "元気？", "きょうはいい天気ですね", "さようなら"], c = ALIGN.fit(lines, segs, 20);
  eq(c.length, 4); c.forEach((x, i) => { ok(x.e > x.s, "end after start " + i); if (i) ok(x.s >= c[i - 1].s + 0.3, "in order " + i); });
  ok(Math.abs(c[0].s - 1) < 0.05, "first line starts with the first speech: " + c[0].s);
  ok(talk.some(([a]) => Math.abs(c[2].s - a) < 0.05), "lines snap to where speech starts: " + c[2].s);
  ok(c[3].e <= 20, "nothing past the end");
  // lengths that don't match the speech well still land 1:1 on the stretches (the e2e audio case)
  const t2 = ALIGN.fit(lines, [[1, 2.5], [4, 5], [7, 9.5], [12, 13.5]], 16); eq(t2.map(x => x.s), [1, 4, 7, 12]);
  // an opening song with no subtitles is left out, not squeezed into the first lines
  const op = ALIGN.fit(lines, [[0, 30], [31, 32.5], [34, 35], [37, 39.5], [42, 43.5]], 45); eq(op.map(x => x.s), [31, 34, 37, 42]);
  // two quick lines in one breath share that stretch
  const qk = ALIGN.fit(["はい", "そうです", "じゃあ、またあしたね"], [[1, 3], [5, 7]], 8); ok(qk[0].s === 1 && qk[1].s > 1 && qk[1].s < 3 && qk[2].s === 5, JSON.stringify(qk));
  // measured from a real 53 s clip: a 12 s instrumental opening, then ten lines of dialogue (true starts in ep)
  const epL = ["すみません、駅はどこですか。", "駅ですか。この道をまっすぐ行ってください。", "遠いですか。", "いいえ、歩いて五分ぐらいです。", "ありがとうございます。", "どういたしまして。気をつけて。", "あの、近くにコンビニもありますか。", "はい、駅の前にあります。", "わかりました。じゃあ、行ってきます。", "いってらっしゃい。"];
  const epS = [[13.59, 15.72], [17.1, 17.94], [18.33, 21.42], [22.68, 23.4], [25.11, 27.45], [28.74, 29.88], [32.49, 33.81], [34.23, 35.1], [36.36, 36.63], [37.02, 38.85], [40.41, 42.18], [43.62, 45.81], [47.82, 48.87]];
  const ep = [13.5, 17.1, 22.6, 25.1, 28.7, 32.5, 36.3, 40.3, 43.6, 47.8], near = (c, d) => c.every((x, i) => Math.abs(x.s - ep[i] - d) < 0.5);
  const e1 = ALIGN.fit(epL, [[0, 11.97], ...epS], 53); ok(near(e1, 0), "opening song skipped: " + e1.map(x => x.s));
  const e2 = ALIGN.fit(epL, [...epS, [50.5, 70]], 72); ok(near(e2, 0), "ending song skipped: " + e2.map(x => x.s));
  const e3 = ALIGN.fit(epL, [[0, 90], ...epS.map(g => [g[0] + 78, g[1] + 78])], 132); ok(near(e3, 78), "long opening skipped: " + e3.map(x => x.s));
  const z = ALIGN.fit(["a", "b"], [], 10); ok(z[0].s === 0 && z[1].s > 0, "no speech found: spread over the whole file");
  const sh = ALIGN.shift([{ s: 1, e: 3 }, { s: 4, e: 5 }, { s: 6, e: 8 }], 1, 2.5);
  eq(sh.map(x => x.s), [1, 2.5, 4.5]); eq(sh[0].e, 2.5, "the previous line ends where the moved one starts"); eq(sh[2].e, 6.5);
});

// ---- kanji memory, story lessons, sound pairs ----
t("KANJI_MNEMO covers every KANJI", () => {
  const miss = D.KANJI.map(k => k[0]).filter(k => !D.KANJI_MNEMO[k] || !D.KANJI_MNEMO[k].m || !(D.KANJI_MNEMO[k].p || []).length);
  ok(!miss.length, "missing memory entry: " + miss.join(""));
});
t("every CONFUSE group has a CONTRAST rule", () => {
  const src = fs.readFileSync(path.join(SRC, "app.js"), "utf8"), m = src.match(/const CONFUSE = (\[\[.*\]\]);/);
  ok(m, "CONFUSE not found"); const groups = JSON.parse(m[1]);
  const miss = groups.map(g => g.join("|")).filter(k => !D.CONTRAST[k]); ok(!miss.length, "no CONTRAST for " + miss.join(", "));
});
t("SOUND_PAIRS are well formed", () => {
  ok(D.SOUND_PAIRS.length >= 20, "too few pairs");
  for (const p of D.SOUND_PAIRS) { ok(p.length === 5 && p.every(x => x) && D.SOUND_TIPS[p[0]] && p[1] !== p[2], "bad pair " + p.join(",")); }
});
t("STORY: speakers exist, check options distinct, furigana balanced", () => {
  ok(D.STORY.length === 12, "12 lessons");
  for (const g of D.STORY) {
    for (const [w] of g.skit) ok(D.CAST[w], `${g.id}: unknown speaker ${w}`);
    ok(g.check.length > 0, g.id + ": no check");
    for (const c of g.check) ok(new Set(c.slice(1)).size === c.length - 1 && c.length >= 3, `${g.id}: options not distinct in "${c[0]}"`);
    const all = [g.t, ...g.skit.map(l => l[1]), g.key[0], g.grammar, g.sound, g.culture, ...g.words.map(w => w[0])].join("\n");
    ok((all.match(/\[/g) || []).length === (all.match(/\]/g) || []).length, g.id + ": unbalanced [ ]");
    const bad = (all.match(/\[[^\]]*\]/g) || []).filter(x => !/^\[[^\[\]|]+(\|[^\[\]|]*)+\]$/.test(x)); ok(!bad.length, g.id + ": bad furigana " + bad[0]);
  }
});

t("STORY: ruby-rendering every string leaves no furigana brackets", () => {
  for (const g of D.STORY) {
    const strs = [g.t, g.grammar, g.sound, g.culture, ...g.skit.map(l => l[1]), g.key[0], ...g.words.map(w => w[0]), ...g.check.flat()];
    for (const x of strs.concat(g.key[1], g.key[2], g.goal, g.en, g.skit.map(l => l[2]), g.words.map(w => w[1])).flat()) ok(!/\[[^\]]*\|[^\]]*\]/.test(W.ruby(x)), g.id + ": leftover markup in " + x.slice(0, 30));
  }
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
