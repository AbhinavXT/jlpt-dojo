#!/usr/bin/env python3
"""Build kana-cheatsheet.html (printable, A4) from the app's kana + mnemonic data.
Companion to "Learn Hiragana_ Tofugu's Ultimate Guide.pdf": follows its order and cites its pages,
but uses this app's own memory hooks (Tofugu's mnemonics are theirs; read them in the guide).
Usage: python3 n5-dojo/build_cheatsheet.py   then   node n5-dojo/make_cheatsheet_pdf.js  (optional PDF)"""
import html, json, pathlib, re

HERE = pathlib.Path(__file__).resolve().parent
SRC = HERE / "src"
OUT = HERE.parent / "kana-cheatsheet.html"
TOFU = "Learn Hiragana_ Tofugu's Ultimate Guide.pdf"

def js_obj(text, name):
    block = text[text.index(f"const {name} = {{"):]
    block = block[:block.index("\n};") + 3]
    return dict(re.findall(r'"(.)":"((?:[^"\\]|\\.)*)"', block))

mn = (SRC / "data_mnemonics.js").read_text(encoding="utf-8")
SHORT = js_obj(mn, "MNEMO_SHORT")
kana_js = (SRC / "data_kana.js").read_text(encoding="utf-8")
ROWS = re.findall(r'\["([^"]+)","([^"]+)","([a-z]+)"', kana_js)
ROM = {h: r for h, k, r in ROWS} | {k: r for h, k, r in ROWS}
STROKES = json.loads((SRC / "data" / "strokes.json").read_text(encoding="utf-8"))
e = html.escape

# Gojūon grid: rows = vowel, columns = consonant groups (Tofugu order) with Tofugu page ranges
COLS = [("vowels", "あいうえお", "pp. 4–8"), ("K", "かきくけこ", "pp. 9–12"), ("S", "さしすせそ", "pp. 13–17"), ("T", "たちつてと", "pp. 18–21"),
        ("N", "なにぬねの", "pp. 22–25"), ("H", "はひふへほ", "pp. 26–29"), ("M", "まみむめも", "pp. 30–33"), ("Y", "や・ゆ・よ", "pp. 34–35"),
        ("R", "らりるれろ", "pp. 36–39"), ("W · N", "わ・・をん", "pp. 40–42")]
EXCEPT = set("しちつふをん")
H2K = {ord(c): ord(c) + 0x60 for c in "ぁあぃいぅうぇえぉおかがきぎくぐけげこごさざしじすずせぜそぞただちぢっつづてでとどなにぬねのはばぱひびぴふぶぷへべぺほぼぽまみむめもゃやゅゆょよらりるれろゎわをん"}

def cell(ch, kata=False):
    if ch == "・":
        return '<td class="empty"></td>'
    c = ch.translate(H2K) if kata else ch
    r = ROM.get(c, "")
    cls = "ex" if ch in EXCEPT else ""
    n = len(STROKES.get(c, []))
    return f'<td class="{cls}"><div class="k">{e(c)}</div><div class="r">{e(r)}<span class="n">{n}画</span></div><div class="h">{e(SHORT.get(c, ""))}</div></td>'

def grid(kata=False):
    head = "".join(f'<th>{e(name)}{"" if kata else f"<br><span class=pg>Tofugu {pg}</span>"}</th>' for name, _, pg in COLS)
    body = "".join("<tr>" + "".join(cell(col[1][i], kata) for col in COLS) + "</tr>" for i in range(5))
    return f'<table class="grid"><tr>{head}</tr>{body}</table>'

def small_table(pairs):
    return "<table class='mini'>" + "".join(f"<tr><td class='jp'>{e(a)}</td><td>{e(b)}</td></tr>" for a, b in pairs) + "</table>"

DAKU = [("か→が ga gi gu ge go", "K → G"), ("さ→ざ za ji zu ze zo", "S → Z (じ = ji)"), ("た→だ da ji zu de do", "T → D (ぢ/づ = ji/zu, rare)"),
        ("は→ば ba bi bu be bo", "H → B with ゛"), ("は→ぱ pa pi pu pe po", "H → P with ゜ (the only one)")]
YOON = [("き + ゃゅょ → きゃ きゅ きょ", "kya kyu kyo"), ("し + ゃゅょ → しゃ しゅ しょ", "sha shu sho (no y)"), ("ち + ゃゅょ → ちゃ ちゅ ちょ", "cha chu cho (no y)"),
        ("じ + ゃゅょ → じゃ じゅ じょ", "ja ju jo"), ("に ひ み り ぎ び ぴ + ゃゅょ", "nya hya mya rya gya bya pya …")]
