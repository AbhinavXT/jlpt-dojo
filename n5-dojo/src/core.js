"use strict";
/* Pure logic (no DOM): FSRS-6 scheduler, romaji→kana IME, conjugation engine, number/counter readings.
   Loaded in the browser before app.js and require()-able from Node for tests. */

// ---------------- FSRS-6 (port of py-fsrs default parameters / formulas) ----------------
const FSRS = (() => {
  const W = [0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835,
    0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542];
  const DECAY = -W[20], FACTOR = Math.pow(0.9, 1 / DECAY) - 1, SMIN = 0.001;
  const clampD = d => Math.min(10, Math.max(1, d));
  const clampS = s => Math.max(SMIN, s);
  const R = (t, S) => Math.pow(1 + (FACTOR * t) / S, DECAY);
  const initS = g => clampS(W[g - 1]);
  const initDraw = g => W[4] - Math.exp(W[5] * (g - 1)) + 1;
  const initD = g => clampD(initDraw(g));
  const nextD = (D, g) => { const delta = -W[6] * (g - 3); const d2 = D + ((10 - D) * delta) / 9; return clampD(W[7] * initDraw(4) + (1 - W[7]) * d2); };
  const recallS = (D, S, r, g) => clampS(S * (1 + Math.exp(W[8]) * (11 - D) * Math.pow(S, -W[9]) * (Math.exp((1 - r) * W[10]) - 1) * (g === 2 ? W[15] : 1) * (g === 4 ? W[16] : 1)));
  const forgetS = (D, S, r) => clampS(Math.min(W[11] * Math.pow(D, -W[12]) * (Math.pow(S + 1, W[13]) - 1) * Math.exp((1 - r) * W[14]), S / Math.exp(W[17] * W[18])));
  const shortS = (S, g) => { let inc = Math.exp(W[17] * (g - 3 + W[18])) * Math.pow(S, -W[19]); if (g >= 2) inc = Math.max(1, inc); return clampS(S * inc); };
  const interval = (S, retention = 0.9, max = 36500) => Math.min(max, Math.max(1, Math.round((S / FACTOR) * (Math.pow(retention, 1 / DECAY) - 1))));
  /** Returns the new memory state. card: {s,d,reps,lapses,ivl}; elapsed: whole days since last review (0 = same day). */
  function review(card, g, elapsed, opts = {}) {
    const c = Object.assign({ s: 0, d: 0, reps: 0, lapses: 0, ivl: 0 }, card);
    const ret = opts.retention || 0.9, max = opts.maxIvl || 36500;
    if (!c.reps || !c.s) { c.s = initS(g); c.d = initD(g); }
    else if (elapsed <= 0) { c.s = shortS(c.s, g); c.d = nextD(c.d, g); }
    else {
      const r = R(elapsed, c.s);
      c.s = g === 1 ? forgetS(c.d, c.s, r) : recallS(c.d, c.s, r, g);
      c.d = nextD(c.d, g);
    }
    if (g === 1 && c.ivl >= 1) c.lapses++;
    c.ivl = g === 1 ? 0 : interval(c.s, ret, max);
    c.reps++;
    return c;
  }
  return { W, R, review, interval, initS, initD };
})();

// ---------------- romaji → kana ----------------
const IME = (() => {
  const T = {
    a: "あ", i: "い", u: "う", e: "え", o: "お",
    ka: "か", ki: "き", ku: "く", ke: "け", ko: "こ", kya: "きゃ", kyu: "きゅ", kyo: "きょ",
    ga: "が", gi: "ぎ", gu: "ぐ", ge: "げ", go: "ご", gya: "ぎゃ", gyu: "ぎゅ", gyo: "ぎょ",
    sa: "さ", shi: "し", si: "し", su: "す", se: "せ", so: "そ", sha: "しゃ", shu: "しゅ", sho: "しょ", she: "しぇ", sya: "しゃ", syu: "しゅ", syo: "しょ",
    za: "ざ", ji: "じ", zi: "じ", zu: "ず", ze: "ぜ", zo: "ぞ", ja: "じゃ", ju: "じゅ", jo: "じょ", je: "じぇ", jya: "じゃ", jyu: "じゅ", jyo: "じょ", zya: "じゃ", zyu: "じゅ", zyo: "じょ",
    ta: "た", chi: "ち", ti: "ち", tsu: "つ", tu: "つ", te: "て", to: "と", cha: "ちゃ", chu: "ちゅ", cho: "ちょ", che: "ちぇ", tya: "ちゃ", tyu: "ちゅ", tyo: "ちょ", cya: "ちゃ", cyu: "ちゅ", cyo: "ちょ",
    da: "だ", di: "ぢ", du: "づ", de: "で", do: "ど", dya: "ぢゃ", dyu: "ぢゅ", dyo: "ぢょ",
    na: "な", ni: "に", nu: "ぬ", ne: "ね", no: "の", nya: "にゃ", nyu: "にゅ", nyo: "にょ",
    ha: "は", hi: "ひ", fu: "ふ", hu: "ふ", he: "へ", ho: "ほ", hya: "ひゃ", hyu: "ひゅ", hyo: "ひょ", fa: "ふぁ", fi: "ふぃ", fe: "ふぇ", fo: "ふぉ",
    ba: "ば", bi: "び", bu: "ぶ", be: "べ", bo: "ぼ", bya: "びゃ", byu: "びゅ", byo: "びょ",
    pa: "ぱ", pi: "ぴ", pu: "ぷ", pe: "ぺ", po: "ぽ", pya: "ぴゃ", pyu: "ぴゅ", pyo: "ぴょ",
    ma: "ま", mi: "み", mu: "む", me: "め", mo: "も", mya: "みゃ", myu: "みゅ", myo: "みょ",
    ya: "や", yu: "ゆ", yo: "よ",
    ra: "ら", ri: "り", ru: "る", re: "れ", ro: "ろ", rya: "りゃ", ryu: "りゅ", ryo: "りょ",
    la: "ら", li: "り", lu: "る", le: "れ", lo: "ろ", lya: "りゃ", lyu: "りゅ", lyo: "りょ",
    wa: "わ", wo: "を", wi: "うぃ", we: "うぇ", va: "ゔぁ", vi: "ゔぃ", vu: "ゔ", ve: "ゔぇ", vo: "ゔぉ",
    xa: "ぁ", xi: "ぃ", xu: "ぅ", xe: "ぇ", xo: "ぉ", xya: "ゃ", xyu: "ゅ", xyo: "ょ", xtsu: "っ", xtu: "っ", ltu: "っ", ltsu: "っ",
    "-": "ー", "~": "〜", ".": "。", ",": "、", "?": "？", "!": "！"
  };
  const VOW = "aiueo";
  function toKana(input) {
    const s = String(input).toLowerCase();
    let out = "", i = 0;
    while (i < s.length) {
      const c = s[i], n = s[i + 1];
      if (c === "n") {
        if (n === "n") { out += "ん"; i += VOW.includes(s[i + 2]) || s[i + 2] === "y" ? 1 : 2; continue; }
        if (n === "'") { out += "ん"; i += 2; continue; }
        if (n === undefined || (!VOW.includes(n) && n !== "y")) { out += "ん"; i++; continue; }
      }
      if (c === n && /[bcdfghjklmpqrstvwxyz]/.test(c)) { out += "っ"; i++; continue; }
      if (c === "t" && n === "c" && s[i + 2] === "h") { out += "っ"; i++; continue; } // matcha
      let hit = false;
      for (const L of [4, 3, 2, 1]) {
        const k = s.substr(i, L);
        if (T[k]) { out += T[k]; i += L; hit = true; break; }
      }
      if (!hit) { out += c; i++; }
    }
    return out;
  }
  const kata2hira = s => String(s).replace(/[ァ-ヶ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60));
  const hira2kata = s => String(s).replace(/[ぁ-ゖ]/g, ch => String.fromCharCode(ch.charCodeAt(0) + 0x60));
  /** Normalise any answer (romaji, kana, mixed) to hiragana for comparison. */
  const norm = s => kata2hira(toKana(String(s).trim().replace(/[\s　]/g, ""))).replace(/[。、．,.!?！？]/g, "");
  // kana → Hepburn romaji: reverse of T (first key wins, so "shi" beats "si"); っ doubles the next consonant
  const R = {}; for (const [k, v] of Object.entries(T)) if (!(v in R) && /^[a-z]+$|^-$/.test(k)) R[v] = k;
  function toRomaji(kana) {
    const s = kata2hira(kana); let out = "", dbl = false;
    for (let i = 0; i < s.length; i++) {
      if (s[i] === "っ") { dbl = true; continue; }
      if (s[i] === "ん") { out += "n"; continue; }
      if (s[i] === "ー") { out += (out.match(/[aiueo]$/) || [""])[0]; continue; }
      const two = s.substr(i, 2), r = R[two] && two.length === 2 ? (i++, R[two]) : R[s[i]] || s[i];
      out += (dbl ? (r[0] === "c" ? "t" : r[0]) : "") + r; dbl = false;
    }
    return out;
  }
  return { toKana, toRomaji, kata2hira, hira2kata, norm };
})();

