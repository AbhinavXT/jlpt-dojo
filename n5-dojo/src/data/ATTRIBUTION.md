---
date: 2026-11-24
type: reference
topic: japanese
tags: [reference, japanese]
---

# Data attribution

- `kanji_levels.json`: derived from [davidluzgouveia/kanji-data](https://github.com/davidluzgouveia/kanji-data), which is built from **KANJIDIC** (© Electronic Dictionary Research and Development Group, used under the EDRDG licence, CC BY-SA 4.0). JLPT levels come from Jonathan Waller's lists (tanos.co.uk). Fields kept: level, meanings, on/kun readings, stroke count, frequency.
- `strokes.json`: stroke paths extracted from **KanjiVG** © Ulrich Apel, licensed under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). This derived file is shared under the same licence.
- `../../jlpt_vocab.csv` (vocabulary) was already in the vault before this app was built.
- `examples.json`, `sentences.json`, `freq.json`: derived from **Tatoeba** sentences (Tatoeba.org contributors, CC BY 2.0 FR; some CC0), via the everyday-ranked packs in [TheSunphis/Tatoeba-Rework](https://github.com/TheSunphis/Tatoeba-Rework). Rebuilt with `python3 n5-dojo/fetch_sentences.py`.
- `parts.json`: kanji component structure from KanjiVG (CC BY-SA 3.0).
- `pitch.json`: pitch accents from **Kanjium** by mifunetoshiro ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)), filtered to the JLPT word list. Rebuilt with `python3 n5-dojo/fetch_pitch.py`. This derived file is shared under the same licence.
- FSRS-6 default weights come from open-spaced-repetition/py-fsrs (MIT).
- Watch dictionary (built by `n5-dojo/dict_build.py` into `dist/dict/`, shipped only in the Android app):
  - `jmdict.json`: trimmed from **JMdict** (© Electronic Dictionary Research and Development Group, [EDRDG licence](https://www.edrdg.org/edrdg/licence.html), CC BY-SA 4.0) via [scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified). The trimmed file is shared under the same licence.
  - `kuromoji.js` and `dict/*.dat.gz`: [kuromoji.js](https://github.com/takuyaa/kuromoji.js) 0.1.2 (Apache-2.0), including the **IPADIC** dictionary (© Nara Institute of Science and Technology, IPADIC licence, redistribution permitted with notice).

Regenerate with `python3 n5-dojo/fetch_data.py`.