LOOK = [("さ / ち", "さ's bottom bulges left like a c; ち's bulges right like a 5"), ("ぬ / め", "ぬ has the extra loop (noodle end); め doesn't"),
        ("ね / れ / わ", "ね loops, れ kicks out, わ curls in: loop, kick, curl"), ("る / ろ", "る ends in a loop; ろ is open"),
        ("は / ほ", "ほ has an extra line on top (the chimney)"), ("い / り", "り's right stroke is long and drops down"),
        ("う / つ", "う has a dash on top; つ is one wave"), ("き / さ", "き has two crossbars; さ has one"),
        ("こ / い", "こ is stacked (top-bottom); い stands side by side"), ("あ / お", "お's ball flies off to the right"), ("ま / も", "ま ends in a loop at the bottom; も ends in an open hook")]
KLOOK = [("シ / ツ", "シ: dots stacked on the left, last stroke sweeps UP. ツ: dots across the top, stroke falls DOWN"),
         ("ソ / ン", "ソ: falls DOWN from the top. ン: sweeps UP from the bottom (like シ)"),
         ("ク / ケ / タ", "ケ has the crossbar through; タ has a slash inside; ク is plain"),
         ("ウ / ワ / フ", "ウ has a dot on top; ワ has a left stroke; フ is one stroke"),
         ("コ / ユ", "ユ's bottom line sticks out; コ is a closed corner"), ("ノ / メ", "メ = ノ crossed by a second stroke"),
         ("チ / テ", "チ's top stroke slants; テ has two flat lines"), ("ナ / メ", "ナ has a horizontal bar; メ is an X")]
SAMEISH = "かカ きキ へヘ もモ やヤ りリ せセ こコ にニ ろロ"

page_css = """
@page{size:A4;margin:9mm}
*{box-sizing:border-box}body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans JP","Hiragino Sans","Yu Gothic",sans-serif;color:#1f1d1a;margin:0;background:#fff;font-size:10.5px;line-height:1.35}
.jp,.k{font-family:"Noto Sans JP","Hiragino Sans","Yu Gothic","Meiryo",sans-serif}
.page{padding:6mm 7mm;page-break-after:always;max-width:210mm;margin:0 auto}
h1{font-size:19px;margin:0 0 2px;color:#b33a2f}h2{font-size:13px;margin:8px 0 4px;color:#b33a2f;border-bottom:1px solid #e5ded5;padding-bottom:2px}
.sub{color:#6b665e;margin:0 0 6px}
table.grid{width:100%;border-collapse:collapse;table-layout:fixed}
.grid th{font-size:10px;background:#f3efe8;padding:3px 1px;border:1px solid #ddd5ca}.grid th .pg{font-weight:400;color:#6b665e;font-size:8px}
.grid td{border:1px solid #ddd5ca;text-align:center;vertical-align:top;padding:2px 1px 3px;height:27mm}
.grid td.empty{background:#faf8f5}
.grid td.ex{background:#fdf1ec}
.k{font-size:34px;line-height:1.15}.r{font-weight:700;font-size:11px}.n{font-weight:400;color:#9a948a;font-size:7.5px;margin-left:3px}.h{font-size:8.5px;color:#4a463f;line-height:1.15;margin-top:1px}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:8px 14px}
.box{background:#f8f5f0;border:1px solid #e5ded5;border-radius:6px;padding:6px 9px}
ol,ul{margin:3px 0;padding-left:16px}li{margin:2px 0}
table.mini{border-collapse:collapse;width:100%}.mini td{border-bottom:1px solid #eee7dd;padding:2px 4px;vertical-align:top}.mini td.jp{white-space:nowrap;font-size:12px;width:44%}
.legend{font-size:9px;color:#6b665e;margin-top:3px}.legend span{background:#fdf1ec;padding:0 4px;border:1px solid #ddd5ca}
.foot{font-size:8.5px;color:#8a847a;margin-top:6px}
@media screen{body{background:#eee}.page{background:#fff;margin:10px auto;box-shadow:0 1px 4px rgba(0,0,0,.15)}}
"""

method = f"""<div class="box"><b>How to learn kana fast (with the Tofugu guide)</b><ol>
<li><b>One column at a time.</b> Read the column in the Tofugu guide (page numbers above), look at the picture, say the sound aloud.</li>
<li><b>Hook it.</b> Use the guide's story or the short hook in each box. A silly image beats repetition.</li>
<li><b>Write it 3–5 times</b> while saying it, following the stroke count (画). In N5 Dojo, trace it once, then write it from memory.</li>
<li><b>Recall before you look.</b> Cover the chart, read the column out loud, check. Mix in earlier columns.</li>
<li><b>Review tomorrow.</b> Do your N5 Dojo reviews daily, plus Drills → Listening ladder and Read kana words.</li></ol>
<b>Schedule:</b> Day 1 vowels + K · Day 2 S + T · Day 3 N + H · Day 4 M, Y, R · Day 5 W, N + ゛ G/Z · Day 6 ゛ D/B + ゜ P · Day 7 combinations + small っ. Katakana follows the same pattern in week 2.</div>"""

