// data/questions.js → docs/questions_all.md（おうちの人の 確認用の 問題一覧）
//   使い方： node tests/export_questions.js
const fs = require('fs');
const { STAGES } = require('../data/questions.js');
const MON = require('../data/monsters.js').MONSTERS;
const show = s => String(s).replace(/\{([^|{}]+)\|([^{}]+)\}/g, '$1（$2）').replace(/\|/g, '｜');
const D = { 1: '基礎', 2: '標準', 3: '応用' };
const T = { k: 'かなタイル入力', c: '4択' };
let md = '# 漢字ワールド 問題一覧（フェーズ1・120問）\n\n' +
  '`node tests/export_questions.js` で data/questions.js から作った一覧です。直したい問題は、番号（id）と直し方を教えてください。\n\n' +
  '- 「ほかの選択肢」は、よくあるまちがいを集めたものです。まちがえると、選んだ答えに合わせたヒントが出ます\n' +
  '- 漢字の学年・ふりがな・「小学校で習う読みか」は `node tests/check_data.js` で自動チェック済みです\n\n';
let grade = 0;
for (const st of STAGES) {
  if (st.grade !== grade) { grade = st.grade; md += `\n## ${grade}年\n`; }
  const m = MON[st.monster];
  md += `\n### ${show(st.unit)}（${m.em} ${m.name}）\n\n| id | 形 | 問題 | 答え | ほかの選択肢 | ヒント1 → ヒント2 | 解説 |\n|---|---|---|---|---|---|---|\n`;
  for (const q of st.qs) {
    const others = q.ch.filter(c => c !== q.a).map(show).join('・');
    md += `| ${q.id}<br>${D[q.d]} | ${T[q.t]} | ${show(q.q)} | **${show(q.a)}** | ${others} | ${show(q.h[0])} → ${show(q.h[1])} | ${show(q.ex)} |\n`;
  }
}
fs.writeFileSync(__dirname + '/../docs/questions_all.md', md);
console.log('docs/questions_all.md を 書きました（' + STAGES.reduce((n, s) => n + s.qs.length, 0) + '問）');
