// tests/shots の 主な 画面を 1枚に まとめて docs/screenshots.png に する
//   使い方： node tests/test.js の あとに node tests/make_sheet.js
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const S = path.join(__dirname, 'shots');
const items = [
  ['01_title.png', 'タイトル'], ['03_partner.png', 'なかまえらび'], ['04_home.png', 'ホーム'],
  ['06_battle_tiles.png', 'かなタイル'], ['14_help_c4.png', '4択（まほうの光）'], ['09_hint1.png', 'まちがい → ヒント'],
  ['13_clear.png', 'クリア'], ['15_friends.png', 'なかま図鑑'], ['18_evolve.png', 'しんか'],
  ['size_iPhone_SE3_横_g6-kotowaza-5.png', 'よこ向き（iPhone SE）'], ['size_iPad_縦_g6-yomi-2.png', 'タブレット（iPad）'],
];
(async () => {
  const cells = items.map(([f, cap]) => {
    const file = path.join(S, f); if (!fs.existsSync(file)) throw new Error('ない：' + f);
    return `<figure><img src="data:image/png;base64,${fs.readFileSync(file).toString('base64')}"><figcaption>${cap}</figcaption></figure>`;
  }).join('');
  const html = `<!DOCTYPE html><meta charset="utf-8"><style>body{margin:0;padding:24px;background:#f3f6fb;font-family:sans-serif}
    h1{margin:0 0 16px;font-size:28px}.g{display:flex;flex-wrap:wrap;gap:18px;align-items:flex-end}
    figure{margin:0;text-align:center}img{height:420px;border-radius:14px;box-shadow:0 2px 8px rgba(0,0,0,.15);display:block}
    figcaption{font-size:18px;font-weight:bold;margin-top:6px}</style><h1>漢字ワールド フェーズ1 画面</h1><div class="g">${cells}</div>`;
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 2000, height: 800 } });
  await p.setContent(html); await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(__dirname, '..', 'docs', 'screenshots.png'), fullPage: true });
  await b.close(); console.log('docs/screenshots.png を つくりました');
})().catch(e => { console.error(e); process.exit(1); });
