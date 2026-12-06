// Story lessons (written for this app). Skit lines: [castId, Japanese with [漢字|かんじ] furigana, English]
// check = [question, right answer, wrong1, wrong2]; the right answer is first, the app shuffles.
const CAST = {
  mia: { name: "ミア", en: "Mia", about: "An exchange student from abroad who has just arrived in Japan for a year. Curious, cheerful, always asking questions.", voice: { pitch: 1.25 } },
  sakura: { name: "さくら", en: "Sakura", about: "Mia's host mother. Warm and patient, she loves cooking and speaks slowly and clearly.", voice: { pitch: 1.05 } },
  ren: { name: "れん", en: "Ren", about: "Mia's classmate. Friendly, a little shy, and the first friend she makes at school.", voice: { pitch: 0.85 } },
  tanaka: { name: "たなかさん", en: "Mr. Tanaka", about: "The owner of the small shop and cafe near Mia's new home. Cheerful and chatty with every customer.", voice: { pitch: 0.8, rate: 0.95 } }
};
const STORY = [
{ id: "s01", lv: 5, t: "1 · はじめまして", en: "Nice to meet you", goal: "Introduce yourself when you meet someone",
  skit: [
    ["sakura", "ミアさんですか。", "Are you Mia?"],
    ["mia", "はい、ミアです。はじめまして。", "Yes, I'm Mia. Nice to meet you."],
    ["sakura", "はじめまして。さくらです。[日本|にほん]へ ようこそ。", "Nice to meet you. I'm Sakura. Welcome to Japan."],
    ["mia", "[今日|きょう]から おせわに なります。どうぞ よろしく おねがいします。", "I'll be in your care from today. Please treat me well."],
    ["sakura", "こちらこそ、よろしく おねがいします。", "Likewise, please treat me well too."]
  ],
  key: ["はじめまして。ミアです。どうぞ よろしく おねがいします。", "Nice to meet you. I'm Mia. Please treat me well.", "Say it the first time you meet anyone. はじめまして opens the conversation, then your name, then よろしく おねがいします to close it."],
  grammar: `<p>The basic sentence is <b>A は B です</b>: "A is B". For your name, drop は when it is obvious: <span class="jp">ミアです。</span></p>
<p class="jp big-ex">[私|わたし]は ミアです。 / ミアです。</p>
<p>Add <b>か</b> at the end to make a question: <span class="jp">ミアさんですか。</span> "Are you Mia?" Answer with <span class="jp">はい</span> (yes) or <span class="jp">いいえ</span> (no).</p>
<p>Use <b>さん</b> after other people's names, never after your own: <span class="jp">さくらさん</span> yes, <span class="jp">ミアさんです</span> (about yourself) no.</p>`,
  sound: `<p>です ends with a nearly silent u: it sounds like "des". The same happens in ます ("mas"). Also keep the long vowel in <span class="jp">おねがい</span>: "o-ne-ga-ii", hold the い for two beats.</p>`,
  culture: `<p>Japanese people often bow slightly when they introduce themselves instead of shaking hands. よろしく おねがいします has no exact English translation: it means roughly "I hope for a good relationship with you".</p>`,
  words: [["はじめまして", "nice to meet you"], ["[私|わたし]", "I, me"], ["[今日|きょう]", "today"], ["[日本|にほん]", "Japan"], ["よろしく おねがいします", "please treat me well"], ["ようこそ", "welcome"]],
  check: [
    ["What does Mia say to Sakura when they first meet?", "はじめまして。", "さようなら。", "いただきます。"],
    ["How do you ask 'Are you Mia?'", "ミアさんですか。", "ミアさんです。", "ミアさんも。"],
    ["Which is correct about your own name?", "ミアです。", "ミアさんです。", "ミアさんですか。"]
  ] },
{ id: "s02", lv: 5, t: "2 · ～から きました", en: "I came from ...", goal: "Say where you are from and what you are",
  skit: [
    ["ren", "はじめまして。れんです。", "Nice to meet you. I'm Ren."],
    ["mia", "はじめまして。ミアです。アメリカから きました。", "Nice to meet you. I'm Mia. I came from America."],
    ["ren", "[学生|がくせい]ですか。", "Are you a student?"],
    ["mia", "はい、[学生|がくせい]です。れんさんも [学生|がくせい]ですか。", "Yes, I'm a student. Are you a student too?"],
    ["ren", "はい、わたしも [学生|がくせい]です。[友|とも]だちに なりましょう。", "Yes, I'm a student too. Let's be friends."],
    ["mia", "はい！ うれしいです。", "Yes! I'm happy."]
  ],
  key: ["アメリカから きました。", "I came from America.", "Use 〔place〕から きました to say your country or town. It answers 'Where are you from?' naturally."],
  grammar: `<p><b>から</b> marks the starting point, and <b>きました</b> is the past of きます (come): "came from".</p>
<p class="jp big-ex">アメリカから きました。<br>[学校|がっこう]から [来|き]ました。</p>
<p><b>も</b> means "too" and replaces は: <span class="jp">れんさんも [学生|がくせい]ですか。</span> "Is Ren a student too?"</p>
<p>The answer to a yes/no question is はい or いいえ, then the sentence: <span class="jp">はい、[学生|がくせい]です。</span></p>`,
  sound: `<p>Say <span class="jp">アメリカ</span> with an even rhythm, each of the four kana one beat. Japanese has no strong stress: do not hit the "me" hard like English "a-MER-i-ca".</p>`,
  culture: `<p>In class, the first thing students share is their name and where they are from. Offering a friendly <span class="jp">[友|とも]だちに なりましょう</span> ("let's be friends") is quite direct, but it is common among younger people.</p>`,
  words: [["[学生|がくせい]", "student"], ["[学校|がっこう]", "school"], ["[友|とも]だち", "friend"], ["から", "from"], ["きました", "came"], ["うれしい", "happy, glad"]],
  check: [
    ["Where did Mia come from?", "America", "Japan", "School"],
    ["What does ～も mean in れんさんも [学生|がくせい]ですか?", "too, also", "only", "from"],
    ["What does アメリカから きました mean?", "I came from America.", "I will go to America.", "I like America."]
  ] },
{ id: "s03", lv: 5, t: "3 · ～は どこですか", en: "Where is ...?", goal: "Ask where a place is and understand the answer",
  skit: [
    ["mia", "すみません。[駅|えき]は どこですか。", "Excuse me. Where is the station?"],
    ["tanaka", "[駅|えき]ですか。あそこです。", "The station? It's over there."],
    ["tanaka", "あの [赤|あか]い [店|みせ]の [前|まえ]です。", "It's in front of that red shop."],
    ["mia", "[遠|とお]いですか。", "Is it far?"],
    ["tanaka", "いいえ、[近|ちか]いですよ。", "No, it's near."],
    ["mia", "ありがとうございます。", "Thank you."]
  ],
  key: ["すみません。[駅|えき]は どこですか。", "Excuse me. Where is the station?", "Start with すみません to get attention, then place は どこですか. You can swap in トイレ, [銀行|ぎんこう], コンビニ..."],
  grammar: `<p><b>〔place〕は どこですか</b> asks "where is ...?". The answer uses the pointing words:</p>
<table class="vt"><tr><th>near me</th><th>near you</th><th>far from both</th></tr><tr><td class="jp">ここ</td><td class="jp">そこ</td><td class="jp">あそこ</td></tr></table>
<p class="jp big-ex">トイレは あそこです。</p>
<p>Use <b>の</b> to link nouns: <span class="jp">[店|みせ]の [前|まえ]</span> "the front of the shop". Add [前|まえ] (front), [後|うし]ろ (behind) or [隣|となり] (next to) after the noun.</p>
<p>Ending a sentence with <b>よ</b> ("it's near, you know") adds friendly emphasis.</p>`,
  sound: `<p>A question ends with a slight rise: <span class="jp">どこですか↗</span>. The か itself carries the question, so the rise is gentle. A statement like <span class="jp">あそこです↘</span> falls.</p>`,
  culture: `<p>Japanese addresses rarely use street names, so people give directions with landmarks, like "in front of the red shop". Shop owners are usually happy to help, and some will walk you partway.</p>`,
  words: [["[駅|えき]", "station"], ["[店|みせ]", "shop"], ["[前|まえ]", "front, before"], ["[近|ちか]い", "near"], ["[遠|とお]い", "far"], ["どこ", "where"], ["すみません", "excuse me"]],
  check: [
    ["Where is the station, according to Mr. Tanaka?", "In front of the red shop", "Behind the red shop", "Next to the school"],
    ["What does どこですか ask?", "Where is it?", "How much is it?", "What time is it?"],
    ["Is the station far?", "No, it is near", "Yes, it is far", "Nobody knows"]
  ] },
{ id: "s04", lv: 5, t: "4 · いくらですか", en: "How much is it?", goal: "Ask a price, count items, and pay",
  skit: [
    ["mia", "すみません。この ノートは いくらですか。", "Excuse me. How much is this notebook?"],
    ["tanaka", "[百五十円|ひゃくごじゅうえん]です。", "It's 150 yen."],
    ["mia", "じゃあ、これを ふたつ ください。", "Then please give me two of these."],
    ["tanaka", "はい。ふたつで [三百円|さんびゃくえん]です。", "Sure. Two is 300 yen."],
    ["mia", "[千円|せんえん]で おねがいします。", "Here is 1,000 yen."],
    ["tanaka", "[七百円|ななひゃくえん]の おつりです。ありがとうございます。", "Your change is 700 yen. Thank you."]
  ],
  key: ["これは いくらですか。", "How much is this?", "Point at an item and ask. Add これを ください when you decide to buy."],
  grammar: `<p><b>いくらですか</b> asks the price. The answer is a number plus <b>[円|えん]</b> (yen). Use <b>この/その/あの + noun</b> to point at a thing: <span class="jp">この ノートは いくらですか。</span></p>
<p><b>〔thing〕を ください</b> means "please give me ...". Small counts for things use native numbers:</p>
<p class="jp big-ex">ひとつ ふたつ みっつ よっつ いつつ</p>
<p>Particle <b>で</b> after an amount means "for / in total": <span class="jp">ふたつで [三百円|さんびゃくえん]</span> "300 yen for two".</p>`,
  sound: `<p>Hundreds change sound: <span class="jp">ひゃく</span> 100, <span class="jp">にひゃく</span> 200, <span class="jp">さん<b>びゃ</b>く</span> 300, <span class="jp">よんひゃく</span> 400, <span class="jp">ろっ<b>ぴゃ</b>く</span> 600, <span class="jp">はっ<b>ぴゃ</b>く</span> 800. The small っ pauses the voice for one beat.</p>`,
  culture: `<p>Prices are fixed in Japan and haggling is not done. There is no tipping. Shops often put your money and change on a small tray, and you take the change with both hands as a polite gesture.</p>`,
  words: [["いくら", "how much"], ["[円|えん]", "yen"], ["[百|ひゃく]", "hundred"], ["[千|せん]", "thousand"], ["ノート", "notebook"], ["おつり", "change (money back)"], ["ふたつ", "two (things)"]],
  check: [
    ["How much do the two notebooks cost in total?", "300 yen", "150 yen", "700 yen"],
    ["What does これを ください mean?", "Please give me this.", "How much is this?", "Where is this?"],
    ["Mia pays 1,000 yen. How much is the change?", "700 yen", "300 yen", "850 yen"]
  ] },
{ id: "s05", lv: 5, t: "5 · いただきます", en: "Let's eat (thanks for the food)", goal: "Order food and drink and say the meal phrases",
  skit: [
    ["tanaka", "いらっしゃいませ。ごちゅうもんは？", "Welcome. What would you like to order?"],
    ["mia", "[私|わたし]は カレーを おねがいします。", "I'd like the curry, please."],
    ["sakura", "[私|わたし]は [魚|さかな]を おねがいします。", "I'd like the fish, please."],
    ["tanaka", "はい。[飲|の]みものは？", "Certainly. And to drink?"],
    ["mia", "[水|みず]を ください。", "Water, please."],
    ["tanaka", "おまたせしました。どうぞ。", "Sorry to keep you waiting. Here you are."],
    ["mia", "わあ、おいしそう！ いただきます。", "Wow, it looks delicious! Let's eat."]
  ],
  key: ["いただきます。", "Thank you for the meal (said before eating).", "Say it quietly before the first bite. Afterwards, say ごちそうさまでした."],
  grammar: `<p><b>〔food〕を おねがいします</b> is a polite way to order, a little softer than ください. The particle <b>を</b> marks what you order or eat.</p>
<p class="jp big-ex">ラーメンを おねがいします。<br>[水|みず]を ください。</p>
<p>Add <b>は</b> to compare or change topic: <span class="jp">[私|わたし]は カレー</span> ("as for me, curry"), then your friend says their own order the same way.</p>
<p><b>おいしそう</b> means "it looks tasty". Say <b>おいしい</b> after you taste it.</p>`,
  sound: `<p>The ます in <span class="jp">いただきます</span> is said "mas", with the u almost silent. The vowels stay clean: "i-ta-da-ki-mas". Keep the same rhythm for each kana.</p>`,
  culture: `<p>いただきます is said before every meal, even at home, and ごちそうさまでした after it. It thanks the cook and everyone who made the food possible. Many restaurants serve free water or tea in cups, and a hand towel (おしぼり) before the meal.</p>`,
  words: [["[水|みず]", "water"], ["[魚|さかな]", "fish"], ["[飲|の]みもの", "drink"], ["カレー", "curry"], ["おいしい", "delicious"], ["いらっしゃいませ", "welcome (said by staff)"], ["ごちそうさま", "thanks for the meal"]],
  check: [
    ["What does Mia say before she eats?", "いただきます。", "ごちそうさまでした。", "いらっしゃいませ。"],
    ["What does Mia order to drink?", "Water", "Tea", "Coffee"],
    ["What does おいしそう mean?", "It looks delicious.", "It was delicious.", "I am full."]
  ] },
{ id: "s06", lv: 5, t: "6 · [何時|なんじ]ですか", en: "What time is it?", goal: "Ask and tell the time and the school schedule",
  skit: [
    ["mia", "れんさん、いま [何時|なんじ]ですか。", "Ren, what time is it now?"],
    ["ren", "[八時|はちじ][半|はん]です。", "It's half past eight."],
    ["mia", "じゅぎょうは [何時|なんじ]からですか。", "What time do classes start?"],
    ["ren", "[九時|くじ]からです。", "They start at nine."],
    ["mia", "[学校|がっこう]は [何時|なんじ]までですか。", "What time is school until?"],
    ["ren", "[三時|さんじ]までです。[十二時|じゅうにじ]に ひるごはんですよ。", "It's until three. Lunch is at twelve."]
  ],
  key: ["いま [何時|なんじ]ですか。", "What time is it now?", "A useful everyday question. Answer with number + じ, and add はん for half past."],
  grammar: `<p>Time is number + <b>[時|じ]</b> (o'clock) and number + <b>[分|ふん/ぷん]</b> (minutes). <b>[半|はん]</b> means half past.</p>
<p class="jp big-ex">[八時|はちじ][半|はん] / [九時|くじ] / [三時|さんじ]</p>
<p><b>から</b> = from/starting at, <b>まで</b> = until. Put <b>に</b> after an exact time for an event: <span class="jp">[十二時|じゅうにじ]に ひるごはん</span> "lunch at 12".</p>
<p>You can end a short sentence with <b>です</b> after a time: <span class="jp">[九時|くじ]からです。</span></p>`,
  sound: `<p>Three hours are irregular: <span class="jp">[四時|よじ]</span> (not よんじ), <span class="jp">[七時|しちじ]</span> and <span class="jp">[九時|くじ]</span> (not きゅうじ). Learn these three first.</p>`,
  culture: `<p>Japanese schools start early, usually between 8:30 and 9, and students often clean their own classroom before they go home. Train and bus timetables are accurate to the minute, so people use the exact time often.</p>`,
  words: [["[何時|なんじ]", "what time"], ["[半|はん]", "half"], ["[時|じ]", "o'clock"], ["から", "from"], ["まで", "until"], ["じゅぎょう", "class, lesson"], ["ひるごはん", "lunch"]],
  check: [
    ["What time do classes start?", "9:00", "8:30", "3:00"],
    ["What time is lunch?", "12:00", "9:00", "3:00"],
    ["How do you say 4 o'clock?", "よじ", "よんじ", "しじ"]
  ] },
{ id: "s07", lv: 5, t: "7 · ～が [好|す]きです", en: "I like ...", goal: "Say what you like and do not like",
  skit: [
    ["sakura", "ミアさんは なにが [好|す]きですか。", "Mia, what do you like?"],
    ["mia", "[日本|にほん]の りょうりが [好|す]きです。すしが [大好|だいす]きです。", "I like Japanese food. I love sushi."],
    ["sakura", "いいですね。[納豆|なっとう]は どうですか。", "Nice. How about natto?"],
    ["mia", "うーん、ちょっと…。", "Hmm, a little... (not so much)"],
    ["sakura", "ふふ。[私|わたし]も あまり [好|す]きじゃ ありません。", "Ha ha. I don't like it very much either."],
    ["mia", "[本当|ほんとう]ですか。よかった！", "Really? That's a relief!"]
  ],
  key: ["すしが [好|す]きです。", "I like sushi.", "Use 〔thing〕が すきです for likes. Make it stronger with だいすき, or use じゃ ありません for dislikes."],
  grammar: `<p>The thing you like takes <b>が</b>, not を: <span class="jp">すしが [好|す]きです。</span> <b>[好|す]き</b> behaves like a な-adjective, so the negative is <b>[好|す]きじゃ ありません</b>.</p>
<table class="vt"><tr><th>level</th><th>phrase</th></tr><tr><td>very much</td><td class="jp">[大好|だいす]きです</td></tr><tr><td>like</td><td class="jp">[好|す]きです</td></tr><tr><td>not much</td><td class="jp">あまり [好|す]きじゃ ありません</td></tr></table>
<p>Ask with <b>なにが</b>: <span class="jp">なにが [好|す]きですか。</span> "What do you like?"</p>`,
  sound: `<p>In <span class="jp">すき</span> and <span class="jp">すし</span> the first vowel is almost silent: "ski" and "shi". A hesitating <span class="jp">うーん</span> with a long, falling sound is a natural way to say "not really" without being rude.</p>`,
  culture: `<p>Many Japanese people avoid saying "no" or "I hate it" directly. <span class="jp">ちょっと…</span> trailing off is a polite way to say "that is hard for me". Natto, sticky fermented soybeans, is loved by some and disliked by many, including Japanese people.</p>`,
  words: [["[好|す]き", "like (na-adj)"], ["[大好|だいす]き", "love, like a lot"], ["[納豆|なっとう]", "natto (fermented soybeans)"], ["すし", "sushi"], ["[本当|ほんとう]", "really, true"], ["あまり", "not very (with negative)"], ["ちょっと", "a little"]],
  check: [
    ["What does Mia love?", "Sushi", "Natto", "Curry"],
    ["How do you say 'I don't like natto very much'?", "[納豆|なっとう]は あまり [好|す]きじゃ ありません。", "[納豆|なっとう]が [好|す]きです。", "[納豆|なっとう]を [好|す]きです。"],
    ["Which particle goes with すき?", "が", "を", "に"]
  ] },
{ id: "s08", lv: 5, t: "8 · ～ても いいですか", en: "May I ...?", goal: "Ask for permission",
  skit: [
    ["mia", "すみません。[写真|しゃしん]を とっても いいですか。", "Excuse me. May I take a photo?"],
    ["tanaka", "はい、どうぞ。", "Yes, go ahead."],
    ["mia", "ここで [食|た]べても いいですか。", "May I eat here?"],
    ["tanaka", "ごめんなさい、ここは ちょっと…。あそこで [食|た]べて ください。", "Sorry, here is a bit... Please eat over there."],
    ["ren", "ミアさん、このペンを [使|つか]っても いいですか。", "Mia, may I use this pen?"],
    ["mia", "はい、いいですよ。どうぞ。", "Yes, that's fine. Go ahead."]
  ],
  key: ["[写真|しゃしん]を とっても いいですか。", "May I take a photo?", "Say it before taking a picture, using a seat, or borrowing something. It is polite and friendly."],
  grammar: `<p><b>て-form + も いいですか</b> = "is it OK if I ...?"</p>
<p class="jp big-ex">とる → とっても いいですか<br>[食|た]べる → [食|た]べても いいですか<br>[使|つか]う → [使|つか]っても いいですか</p>
<p>Answers: <span class="jp">はい、どうぞ。</span> (yes, go ahead), <span class="jp">いいですよ。</span> (fine). For "no", Japanese people soften it: <span class="jp">すみません、ちょっと…</span> or <span class="jp">すみません、だめです。</span> and then offer an alternative: <span class="jp">[食|た]べて ください。</span></p>`,
  sound: `<p>Hold the small っ in <span class="jp">とっても</span> and <span class="jp">[使|つか]っても</span>: pause for one beat before the も. Without the pause it sounds like とても ("very"), a different word.</p>`,
  culture: `<p>Photos are not allowed in many shrines, museums and small shops, so ask first. Many small shops let you eat only at a table or eating corner, so it is polite to ask before you eat inside, which is why Mr. Tanaka sends Mia to a better spot.</p>`,
  words: [["[写真|しゃしん]", "photo"], ["[食|た]べる", "to eat"], ["[使|つか]う", "to use"], ["とる", "to take (a photo)"], ["どうぞ", "please, go ahead"], ["ごめんなさい", "I'm sorry"], ["だめ", "not allowed, no good"]],
  check: [
    ["What does ～ても いいですか express?", "Asking permission", "A wish", "A command"],
    ["Where does Mr. Tanaka tell Mia to eat?", "Over there", "Here", "At home"],
    ["Which means 'Please go ahead'?", "どうぞ", "だめ", "ごめんなさい"]
  ] },
{ id: "s09", lv: 5, t: "9 · いっしょに ～ませんか", en: "Won't you ... with me?", goal: "Invite someone and accept or decline politely",
  skit: [
    ["ren", "ミアさん、[今度|こんど]の [土曜日|どようび]、ひまですか。", "Mia, are you free this Saturday?"],
    ["mia", "はい、ひまです。", "Yes, I'm free."],
    ["ren", "[一緒|いっしょ]に えいがを [見|み]ませんか。", "Won't you watch a movie with me?"],
    ["mia", "いいですね。[行|い]きましょう！", "That sounds good. Let's go!"],
    ["ren", "じゃあ、[三時|さんじ]に [駅|えき]で [会|あ]いましょう。", "Then let's meet at the station at three."],
    ["mia", "はい。たのしみです。", "Yes. I'm looking forward to it."]
  ],
  key: ["[一緒|いっしょ]に えいがを [見|み]ませんか。", "Won't you watch a movie with me?", "The negative question ～ませんか is a gentle invitation. Accept with いいですね, decline with すみません、ちょっと…"],
  grammar: `<p>Verb <b>ます-stem + ませんか</b> invites: "won't you ...?". The reply <b>ましょう</b> means "let's".</p>
<p class="jp big-ex">[見|み]ませんか。→ [見|み]ましょう。<br>[行|い]きませんか。→ [行|い]きましょう。</p>
<p>Use <b>に</b> with a time or day and <b>で</b> with the place where an action happens: <span class="jp">[三時|さんじ]に [駅|えき]で [会|あ]います。</span> "We meet at 3 at the station."</p>
<p>To decline: <span class="jp">すみません、その[日|ひ]は ちょっと…。</span> ("sorry, that day is a bit hard"), then suggest another time.</p>`,
  sound: `<p>For the invitation <span class="jp">[見|み]ませんか↗</span>, raise the pitch gently on か. The sentence <span class="jp">[見|み]ましょう↘</span> falls at the end, which sounds confident and warm.</p>`,
  culture: `<p>Japanese people often reply to an invitation with <span class="jp">ちょっと…</span> instead of "no". If you hear it, take it as a polite no, and do not ask for the reason.</p>`,
  words: [["[今度|こんど]", "this coming, next time"], ["[土曜日|どようび]", "Saturday"], ["ひま", "free (time)"], ["[一緒|いっしょ]に", "together"], ["えいが", "movie"], ["[会|あ]う", "to meet"], ["たのしみ", "looking forward to it"]],
  check: [
    ["What is Ren inviting Mia to do?", "Watch a movie", "Have lunch", "Study"],
    ["What does ～ましょう mean?", "Let's ...", "Don't ...", "Did you ...?"],
    ["Where will they meet?", "At the station at three", "At school at nine", "At the cafe at noon"]
  ] },
{ id: "s10", lv: 5, t: "10 · たのしかったです", en: "It was fun", goal: "Talk about a trip in the past tense",
  skit: [
    ["sakura", "ミアさん、[昨日|きのう]は どうでしたか。", "Mia, how was yesterday?"],
    ["mia", "[京都|きょうと]へ [行|い]きました。とても たのしかったです。", "I went to Kyoto. It was very fun."],
    ["sakura", "[何|なに]を しましたか。", "What did you do?"],
    ["mia", "おてらを [見|み]ました。そして、おいしい ケーキを [食|た]べました。", "I saw a temple. And I ate a delicious cake."],
    ["sakura", "[天気|てんき]は よかったですか。", "Was the weather good?"],
    ["mia", "いいえ、[雨|あめ]でした。でも、たのしかったです。", "No, it was rainy. But it was fun."]
  ],
  key: ["とても たのしかったです。", "It was very fun.", "Add this after any trip or event to say how it was."],
  grammar: `<p>Past tense in polite Japanese:</p>
<table class="vt"><tr><th></th><th>present</th><th>past</th></tr><tr><td>verb</td><td class="jp">[食|た]べます</td><td class="jp">[食|た]べました / [食|た]べませんでした</td></tr><tr><td>noun</td><td class="jp">[雨|あめ]です</td><td class="jp">[雨|あめ]でした</td></tr><tr><td>い-adj</td><td class="jp">たのしいです</td><td class="jp">たのしかったです</td></tr></table>
<p>い-adjective: drop い and add かったです (<span class="jp">たのしい → たのしかったです</span>). <b>いい</b> is irregular: <span class="jp">よかったです</span>.</p>
<p>Use <b>へ</b> (said "e") for the place you go to: <span class="jp">[京都|きょうと]へ [行|い]きました。</span> Connect events with <b>そして</b> (and then) and <b>でも</b> (but).</p>`,
  sound: `<p>In <span class="jp">たのしかった</span> the small っ before た makes a short stop: "ta-no-shi-kat-ta". Also, the final しました/でした end with a nearly silent u: "deshta".</p>`,
  culture: `<p>Kyoto was the capital of Japan for over a thousand years and has thousands of temples and shrines. Rain is common in June, called つゆ, the rainy season, but many visitors say temples look especially beautiful in the rain.</p>`,
  words: [["[昨日|きのう]", "yesterday"], ["[京都|きょうと]", "Kyoto"], ["[天気|てんき]", "weather"], ["[雨|あめ]", "rain"], ["たのしい", "fun, enjoyable"], ["でも", "but"], ["そして", "and then, also"]],
  check: [
    ["How was Mia's trip?", "Very fun", "Boring", "Tiring"],
    ["What was the weather like?", "Rainy", "Sunny", "Snowy"],
    ["What is the past of たのしいです?", "たのしかったです", "たのしいでした", "たのしくました"]
  ] },
{ id: "s11", lv: 5, t: "11 · [頭|あたま]が いたいです", en: "I have a headache", goal: "Say what hurts and ask to rest",
  skit: [
    ["sakura", "ミアさん、[顔|かお]が [赤|あか]いですよ。だいじょうぶですか。", "Mia, your face is red. Are you all right?"],
    ["mia", "[頭|あたま]が いたいです。それに、[熱|ねつ]が あります。", "My head hurts. Also, I have a fever."],
    ["sakura", "[大変|たいへん]！ [今日|きょう]は [学校|がっこう]を [休|やす]んで ください。", "Oh no! Please rest from school today."],
    ["sakura", "くすりを [飲|の]みましょう。", "Let's take some medicine."],
    ["mia", "すみません。[学校|がっこう]に [電話|でんわ]して いただけませんか。", "I'm sorry. Could you please call the school for me?"],
    ["sakura", "だいじょうぶです。ゆっくり [休|やす]んで ください。", "It's fine. Please rest well."]
  ],
  key: ["[頭|あたま]が いたいです。", "I have a headache. (My head hurts.)", "Replace 頭 with おなか, のど, [歯|は]... to say what hurts."],
  grammar: `<p><b>〔body part〕が いたいです</b> says what hurts: <span class="jp">おなかが いたいです。</span> (stomach) <span class="jp">のどが いたいです。</span> (throat)</p>
<p><b>て-form + ください</b> asks politely for an action: <span class="jp">[休|やす]んで ください。</span> "Please rest." <span class="jp">[水|みず]を [飲|の]んで ください。</span></p>
<p><b>が あります</b> says something exists or you have it: <span class="jp">[熱|ねつ]が あります。</span> "I have a fever."</p>`,
  sound: `<p>Tone changes the meaning of だいじょうぶ. <span class="jp">だいじょうぶ↗</span> asks "are you OK?", and <span class="jp">だいじょうぶ↘</span> answers "I'm OK" or "it's fine".</p>`,
  culture: `<p>If you are sick, Japanese people call the school or work before the morning starts, then rest at home. Wearing a face mask when you have a cold is common, to avoid spreading it. In an emergency call <b>119</b> for an ambulance.</p>`,
  words: [["[頭|あたま]", "head"], ["[顔|かお]", "face"], ["[熱|ねつ]", "fever"], ["くすり", "medicine"], ["[休|やす]む", "to rest, to be absent"], ["[電話|でんわ]", "telephone, phone call"], ["だいじょうぶ", "all right, OK"]],
  check: [
    ["What hurts for Mia?", "Her head", "Her stomach", "Her throat"],
    ["What does Sakura ask Mia to do?", "Rest from school", "Go to school", "Cook dinner"],
    ["Which means 'I have a fever'?", "[熱|ねつ]が あります。", "[熱|ねつ]を [食|た]べます。", "[熱|ねつ]へ [行|い]きます。"]
  ] },
{ id: "s12", lv: 5, t: "12 · おせわに なりました", en: "Thank you for taking care of me", goal: "Say thanks and goodbye after a stay",
  skit: [
    ["mia", "さくらさん、[本当|ほんとう]に ありがとうございました。", "Sakura, thank you very much, truly."],
    ["sakura", "こちらこそ。また [来|き]て ください。", "Thank you too. Please come again."],
    ["ren", "ミアさん、また [会|あ]いましょう。", "Mia, let's meet again."],
    ["mia", "はい、ぜひ！ みなさん、おせわに なりました。", "Yes, definitely! Everyone, thank you for looking after me."],
    ["tanaka", "[気|き]を つけて ください。さようなら。", "Take care. Goodbye."],
    ["mia", "[日本|にほん]が [大好|だいす]きです。また [来|き]ます！", "I love Japan. I'll come back!"]
  ],
  key: ["おせわに なりました。", "Thank you for taking care of me (looking back on a stay).", "Said when you leave someone who helped or hosted you. Pair it with ありがとうございました."],
  grammar: `<p><b>ありがとうございます</b> is "thank you" now. <b>ありがとうございました</b> (past) thanks for something that is finished, such as a stay or a meal at the end.</p>
<p>Same idea: <span class="jp">おせわに なります</span> (I am in your care) at the start, <span class="jp">おせわに なりました</span> (I was in your care) at the end.</p>
<p><b>また + ましょう / ます</b> makes the plan to meet again: <span class="jp">また [会|あ]いましょう。</span> "Let's meet again." <span class="jp">また [来|き]ます。</span> "I'll come again."</p>
<p><b>て-form + ください</b> is also used as a warm request: <span class="jp">[気|き]を つけて ください。</span> "Please take care."</p>`,
  sound: `<p>The long vowel in <span class="jp">ありがとう</span> is "a-ri-ga-tō": hold the とう as one long ō for two beats, not two separate sounds. The ご of <span class="jp">ございました</span> stays clear: "go-za-i-ma-shi-ta".</p>`,
  culture: `<p>Close friends say <span class="jp">じゃあ、またね</span>, but <span class="jp">さようなら</span> is formal and used when you will not meet for a long time. Hosts often give small gifts (おみやげ) when you leave, and guests bow to say thanks. <span class="jp">おせわに なりました</span> is a perfect last line for your host family.</p>`,
  words: [["[本当|ほんとう]に", "really, truly"], ["また", "again"], ["[気|き]を つけて", "take care"], ["ぜひ", "by all means"], ["みなさん", "everyone"], ["さようなら", "goodbye"], ["おせわに なりました", "thank you for your care"]],
  check: [
    ["What does Mia say to thank her host family at the end of her stay?", "おせわに なりました。", "はじめまして。", "いただきます。"],
    ["What does また [会|あ]いましょう mean?", "Let's meet again.", "I met you before.", "Goodbye forever."],
    ["Which phrase thanks for something already finished?", "ありがとうございました", "ありがとうございます", "よろしくおねがいします"]
  ] }
];