// ---------------- subtitles (Watch tab) ----------------
const SUBS = (() => {
  const secs = t => { const m = String(t).match(/(?:(\d+):)?(\d+):(\d+)[.,](\d+)/); return m ? (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3] + Number("0." + m[4]) : NaN; };
  const clean = t => t.replace(/\{[^}]*\}/g, "").replace(/\\[Nn]/g, " ").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  const r3 = x => Math.round(x * 1000) / 1000;
  /** .lrc (synced song lyrics): [mm:ss.xx]line, several stamps per line allowed, [offset:ms], <mm:ss.xx> word stamps ignored.
      A line ends when the next one starts; an empty stamped line only marks an end. */
  function lrc(txt) {
    let off = 0; const out = [];
    for (const l of txt.split("\n")) {
      const om = l.match(/^\s*\[offset:\s*([+-]?\d+)\s*\]/i); if (om) { off = +om[1] / 1000; continue; }
      const ts = []; let rest = l, m;
      while ((m = rest.match(/^\s*\[(\d+):(\d+)(?:[.:](\d+))?\]/))) { ts.push(+m[1] * 60 + +m[2] + (m[3] ? Number("0." + m[3]) : 0)); rest = rest.slice(m[0].length); }
      const t = clean(rest.replace(/<\d+:\d+(?:[.:]\d+)?>/g, ""));
      ts.forEach(s => out.push({ s: r3(Math.max(0, s - off)), t }));
    }
    out.sort((a, b) => a.s - b.s);
    return out.map((c, i) => ({ s: c.s, e: out[i + 1] ? out[i + 1].s : r3(c.s + 6), t: c.t })).filter(c => c.t);
  }
  /** Unsynced lyrics (plain text, one line per line) → [{s: null, e: null, t}]; blank lines and [Chorus]-style labels dropped. */
  const plain = txt => String(txt).replace(/^\uFEFF/, "").replace(/\r/g, "").split("\n").map(clean).filter(l => l && !/^[\[(（【].*[\])）】]$/.test(l)).map(t => ({ s: null, e: null, t }));
  /** Timed cues → .lrc text (an empty stamped line closes the last one). */
  const st = x => { const cs = Math.round(x * 100); return `[${String(Math.floor(cs / 6000)).padStart(2, "0")}:${String(Math.floor(cs / 100) % 60).padStart(2, "0")}.${String(cs % 100).padStart(2, "0")}]`; };
  const toLRC = cues => cues.map(c => st(c.s) + c.t).concat(cues.length ? [st(cues[cues.length - 1].e)] : []).join("\n") + "\n";
  /** .srt / .vtt / .ass / .lrc text → [{s, e, t}] sorted by start time (seconds). */
  function parse(txt) {
    txt = String(txt).replace(/^\uFEFF/, "").replace(/\r/g, "");
    if (!/^\[Events\]/m.test(txt) && /^\s*\[\d+:\d+/m.test(txt)) return lrc(txt);
    const cues = /^\[Events\]/m.test(txt)
      ? txt.split("\n").filter(l => l.startsWith("Dialogue:")).map(l => { const p = l.slice(9).split(","); return { s: secs(p[1]), e: secs(p[2]), t: clean(p.slice(9).join(",")) }; })
      : txt.split(/\n\s*\n/).map(b => { const ls = b.split("\n"), i = ls.findIndex(l => l.includes("-->")); if (i < 0) return null; const [a, z] = ls[i].split("-->"); return { s: secs(a), e: secs(z), t: clean(ls.slice(i + 1).join(" ")) }; });
    return cues.filter(c => c && c.t && c.s >= 0 && c.e >= c.s).sort((a, b) => a.s - b.s);
  }
  /** For each cue in `jp`, the text of the `en` cue that overlaps it most ("" if none). */
  const align = (jp, en) => jp.map(c => { let best = "", bo = 0; for (const x of en) { const o = Math.min(c.e, x.e) - Math.max(c.s, x.s); if (o > bo) { bo = o; best = x.t; } } return best; });
  /** Greedy longest-match split of a line. look(str) → dictionary entry or falsy.
      shortcut: no deinflection, so conjugated verbs (食べてる) fall back to unmatched chunks; add a deinflector if that hurts. */
  function segment(text, look, max = 10) {
    const cs = [...text], out = [], jp = c => /[ぁ-ヿ一-龯々〆]/.test(c);
    for (let i = 0; i < cs.length;) {
      let hit = null, L = 0;
      if (jp(cs[i])) for (L = Math.min(max, cs.length - i); L > 0; L--) if ((hit = look(cs.slice(i, i + L).join("")))) break;
      if (hit) { out.push({ t: cs.slice(i, i + L).join(""), it: hit }); i += L; continue; }
      const last = out[out.length - 1], isJ = jp(cs[i]);
      if (last && !last.it && last.jp === isJ) last.t += cs[i]; else out.push({ t: cs[i], jp: isJ });
      i++;
    }
    return out;
  }
  // ---- kuromoji (IPADIC) tokens → words a learner recognises, with grammar notes ----
  const kh = s => (s && s !== "*" ? IME.kata2hira(s) : "");
  /** Does this token attach to the word before it (conjugation endings, ～さん…)? */
  function attaches(head, x) {
    if (head.pos === "名詞") return x.pos === "名詞" && x.pos_detail_1 === "接尾";
    if (head.pos !== "動詞" && head.pos !== "形容詞") return false;
    return x.pos === "助動詞" || ((x.pos === "動詞" || x.pos === "形容詞") && /非自立|接尾/.test(x.pos_detail_1))
      || (x.pos === "助詞" && x.pos_detail_1 === "接続助詞" && /^(て|で|ば|ちゃ|じゃ)$/.test(x.surface_form));
  }
  const NOTE = {
    てる: "～てる = ～ている (casual): an action going on now, or a state that continues",
    いる: "～ている: an action going on now, or a state that continues",
    ちゃう: "～ちゃう = ～てしまう (casual): did it completely, or regrettably",
    じゃう: "～じゃう = ～でしまう (casual): did it completely, or regrettably",
    しまう: "～てしまう: did it completely, or regrettably",
    くださる: "～てください: please do …",
    ます: "～ます: polite form",
    たい: "～たい: want to …",
    う: "～う / ～よう (volitional): let's …, I'll …",
    よう: "～よう (volitional): let's …, I'll …",
    れる: "～れる: passive (is done) or potential (can do)",
    られる: "～られる: passive (is done) or potential (can do)",
    せる: "～せる: causative (make / let someone do)",
    させる: "～させる: causative (make / let someone do)",
    ぬ: "～ん / ～ぬ: negative (not)",
    ば: "～ば: conditional (if …)",
    です: "～です: polite",
    おく: "～ておく: do in advance / leave it done",
    みる: "～てみる: try doing",
    くる: "～てくる: start to … / go and come back",
    いく: "～ていく: continue … from now on",
    さん: "～さん: Mr. / Ms. (polite, after a name)", ちゃん: "～ちゃん: affectionate name ending (kids, close friends)", くん: "～くん: name ending for boys / juniors",
    様: "～様 (さま): very polite Mr. / Ms.", さま: "～さま: very polite Mr. / Ms.", たち: "～たち: plural (… and others)", 達: "～達 (たち): plural (… and others)"
  };
  function noteFor(x, next) {
    const b = x.basic_form, s = x.surface_form;
    if (b === "た") return /^たら$|^だら$/.test(s) ? "～たら: if / when …" : "～た: past tense";
    if (b === "だ" && /^だら$/.test(s)) return "～たら: if / when …";
    if (b === "ない" && x.pos === "助動詞") return s === "なけれ" ? "～なければ: if not … (～なければならない = must)" : "～ない: negative (not)";
    if (b === "て" || b === "で") return next && /非自立/.test(next.pos_detail_1) ? null : "～て form: and then … / joins actions"; // the helper verb after it gets the note
    return NOTE[b] || null;
  }
  // godan te/ta stems: 書く→書い, 泳ぐ→泳い, 買う/待つ/取る→っ, 読む/飛ぶ/死ぬ→ん, 話す→し; ichidan drops る
  const TE = { く: "い", ぐ: "い", う: "っ", つ: "っ", る: "っ", む: "ん", ぶ: "ん", ぬ: "ん", す: "し" };
  /** Dictionary forms to look up for a word, best first. Fixes IPADIC's ambiguous kana (すいてる → すく, not すう). */
  function bases(w) {
    const h = w.toks[0], b = h.basic_form, s = h.surface_form, nx = w.toks[1];
    if (h.pos !== "動詞" || !nx || !/^[てでただちじ]/.test(nx.surface_form)) return [b];
    const IRR = { する: "し", 来る: "来", くる: "き", 行く: "行っ", いく: "いっ" };
    const stems = [b.slice(0, -1) + TE[b.slice(-1)], b.slice(0, -1), IRR[b] || ""];
    if (stems.includes(s)) return [b];
    const st = s.slice(0, -1), end = s.slice(-1), voiced = /^[でだじ]/.test(nx.surface_form);
    const alt = end === "い" ? [voiced ? "ぐ" : "く"] : end === "っ" ? ["う", "つ", "る", "く"] : end === "ん" ? ["む", "ぶ", "ぬ"] : end === "し" ? ["す"] : [];
    return [...alt.map(e => st + e), b];
  }
  /** kuromoji tokens → [{t, r, pos, toks, notes}] (r = hiragana reading). */
  function group(toks) {
    const out = [];
    for (const x of toks) {
      const w = out[out.length - 1];
      if (w && attaches(w.toks[0], x)) w.toks.push(x); else out.push({ toks: [x] });
    }
    for (const w of out) {
      const h = w.toks[0];
      w.t = w.toks.map(x => x.surface_form).join(""); w.r = w.toks.map(x => kh(x.reading) || x.surface_form).join(""); w.pos = h.pos;
      w.rom = h.pos === "助詞" && { は: "wa", へ: "e", を: "o" }[w.t] || IME.toRomaji(w.r);
      w.notes = [...new Set(w.toks.slice(1).map((x, i) => noteFor(x, w.toks[i + 2])).filter(Boolean))];
      if (h.pos === "形容詞" && w.toks.length === 1 && /く$/.test(h.surface_form) && /い$/.test(h.basic_form)) w.notes.push(`～く: adverb form (${h.basic_form} → ${h.surface_form})`);
      w.bases = bases(w);
    }
    return out;
  }

  return { parse, plain, toLRC, align, segment, secs, group, bases };
})();

