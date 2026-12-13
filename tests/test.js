// 漢字ワールドの 動作テスト
//   使い方： cd kokugo-puzzle && node tests/test.js
//   （tests/shots/ に スクリーンショットを 保存する。数分 かかる）
//   ONLY=起動,なかま のように 書くと、その 節だけ 動かす
const { chromium, devices } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SHOTS = path.join(__dirname, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const want = name => !ONLY.length || ONLY.includes(name);

let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) { pass++; console.log('  ✔', msg); } else { fail++; console.log('  ✘', msg); } };

function serve() {
  return new Promise(res => {
    const srv = http.createServer((req, r) => {
      let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(srv));
  });
}

(async () => {
  const srv = await serve();
  const base = `http://127.0.0.1:${srv.address().port}/index.html`;
  const browser = await chromium.launch();
  const external = [], errors = [];
  const watch = p => { p.on('request', r => { if (!r.url().startsWith('http://127.0.0.1')) external.push(r.url()); }); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); };

  // ===== 起動 =====
  if (want('起動')) {
    console.log('\n[起動]');
    const ctx = await browser.newContext({ serviceWorkers: 'block' }); const p = await ctx.newPage(); watch(p);
    await p.goto(base); await p.waitForTimeout(300);
    ok((await p.locator('.logo').innerText().catch(() => '')).includes('漢字ワールド'), 'タイトルに「漢字ワールド」');
    ok(await p.locator('input, textarea').count() === 0, '入力らん（input）が 0個');
    ok(await p.evaluate(() => !!window.__kanji && Object.keys(window.__kanji.QS).length === 120), '問題が 120問 読みこまれる');
    ok(await p.evaluate(() => !!window.__kanji && Object.values(window.__kanji.QS).every(q => q.grade && q.unit && q.stage)), '問題に 学年・単元・ステージが つく');
    await p.screenshot({ path: `${SHOTS}/01_title.png` });
    await ctx.close();
  }

  // ===== まとめ =====
  ok(external.length === 0, `外部への 通信が 0件（${external.slice(0, 3).join(' ')}）`);
  ok(errors.length === 0, `エラーが 0件（${errors.slice(0, 3).join(' / ')}）`);
  await browser.close(); srv.close();
  console.log(`\n結果：${pass} 件 OK、${fail} 件 NG`);
  process.exit(fail ? 1 : 0);
})();