p1 = f"""<section class="page"><h1>Hiragana cheatsheet</h1><p class="sub">Companion to <i>Learn Hiragana: Tofugu's Ultimate Guide</i> (in this folder) and the N5 Dojo app. Read down each column: a, i, u, e, o.</p>
{grid()}<div class="legend"><span>shaded</span> = breaks the pattern: し shi, ち chi, つ tsu, ふ fu, を (o, particle only), ん (n, a beat on its own). 画 = number of strokes.</div>
<h2>Method</h2>{method}</section>"""

p2 = f"""<section class="page"><h1>Hiragana: rules and look-alikes</h1><p class="sub">Once the 46 basics are in, everything else is a small rule on top of them.</p>
<div class="cols"><div>
<h2>Dakuten ゛ and handakuten ゜ <span style="font-weight:400;color:#6b665e">(Tofugu pp. 43–48)</span></h2>{small_table(DAKU)}
<h2>Combinations: い-row + small ゃゅょ <span style="font-weight:400;color:#6b665e">(pp. 50–54)</span></h2>{small_table(YOON)}
<p>Two kana make <b>one</b> beat: きゃ = kya. Size matters: びょういん (hospital) vs びよういん (beauty salon).</p>
<h2>Small っ <span style="font-weight:400;color:#6b665e">(pp. 55–56)</span></h2>
<p>A short pause that doubles the next consonant: きて kite (come) → <b>きって kitte</b> (stamp). Type it by doubling: <i>kitte</i>.</p>
<h2>Long vowels</h2>
<p>Add the vowel again: おかあさん (aa), おにいさん (ii), くうき (uu). <b>Exceptions:</b> e + い (せんせい = sensee) and o + う (こうこう = kookoo) are the usual long e and long o. Katakana uses ー: コーヒー.</p>
<h2>Particles</h2><p><b>は</b> reads <b>wa</b>, <b>へ</b> reads <b>e</b>, <b>を</b> reads <b>o</b> when they're used as particles: わたし<b>は</b>、がっこう<b>へ</b>、ほん<b>を</b>.</p>
</div><div>
<h2>Look-alikes: how to tell them apart</h2>{small_table(LOOK)}
<h2>Stroke basics</h2><ul><li>Top → bottom, left → right; horizontal before vertical when they cross.</li>
<li>Strokes end three ways: とめ stop, はね flick, はらい sweep and fade.</li>
<li>Count the strokes (画) in each box. Wrong counts usually mean wrong order.</li></ul>
<h2>Check yourself</h2><ul><li>Cover the chart and write all 46 from memory: aim for under 5 minutes.</li>
<li>N5 Dojo: Test → Kana test (aim for 90%+), Drills → 60-second kana sprint (aim for 40+).</li>
<li>Read real words with only the kana you know: Drills → Read kana words.</li></ul>
</div></div></section>"""

p3 = f"""<section class="page"><h1>Katakana cheatsheet</h1><p class="sub">Same sounds, same chart, different shapes: angular, used for loanwords and names (テレビ, コーヒー, インド). Learn it in week 2.</p>
{grid(True)}
<div class="cols"><div>
<h2>The four troublemakers</h2>{small_table(KLOOK[:2])}
<h2>More look-alikes</h2>{small_table(KLOOK[2:])}
</div><div>
<h2>Shortcuts</h2><ul><li><b>Already nearly the same as hiragana:</b> <span class="jp" style="font-size:13px">{e(SAMEISH)}</span></li>
<li><b>Long vowel = ー</b>: コーヒー, ケーキ, スーパー. Written | in vertical text.</li>
<li><b>Small ァィゥェォ</b> make sounds Japanese lacks: ティ ti, ディ di, ファ fa, フィ fi, ウィ wi, ウェ we, チェ che, シェ she, ジェ je, ヴ vu.</li>
<li>Dakuten, combinations and small ッ work exactly like hiragana: ガ, キャ, ベッド.</li></ul>
<h2>Practise</h2><ul><li>Read <i>jap/600 Common Names.pdf</i> (English names in katakana): 20 names a day.</li>
<li>N5 Dojo: Drills → Kana look-alikes (includes katakana words), Writing → Kana.</li></ul>
</div></div>
<p class="foot">Hooks, rules and layout written for N5 Dojo. Page references are to the Tofugu guide in this folder, which has the full mnemonic stories and pictures (© Tofugu). Stroke counts are from KanjiVG (CC BY-SA 3.0).</p></section>"""

OUT.write_text(f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kana Cheatsheet</title><style>{page_css}</style></head><body>{p1}{p2}{p3}</body></html>""", encoding="utf-8")
print("wrote", OUT.name)