// ---------------- conjugation ----------------
const CONJ = (() => {
  const ROW = { う: "わいうえお", く: "かきくけこ", ぐ: "がぎぐげご", す: "さしすせそ", つ: "たちつてと", ぬ: "なにぬねの", ぶ: "ばびぶべぼ", む: "まみむめも", る: "らりるれろ" };
  const TE = { う: "って", つ: "って", る: "って", む: "んで", ぶ: "んで", ぬ: "んで", く: "いて", ぐ: "いで", す: "して" };
  const stemU = (v, col) => v.slice(0, -1) + ROW[v.slice(-1)][col];
  /** cls: 'ru' | 'u' | 'suru' | 'kuru' | 'iku' | 'aru'. v is the dictionary form in kana (compounds like べんきょうする allowed). Returns array of accepted answers (first = canonical) or null if N/A. */
  // 敬語: the special verbs every N4 learner meets, plus common お〜になる / お〜する verbs. [honorific, humble]; null = not used.
  const KEIGO = {
    いく: [["いらっしゃる", "おいでになる"], ["まいる", "うかがう"]], くる: [["いらっしゃる", "おいでになる", "みえる"], ["まいる", "うかがう"]], いる: [["いらっしゃる", "おいでになる"], ["おる"]],
    たべる: [["めしあがる"], ["いただく"]], のむ: [["めしあがる"], ["いただく"]], いう: [["おっしゃる"], ["もうす", "もうしあげる"]], する: [["なさる"], ["いたす"]],
    みる: [["ごらんになる"], ["はいけんする"]], しる: [["ごぞんじだ", "ごぞんじです"], ["ぞんじる", "ぞんじあげる", "ぞんじておる"]], くれる: [["くださる"], null], もらう: [null, ["いただく"]],
    あげる: [null, ["さしあげる"]], あう: [["おあいになる"], ["おめにかかる"]], きく: [["おききになる"], ["うかがう", "おききする"]], たずねる: [["おたずねになる"], ["うかがう", "おたずねする"]],
    ねる: [["おやすみになる"], null], きる: [["おめしになる"], null], みせる: [["おみせになる"], ["おめにかける", "おみせする"]], かえる: [["おかえりになる"], null], でかける: [["おでかけになる"], null],
    よむ: 1, かく: 1, まつ: 1, かす: 1, もつ: 1, つかう: 1, てつだう: 1, おくる: 1, とどける: 1, はなす: 1, おしえる: 1, しらべる: 1, よぶ: 1, わたす: 1, はらう: 1, つたえる: 1, むかえる: 1, かりる: 1
  };
  function keigo(v, cls, form) {
    const k = form === "hon" ? 0 : 1;
    if (cls === "suru" && v !== "する") { const p = v.slice(0, -2); return k ? [p + "いたす", "ご" + p + "する", "ご" + p + "いたす"] : [p + "なさる", "ご" + p + "なさる", "ご" + p + "になる"]; }
    const e = KEIGO[v]; if (!e) return null;
    if (e === 1) { const st = verb(v, cls, "masu")[0].slice(0, -2); return ["お" + st + (k ? "する" : "になる")]; }
    return e[k];
  }
  function verb(v, cls, form) {
    if (form === "hon" || form === "hum") return keigo(v, cls, form);
    if (cls === "aru" && ["cpass", "imp", "proh"].includes(form)) return null;
    if (form === "proh") return [v + "な"];
    if (form === "cpass") { const c = verb(v, cls, "caus"); if (!c) return null; const out = [c[0].slice(0, -1) + "られる"]; if (cls === "u" && !v.endsWith("す")) out.push(stemU(v, 0) + "される"); return out; }
    if (form === "imp") { if (cls === "suru") return [v.slice(0, -2) + "しろ", v.slice(0, -2) + "せよ"]; if (cls === "kuru") return [v.slice(0, -2) + "こい"]; if (v === "くれる") return ["くれ"]; if (cls === "ru") return [v.slice(0, -1) + "ろ"]; return [stemU(v, 3)]; }
    if (cls === "suru") { const p = v.slice(0, -2); const m = { masu: "します", masen: "しません", mashita: "しました", masendeshita: "しませんでした", te: "して", ta: "した", nai: "しない", nakatta: "しなかった", pot: "できる", vol: "しよう", ba: "すれば", pass: "される", caus: "させる", tara: "したら", dict: "する", want: "したい" }[form]; return m ? [p + m] : null; }
    if (cls === "kuru") { const p = v.slice(0, -2); const m = { masu: "きます", masen: "きません", mashita: "きました", masendeshita: "きませんでした", te: "きて", ta: "きた", nai: "こない", nakatta: "こなかった", pot: ["こられる", "これる"], vol: "こよう", ba: "くれば", pass: "こられる", caus: "こさせる", tara: "きたら", dict: "くる", want: "きたい" }[form]; return m ? [].concat(m).map(x => p + x) : null; }
    const ru = cls === "ru";
    const base = ru ? v.slice(0, -1) : null;
    const end = v.slice(-1);
    const i = ru ? base : stemU(v, 1);
    const te = ru ? base + "て" : cls === "iku" ? v.slice(0, -1) + "って" : v.slice(0, -1) + TE[end];
    const ta = te.replace(/て$/, "た").replace(/で$/, "だ");
    const a = ru ? base : stemU(v, 0);
    const nai = cls === "aru" ? "ない" : a + "ない";
    switch (form) {
      case "dict": return [v];
      case "masu": return [i + "ます"];
      case "masen": return [i + "ません"];
      case "mashita": return [i + "ました"];
      case "masendeshita": return [i + "ませんでした"];
      case "want": return cls === "aru" ? null : [i + "たい"];
      case "te": return [te];
      case "ta": return [ta];
      case "tara": return [ta + "ら"];
      case "nai": return [nai];
      case "nakatta": return [nai.slice(0, -1) + "かった"];
      case "pot": return cls === "aru" ? null : ru ? [base + "られる", base + "れる"] : [stemU(v, 3) + "る"];
      case "vol": return [ru ? base + "よう" : stemU(v, 4) + "う"];
      case "ba": return [ru ? base + "れば" : stemU(v, 3) + "ば"];
      case "pass": return cls === "aru" ? null : [ru ? base + "られる" : a + "れる"];
      case "caus": return cls === "aru" ? null : [ru ? base + "させる" : a + "せる"];
    }
    return null;
  }
  /** type: 'i' | 'na'. a: dictionary form in kana (na-adjectives without な). */
  function adj(a, type, form) {
    if (type === "i") {
      const s = a === "いい" ? "よ" : a.slice(0, -1);
      return { plain: [a], polite: [a + "です"], neg: [s + "くない"], negpol: [s + "くないです", s + "くありません"], past: [s + "かった"], pastpol: [s + "かったです"], pastneg: [s + "くなかった"], te: [s + "くて"], adv: [s + "く"], naru: [s + "くなる"] }[form] || null;
    }
    return { plain: [a + "だ"], polite: [a + "です"], neg: [a + "じゃない", a + "ではない"], negpol: [a + "じゃないです", a + "じゃありません", a + "ではありません"], past: [a + "だった"], pastpol: [a + "でした"], pastneg: [a + "じゃなかった", a + "ではなかった"], te: [a + "で"], adv: [a + "に"], naru: [a + "になる"], attr: [a + "な"] }[form] || null;
  }
  const VFORMS = { // [label, level]
    masu: ["polite ～ます", 5], masen: ["polite negative ～ません", 5], mashita: ["polite past ～ました", 5], masendeshita: ["polite past negative ～ませんでした", 5],
    te: ["て-form", 5], ta: ["た-form (plain past)", 5], nai: ["ない-form (plain negative)", 5], nakatta: ["plain past negative ～なかった", 5], want: ["want to ～たい", 5],
    pot: ["potential (can do)", 4], vol: ["volitional (let's / I'll)", 4], ba: ["conditional ～ば", 4], tara: ["conditional ～たら", 4], pass: ["passive ～られる", 4], caus: ["causative ～させる", 4],
    cpass: ["causative-passive ～させられる (made to do)", 4], imp: ["command form (命令形)", 4], proh: ["prohibition ～な (don't!)", 4],
    hon: ["honorific 尊敬語 (what a superior does)", 4], hum: ["humble 謙譲語 (what I do, for a superior)", 4]
  };
  const AFORMS = { polite: ["polite ～です", 5], neg: ["plain negative", 5], negpol: ["polite negative", 5], past: ["plain past", 5], pastpol: ["polite past", 5], pastneg: ["plain past negative", 5], te: ["て-form (and…)", 5], adv: ["adverb (～く / ～に)", 5], naru: ["become ～なる", 5] };
  return { verb, adj, VFORMS, AFORMS };
})();

