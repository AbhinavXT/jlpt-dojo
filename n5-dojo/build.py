#!/usr/bin/env python3
"""Build n5-dojo.html (single offline file) from src/ + jlpt_vocab.csv.
Usage: python3 n5-dojo/build.py"""
import csv, hashlib, json, pathlib, re

HERE = pathlib.Path(__file__).resolve().parent
SRC = HERE / "src"
JP = HERE.parent
OUT = JP / "n5-dojo.html"

def load_vocab():
    """{level: [[word, reading, english], ...]} for N5..N1; duplicates merged, a word is kept at its easiest level."""
    levels, seen = {l: [] for l in (5, 4, 3, 2, 1)}, {}
    with open(JP / "jlpt_vocab.csv", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    rows.sort(key=lambda r: -int(r["JLPT Level"].strip()[1]))  # N5 first
    for r in rows:
        lv = int(r["JLPT Level"].strip()[1])
        w, k, e = r["Original"].strip(), r["Furigana"].strip(), r["English"].strip()
        if not (w and k and e):
            continue
        key = (w, k)
        if key in seen:  # merge duplicate meanings
            old = seen[key]
            if e not in old[2]:
                old[2] += "; " + e
            continue
        item = [w, k, e]
        seen[key] = item
        levels[lv].append(item)
    # Learning order: most frequent in everyday sentences first (src/data/freq.json, from Tatoeba);
    # unseen words after, shorter first; affixes (～) last.
    fp = SRC / "data" / "freq.json"
    freq = json.loads(fp.read_text(encoding="utf-8")) if fp.exists() else {}
    for lv in levels:
        levels[lv].sort(key=lambda x: (x[0].startswith("～"), -freq.get(f"{x[0]}|{x[1]}", 0), len(x[1]), x[1]))
    return levels

ICON = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="96" fill="#b33a2f"/><text x="256" y="350" font-size="300" text-anchor="middle" fill="#fff" font-family="Hiragino Sans,Noto Sans JP,sans-serif">道</text></svg>\n"""

def write_pwa(version):
    """Installable-app files next to n5-dojo.html. Used only when the folder is served over http(s)."""
    manifest = {"name": "N5 Dojo", "short_name": "N5 Dojo", "description": "Offline JLPT trainer: kana, vocab, kanji, grammar, drills and mocks.",
                "start_url": "n5-dojo.html#today", "scope": "./", "display": "standalone", "background_color": "#f6f5f1", "theme_color": "#b33a2f",
                "icons": [{"src": "n5-dojo-icon.svg", "sizes": "any", "type": "image/svg+xml", "purpose": "any maskable"}]}
    (JP / "manifest.webmanifest").write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    (JP / "n5-dojo-icon.svg").write_text(ICON, encoding="utf-8")
    sw = (SRC / "sw.js").read_text(encoding="utf-8").replace("__VERSION__", version)
    (JP / "sw.js").write_text(sw, encoding="utf-8")

APP_FILES = ["writer.js", "app.js", "immerse.js", "audio.js", "talk.js", "boot.js"]  # boot.js last: it renders the first view

def main():
    vocab = load_vocab()
    dumps = lambda o: json.dumps(o, ensure_ascii=False, separators=(",", ":"))
    data = "const VOCAB = " + dumps(vocab) + ";\n"
    data += "const KANJI_UP = " + (SRC / "data" / "kanji_levels.json").read_text(encoding="utf-8") + ";\n"
    data += "const STROKES = " + (SRC / "data" / "strokes.json").read_text(encoding="utf-8") + ";\n"
    for const, name in [("EXAMPLES", "examples.json"), ("SENTENCES", "sentences.json"), ("PARTS", "parts.json"), ("PITCH", "pitch.json")]:
        data += f"const {const} = " + (SRC / "data" / name).read_text(encoding="utf-8") + ";\n"
    for name in ["core.js", "data_kana.js", "data_kanji.js", "data_grammar.js", "data_grammar_up.js", "data_words.js",
                 "data_reading.js", "data_reading2.js", "data_order.js", "data_phrases.js", "data_mnemonics.js", "data_guide.js", "data_n4notes.js", "curriculum.js"]:
        data += (SRC / name).read_text(encoding="utf-8") + "\n"
    html = (SRC / "template.html").read_text(encoding="utf-8")
    for tag, content in [("/*CSS*/", (SRC / "style.css").read_text(encoding="utf-8")),
                         ("/*DATA*/", data), ("/*APP*/", "\n".join((SRC / f).read_text(encoding="utf-8") for f in APP_FILES))]:
        assert "</script" not in content.lower() or tag == "/*CSS*/", tag
        html = html.replace(tag, content, 1)
    OUT.write_text(html, encoding="utf-8")
    write_pwa(hashlib.sha1(html.encode("utf-8")).hexdigest()[:10])
    counts = ", ".join(f"N{l}:{len(v)}" for l, v in vocab.items())
    print(f"wrote {OUT.relative_to(JP.parent)} ({OUT.stat().st_size//1024} KB; vocab {counts})")

if __name__ == "__main__":
    main()
