// 問題データの 点検（漢字の 学年・小学校で 習う 読み・選択肢・答えの もれ）
//   使い方： node tests/check_data.js
const { KANJI } = require('../data/kanji.js');
const { STAGES } = require('../data/questions.js');
const ONKUN = require('../data/onkun.json'); // 漢字 → [[読み, "小"|"中"|"高"], …]（文部科学省「音訓の 小・中・高等学校段階別割り振り表」）

let pass = 0, fail = 0; const bad = [], manual = [];
const ok = (c, m) => { if (c) pass++; else { fail++; bad.push(m); } };

// ---------- 配当表 ----------
const COUNT = { 1: 80, 2: 160, 3: 200, 4: 202, 5: 193, 6: 191 };
const gradeOf = {};
for (const g of [1, 2, 3, 4, 5, 6]) {
  const s = [...KANJI[g]];
  ok(s.length === COUNT[g], `配当表 ${g}年：${COUNT[g]}字（${s.length}）`);
  for (const c of s) { ok(!gradeOf[c], `配当表：「${c}」が 2回 出て こない`); gradeOf[c] = g; }
}
ok(Object.keys(gradeOf).length === 1026, `配当表：合計 1026字`);

const isKanji = c => /[㐀-鿿豈-﫿]/.test(c) ;
const hira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
const noRuby = s => String(s).replace(/\{([^|{}]+)\|([^{}]+)\}/g, '');       // ふりがな つきの 漢字は 数えない
const plain = s => String(s).replace(/\{([^|{}]+)\|[^{}]+\}/g, '$1').replace(/[【】]/g, '');

// ---------- 読みの 点検（k の 1字ずつ、小学校で 習う 読みか） ----------
const SEI = { か:'が',き:'ぎ',く:'ぐ',け:'げ',こ:'ご',さ:'ざ',し:'じ',す:'ず',せ:'ぜ',そ:'ぞ',た:'だ',ち:'ぢ',つ:'づ',て:'で',と:'ど',は:'ば',ひ:'び',ふ:'ぶ',へ:'べ',ほ:'ぼ' };
const HAN = { は:'ぱ',ひ:'ぴ',ふ:'ぷ',へ:'ぺ',ほ:'ぽ' };
function variants(r) {               // 連濁（はなし→ばなし）・促音（がく→がっ）
  const v = new Set([r]);
  if (SEI[r[0]]) v.add(SEI[r[0]] + r.slice(1));
  if (HAN[r[0]]) v.add(HAN[r[0]] + r.slice(1));
  if (/[つちくき]$/.test(r)) v.add(r.slice(0, -1) + 'っ');
  return v;
}
// 漢字 c が、読み p（＋うしろの 送りがな rest）で 小学校の 読みか
function readOK(c, p, rest) {
  const list = (ONKUN[c] || []).filter(x => x[1] === '小').map(x => hira(x[0]));
  for (const r of list) {
    for (const v of variants(r)) {
      if (v === p) return true;                                     // 音読み・送りがなの ない 訓読み
      if (v.startsWith(p) && p.length >= 1 && rest && (p + rest).startsWith(v)) return true; // 温める＝あたた＋める
      if (v.startsWith(p) && p.length >= 2 && rest) return true;    // 久しぶり（ひさしい の 語幹）
    }
  }
  return false;
}
function checkReading(tag, k, y) {
  const parts = y.split('|'), cs = [...k];
  if (parts.length !== cs.length) { ok(false, `${tag}：読み y の 区切り（${parts.length}）が k の 字数（${cs.length}）と あう`); return; }
  for (let i = 0; i < cs.length; i++) {
    const c = cs[i], p = parts[i];
    if (!isKanji(c)) { ok(c === p, `${tag}：かなの 部分「${c}」の 読み`); continue; }
    const rest = parts.slice(i + 1).join('');
    ok(readOK(c, p, rest), `${tag}：「${c}」を「${p}」と 読むのは 小学校で 習う 読み（${(ONKUN[c] || []).map(x => x.join('')).join(' ')}）`);
  }
}

// ---------- 問題 ----------
const ids = new Set(), perGrade = {};
const RUBY_FORM = s => !/[{}]/.test(String(s).replace(/\{[^|{}]+\|[^{}]+\}/g, ''));
const REVEAL = ['kaki', 'okuri', 'magira', 'douon', 'dokun'];   // 答えの 漢字を 見せては いけない 問題