// ---------------- numbers, time, dates, counters ----------------
const NUM = (() => {
  const U = ["", "いち", "に", "さん", "よん", "ご", "ろく", "なな", "はち", "きゅう"];
  const H = ["", "ひゃく", "にひゃく", "さんびゃく", "よんひゃく", "ごひゃく", "ろっぴゃく", "ななひゃく", "はっぴゃく", "きゅうひゃく"];
  const S = ["", "せん", "にせん", "さんぜん", "よんせん", "ごせん", "ろくせん", "ななせん", "はっせん", "きゅうせん"];
  function under1e4(n, isMan) {
    const th = Math.floor(n / 1000), hu = Math.floor((n % 1000) / 100), te = Math.floor((n % 100) / 10), un = n % 10;
    return (th === 1 && isMan ? "いっせん" : S[th]) + H[hu] + (te ? (te === 1 ? "" : U[te]) + "じゅう" : "") + U[un];
  }
  function read(n) {
    if (n === 0) return "ゼロ";
    const oku = Math.floor(n / 1e8), man = Math.floor((n % 1e8) / 1e4), rest = n % 1e4;
    return (oku ? under1e4(oku) + "おく" : "") + (man ? under1e4(man, true) + "まん" : "") + under1e4(rest);
  }
  const HOUR = ["", "いちじ", "にじ", "さんじ", "よじ", "ごじ", "ろくじ", "しちじ", "はちじ", "くじ", "じゅうじ", "じゅういちじ", "じゅうにじ"];
  const MINU = ["", "いっぷん", "にふん", "さんぷん", "よんぷん", "ごふん", "ろっぷん", "ななふん", "はっぷん", "きゅうふん"];
  function minutes(m) {
    const te = Math.floor(m / 10), un = m % 10;
    if (!un) return [(te === 1 ? "" : U[te]) + "じゅっぷん", (te === 1 ? "" : U[te]) + "じっぷん"];
    const pre = te ? (te === 1 ? "" : U[te]) + "じゅう" : "";
    const alts = [pre + MINU[un]];
    if (un === 8) alts.push(pre + "はちふん");
    return alts;
  }
  function time(h, m) {
    const hr = HOUR[h];
    if (!m) return [hr];
    const ms = minutes(m).map(x => hr + x);
    if (m === 30) ms.push(hr + "はん");
    return ms;
  }
  const MONTH = ["", "いちがつ", "にがつ", "さんがつ", "しがつ", "ごがつ", "ろくがつ", "しちがつ", "はちがつ", "くがつ", "じゅうがつ", "じゅういちがつ", "じゅうにがつ"];
  const DAY10 = ["", "ついたち", "ふつか", "みっか", "よっか", "いつか", "むいか", "なのか", "ようか", "ここのか", "とおか"];
  function day(d) {
    if (d <= 10) return [DAY10[d]];
    if (d === 14) return ["じゅうよっか"]; if (d === 20) return ["はつか"]; if (d === 24) return ["にじゅうよっか"];
    const te = Math.floor(d / 10), un = d % 10;
    const u = un === 7 ? "しち" : un === 9 ? "く" : U[un];
    return [(te === 1 ? "" : U[te]) + "じゅう" + u + "にち"];
  }
  const WEEK = ["にちようび", "げつようび", "かようび", "すいようび", "もくようび", "きんようび", "どようび"];
  const WEEKK = ["日曜日", "月曜日", "火曜日", "水曜日", "木曜日", "金曜日", "土曜日"];
  // counters: readings for 1..10; [kanji, meaning, readings[1..10] (string or array)]
  const C = {
    tsu: ["つ", "things (general)", [, "ひとつ", "ふたつ", "みっつ", "よっつ", "いつつ", "むっつ", "ななつ", "やっつ", "ここのつ", "とお"]],
    nin: ["人", "people", [, "ひとり", "ふたり", "さんにん", "よにん", "ごにん", "ろくにん", ["しちにん", "ななにん"], "はちにん", ["きゅうにん", "くにん"], "じゅうにん"]],
    hon: ["本", "long things (pens, bottles)", [, "いっぽん", "にほん", "さんぼん", "よんほん", "ごほん", "ろっぽん", "ななほん", ["はっぽん", "はちほん"], "きゅうほん", ["じゅっぽん", "じっぽん"]]],
    mai: ["枚", "flat things (paper, tickets)", [, "いちまい", "にまい", "さんまい", "よんまい", "ごまい", "ろくまい", "ななまい", "はちまい", "きゅうまい", "じゅうまい"]],
    satsu: ["冊", "books", [, "いっさつ", "にさつ", "さんさつ", "よんさつ", "ごさつ", "ろくさつ", "ななさつ", "はっさつ", "きゅうさつ", ["じゅっさつ", "じっさつ"]]],
    ko: ["個", "small objects", [, "いっこ", "にこ", "さんこ", "よんこ", "ごこ", "ろっこ", "ななこ", ["はっこ", "はちこ"], "きゅうこ", ["じゅっこ", "じっこ"]]],
    kai: ["回", "times (occurrences)", [, "いっかい", "にかい", "さんかい", "よんかい", "ごかい", "ろっかい", "ななかい", ["はっかい", "はちかい"], "きゅうかい", ["じゅっかい", "じっかい"]]],
    kaif: ["階", "floors", [, "いっかい", "にかい", ["さんがい", "さんかい"], "よんかい", "ごかい", "ろっかい", "ななかい", ["はっかい", "はちかい"], "きゅうかい", ["じゅっかい", "じっかい"]]],
    hai: ["杯", "cups, glasses", [, "いっぱい", "にはい", "さんばい", "よんはい", "ごはい", "ろっぱい", "ななはい", ["はっぱい", "はちはい"], "きゅうはい", ["じゅっぱい", "じっぱい"]]],
    hiki: ["匹", "small animals", [, "いっぴき", "にひき", "さんびき", "よんひき", "ごひき", "ろっぴき", "ななひき", ["はっぴき", "はちひき"], "きゅうひき", ["じゅっぴき", "じっぴき"]]],
    sai: ["歳", "years of age", [, "いっさい", "にさい", "さんさい", "よんさい", "ごさい", "ろくさい", "ななさい", "はっさい", "きゅうさい", ["じゅっさい", "じっさい"]]],
    dai: ["台", "machines, vehicles", [, "いちだい", "にだい", "さんだい", "よんだい", "ごだい", "ろくだい", "ななだい", "はちだい", "きゅうだい", "じゅうだい"]],
    fun: ["分", "minutes", [, ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(minutes)]],
    ji: ["時間", "hours (duration)", [, "いちじかん", "にじかん", "さんじかん", "よじかん", "ごじかん", "ろくじかん", ["しちじかん", "ななじかん"], "はちじかん", "くじかん", "じゅうじかん"]],
    shuu: ["週間", "weeks", [, "いっしゅうかん", "にしゅうかん", "さんしゅうかん", "よんしゅうかん", "ごしゅうかん", "ろくしゅうかん", "ななしゅうかん", ["はっしゅうかん", "はちしゅうかん"], "きゅうしゅうかん", ["じゅっしゅうかん", "じっしゅうかん"]]],
    kagetsu: ["か月", "months (duration)", [, "いっかげつ", "にかげつ", "さんかげつ", "よんかげつ", "ごかげつ", "ろっかげつ", "ななかげつ", ["はっかげつ", "はちかげつ"], "きゅうかげつ", ["じゅっかげつ", "じっかげつ"]]],
    nen: ["年", "years", [, "いちねん", "にねん", "さんねん", "よねん", "ごねん", "ろくねん", ["ななねん", "しちねん"], "はちねん", ["きゅうねん", "くねん"], "じゅうねん"]]
  };
  const counter = (k, n) => [].concat(C[k][2][n]);
  function yen(n) {
    const r = read(n);
    return [(n % 10 === 4 ? r.replace(/よん$/, "よ") : r) + "えん"];
  }
  return { read, time, minutes, day, MONTH, WEEK, WEEKK, C, counter, yen };
})();

