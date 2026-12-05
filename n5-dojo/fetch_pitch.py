#!/usr/bin/env python3
"""One-off: download pitch-accent data and keep only the words in jlpt_vocab.csv.
Run only to refresh the data (needs internet); build.py works offline from the output.

Source (see src/data/ATTRIBUTION.md): Kanjium accents.txt by mifunetoshiro (CC BY-SA 4.0),
itself compiled from public pitch-accent sources. Output: src/data/pitch.json = {"word|reading": "0" or "2,0", ...}
"""
import csv, json, pathlib, urllib.request

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE / "src" / "data" / "pitch.json"
URL = "https://raw.githubusercontent.com/mifunetoshiro/kanjium/master/data/source_files/raw/accents.txt"

def kata2hira(s):
    return "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヶ" else c for c in s)

def main():
    with urllib.request.urlopen(URL, timeout=60) as r:
        raw = r.read().decode("utf-8")
    acc = {}
    for line in raw.splitlines():
        p = line.split("\t")
        if len(p) < 3:
            continue
        w, rd, a = p[0], kata2hira(p[1] or p[0]), p[2]
        a = ",".join(x for x in a.replace("(", "").replace(")", "").split(",") if x.strip().isdigit())
        if a:
            acc.setdefault((w, rd), a)
            acc.setdefault((rd, rd), a) if w == rd else None
    out = {}
    with open(HERE.parent / "jlpt_vocab.csv", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            w, k = r["Original"].strip(), r["Furigana"].strip()
            hk = kata2hira(k)
            a = acc.get((w, hk)) or acc.get((w, k)) or (acc.get((hk, hk)) if w == k else None)
            if a:
                out[f"{w}|{k}"] = a
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"wrote {OUT.name}: {len(out)} words with pitch accent")

if __name__ == "__main__":
    main()
