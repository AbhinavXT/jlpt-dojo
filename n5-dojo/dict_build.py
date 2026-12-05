#!/usr/bin/env python3
"""Build the Watch-tab dictionary for the Android app into dist/dict/ (gitignored):
  kuromoji.js + dict/*.dat.gz  word splitter (kuromoji 0.1.2, IPADIC), copied as-is
  jmdict.json                  JMdict English, trimmed: [[kanji], [kana], common, [[pos], [misc], "gloss; gloss"], ...]
Downloads are cached in .cache/dict/. The Android build copies dist/dict/ into its assets.
Usage: python3 n5-dojo/dict_build.py"""
import io, json, pathlib, shutil, tarfile, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE, OUT = ROOT / ".cache" / "dict", ROOT / "dist" / "dict"
KUROMOJI = "https://registry.npmjs.org/kuromoji/-/kuromoji-0.1.2.tgz"
JMDICT = "https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261201004531/jmdict-eng-3.6.2%2B20261201004531.json.tgz"
MAX_SENSES, MAX_GLOSS = 6, 4


def fetch(url):
    f = CACHE / url.rsplit("/", 1)[1].replace("%2B", "+")
    if not f.exists():
        print("downloading", f.name)
        CACHE.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(url) as r:
            f.write_bytes(r.read())
    return tarfile.open(f)


def trim(w):
    kanji = [k["text"] for k in w["kanji"] if "sK" not in k["tags"]]
    kana = [k["text"] for k in w["kana"] if "sk" not in k["tags"]]
    senses = [[s["partOfSpeech"], s["misc"], "; ".join(g["text"] for g in s["gloss"][:MAX_GLOSS])] for s in w["sense"][:MAX_SENSES]]
    common = any(k["common"] for k in w["kanji"] + w["kana"])
    return [kanji, kana, int(common), *senses]


def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    (OUT / "dict").mkdir(parents=True)
    with fetch(KUROMOJI) as t:
        for m in t.getmembers():
            name = m.name.removeprefix("package/")
            if name == "build/kuromoji.js" or (name.startswith("dict/") and name.endswith(".dat.gz")):
                (OUT / name.removeprefix("build/")).write_bytes(t.extractfile(m).read())
    with fetch(JMDICT) as t:
        src = json.load(io.TextIOWrapper(t.extractfile(next(m for m in t.getmembers() if m.name.endswith(".json"))), encoding="utf-8"))
    words = sorted((trim(w) for w in src["words"]), key=lambda e: -e[2])  # common entries first, so lookups list them first
    used = {c for e in words for s in e[3:] for c in s[0] + s[1]}
    tags = {k: v for k, v in src["tags"].items() if k in used}
    (OUT / "jmdict.json").write_text(json.dumps({"tags": tags, "words": words}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    assert len(words) > 150000 and (OUT / "dict" / "base.dat.gz").exists() and (OUT / "kuromoji.js").exists()
    size = sum(f.stat().st_size for f in OUT.rglob("*") if f.is_file()) // 2**20
    print(f"wrote {OUT.relative_to(ROOT)} ({len(words)} JMdict entries, {size} MB)")


if __name__ == "__main__":
    main()