for (const st of STAGES) {
  ok(/^g[1-6]-/.test(st.id) && +st.id[1] === st.grade, `${st.id}：id と 学年が あう`);
  ok(st.qs.length === 5, `${st.id}：5問（${st.qs.length}）`);
  ok(st.monster, `${st.id}：なかまに なる モンスターが ある`);
  perGrade[st.grade] = (perGrade[st.grade] || 0) + st.qs.length;
  for (const c of noRuby(st.unit)) if (isKanji(c)) ok(gradeOf[c] && gradeOf[c] <= st.grade, `${st.id}：ステージ名の「${c}」は ${st.grade}年までの 漢字か、ふりがなが ある`);
  let lastD = 0;
  for (const q of st.qs) {
    const tag = q.id, g = st.grade;
    ok(!ids.has(q.id), `${tag}：id が かさならない`); ids.add(q.id);
    ok(q.id.startsWith(st.id + '-'), `${tag}：id が ステージの 中`);
    ok([1, 2, 3].includes(q.d) && q.d >= lastD, `${tag}：むずかしさ 1〜3、やさしい じゅん`); lastD = q.d;
    ok(q.t === 'c' || q.t === 'k', `${tag}：形式は c（4択）か k（かなタイル）`);
    ok(q.q && q.a && q.h && q.h.length === 2 && q.ex && q.kind, `${tag}：問題・答え・ヒント2つ・解説・種類が ある`);
    ok(Array.isArray(q.ch) && q.ch.length === 4 && new Set(q.ch).size === 4, `${tag}：選択肢が 4つで かさならない`);
    ok((q.ch || []).includes(q.a), `${tag}：答えが 選択肢の 中に ある`);
    ok(q.w && Object.keys(q.w).length >= 1, `${tag}：まちがいヒントが 1つ以上`);
    for (const k of Object.keys(q.w || {})) ok(q.ch.includes(k) && k !== q.a, `${tag}：まちがいヒント「${k}」は まちがいの 選択肢`);

    const texts = [q.q, q.ex, ...q.h, ...q.ch, ...Object.values(q.w)];
    for (const s of texts) {
      ok(RUBY_FORM(s), `${tag}：ふりがなの 書き方「${s}」`);
      for (const c of noRuby(s)) if (isKanji(c)) ok(gradeOf[c] && gradeOf[c] <= g, `${tag}：「${c}」（${gradeOf[c] ? gradeOf[c] + '年' : '配当表に ない'}）は ${g}年までの 漢字か、ふりがなが ある「${s}」`);
    }
    if (q.t === 'k') {
      ok(/^[ぁ-ゖー]+$/.test(q.a) && q.ch.every(c => /^[ぁ-ゖー]+$/.test(c)), `${tag}：かなタイルの 答えと 選択肢は ひらがなだけ`);
      ok(q.a.length <= 8, `${tag}：答えは 8文字まで（タイルが ならぶ 数）`);
    }
    if (q.kind === 'yomi') {
      const m = q.q.match(/【([^】]+)】/);
      ok(m && !/[{}]/.test(m[1]), `${tag}：読み問題の【 】に ふりがなが ない`);
      ok(plain(q.q).includes(q.k), `${tag}：問題文に 問う ことば「${q.k}」が ある`);
      // 問う ことばの 漢字は、ヒントにも 解説の 前の 段階でも 読みを 見せない（ヒント1に 答えの 読みを 書かない）
      ok(!q.h[0].includes(q.a), `${tag}：ヒント1に 答え「${q.a}」を 書かない`);
    }
    if (q.k) {
      for (const c of q.k) if (isKanji(c)) ok(gradeOf[c] && gradeOf[c] <= g, `${tag}：問う 漢字「${c}」が ${g}年までの 配当漢字`);
      if (q.y) checkReading(tag, q.k, q.y); else manual.push(q.id);
    }
    if (REVEAL.includes(q.kind)) {
      const ans = [...q.a].filter(isKanji);
      for (const c of ans) ok(!plain(q.q).includes(c) && !plain(q.h[0]).includes(c), `${tag}：答えの 漢字「${c}」が 問題文・ヒント1に 出て いない`);
    }
  }
}
const { MONSTERS } = require('../data/monsters.js');
const used = STAGES.map(st => st.monster);
for (const st of STAGES) ok(MONSTERS[st.monster] && !MONSTERS[st.monster].start, `${st.id}：モンスター「${st.monster}」が data/monsters.js に ある`);
ok(new Set(used).size === used.length, `ステージの モンスターが かさならない`);
ok(Object.values(MONSTERS).filter(m => m.start).length === 3 && Object.keys(MONSTERS).length === 39, `なかまは さいしょの 3びき＋36ぴき`);
for (const g of [1, 2, 3, 4, 5, 6]) ok(perGrade[g] === 30, `${g}年：30問（${perGrade[g]}）`);
ok(ids.size === 180, `合計 180問（${ids.size}）`);

console.log(`問題データ：${pass} 件 OK、${fail} 件 NG`);
bad.forEach(m => console.log('  ✘', m));
if (manual.length) console.log(`読みを 人が 確認する 問題：${manual.join(', ')}`);
if (require.main === module) process.exit(fail ? 1 : 0);
module.exports = { gradeOf, readOK };
