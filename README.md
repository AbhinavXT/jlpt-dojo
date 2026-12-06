# JLPT Dojo: N5 → N1 course

A self-contained, offline Japanese course: study materials, a 31-week N5 plan, level plans up to N1, and **N5 Dojo**, a single-file trainer app.

**Start here:** open [`n5-dojo.html`](n5-dojo.html) in any browser (desktop or Android). No install and no internet needed. Then read [`n5-dojo/PLAN.md`](n5-dojo/PLAN.md).

## What's inside

| Path | What |
|---|---|
| `n5-dojo.html` | The app (built file, ~2.3 MB): Watch/Music and a Reader that colour every word by whether you know it and tell you how much of a show, song or text you understand, hands-free audio reviews, a pitch accent drill that draws your voice's pitch, an optional AI conversation partner, FSRS spaced repetition, pitch accent and verb forms on word cards, a speaking drill and shadowing, your own cards and saved anime/song lines, weak-spot drills, weekly summary, kana/vocab/kanji/grammar for N5–N1, **handwriting cards graded stroke by stroke**, 11 drills that unlock as you learn (listening ladder, kana sprint, survival phrases…), 20 Guide lessons, real example sentences with furigana, mocks per level, roadmap |
| `n5-dojo/PLAN.md` | Study plan: daily routine, N5 31-week plan, N4–N1 roadmap, methods, sources |
| `n5-dojo/src/` | App source: `app.js`, `core.js` (FSRS, romaji→kana, conjugation, numbers), data files, styles |
| `n5-dojo/tests/` | `unit.test.js` (engine + data integrity), `e2e.js` (Playwright walkthrough) |
| `jlpt_vocab.csv` | JLPT vocabulary N5–N1 (8,130 rows) |
| `grammar_guide.pdf` | Tae Kim's Guide to Japanese Grammar (main grammar text) |
| `Beginning Japanese for Professionals_ Book 1.pdf` | Optional textbook, used for dialogs (local only, see below) |
| `kanjibookjlptn5.pdf` | The first 103 kanji (N5) (local only, see below) |
| `Learn Hiragana_ Tofugu's Ultimate Guide.pdf`, `Hiragana-and-Katakana-booklet.pdf`, `printable-hiragana-chart.pdf`, `Practice_sheet_Hiragana.pdf` | Kana learning and practice (local only, see below) |
| `jap/` | Kana starter pack: flash cards, writing sheets, self-quiz, 600 names in katakana (local only, see below) |
| `N5V/G/R/L.pdf`, `N5Q1–4.mp3`, `N5Sample.mp3`, `N5answer.pdf`, `N5-mondai.pdf` | Official JLPT N5 sample test and audio (local only, see below) |
| `The Complete Japanese Learning Roadmap…md` | Background research on methods and resources |

The app links to these files by relative path, so **keep the folder layout as it is**.

## Requirements

| Use | Needs |
|---|---|
| Studying | Any modern browser. For audio, a Japanese text-to-speech voice (Android: Google TTS Japanese; Windows: add a Japanese speech voice) |
| Rebuilding the app | Python 3.9+ (standard library only) |
| Running tests | Node 18+; Playwright for the end-to-end test (`npm install && npx playwright install chromium`) |
| Refreshing kanji/stroke data | Internet + Python (`npm run fetch-data`) |
| Refreshing example sentences | Internet + Python (`python3 n5-dojo/fetch_sentences.py`) |

```bash
npm run build    # python3 n5-dojo/build.py  → regenerates n5-dojo.html
npm test         # unit + data-integrity tests
npm run e2e      # full browser walkthrough (needs Playwright)
npm run check    # all of the above
```

CI (`.github/workflows/ci.yml`) rebuilds the app, fails if the committed `n5-dojo.html` is stale, and runs both test suites.