// ---------- learner stage: can this learner read / hear a string with what they know? ----------
const STAGE = (() => {
  const SMALL = { "ぁ": "あ", "ぃ": "い", "ぅ": "う", "ぇ": "え", "ぉ": "お", "ゃ": "や", "ゅ": "ゆ", "ょ": "よ", "っ": "つ", "ゎ": "わ",
    "ァ": "ア", "ィ": "イ", "ゥ": "ウ", "ェ": "エ", "ォ": "オ", "ャ": "ヤ", "ュ": "ユ", "ョ": "ヨ", "ッ": "ツ", "ヮ": "ワ" };
  const YOON = "ゃゅょャュョ";
  /** ks = { h: Set(hiragana), k: Set(katakana), kanji: Set, yoonH: bool, yoonK: bool }. Returns true if every character is known. */
  function readable(str, ks) {
    for (const ch of String(str)) {
      if (/[\u3041-\u3096]/.test(ch)) {
        const b = SMALL[ch];
        if (b) { if (YOON.includes(ch) && !ks.yoonH) return false; if (!ks.h.has(b)) return false; }
        else if (!ks.h.has(ch)) return false;
      } else if (/[\u30a1-\u30fa]/.test(ch)) {
        const b = SMALL[ch];
        if (b) { if (YOON.includes(ch) && !ks.yoonK) return false; if (!ks.k.has(b)) return false; }
        else if (!ks.k.has(ch)) return false;
      } else if (ch === "ー") { if (!ks.k.size) return false; }
      else if (/[\u4e00-\u9faf\u3005]/.test(ch)) { if (!ks.kanji || !ks.kanji.has(ch)) return false; }
      else if (/[0-9０-９A-Za-zＡ-Ｚａ-ｚ]/.test(ch)) return false;
    }
    return true;
  }
  return { readable, SMALL };
})();

// ---- Speaking check: compare what the speech recogniser heard with the target word or sentence ----
const SAY = (() => {
  const norm = s => IME.kata2hira(String(s || "")).replace(/[\s　、。，．,.!?！？「」『』…~〜ー・]/g, "");
  /** 1 - edit distance / longer length (0..1) */
  function similar(a, b) {
    a = [...a]; b = [...b]; if (!a.length || !b.length) return 0;
    let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) { const cur = [i]; for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
    return 1 - prev[b.length] / Math.max(a.length, b.length);
  }
  /** alts = recogniser guesses; r = reading, w = written form. Words (≤6 kana) must match exactly; sentences may be 75% similar. */
  function match(alts, r, w) {
    const targets = [r, w].filter(Boolean).map(norm), long = Math.max(...targets.map(t => [...t].length)) > 6;
    let best = 0, heard = alts[0] || "";
    for (const a of alts) for (const t of targets) { const x = similar(norm(a), t); if (x > best) { best = x; heard = a; } }
    return { ok: best >= (long ? 0.75 : 0.99), score: Math.round(best * 100), heard };
  }
  return { norm, similar, match };
})();

// ---- Pitch accent: split a reading into morae and mark each high or low for accent number n (Tokyo dialect) ----
const ACCENT = (() => {
  const SMALL = /[ゃゅょぁぃぅぇぉゎャュョァィゥェォヮ]/;
  const morae = r => [...String(r)].reduce((a, c) => { if (SMALL.test(c) && a.length) a[a.length - 1] += c; else a.push(c); return a; }, []);
  /** n = 0 heiban (low-high…, particle high), 1 atamadaka, 2..len-1 nakadaka, len odaka (particle low). Returns booleans for each mora + the particle. */
  function pattern(n, len) {
    const hi = i => (n === 0 ? i > 0 : n === 1 ? i === 0 : i > 0 && i < n);
    return { morae: Array.from({ length: len }, (_, i) => hi(i)), particle: n === 0 };
  }
  const name = (n, len) => (n === 0 ? "heiban" : n === 1 ? "atamadaka" : n === len ? "odaka" : "nakadaka");
  return { morae, pattern, name };
})();

// ---- Pitch contour for drawing: H/L per mora (+ the particle that follows), Tokyo dialect, approximate ----
const PITCHV = (() => {
  /** n: 0 heiban, 1 atamadaka, n = drop after mora n. Returns { m: ["L","H",…], particle: "H"|"L" } (built on ACCENT) */
  function pattern(kana, n) {
    const p = ACCENT.pattern(n, ACCENT.morae(kana).length);
    return { m: p.morae.map(h => (h ? "H" : "L")), particle: p.particle ? "H" : "L" };
  }
  return { morae: ACCENT.morae, pattern };
})();

