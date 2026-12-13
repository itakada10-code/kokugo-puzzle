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


async function tap(page, sel) { const l = page.locator(sel).first(); await l.scrollIntoViewIfNeeded(); const b = await l.boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(80); }
const sayText = page => page.locator('#say').innerText();
const cur = page => page.evaluate(() => { const K = window.__kanji, q = K.curQ(), B = K.B; return q ? { id: q.id, t: q.t, a: q.a, ch: q.ch, h: q.h, w: q.w || {}, d: q.d, form: B.form, hearts: B.hearts, skill: B.skill, input: B.input, tiles: B.tiles } : null; });
const player = page => page.evaluate(() => { const S = window.__kanji.S; return JSON.parse(JSON.stringify(S.players[S.cur])); });
async function waitIdle(page) { for (let i = 0; i < 40; i++) { if (!(await page.evaluate(() => window.__kanji.busy))) return; await page.waitForTimeout(60); } }
// クリアの あとの まど（しんか → レベルアップ）を ぜんぶ とじる。しんかの まどの 文を かえす
async function closeAfterClear(page, useTap) { const seen = []; for (let i = 0; i < 4 && await page.locator('.ov').count(); i++) { const t = await page.locator('.ov').innerText(); if (t.includes('しんか！')) seen.push(t); useTap ? await tap(page, '.ov .btn') : await page.locator('.ov .btn').first().click(); await page.waitForTimeout(80); } return seen; }
// かなタイルで 入力して「けってい」
async function typeAns(page, s, useTap) {
  for (const ch of s) { const sel = `[data-t="${ch}"]`; useTap ? await tap(page, sel) : await page.locator(sel).click(); }
  useTap ? await tap(page, '[data-k="go"]') : await page.locator('[data-k="go"]').click();
}
// 4択で 文字が 同じ 選択肢を おす
async function choose(page, q, text, useTap) { const k = q.ch.indexOf(text); useTap ? await tap(page, `[data-ch="${k}"]`) : await page.locator(`[data-ch="${k}"]`).click(); }
// いまの 形（かなタイル／4択）に 合わせて 正しい 答えを 出す
async function answerRight(page, useTap) { const q = await cur(page); if (q.form === 'k') await typeAns(page, q.a, useTap); else await choose(page, q, q.a, useTap); await waitIdle(page); return q; }
async function wrong(page, q, v, useTap) { if (q.form === 'k') await typeAns(page, v, useTap); else await choose(page, q, v, useTap); await page.waitForTimeout(100); await waitIdle(page); }
// ステージを 正解だけで クリアする（5問）
async function clearStage(page, sid) { await page.locator(`[data-stage="${sid}"]`).click(); await page.waitForTimeout(100); let n = 0; while (await page.evaluate(() => !!window.__kanji.B) && n < 12) { await answerRight(page, false); n++; } const ok = await page.locator('.ov:has-text("まほうが とけた")').count() === 1; await closeAfterClear(page, false); return ok && n === 5; }
// あたらしい ぼうけんしゃを はじめる
async function newPlayer(page, slot, grade, partner, useTap) { const t = useTap ? s => tap(page, s) : s => page.locator(s).first().click(); await t('[data-act="slots"]'); await t(`[data-slot="${slot}"]`); await t(`[data-g="${grade}"]`); await t(`[data-p="${partner}"]`); await t('#go'); }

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


  // ===== なかま（主人公の モンスター） =====
  if (want('なかま')) {
    console.log('\n[なかま] さいしょの 1ぴき・入れかえ・しんか');
    const ctx = await browser.newContext({ ...devices['iPhone SE (3rd gen)'], serviceWorkers: 'block' }); const p = await ctx.newPage(); watch(p);
    await p.goto(base); await p.waitForTimeout(200);
    await tap(p, '[data-act="slots"]'); await tap(p, '[data-slot="0"]'); await tap(p, '[data-g="3"]');
    ok(await p.locator('[data-p]').count() === 3, 'さいしょの なかまは 3びきから えらぶ');
    ok(await p.locator('[data-c]').count() === 0, '色えらびは ない');
    await tap(p, '[data-p="mimiusa"]'); await p.screenshot({ path: `${SHOTS}/03_partner.png` }); await tap(p, '#go');
    let pl = await player(p);
    ok(pl.partner === 'mimiusa' && pl.firstPartner === 'mimiusa' && pl.hero === undefined && pl.color === undefined && pl.grade === 3, '3年・ミミウサで はじまる（hero・color は ない）');
    ok((await p.locator('.screen').innerText()).includes('ミミウサ') && await p.locator('.screen:has-text("🐰")').count() === 1, 'ホームに ミミウサが いる');
    await p.screenshot({ path: `${SHOTS}/04_home.png` });
    await p.locator('[data-act="select"]').click();
    ok(await clearStage(p, 'g3-yomi'), 'g3-yomi を 5問 正解で クリア（ミミウサは 4択）');
    await p.locator('[data-act="home"]').click(); await p.locator('[data-act="friends"]').click();
    await p.locator('[data-f="g3-yomi"]').click();
    ok(await p.locator('.ov #partner').count() === 1, 'なかまに した ケロヨミには「いっしょに たたかう」が ある');
    await p.locator('.ov #partner').click(); await p.waitForTimeout(100);
    pl = await player(p);
    ok(pl.partner === 'keroyomi', 'ケロヨミと いっしょに たたかう ように なる');
    ok(await p.evaluate(() => { const K = window.__kanji; return !K.canUse(K.S.players[K.S.cur], 'yojisaurus') && K.canUse(K.S.players[K.S.cur], 'mimiusa') && !K.canUse(K.S.players[K.S.cur], 'penpen'); }), 'なかまに して いない モンスター・えらばなかった さいしょの なかまは つかえない');
    await p.evaluate(() => window.__kanji.go('select')); await p.locator('[data-stage="g3-kaki"]').click(); await p.waitForTimeout(100);
    ok(await p.locator('.me-side:has-text("🐸")').count() === 1, 'バトルの 左に ケロヨミ');
    await p.evaluate(() => { const K = window.__kanji; K.S.players[K.S.cur].exp = 300; K.go('home'); });
    ok((await p.locator('.screen').innerText()).includes('ひとりだち ケロヨミ') && await p.locator('.e2').count() >= 1, 'Lv5 で「ひとりだち ケロヨミ」、かざり（.e2）が つく');
    await p.evaluate(() => { const K = window.__kanji; K.S.players[K.S.cur].exp = 1650; K.go('home'); });
    ok((await p.locator('.screen').innerText()).includes('でんせつの ケロヨミ') && await p.locator('.e3').count() >= 1, 'Lv10 で「でんせつの ケロヨミ」、かざり（.e3）が つく');
    await p.screenshot({ path: `${SHOTS}/04b_home_evo3.png` });
    await ctx.close();
    // localStorage が つかえなくても 動く
    const c2 = await browser.newContext({ ...devices['iPhone SE (3rd gen)'], serviceWorkers: 'block' }); const p2 = await c2.newPage(); watch(p2);
    await p2.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); });
    await p2.goto(base); await p2.waitForTimeout(200);
    await newPlayer(p2, 0, 5, 'mimiusa'); await p2.locator('[data-act="select"]').click(); await p2.locator('[data-stage="g5-kaki"]').click();
    await answerRight(p2, false);
    ok((await sayText(p2)).includes('せいかい'), 'localStorage が つかえなくても 遊べる');
    await c2.close();
    // 前の 版の 保存データ（hero が ある）が あっても 起動する
    const c3 = await browser.newContext({ serviceWorkers: 'block' }); const p3 = await c3.newPage(); watch(p3);
    await p3.addInitScript(() => { localStorage.setItem('kanjiWorld.v1', JSON.stringify({ v:1, cur:0, sound:true, players:[{ grade:3, hero:'warrior', color:'#fff', exp:0, coins:0, cleared:{}, friends:{}, stats:{}, battles:{}, log:[] }, null, null] })); });
    await p3.goto(base); await p3.waitForTimeout(200); await p3.locator('[data-act="slots"]').click(); await p3.locator('[data-slot="0"]').click(); await p3.waitForTimeout(100);
    ok(await p3.evaluate(() => { const K = window.__kanji; const q = K.S.players[0]; return !!q.partner && !!q.firstPartner; }) && (await p3.locator('.screen').innerText()).includes('フミネコ'), '古い 形の 保存データは フミネコで つづきから');
    await c3.close();
  }

  // ===== かなタイル =====
  if (want('かな')) {
    console.log('\n[かなタイル] 読み問題を かなで 答える');
    const ctx = await browser.newContext({ ...devices['iPhone SE (3rd gen)'], serviceWorkers: 'block' }); const p = await ctx.newPage(); watch(p);
    await p.goto(base); await p.waitForTimeout(200);
    const tl = await p.evaluate(() => { const K = window.__kanji, bad = []; let n = 0;
      for (const q of Object.values(K.QS)) { if (q.t !== 'k') continue; n++; const t = K.tilesOf(q);
        if (![...q.a].every(c => t.includes(c)) || t.length < 8 || t.length > 10 || new Set(t).size !== t.length) bad.push(q.id + ':' + t.join('')); }
      return { n, bad }; });
    ok(tl.n === 20 && tl.bad.length === 0, `かなタイルの 読み問題 20問 すべてで、答えの かなが タイルに あり 8〜10枚・同じ かなは 1枚（${tl.bad.join(' ')}）`);
    await newPlayer(p, 0, 3, 'fumineko', true);
    await tap(p, '[data-act="select"]'); await tap(p, '[data-stage="g3-yomi"]'); await p.waitForTimeout(150);
    let q = await cur(p);
    ok(q.id === 'g3-yomi-1' && q.form === 'k' && await p.locator('[data-t]').count() === q.tiles.length, 'フミネコは かなタイルで はじまる');
    ok(await p.locator('.qcard .tg').count() === 1 && await p.locator('.qcard .tg ruby').count() === 0, '問われて いる ことばは 強調して、ふりがなは つけない');
    const tb = await p.locator('[data-t]').first().boundingBox();
    ok(tb.width >= 64 && tb.height >= 64, `タイルは 64px 以上（${Math.round(tb.width)}×${Math.round(tb.height)}）`);
    await p.screenshot({ path: `${SHOTS}/06_battle_tiles.png` });
    await tap(p, '#skill'); await p.waitForTimeout(100);
    ok((await p.locator('#disp').innerText()).includes('び□□□□'), '見ぬく：さいしょの 1文字と 文字数（び□□□□）');
    await typeAns(p, 'びょういん', true); await waitIdle(p);
    ok((await sayText(p)).includes('せいかい'), 'び・ょ・う・い・ん と おして 正解');
    q = await cur(p);
    await tap(p, '[data-k="go"]'); await waitIdle(p);
    ok((await sayText(p)).includes('かなを 入れてから') && (await cur(p)).hearts === 3, '何も 入れずに「けってい」：注意だけで ハートは へらない');
    await tap(p, '[data-t="す"]'); await tap(p, '[data-t="い"]');
    const before = await cur(p);
    await p.reload(); await p.waitForTimeout(300);
    await tap(p, '[data-act="slots"]'); await tap(p, '[data-slot="0"]'); await tap(p, '[data-act="select"]'); await tap(p, '[data-stage="g3-yomi"]'); await p.waitForTimeout(150);
    const after = await cur(p);
    ok(after.id === 'g3-yomi-2' && after.input === 'すい' && (await p.locator('#disp').innerText()).includes('すい') && after.tiles.join('') === before.tiles.join(''), '入力の とちゅうで 再読み込み：入れた かなと タイルの ならびが のこる');
    await tap(p, '[data-k="del"]'); await tap(p, '[data-k="del"]');
    await wrong(p, after, 'みずおよぎ', true);
    ok((await sayText(p)).includes(after.w['みずおよぎ'].slice(0, 10)) && (await cur(p)).hearts === 2, 'まちがい「みずおよぎ」：その まちがいに 合わせた ヒント、ハートが 1つ へる');
    await p.screenshot({ path: `${SHOTS}/07_battle_wrong.png` });
    await ctx.close();
    // ペンペン：しぼりこみ で 2択
    const c2 = await browser.newContext({ ...devices['iPhone SE (3rd gen)'], serviceWorkers: 'block' }); const p2 = await c2.newPage(); watch(p2);
    await p2.goto(base); await p2.waitForTimeout(200);
    await newPlayer(p2, 1, 3, 'penpen'); await p2.locator('[data-act="select"]').click(); await p2.locator('[data-stage="g3-yomi"]').click(); await p2.waitForTimeout(100);
    await p2.locator('#skill').click(); await p2.waitForTimeout(100);
    const q2 = await cur(p2), live = await p2.locator('.choices .btn').allInnerTexts();
    ok(q2.form === 'c2' && live.length === 2 && live.includes('びょういん') && live.includes(Object.keys(q2.w)[0]), `しぼりこみ：正解と いちばん 多い まちがいの 2択（${live.join('・')}）`);
    await p2.screenshot({ path: `${SHOTS}/08_battle_two.png` });
    await c2.close();
  }

  // ===== まとめ =====
  ok(external.length === 0, `外部への 通信が 0件（${external.slice(0, 3).join(' ')}）`);
  ok(errors.length === 0, `エラーが 0件（${errors.slice(0, 3).join(' / ')}）`);
  await browser.close(); srv.close();
  console.log(`\n結果：${pass} 件 OK、${fail} 件 NG`);
  process.exit(fail ? 1 : 0);
})();