## Learning from real Japanese
- **Watch / Music:** a video or song plus its subtitle or lyric file. Every word is coloured known (green), learning (yellow) or new (orange underline). The coverage panel says how much of the episode you already know and lists its new words, most frequent first, to learn or mark as known/ignored. Lines with exactly one new word are marked *1 new*. Also: loop a line, *Hear first* (lines stay blurred until you tap), dictation on any line, and starring a line saves its **real audio** with the card (Chrome/Android; kept in the browser, not in exports). Before you load anything, Watch lists where to find Japanese subtitle files (Jimaku, Kitsunekko, YouTube captions via yt-dlp) and beginner-friendly videos.
- **Reader (More → Reader):** paste any text (NHK News Web Easy, a graded reader) or open the built-in passages. Same colours and coverage, tap a word for its meaning, hear each sentence or the whole text, save sentences as cards. *Easier* shows furigana on everything and the translation, *Normal* only over kanji you haven't learned, *Harder* nothing.
- **Hands-free review:** your due words as an audio course for walking or commuting: prompt, a pause to answer out loud, the answer twice, an example sentence. Mark ✓/✗ (or let the mic check you) to grade due cards. Keeps the screen on; headphone buttons pause and skip.
- **Pitch accent drill (Drills):** say a word with が after it and see your voice's pitch drawn over its high/low pattern; each rise and fall is checked. Runs on the device.
- **Conversation partner (optional, online):** role-plays (café, station, self-introduction, free talk…) at your level, using the words you know, with a correction and a hint for every message. Needs your own Anthropic API key, which stays in that browser (never in exports or sync); usage is billed to your account.
- **Books with audio (Reader):** a graded reader's page images plus its narration, such as the free books and MP3s on [Tadoku](https://tadoku.org/japanese/free-books-en/). Tap along once to mark the page turns; then the audio turns the pages, *Pause after each page* gives you time to read, and any page can be replayed. Add the text and every word gets its colour and meaning. Files stay in the browser (not in exports).
- **Share to the Dojo:** share a text selection from any app (browser, NHK Easy, lyrics) to the installed app or the Android app and it opens in the Reader. Sharing a link explains how to bring its text in.
- **Time and streak:** time in Watch, Music, Reader, hands-free and conversation counts toward a daily listening/reading goal and the streak; Stats shows hours against the level's estimate. A streak freeze, earned every 7 days in a row (up to 2), covers a missed day.
- **Typed grammar:** grammar cards you know well (7+ days) ask you to type the missing part instead of picking it.

## Exam prep
- **Exam forecast (Stats, and Today twice a week):** a rough JLPT score for your exam date from what you know now, what you'll add at your current pace, and your recent mocks, with the real pass rules (total and every section minimum) and the three things that would raise it most.
- **JLPT listening (Drills → JLPT listening, or Test):** the four N5 listening question types (課題理解, ポイント理解, 発話表現, 即時応答) with conversations in two voices. Practise one type with replays and transcripts, or take the 24-question mock: each clip plays once, 12 seconds to answer, scored out of 60.

## Your own cards
- **Import:** More → My cards → *Import from Anki or a spreadsheet* reads CSV/TSV and Anki's *Notes in Plain Text* export (furigana like 日本[にほん] is understood). Pick the columns, and new cards are spread over days. Words already in the course become those cards.
- **Export:** a tab-separated file Anki can import.

## Progress and sync
Progress is stored in each browser. Two ways to keep devices in step:
- **One-tap sync:** Settings → Sync connects a secret GitHub Gist (needs a token with only gist access; the token stays in that browser). Turn on "sync when the app opens and after each session".
- **Manual:** Settings → Export saves a JSON file into `n5-dojo/progress/`; commit it and **Import** on the other device.

Both merge, so the newer review of each card wins, and your own cards come along.

## Install as an app, reminders
- Browsers can't install a page opened as a file. Serve the folder over HTTPS (or `npm run serve` for `localhost:8080`) and choose **Install app**: `manifest.webmanifest` and `sw.js` (generated by the build) make it open full-screen and work offline.
- Settings → Daily reminder downloads a repeating calendar event (`.ics`) with an alert, which works on any phone even when the app is closed.

## Licences and copyright
- App code and the content written for it (grammar notes, reading passages, drills, plans): personal project.
- Example and reading sentences: Tatoeba.org contributors, CC BY 2.0 FR.
- `n5-dojo/src/data/strokes.json`: from KanjiVG © Ulrich Apel, CC BY-SA 3.0. `kanji_levels.json`: from KANJIDIC (EDRDG licence, CC BY-SA 4.0) via davidluzgouveia/kanji-data. See `n5-dojo/src/data/ATTRIBUTION.md`.
- Tae Kim's guide is CC BY-NC-SA, so it's included.
- **Local-only files:** the PDFs and MP3s from other publishers (Tofugu, the JLPT sample tests by the Japan Foundation / JEES, the kanji book, the kana booklet, chart, practice sheet and `jap/` starter pack, and *Beginning Japanese for Professionals*) are copyrighted by their owners, so they are **not in this public repository** (they're listed in `.gitignore`). Get them from their publishers (the JLPT samples are free at jlpt.jp) and put them in this folder with the names in the table above; the app links to them by those names. Without them, those links simply won't open.