// ---- Pitch tracking: find the voice's pitch over time in a recording, then check it against an accent pattern ----
const PITCHA = (() => {
  /** samples: Float32Array (mono), sr: sample rate. Returns { step (s), f0: [Hz | null per frame] }. YIN on a ~16 kHz copy. */
  function track(samples, sr) {
    const k = Math.max(1, Math.floor(sr / 16000)), r = sr / k, n = Math.floor(samples.length / k), x = new Float32Array(n);
    for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < k; j++) s += samples[i * k + j]; x[i] = s / k; }
    const win = Math.round(r * 0.04), hop = Math.round(r * 0.01), tMin = Math.floor(r / 500), tMax = Math.ceil(r / 70), f0 = [], rms = [];
    for (let s = 0; s + win + tMax <= n; s += hop) { let e = 0; for (let i = 0; i < win; i++) e += x[s + i] * x[s + i]; rms.push(Math.sqrt(e / win)); }
    const gate = Math.max(0.008, 0.12 * Math.max(0, ...rms)), d = new Float32Array(tMax + 1);
    for (let fi = 0, s = 0; fi < rms.length; fi++, s += hop) {
      if (rms[fi] < gate) { f0.push(null); continue; }
      let run = 0, tau = -1; d[0] = 1;
      for (let t = 1; t <= tMax; t++) {
        let sum = 0; for (let i = 0; i < win; i++) { const v = x[s + i] - x[s + i + t]; sum += v * v; }
        run += sum; d[t] = run ? (sum * t) / run : 1;
      }
      for (let t = tMin; t < tMax; t++) if (d[t] < 0.15) { while (t + 1 < tMax && d[t + 1] < d[t]) t++; tau = t; break; }
      if (tau < 0) { f0.push(null); continue; }
      const a = d[tau - 1], b = d[tau], c = d[tau + 1], den = a - 2 * b + c, shift = den ? (a - c) / (2 * den) : 0;
      f0.push(r / (tau + (Math.abs(shift) < 1 ? shift : 0)));
    }
    return { step: hop / r, f0: clean(f0) };
  }
  const median = a => { const s = a.filter(v => v != null).sort((p, q) => p - q); return s.length ? s[s.length >> 1] : null; };
  /** Fix octave jumps, drop lone voiced frames, smooth with a 5-frame median. */
  function clean(f0) {
    const m = median(f0); if (!m) return f0;
    let out = f0.map(f => (f == null ? null : f > 1.8 * m ? f / 2 : f < 0.55 * m ? f * 2 : f));
    out = out.map((f, i) => (f != null && out[i - 1] == null && out[i + 1] == null ? null : f));
    return out.map((f, i) => (f == null ? null : median(out.slice(Math.max(0, i - 2), i + 3))));
  }
  /** Semitones relative to the speaker's median pitch (null where unvoiced). */
  const semis = f0 => { const m = median(f0); return f0.map(f => (f == null || !m ? null : 12 * Math.log2(f / m))); };
  /** Split the voiced stretch into equal slots, one per mora (Japanese morae take roughly equal time); mean semitone per slot. */
  function moraMeans(st, count) {
    const v = st.map((s, i) => (s == null ? -1 : i)).filter(i => i >= 0); if (v.length < 4 || !count) return null;
    const a = v[0], b = v[v.length - 1] + 1, out = [];
    for (let k = 0; k < count; k++) {
      const lo = a + Math.floor(((b - a) * k) / count), hi = a + Math.floor(((b - a) * (k + 1)) / count);
      const xs = st.slice(lo, Math.max(hi, lo + 1)).filter(s => s != null);
      out.push(xs.length ? xs.reduce((p, q) => p + q, 0) / xs.length : null);
    }
    return { means: out, start: a, end: b };
  }
  /** expect: booleans (high/low) per mora, particle included. Every expected rise/fall must show as ≥ 0.7 semitones that way. */
  function score(means, expect) {
    let total = 0, good = 0; const steps = [];
    for (let i = 1; i < expect.length; i++) {
      if (expect[i] === expect[i - 1]) continue;
      const a = means[i - 1], b = means[i]; if (a == null || b == null) continue;
      total++; const ok = expect[i] ? b - a > 0.7 : a - b > 0.7; if (ok) good++; steps.push({ i, ok, want: expect[i] ? "up" : "down", got: Math.round((b - a) * 10) / 10 });
    }
    // where the pitch fell the most (if it clearly fell): 1-based mora after which it drops
    let drop = 0, big = -1.2; for (let i = 1; i < means.length; i++) if (means[i] != null && means[i - 1] != null && means[i] - means[i - 1] < big) { big = means[i] - means[i - 1]; drop = i; }
    return { total, good, ok: total > 0 && good === total, steps, drop };
  }
  return { track, clean, semis, moraMeans, score, median };
})();

// ---- Word knowledge: how much of a text you already know (Watch, Music, Reader) ----
const KNOW = (() => {
  /** statuses: "known" | "learning" | "new" | null (not counted: particles, names, symbols). */
  function coverage(statuses) {
    const c = { known: 0, learning: 0, new: 0 }; statuses.forEach(s => { if (s) c[s]++; });
    const n = c.known + c.learning + c.new;
    return Object.assign(c, { n, pct: n ? Math.round((100 * (c.known + c.learning)) / n) : 0, knownPct: n ? Math.round((100 * c.known) / n) : 0 });
  }
  /** A line worth mining: exactly one new word among at least two counted words. */
  const oneNew = statuses => { const c = coverage(statuses); return c.new === 1 && c.n >= 2; };
  return { coverage, oneNew };
})();

// ---- Sentences mined from reading and shows: contexts saved with a word (S.mined, S.custom[id].ctx) ----
const MINE = (() => {
  const LIMIT = 3, MAXLEN = 120;
  /** Merge two context lists: one per sentence key k, newest first, at most 3. Order-independent and idempotent. */
  function union(a, b) {
    const best = new Map();
    for (const c of [].concat(a || [], b || [])) {
      if (!c || typeof c !== "object" || typeof c.k !== "string" || !c.k || !Array.isArray(c.fu) || !c.fu.every(Array.isArray)) continue;
      const at = String(c.at || ""), o = best.get(c.k);
      if (!o || at > String(o.at || "") || (at === String(o.at || "") && JSON.stringify(c) > JSON.stringify(o))) best.set(c.k, c);
    }
    return [...best.values()].sort((x, y) => String(y.at || "").localeCompare(String(x.at || "")) || (x.k < y.k ? -1 : x.k > y.k ? 1 : 0)).slice(0, LIMIT);
  }
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  /** The sentence as HTML (furigana as ruby) with token h wrapped in <mark class="mine-hl">. ruby(t, r) may be replaced by the app's own furigana renderer. */
  function highlight(fu, h, ruby) {
    ruby = ruby || ((t, r) => (r && r !== t ? `<ruby>${esc(t)}<rt>${esc(r)}</rt></ruby>` : esc(t)));
    if (!Array.isArray(fu)) return "";
    return fu.map(x => (Array.isArray(x) ? x : [x, ""])).map(([t, r], i) => (i === h ? `<mark class="mine-hl">${ruby(t, r)}</mark>` : ruby(t, r))).join("");
  }
  /** Reading list order: passages whose known+learning share is closest to 90% from below first, then those above (nearest first), then unknown. Items: {pct}. */
  function readNextSort(list) {
    const has = x => x && typeof x.pct === "number";
    const below = list.filter(x => has(x) && x.pct <= 90).sort((a, b) => b.pct - a.pct);
    const above = list.filter(x => has(x) && x.pct > 90).sort((a, b) => a.pct - b.pct);
    return below.concat(above, list.filter(x => !has(x)));
  }
  return { union, highlight, readNextSort, LIMIT, MAXLEN };
})();

