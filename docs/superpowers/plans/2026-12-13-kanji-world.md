# 漢字ワールド フェーズ1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 算数ワールドのゲームを土台に、120問の国語（漢字・ことば）学習RPG「漢字ワールド」をオフラインで動く形で作る。

**Architecture:** sansu-puzzle の index.html・sw.js・manifest・icons をコピーし、算数専用の部分（数字キー・分数・単位・3職業）を、かなタイル入力・なかま（モンスター）主人公に置きかえる。データは data/*.js を `<script>` で読み、ゲームは `window.DATA` 相当の定数を使う。ビルドなし・外部通信なし。

**Tech Stack:** HTML/CSS/素のJavaScript、Service Worker、Node（データ点検）、Playwright＋Chromium（動作テスト。インストール済みの `require('playwright')` を使う）

**Spec:** `docs/plan.md`（決まったこと）、`docs/questions_all.md`、参考：sansu-puzzle の `docs/HOW_TO_REUSE.md`・`index.html`・`tests/test.js`（`/home/user/itakada10-code/sansu-puzzle`）

## Global Constraints

- 課金・広告・ガチャ・外部リンク・ログイン・名前の入力なし（`input` 要素0個）。外部への通信0件（CDN・外部フォントなし）
- ゲームオーバーなし：ハート3、0で「ひとやすみ」で全回復。けいけんち・コインは減らない。残り時間の数字は見せない
- まちがい → 選んだ答えの `w` ヒント → `h[0]` → `h[1]` → 答えと `ex`。解説まで見た問題はバトルの最後にもう一度
- 文はひらがな中心＋分かち書き、学年より上の漢字は `{漢字|よみ}`。`【】` は強調表示し、その中にルビはつけない
- タッチの的は64px以上。10機種（縦横・タブレット）ではみ出さない
- 保存キー `kanjiWorld.v1`。localStorage は try/catch
- しんか：Lv1・5・10 の3段階（画像はかえず、名前と かざり）。合成はフェーズ2
- 画像：`MONSTERS[id].ready === true` のときだけ `assets/characters/<img>.webp` を使い、それ以外は絵文字（存在しない画像へのリクエストを出さない）
- sw.js の VERSION は index.html か data/*.js を直したら上げる
- `node tests/check_data.js` は常に 0 NG

## Review Focus

1. かなタイル入力の途中で再読み込み → 入力したかなとタイルの並びがそのまま残る（Task 3 にテスト）
2. 何も入れずに「けってい」→ やさしい注意だけで、ハートは減らない（Task 3）
3. 小さい「ゃゅょっ」を含む答え（びょういん・ぎゅうにゅう）→ 答えに必要なタイルが必ずある（全40問の かなタイル問題でテスト、Task 3）
4. 長い選択肢（6年「急がば回れ」の文の選択肢）と長い答え（ぎゅうにゅう）が iPhone SE 横向きでもはみ出さない（Task 5）
5. 前の版の保存データ・localStorage が使えない環境でも起動する（Task 2）

---

### Task 1: 土台をコピーして、国語用のデータで起動する

**Files:**
- Create: `index.html`、`sw.js`、`manifest.webmanifest`、`icons/`、`.nojekyll`、`tests/make_icons.js`（sansu-puzzle からコピー）
- Create: `data/game.js`
- Create: `tests/test.js`（sansu の tests/test.js の 共通部分＝serve・tap・cur など と「起動」の節だけ残す）

**Interfaces:**
- Produces: `data/game.js` の `const GAME = { reward, evoLv:[1,5,10], evoTitle:["みならい","ひとりだち","でんせつの"], skills, helpWait:{3:40,4:35,5:30,6:30}, formRate:{ k:{k:1,c4:0.7,c2:0.5}, c:{c4:1,c2:0.7} }, hearts:3, areas }`
  - `reward` は sansu と同じ `{1:{exp:10,coins:5},2:{exp:15,coins:8},3:{exp:25,coins:12}}`
  - `skills = { minuku:{em:"👁️",name:"見ぬく",start:"k",wait:1.5,say}, tate:{em:"🛡️",name:"まほうの たて",start:"c",wait:1,say}, shibori:{em:"🎯",name:"しぼりこみ",start:"k",wait:1,say} }`（say は sansu の warrior/mage/archer の skill.say を国語向けに：見ぬく＝「答えの さいしょの 1文字と 文字数が 見える（4択なら まちがいを 1つ けす）」）
  - `areas = {3:{name:"ことのはの 森",em:"🌳"},4:{name:"もじの 王国",em:"🏰"},5:{name:"いにしえの さばく",em:"🏜️"},6:{name:"ことだまの 空",em:"☁️"}}`
  - `data/monsters.js`：ステージのモンスターに `skill` を足す（各学年のステージ順に minuku・tate・shibori をくり返す）
- Produces: index.html は `data/kanji.js`・`data/monsters.js`・`data/questions.js`・`data/game.js` をこの順に読み、`QS`（id→問題＋grade・unit・stage）を STAGES から作る。テスト入口は `window.__kanji = { S, B, ST, busy, curQ, judge, QS, levelOf, go, setRand, addHelp, tilesOf, monHTML, evoOf }`（sansu の `__sansu` と同じ中身＋新しい関数）

- [ ] **Step 1: 起動テストを書く** — `tests/test.js` の最初の節：トップを開くと `.logo` に「漢字ワールド」、`input` 要素0個、外部リクエスト0件、pageerror 0件、`Object.keys(__kanji.QS).length === 120`
- [ ] **Step 2: 失敗を確認** — `node tests/test.js` → index.html がないので FAIL
- [ ] **Step 3: コピーと置きかえ** — sansu のファイルをコピー。タイトル・物語（「ことばの まほうで さかえていた 国から 文字が きえた。モンスターに かかった 文字の のろいを 正しい 読み・書きで とき、なかまに しよう」）・manifest の name/short_name（漢字ワールド／かんじワールド）・SAVE_KEY・`<title>`・`<meta name="robots" content="noindex, nofollow">` を置きかえる。`DATA.*` の参照を `GAME`・`STAGES`・`MONSTERS` に置きかえる。sw.js のキャッシュ一覧に data/*.js を入れ（data/onkun.json は入れない）、VERSION を `kanji-1` にする。`node tests/make_icons.js` のアイコンの字を「漢」にする
- [ ] **Step 4: テストが通る** — `node tests/test.js` → 起動の節 PASS、`node tests/check_data.js` → 0 NG
- [ ] **Step 5: Commit** — `git add -A && git commit -m "算数ワールドを土台に漢字ワールドの起動まで"`

### Task 2: なかま（モンスター）が主人公になる

**Files:**
- Modify: `index.html`（newPlayer・renderSlots・renderNewHero→renderNewPartner・renderHome・renderFriends・renderStatus・clearStage・heroHTML→monHTML、SVGの職業絵は削除）
- Test: `tests/test.js`

**Interfaces:**
- Consumes: `MONSTERS`、`GAME.skills`、`GAME.evoLv`、`GAME.evoTitle`
- Produces:
  - `newPlayer(grade, partner) → { grade, partner, exp:0, coins:0, cleared:{}, friends:{}, stats:{}, battles:{}, log:[], lastDay:null }`（色はなし）
  - `skillOf(p) → GAME.skills[MONSTERS[p.partner].skill]`（sansu の `DATA.heroes[p.hero]` の代わり。`atk`/`def` は全員 atk:11・def:9 から Lv で上がる）
  - `evoOf(lv) → 1|2|3`、`partnerName(p) → evoTitle[evo-1]（1はつけない）＋名前`
  - `monHTML(id, size, evo) → string`：`ready` なら `<img>`、ちがえば絵文字。evo 2 は `.e2`（光る わく）、evo 3 は `.e3`（オーラ＋👑）
  - `canUse(p, id) → MONSTERS[id].start ? id === p.firstPartner : !!p.friends[stageOfMonster(id)]`（さいしょに えらんだ1ぴき＋なかまに した ものだけ）。newPlayer に `firstPartner` も入れる
  - 「なかま」画面の カードを おすと しょうかいの まどに「いっしょに たたかう」ボタン → `p.partner = id; save()`

- [ ] **Step 1: テストを書く** — 枠1で 3年 → さいしょの なかまで「ミミウサ」をえらぶ → ホームに 🐰、`player.partner === "mimiusa"`、`player.hero` がない。3年の 1ステージ目をクリア（`__kanji.QS` の答えで）→「なかま」に ケロヨミ → 「いっしょに たたかう」→ `partner === "keroyomi"`、バトル画面の左に 🐸。まだ なかまに して いない ヨジザウルスには そのボタンが ない。`setRand` で けいけんちを Lv5 まで 上げると ホームの 名前が「ひとりだち ケロヨミ」、`.e2` がある。localStorage を 例外に する `addInitScript` でも トップが 開く（sansu の 同じテストを うつす）
- [ ] **Step 2: 失敗を確認** — `node tests/test.js` → なかまの節 FAIL
- [ ] **Step 3: 実装** — 上の Interfaces どおり。さいしょの なかま画面は sansu の renderNewHero の 形（カード3枚＋とくぎの説明＋「この なかまと しゅっぱつ！」）で、色えらびは 消す。しんかの まど（clearStage のあと）は「しんか！ ひとりだち ケロヨミ に なった！」。必殺技の名前はとくぎごと：見ぬく「ひっさつ！ もじぎり スラッシュ」、まほうの たて「ひっさつ！ ことだまの だいまほう」、しぼりこみ「ひっさつ！ ふでさき アロー」
- [ ] **Step 4: テストが通る** — `node tests/test.js` の なかまの節 PASS
- [ ] **Step 5: Commit** — `git commit -am "なかまのモンスターが主人公になる"`

### Task 3: かなタイル入力

**Files:**
- Modify: `index.html`（judge・startForm・setupQ・showQ の入力部分・drawDisp・key・revealOf、CSS `.tiles`）
- Test: `tests/test.js`

**Interfaces:**
- Consumes: 問題の `t:"k"`、`a`（ひらがな）、`ch`
- Produces:
  - `tilesOf(q) → string[]`：答えの かな（重なりは1つに）＋ ほかの選択肢の かな を 足して、8〜10枚にする（足りなければ「あいうえおかきくけこ」から まだ ない ものを 足す）。並びは `shuffle`。タイルは 何回でも 押せる（使っても 消えない）
  - `B.tiles`：setupQ で 1回だけ 作って 保存する（再読み込みで 並びが かわらない）。`B.input` は ひらがな文字列
  - `judge(q, input)`：`q.t === "k"` なら カタカナを ひらがなに そろえて `=== q.a`
  - `revealOf(q)`：`q.a[0] + "□".repeat(q.a.length - 1)`（例：び□□□□）
  - `startForm(p, q)`：`q.t === "k" && skillOf(p).start === "k" ? "k" : "c4"`。formRate のキーも `k`
  - 画面：入力らん（`#disp`）＋ タイル（`[data-t="<かな>"]`、4列）＋「けす」（`[data-k="del"]`）＋「けってい」（`[data-k="go"]`）。入力は 8文字まで

- [ ] **Step 1: テストを書く** — (a) STAGES の t:"k" 40問 すべてで `tilesOf(q)` に `q.a` の 全文字が あり、枚数が 8〜10、同じ かなが 2枚 ない。(b) iPhone SE 縦で g3-yomi-1：「び」「ょ」「う」「い」「ん」を タップ → けってい → 正解。(c) g3-yomi-2 で 2文字 入れて 再読み込み → `#disp` に 同じ 2文字、`B.tiles` が 同じ 並び。(d) 空で けってい → `#say` に「かなを 入れてから」、ハートは 3 の まま。(e) まちがい「びよういん」→ `w` の ヒント文が 出て ハートが 2。(f) ペンペン（しぼりこみ）で とくぎ → 2択に なり、選択肢の 1つが `Object.keys(w)[0]`。(g) フミネコ（見ぬく）で とくぎ → `#disp` に「び□□□□」
- [ ] **Step 2: 失敗を確認** — `node tests/test.js` → かなタイルの節 FAIL
- [ ] **Step 3: 実装** — Interfaces どおり。数字キー・小数点・単位（`q.u`）・分数表示（`[3/4]`）の コードは 消す。「✏️ 入力で こたえる」ボタンは「✏️ かなで こたえる」
- [ ] **Step 4: テストが通る** — かなタイルの節 PASS
- [ ] **Step 5: Commit** — `git commit -am "読み問題をかなタイルで答える"`

### Task 4: 問題文の表示と、全24ステージの通しプレイ

**Files:**
- Modify: `index.html`（`rb()` で `【…】` を `<b class="tg">…</b>`（下線＋太字）に、`showQ` の レベル表示、おうちの人メニューの 単元名、`unitRows`）
- Test: `tests/test.js`（sansu の「4学年 全24ステージを 通しで クリア」「はんてい（全120問）」「まちがい→ヒント1→ヒント2→ひとやすみ→解説→再挑戦」「コンボ・必殺技」「まほうの光」「おうちの人メニュー」「ぼうけんしゃ1は べつの データ」の節を うつして 直す）

**Interfaces:**
- Consumes: Task 2・3 の すべて

- [ ] **Step 1: テストを うつす** — sansu の 各節を `__kanji` と かなタイル（`typeAns` を `[data-t]` で 入れる 形に）に 合わせて 書きかえる。追加：読み問題の `.tg` の 中に `ruby` が ない。全24ステージ クリア後、「なかま」に 24ひき、★が つく
- [ ] **Step 2: 失敗を確認** — `node tests/test.js` → 直して いない 節が FAIL
- [ ] **Step 3: 実装** — 通るまで index.html を 直す（算数の 文言「数字を 入れて」などは すべて 国語の 言い方に）
- [ ] **Step 4: テストが通る** — `timeout 580 node tests/test.js > /tmp/claude-0/s/512536130593/scratchpad/test.log; grep -E "✘|件" …` で ✘ 0
- [ ] **Step 5: Commit** — `git commit -am "全24ステージの通しプレイとヒントの流れ"`

### Task 5: 画面サイズ・オフライン・スクリーンショット

**Files:**
- Modify: `index.html`（layoutBattle / fitBattle、`.tiles` と `.choices.long` の land/short/tab 用 CSS）
- Test: `tests/test.js`（sansu の「いろいろな 画面サイズ」「オフライン」節）
- Create: `tests/shots/`（.gitignore に 入れる）、`docs/screenshots.png`（1枚に まとめた もの）

- [ ] **Step 1: テストを うつす** — 10機種（sansu と 同じ 一覧）で、いちばん 長い 問題文・いちばん 長い 選択肢（g6-kotowaza-5）・いちばん 長い 答え（ぎゅうにゅう、6文字の タイル入力）を 出し、はみ出し なし・ボタンと タイルが 64px 以上。オフラインで 開ける
- [ ] **Step 2: 失敗を確認** — FAIL した 機種を 記録
- [ ] **Step 3: 実装** — タイルの 列数を 横向き short では 5列、タブレットでは 大きく。fitBattle で 文字を 15px まで 小さく
- [ ] **Step 4: テストが通る** — `node tests/test.js` ✘ 0、`node tests/check_data.js` 0 NG。tests/shots の 主な 画面（タイトル・なかまえらび・ホーム・かなタイル・4択・まちがいヒント・クリア・なかま図鑑・しんか・横向き・タブレット）を 1枚に まとめて `docs/screenshots.png` に し、目で 見て 確認
- [ ] **Step 5: Commit・push** — sw.js の VERSION を 上げて `git commit -am "画面サイズとオフライン"`、`git push origin main`

### Task 6: 公開の準備（おうちの人の 操作が いる）

- [ ] README に 遊び方・公開の しかた（HOW_TO_REUSE 5章）を 書く。`docs/HOW_TO_REUSE.md` に 国語版で 新しく 決めた こと（かなタイル・なかま主人公・配当表と 音訓表の 自動チェック・Gemini 画像の 入れ方：`tests/make_images.js` は 画像が 届いたら 作る）を 足す
- [ ] おうちの人に：Settings → Change visibility → Public、Pages を main・/(root) に。`gh api repos/itakada10-code/kokugo-puzzle/actions/runs` で デプロイ成功を 確認