// ---- Conversation partner: the reply format asked of the model, and a tolerant reader for it ----
const TUTOR = (() => {
  const SCHEMA = { type: "object", additionalProperties: false, required: ["reply_ja", "reply_kana", "reply_en", "feedback", "hint_en", "new_words"],
    properties: {
      reply_ja: { type: "string" }, reply_kana: { type: "string" }, reply_en: { type: "string" }, hint_en: { type: "string" },
      feedback: { type: "object", additionalProperties: false, required: ["ok", "corrected_ja", "explanation_en"], properties: { ok: { type: "boolean" }, corrected_ja: { type: "string" }, explanation_en: { type: "string" } } },
      new_words: { type: "array", items: { type: "object", additionalProperties: false, required: ["w", "r", "e"], properties: { w: { type: "string" }, r: { type: "string" }, e: { type: "string" } } } }
    } };
  /** Text of the model's answer → reply object (null if it isn't usable). Accepts stray prose or code fences around the JSON. */
  function parse(text) {
    const s = String(text || ""), a = s.indexOf("{"), b = s.lastIndexOf("}"); if (a < 0 || b <= a) return null;
    let o; try { o = JSON.parse(s.slice(a, b + 1)); } catch { return null; }
    if (!o || typeof o.reply_ja !== "string" || !o.reply_ja.trim()) return null;
    const f = o.feedback || {};
    return { reply_ja: o.reply_ja.trim(), reply_kana: String(o.reply_kana || ""), reply_en: String(o.reply_en || ""), hint_en: String(o.hint_en || ""),
      feedback: { ok: f.ok !== false, corrected_ja: String(f.corrected_ja || ""), explanation_en: String(f.explanation_en || "") },
      new_words: (Array.isArray(o.new_words) ? o.new_words : []).filter(w => w && w.w && w.e).slice(0, 5).map(w => ({ w: String(w.w), r: String(w.r || w.w), e: String(w.e) })) };
  }
  /** System prompt: who the partner plays, and how to keep the Japanese at the learner's level. */
  function system({ level, scenario, words, grammar }) {
    return [
      `You are a friendly Japanese conversation partner for a learner preparing for JLPT N${level}. Stay in the role below and keep the conversation going.`,
      `Role and situation: ${scenario}`,
      `Speak only natural Japanese in reply_ja: one or two short sentences, then usually a question that invites the learner to answer. ${level >= 5 ? "Use polite です/ます form, everyday N5 words and simple grammar." : level === 4 ? "Use polite form, N5–N4 words and grammar." : "Use natural speech at about the learner's level."}`,
      words && words.length ? `Words the learner already knows (prefer these): ${words.join("、")}` : "",
      grammar && grammar.length ? `Grammar the learner has studied: ${grammar.join("、")}` : "",
      "reply_kana: reply_ja written fully in hiragana/katakana. reply_en: a natural English translation of reply_ja.",
      "feedback: judge only the learner's last message. ok is true if it is understandable and grammatical for their level (ignore missing punctuation, small spacing issues and kana-vs-kanji choices). If not, corrected_ja is the most natural way to say what they meant and explanation_en explains the mistake in one or two plain sentences. If the learner wrote English or romaji, set ok false and give the Japanese in corrected_ja. On the very first turn (no learner message yet), ok is true and the other fields are empty.",
      "hint_en: one short suggestion, in English, of what the learner could say next.",
      "new_words: up to 3 words from reply_ja the learner probably doesn't know yet (dictionary form w, kana reading r, short English meaning e). Empty if none."
    ].filter(Boolean).join("\n");
  }
  return { SCHEMA, parse, system };
})();

// ---- Exam forecast: turn per-skill knowledge (0–1) into a JLPT scaled score with the real pass rules ----
const FORECAST = (() => {
  // scored sections per level: [name, max, minimum]; parts say how much each skill feeds a section
  const RULES = {
    5: { total: 80, secs: [["Language knowledge + Reading", 120, 38, { vocab: 0.4, grammar: 0.3, reading: 0.3 }], ["Listening", 60, 19, { listening: 1 }]] },
    4: { total: 90, secs: [["Language knowledge + Reading", 120, 38, { vocab: 0.4, grammar: 0.3, reading: 0.3 }], ["Listening", 60, 19, { listening: 1 }]] },
    3: { total: 95, secs: [["Language knowledge", 60, 19, { vocab: 0.5, grammar: 0.5 }], ["Reading", 60, 19, { reading: 1 }], ["Listening", 60, 19, { listening: 1 }]] },
    2: { total: 90, secs: [["Language knowledge", 60, 19, { vocab: 0.5, grammar: 0.5 }], ["Reading", 60, 19, { reading: 1 }], ["Listening", 60, 19, { listening: 1 }]] },
    1: { total: 100, secs: [["Language knowledge", 60, 19, { vocab: 0.5, grammar: 0.5 }], ["Reading", 60, 19, { reading: 1 }], ["Listening", 60, 19, { listening: 1 }]] }
  };
  const clamp = x => Math.min(1, Math.max(0, x));
  /** Share of questions answered right when you know a share k and guess the rest among n choices (no penalty for guessing). */
  const correct = (k, n = 4) => clamp(k) + (1 - clamp(k)) / n;
  /** Projected knowledge of a skill on exam day: what you know now plus what you'll add at your current pace. */
  function project({ total, mastery, started, perDay, daysLeft, avgNew = 0.85 }) {
    if (!total) return 0;
    const add = Math.min(total - started, Math.max(0, perDay) * Math.max(0, daysLeft));
    return clamp((mastery + add * avgNew) / total);
  }
  /** skills: {vocab, grammar, reading, listening} as expected share correct (0–1). Returns sections, total and pass verdict. */
  function score(lv, skills) {
    const R = RULES[lv] || RULES[5];
    const secs = R.secs.map(([name, max, min, parts]) => {
      const p = Object.entries(parts).reduce((a, [k, w]) => a + w * clamp(skills[k] || 0), 0);
      const pts = Math.round(p * max); return { name, max, min, pts, ok: pts >= min };
    });
    const total = secs.reduce((a, s) => a + s.pts, 0);
    return { secs, total, max: secs.reduce((a, s) => a + s.max, 0), need: R.total, pass: total >= R.total && secs.every(s => s.ok) };
  }
  return { RULES, correct, project, score };
})();

// ---- Importing your own cards from a CSV/TSV or an Anki "Notes in Plain Text" export ----
const CARDIO = (() => {
  const KANA_ONLY = /^[぀-ヿー\s・、。]+$/, JP = /[぀-ヿ一-鿿々]/, KANJI = /[一-鿿々]/;
  /** Split one delimited line, honouring "quoted, fields" with "" escapes. */
  function splitLine(line, d) {
    const out = []; let cur = "", q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"' && cur === "") q = true;
      else if (c === d) { out.push(cur); cur = ""; }
      else cur += c;
    }
    out.push(cur); return out;
  }
  /** Rows of fields. Reads Anki's #separator / #html headers; also handles quoted fields that span lines. */
  function parse(text) {
    text = String(text || "").replace(/^﻿/, "").replace(/\r\n?/g, "\n");
    let d = null, html = false;
    const lines = [];
    for (const l of text.split("\n")) {
      const m = /^#(\w+):(.*)$/.exec(l);
      if (m) { const k = m[1].toLowerCase(), v = m[2].trim().toLowerCase(); if (k === "separator") d = { tab: "\t", comma: ",", semicolon: ";", pipe: "|", space: " " }[v] || v; if (k === "html") html = v === "true"; continue; }
      lines.push(l);
    }
    // join lines inside an open quote
    const recs = []; let buf = null;
    for (const l of lines) { buf = buf === null ? l : buf + "\n" + l; if (((buf.match(/"/g) || []).length % 2) === 0) { recs.push(buf); buf = null; } }
    if (buf !== null) recs.push(buf);
    const body = recs.filter(l => l.trim());
    if (!d) { const s = body.slice(0, 20).join("\n"); d = s.includes("\t") ? "\t" : (s.match(/;/g) || []).length > (s.match(/,/g) || []).length ? ";" : ","; }
    const clean = f => { f = f.replace(/\[sound:[^\]]*\]/g, ""); if (html || /<\w+[^>]*>/.test(f)) f = f.replace(/<br\s*\/?>/gi, "; ").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))); return f.trim(); };
    return body.map(l => splitLine(l, d).map(clean));
  }
  /** Anki furigana "日本[にほん]語[ご]" → { w: "日本語", r: "にほんご" }; plain text is returned as is. */
  function furigana(s) {
    s = String(s || "").trim();
    if (!/\[[^\]]+\]/.test(s)) return { w: s, r: "" };
    const w = s.replace(/ ?([^ \[]*?)\[[^\]]*\]/g, "$1").replace(/\s+/g, "");
    const r = s.replace(/ ?[一-鿿々〆ヶ]+\[([^\]]*)\]/g, "$1").replace(/\[[^\]]*\]/g, "").replace(/\s+/g, "");
    return { w, r };
  }
  /** Guess which column holds the Japanese, the reading and the meaning (indexes, -1 = none), and whether row 1 is a header. */
  function guess(rows) {
    const sample = rows.slice(0, 50), n = Math.max(0, ...sample.map(r => r.length));
    const share = (i, f) => { const xs = sample.map(r => r[i] || "").filter(Boolean); return xs.length ? xs.filter(f).length / xs.length : 0; };
    const cols = [...Array(n).keys()];
    const jp = cols.map(i => share(i, x => JP.test(x))), kana = cols.map(i => share(i, x => KANA_ONLY.test(x))), kan = cols.map(i => share(i, x => KANJI.test(x))), lat = cols.map(i => share(i, x => /[a-z]{2}/i.test(x) && !JP.test(x)));
    const best = (score, skip) => { let b = -1, bs = 0.3; cols.forEach(i => { if (!skip.includes(i) && score[i] > bs) { b = i; bs = score[i]; } }); return b; };
    const w = best(cols.map(i => jp[i] + kan[i]), []);
    const r = best(kana, [w]);
    const e = best(lat, [w, r]);
    const h = rows[0] || [], header = rows.length > 1 && w >= 0 && !JP.test(h[w] || "") && /^(word|front|japanese|expression|kanji|vocab|term|日本語|単語)/i.test(h[w] || "");
    return { w, r, e, header };
  }
  return { parse, guess, furigana, splitLine };
})();

// ---------------- auto-timing untimed lines against the audio ----------------
// segments(): where someone is talking, from a voice-band loudness envelope (one value per `hop` seconds).
// fit(): spreads the lines over that speech in proportion to their length, snapping to where speech starts.
// shift(): "this line starts now": moves that line and every later one by the same amount.
const ALIGN = (() => {
  const r3 = x => Math.round(x * 1000) / 1000;
  function segments(env, hop) {
    if (!env.length) return [];
    const sorted = Float32Array.from(env).sort(), q = p => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
    const floor = q(0.15), top = q(0.95), thr = floor + 0.3 * (top - floor);
    if (top <= floor) return [];
    const raw = []; let st = -1;
    for (let i = 0; i <= env.length; i++) { const on = i < env.length && env[i] > thr; if (on && st < 0) st = i; if (!on && st >= 0) { raw.push([st * hop, i * hop]); st = -1; } }
    const m = []; for (const g of raw) { const l = m[m.length - 1]; if (l && g[0] - l[1] < 0.35) l[1] = g[1]; else m.push(g.slice()); }
    return m.filter(g => g[1] - g[0] >= 0.2).map(g => [r3(g[0]), r3(g[1])]);
  }
  const weight = t => Math.max(2, String(t || "").replace(/[\s、。，．！？!?,.「」『』（）()…・ー〜~♪\-]/g, "").length);
  // Alignment by dynamic programming. Lines are cut into groups and the speech stretches into runs; each group of lines
  // takes one run (the group's first line starts where the run's speech starts). Costs: a run whose length doesn't fit
  // the group's text, a line starting mid-speech (no pause before it), a pause inside a line, and speech left without a
  // line (an opening song, say). The cheapest plan wins; lines inside a group share its speech by length.
  const COST = { mid: 0.4, gap: 0.15, skip: 0.6, skip0: 0.3 };
  // Unbroken sound much longer than one subtitle line is probably music (an opening or ending song): skipping it costs
  // no more than skipping 5 s, and it is left out of the speaking-rate estimate (unless it is most of the file).
  const LONG = { skip: 5, rate: 8 };
  function plan(w, segs, rate) {
    const K = w.length, M = segs.length, Lmax = Math.max(4, Math.ceil(K / M) + 2), Gmax = Math.max(8, Math.ceil(M / K) + 4);
    const sp = [0]; segs.forEach((g, j) => sp.push(sp[j] + g[1] - g[0]));
    const cw = [0]; w.forEach((x, i) => cw.push(cw[i] + x));
    const f = Array.from({ length: K + 1 }, () => new Float64Array(M + 1).fill(Infinity)), back = Array.from({ length: K + 1 }, () => new Array(M + 1));
    f[0][0] = 0;
    for (let i = 0; i <= K; i++) for (let j = 0; j <= M; j++) {
      const c = f[i][j]; if (c === Infinity) continue;
      if (j < M) { const x = c + COST.skip0 + COST.skip * Math.min(LONG.skip, segs[j][1] - segs[j][0]); if (x < f[i][j + 1]) { f[i][j + 1] = x; back[i][j + 1] = [i, j, 0]; } }
      for (let a = 1; a <= Lmax && i + a <= K; a++) {
        const exp = rate * (cw[i + a] - cw[i]);
        for (let b = 1; b <= Gmax && j + b <= M; b++) {
          const got = sp[j + b] - sp[j], x = c + ((got - exp) * (got - exp)) / (exp + 1) + COST.mid * (a - 1) + COST.gap * Math.max(0, b - a);
          if (x < f[i + a][j + b]) { f[i + a][j + b] = x; back[i + a][j + b] = [i, j, 1]; }
        }
      }
    }
    if (f[K][M] === Infinity) return null;
    const groups = []; for (let i = K, j = M; i || j;) { const [pi, pj, used] = back[i][j]; if (used) groups.unshift([pi, i, pj, j]); i = pi; j = pj; }
    return { groups, used: groups.reduce((a, [, , j0, j1]) => a + sp[j1] - sp[j0], 0) };
  }
  // seconds per character: speech runs ~3–12 characters a second; sung lyrics are slower
  function fit(lines, segs, dur, song) {
    if (!lines.length) return [];
    if (!segs.length) segs = [[0, dur]];
    const w = lines.map(weight), Wt = w.reduce((a, b) => a + b, 0), clamp = r => Math.min(song ? 1.2 : 0.35, Math.max(song ? 0.12 : 0.08, r));
    const all = segs.reduce((a, g) => a + g[1] - g[0], 0), brief = segs.reduce((a, g) => a + (g[1] - g[0] <= LONG.rate ? g[1] - g[0] : 0), 0);
    let P = plan(w, segs, clamp((brief >= 0.3 * all ? brief : all) / Wt));
    if (P) { const P2 = plan(w, segs, clamp(P.used / Wt)); if (P2) P = P2; } // second pass with the speaking rate actually used
    if (!P) P = { groups: [[0, lines.length, 0, segs.length]] };
    const out = new Array(lines.length);
    for (const [i0, i1, j0, j1] of P.groups) {
      const run = segs.slice(j0, j1), S = run.reduce((a, g) => a + g[1] - g[0], 0), gw = w.slice(i0, i1), GW = gw.reduce((a, b) => a + b, 0);
      const wall = x => { for (const [a, b] of run) { if (x <= b - a + 1e-9) return a + x; x -= b - a; } return run[run.length - 1][1]; };
      let cum = 0;
      for (let k = i0; k < i1; k++) {
        const s = wall((S * cum) / GW); cum += w[k];
        const e = k + 1 < i1 ? wall((S * cum) / GW) : Math.min(dur, run[run.length - 1][1] + 0.3);
        out[k] = { s: r3(s), e: r3(Math.max(s + 0.3, e)) };
      }
    }
    for (let k = 1; k < out.length; k++) { if (out[k].s < out[k - 1].s + 0.3) out[k].s = r3(out[k - 1].s + 0.3); if (out[k - 1].e > out[k].s) out[k - 1].e = out[k].s; }
    return out;
  }
  function shift(cues, i, start) {
    const d = start - cues[i].s, out = cues.map(c => Object.assign({}, c));
    for (let k = i; k < out.length; k++) { if (out[k].s != null) out[k].s = r3(Math.max(0, out[k].s + d)); if (out[k].e != null) out[k].e = r3(Math.max(0.3, out[k].e + d)); }
    if (i > 0 && out[i - 1].e != null && out[i - 1].e > out[i].s) out[i - 1].e = out[i].s;
    return out;
  }
  return { segments, fit, shift, weight };
})();

if (typeof module !== "undefined") module.exports = { FSRS, IME, CONJ, NUM, STAGE, SUBS, SAY, ACCENT, PITCHV, PITCHA, KNOW, MINE, TUTOR, FORECAST, CARDIO, ALIGN };
