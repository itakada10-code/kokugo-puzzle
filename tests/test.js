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
async function closeAfterClear(page, useTap, evoShot) { const seen = []; for (let i = 0; i < 4 && await page.locator('.ov').count(); i++) { const t = await page.locator('.ov').innerText(); if (t.includes('しんか！')) { seen.push(t); if (evoShot && seen.length === 1) await page.waitForTimeout(1300), await page.screenshot({ path: evoShot }); } useTap ? await tap(page, '.ov .btn') : await page.locator('.ov .btn').first().click(); await page.waitForTimeout(80); } return seen; }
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
    ok(await p.evaluate(() => !!window.__kanji && Object.keys(window.__kanji.QS).length === 180), '問題が 180問（1〜6年）読みこまれる');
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

  // ===== しんかの すがた =====
  if (want('しんか')) {
    console.log('\n[しんか] だんかいごとに すがたが かわる');
    const ctx = await browser.newContext({ serviceWorkers: 'block' }); const p = await ctx.newPage(); watch(p);
    await p.goto(base); await p.waitForTimeout(200);
    const r = await p.evaluate(() => { const bad = [], K = window.__kanji, face = h => (h.match(/<span class="mf">([^<]+)<\/span>/) || [])[1];
      for (const [id, m] of Object.entries(MONSTERS)) {
        if (!Array.isArray(m.evo) || m.evo.length !== 3 || m.evo[0] !== m.em || new Set(m.evo).size !== 3) { bad.push(id + ':evo'); continue; }
        for (const st of [1, 2, 3]) if (face(K.monHTML(id, 10, st)) !== m.evo[st - 1]) bad.push(id + ':' + st);
      }
      const all = Object.values(MONSTERS).flatMap(m => m.evo || []);
      return { bad, dup: all.filter((e, i) => all.indexOf(e) !== i) }; });
    ok(r.bad.length === 0, `39ひき すべて 3だんかいの すがた（絵文字）が ちがい、だんかいに 合わせて 出る${r.bad.length ? '：' + r.bad.join(' ') : ''}`);
    ok(r.dup.length === 0, `ほかの なかまと 同じ すがたに ならない${r.dup.length ? '：' + r.dup.join(' ') : ''}`);
    await ctx.close();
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
    ok(tl.n === 30 && tl.bad.length === 0, `かなタイルの 読み問題 30問 すべてで、答えの かなが タイルに あり 8〜10枚・同じ かなは 1枚（${tl.bad.join(' ')}）`);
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

  // ===== はんてい（全180問） =====
  if (want('はんてい')) {
    console.log('\n[はんてい] 全問の 正解・まちがいの はんてい');
    const ctx = await browser.newContext({ serviceWorkers: 'block' }); const p = await ctx.newPage(); watch(p);
    await p.goto(base); await p.waitForTimeout(200);
    const r = await p.evaluate(() => {
      const { judge, QS } = window.__kanji, bad = []; const kata = s => s.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
      for (const q of Object.values(QS)) {
        if (!judge(q, q.a)) bad.push(q.id + ':正解が ×');
        for (const c of q.ch) if (c !== q.a && judge(q, c)) bad.push(q.id + ':まちがいが ○ ' + c);
        if (q.t === 'k') { if (!judge(q, kata(q.a))) bad.push(q.id + ':カタカナで ×'); if (judge(q, '') || judge(q, q.a + 'い') || judge(q, q.a.slice(0, -1))) bad.push(q.id + ':ちがう かなが ○'); }
      }
      return { n: Object.keys(QS).length, bad };
    });
    ok(r.n === 180 && r.bad.length === 0, `全${r.n}問：正解は ○、まちがいの 選択肢・1文字 ちがう かなは ×、カタカナでも ○${r.bad.length ? '：' + r.bad.join(' ') : ''}`);
    await ctx.close();
  }

  // ===== ヒントの 流れ（まちがい → ヒント → ひとやすみ → 解説 → もう一度） =====
  if (want('ヒント')) {
    console.log('\n[ヒント] まちがい → ヒント1 → ヒント2 → ひとやすみ → 解説 → もう一度');
    const ctx = await browser.newContext({ ...devices['iPhone SE (3rd gen)'], serviceWorkers: 'block' }); const page = await ctx.newPage(); watch(page);
    const hearts = () => page.evaluate(() => window.__kanji.B.hearts);
    await page.goto(base); await page.waitForTimeout(200);
    await newPlayer(page, 0, 3, 'fumineko', true);
    await tap(page, '[data-act="select"]');
    ok(await page.locator('[data-tab]').count() === 6 && (await page.locator('[data-tab].on').innerText()).includes('3年') && await page.locator('[data-stage]').count() === 6 && await page.locator('[data-stage^="g3-"]').count() === 6, 'ステージえらびに 1〜6年の タブ。3年の タブが えらばれ、3年の 6ステージが 出る');
    await tap(page, '[data-tab="1"]');
    ok(await page.locator('[data-stage^="g1-"]').count() === 6 && (await page.locator('.screen').innerText()).includes('はじまりの はらっぱ'), '1年の タブで 1年の 6ステージ（はじまりの はらっぱ）');
    await tap(page, '[data-tab="5"]');
    ok((await page.locator('[data-tab].on').innerText()).includes('5年') && await page.locator('[data-stage^="g5-"]').count() === 6 && await page.locator('[data-stage]').count() === 6 && (await player(page)).grade === 5, '5年の タブを おすと 5年の 6ステージに かわり、学年も 5年に なる（同じ ぼうけんしゃの まま）');
    await page.screenshot({ path: `${SHOTS}/05_select_tabs.png` });
    await tap(page, '[data-act="home"]');
    ok((await page.locator('.screen').innerText()).includes('5年'), 'ホームも 5年の 表示に なる');
    await tap(page, '[data-act="select"]'); await tap(page, '[data-tab="3"]');
    ok((await player(page)).grade === 3 && await page.locator('[data-stage^="g3-"]').count() === 6, '3年の タブで 3年に もどれる');
    await tap(page, '[data-stage="g3-yomi"]'); await page.waitForTimeout(150);
    ok((await sayText(page)).includes('ケロヨミが あらわれた'), 'モンスターが あらわれる');
    await page.evaluate(() => window.__kanji.setRand(() => 1));
    let q = await cur(page);
    ok(q.id === 'g3-yomi-1' && q.form === 'k' && q.hearts === 3, '1問目は かなタイル、ハートは 3つ');
    await typeAns(page, 'びよういん', true); await page.waitForTimeout(100);
    let t = await sayText(page);
    ok(t.includes('ヒント1') && t.includes(q.w['びよういん'].slice(0, 8)) && t.includes(q.h[0].slice(0, 6)), 'まちがえると、その まちがいに 合わせた ことばと ヒント1');
    await waitIdle(page);
    ok(await hearts() === 2, 'まちがえると モンスターの 反撃で ハートが 1つ へる');
    let pp = await player(page);
    ok(pp.exp === 0 && pp.coins === 0, 'まちがえても けいけんち・コインは へらない');
    ok((await page.evaluate(() => document.getElementById('gauge').style.width)) === '100%', 'まちがえても モンスターは 回復しない');
    ok((await cur(page)).input === '' && (await page.locator('#disp').innerText()).trim() === '', 'まちがえたら 入れた かなは 消える');
    await page.screenshot({ path: `${SHOTS}/09_hint1.png` });
    await typeAns(page, 'やまいいん', true); await waitIdle(page);
    ok((await sayText(page)).includes('ヒント2') && await hearts() === 1, '2回目は ヒント2、ハートは のこり 1つ');
    await typeAns(page, 'びょうけん', true); await page.waitForTimeout(100); await waitIdle(page);
    ok(await page.locator('.ov:has-text("ひとやすみ")').count() === 1, 'ハートが 0に なったら「ひとやすみ」（負けには ならない）');
    await page.screenshot({ path: `${SHOTS}/10_rest.png` });
    await tap(page, '.ov .btn');
    ok(await hearts() === 3, 'ひとやすみ したら ハートが ぜんぶ もどる');
    ok(await page.locator('.ov:has-text("こたえ")').count() === 1 && (await page.locator('.ov').innerText()).includes('びょういん'), '3回目は 答えと 解説の まど');
    await page.screenshot({ path: `${SHOTS}/11_explain.png` });
    await tap(page, '.ov .btn');
    ok((await cur(page)).id === 'g3-yomi-2', '解説の あとは つぎの 問題へ');
    await answerRight(page, true);
    pp = await player(page);
    ok(pp.exp === 10 && pp.coins === 5, `かなで 正かいすると けいけんち +10・コイン +5（${pp.exp}・${pp.coins}）`);
    ok((await page.evaluate(() => document.getElementById('gauge').style.width)) === '80%', 'まほうゲージが 5分の1 へる');
    await answerRight(page, true);
    q = await cur(page); for (const c of q.a) await tap(page, `[data-t="${c}"]`); await tap(page, '[data-k="go"]'); await page.waitForTimeout(250);
    ok((await page.locator('.banner').innerText().catch(() => '')).includes('コンボ'), '2問 つづけて 正かいで コンボ');
    await waitIdle(page);
    q = await cur(page);
    ok(q.d === 3, '5問目は おうよう（必殺技 チャンス）');
    for (const c of q.a) await tap(page, `[data-t="${c}"]`); await tap(page, '[data-k="go"]'); await page.waitForTimeout(250);
    ok((await page.locator('.banner').innerText().catch(() => '')).includes('ひっさつ'), 'おうように 正かいで 必殺技');
    await page.screenshot({ path: `${SHOTS}/12_special.png` });
    await waitIdle(page);
    q = await cur(page);
    ok(q.id === 'g3-yomi-1' && await page.locator('text=もう一度 チャレンジ').count() === 1, 'まちがえた 1問目が 最後に「もう一度 チャレンジ」で 出る');
    await tap(page, '[data-t="び"]');
    await page.reload(); await page.waitForTimeout(300);
    await tap(page, '[data-act="slots"]'); await tap(page, '[data-slot="0"]'); await tap(page, '[data-act="select"]');
    ok(await page.locator('[data-stage="g3-yomi"]:has-text("とちゅうから")').count() === 1, 'ステージえらびに「とちゅうから」');
    await tap(page, '[data-stage="g3-yomi"]'); await page.waitForTimeout(200);
    ok((await cur(page)).id === 'g3-yomi-1' && (await page.locator('#disp').innerText()).includes('び'), '再読み込みしても 同じ 問題・入れた かなから つづく');
    for (const c of 'ょういん') await tap(page, `[data-t="${c}"]`); await tap(page, '[data-k="go"]'); await waitIdle(page);
    ok(await page.locator('.ov:has-text("まほうが とけた")').count() === 1 && (await page.locator('.ov').innerText()).includes('なかまに なった'), '5問 ぜんぶ 正かいで「まほうが とけて なかまに なった」');
    ok((await page.locator('.ov .stars').innerText()) === '★☆☆', 'ひとやすみ した ときは ★1つ');
    await page.waitForTimeout(400); await page.screenshot({ path: `${SHOTS}/13_clear.png` });
    await closeAfterClear(page, true);
    pp = await player(page);
    ok(pp.cleared['g3-yomi'] && pp.friends['g3-yomi'] && !pp.battles['g3-yomi'], 'クリアと なかまが 記録される');
    ok(pp.stats['g3-yomi-1'].n === 2 && pp.stats['g3-yomi-1'].f === 0 && pp.stats['g3-yomi-2'].f === 1, '1回目で 正かいしたかを 問題ごとに 記録');
    ok(pp.log.length === 8 && pp.log.every(l => l.q && 't' in l), `回答の 記録が のこる（${pp.log.length}件）`);
    ok(await page.locator('[data-stage="g3-yomi"] .done:has-text("★☆☆")').count() === 1, 'ステージえらびに ★が 出る');
    // 4択の 問題：選んだ まちがいに 合わせた ヒント、その 選択肢は おせなく なる
    await tap(page, '[data-stage="g3-kaki"]'); await page.waitForTimeout(150);
    q = await cur(page);
    ok(q.form === 'c4', '書きの 問題は 4択');
    await choose(page, q, '役', true); await page.waitForTimeout(100);
    ok((await sayText(page)).includes(q.w['役'].slice(0, 8)), '4択で まちがえると、選んだ 答えに 合わせた ヒント');
    await waitIdle(page);
    ok(await page.locator(`[data-ch="${q.ch.indexOf('役')}"]`).isDisabled(), 'まちがえた 選択肢は おせなく なる');
    await ctx.close();
  }

  // ===== まほうの光・しぼりこみ =====
  if (want('光')) {
    console.log('\n[まほうの光・とくぎ]');
    const ctx = await browser.newContext({ ...devices['iPhone SE (3rd gen)'], serviceWorkers: 'block' }); const page = await ctx.newPage(); watch(page);
    await page.goto(base); await page.waitForTimeout(200);
    await newPlayer(page, 0, 3, 'penpen', true);
    await tap(page, '[data-act="select"]'); await tap(page, '[data-stage="g3-yomi"]'); await page.waitForTimeout(150);
    let q = await cur(page);
    ok(q.form === 'k' && await page.locator('#help').isDisabled(), 'さいしょは かなタイル。まほうの光は まだ つかえない');
    ok(!(await page.locator('#bt').innerText()).match(/\d+\s*(びょう|秒)/), '残り時間の 数字は 見せない');
    const h0 = await page.evaluate(() => window.__kanji.B.help); await page.waitForTimeout(1300);
    ok((await page.evaluate(() => window.__kanji.B.help)) - h0 >= 1, '考えて いる 間に まほうの光が たまる');
    await page.evaluate(() => window.__kanji.addHelp(40));
    ok(!(await page.locator('#help').isDisabled()) && (await page.locator('#help').innerText()).includes('4択に'), '3年は 40秒で まほうの光が たまり「4択に」が 光る');
    await tap(page, '#help');
    q = await cur(page);
    ok(q.form === 'c4' && await page.locator('.choices .btn').count() === 4 && await page.locator('#ton').count() === 1, '4択に なり、「かなで こたえる」ボタンも 出る');
    await page.screenshot({ path: `${SHOTS}/14_help_c4.png` });
    await page.evaluate(() => window.__kanji.addHelp(40)); await tap(page, '#help');
    q = await cur(page);
    const two = await page.locator('.choices .btn').allInnerTexts();
    ok(q.form === 'c2' && two.length === 2 && two.some(t => t.trim() === q.a) && two.some(t => t.trim() === Object.keys(q.w)[0]), '2択は「正解」と「いちばん 多い まちがい」');
    let e1 = (await player(page)).exp; await answerRight(page, true);
    ok((await player(page)).exp - e1 === 5, '2択で 正かいすると けいけんちは 50%（10 → 5）');
    q = await cur(page);
    ok(q.form === 'k' && (await page.evaluate(() => window.__kanji.B.help)) < 1, 'つぎの 問題は また かなタイルから、まほうの光も リセット');
    ok((await page.locator('#skill').innerText()).includes('2'), 'とくぎは 1バトル 2回');
    await tap(page, '#skill');
    q = await cur(page);
    ok(q.form === 'c2' && q.skill === 1, 'ペンペン「しぼりこみ」：読みの 問題も すぐ 2択に なる');
    await answerRight(page, true);
    await tap(page, '#skill'); await answerRight(page, true);
    q = await cur(page);
    ok(q.skill === 0 && await page.locator('#skill').isDisabled(), 'とくぎを 使い切ると おせなく なる');
    await answerRight(page, true); await answerRight(page, true);
    ok(await page.locator('.ov:has-text("まほうが とけた")').count() === 1 && (await page.locator('.ov .stars').innerText()) === '★★★', 'ハートが へらずに クリア → ★3つ（とくぎ・まほうの光を 使っても へらない）');
    await closeAfterClear(page, true);
    await ctx.close();
  }

  // ===== 6学年 全36ステージを 通しで クリア =====
  if (want('通し')) {
    console.log('\n[通しプレイ] 6年の ぼうけんしゃ（ミミウサ）で 1〜6年の 全36ステージ');
    const phone = await browser.newContext({ ...devices['iPhone SE (3rd gen)'], serviceWorkers: 'block' }); const page = await phone.newPage(); watch(page);
    const hearts = () => page.evaluate(() => window.__kanji.B.hearts);
    await page.goto(base); await page.waitForTimeout(200);
    await newPlayer(page, 1, 6, 'mimiusa');
    await page.locator('[data-act="select"]').click();
    ok((await page.locator('[data-tab].on').innerText()).includes('6年') && await page.locator('[data-stage^="g6-"]').count() === 6, '6年で はじめると 6年の タブから');
    const allIds = await page.evaluate(() => STAGES.map(s => s.id));
    let firstIsAns = 0, firstAll = 0, kana = 0; const evos = [], lvs = [];
    for (const sid of allIds) {
      await page.locator(`[data-tab="${sid[1]}"]`).click();
      await page.locator(`[data-stage="${sid}"]`).click(); await page.waitForTimeout(100);
      const nTg = await page.evaluate(() => (window.__kanji.curQ().q.match(/【/g) || []).length);
      ok(await page.locator('.qcard .tg').count() === nTg && await page.locator('.qcard .tg ruby').count() === 0 && (!sid.endsWith('yomi') || nTg === 1), `${sid}：【】の ことばは 強調され（${nTg}こ）、その 中に ふりがなが ない`);
      let n = 0;
      while (await page.evaluate(() => !!window.__kanji.B) && n < 12) {
        const q = await cur(page);
        if (q.form === 'k') kana++;
        const first = (await page.locator('.choices .btn').first().innerText().catch(() => '')).trim();
        if (first) { firstAll++; if (first.replace(/\s/g, '') === q.a.replace(/\{([^|]+)\|[^}]+\}/g, '$1').replace(/\s/g, '')) firstIsAns++; }
        await answerRight(page, false); n++;
      }
      const cleared = await page.locator('.ov:has-text("まほうが とけた")').count() === 1;
      ok(cleared && n === 5, `${sid}：5問 正かいで クリア`);
      evos.push(...await closeAfterClear(page, false, `${SHOTS}/18_evolve.png`)); lvs.push(await page.evaluate(() => window.__kanji.levelOf(window.__kanji.S.players[1].exp)));
    }
    {
      const wantN = await page.evaluate(lvs => { const e = l => window.__kanji.evoOf(l); return lvs.filter((l, i) => e(l) > e(i ? lvs[i - 1] : 1)).length; }, lvs);
      const names = await page.evaluate(() => [2, 3].map(st => window.__kanji.partnerName(window.__kanji.S.players[1], st)));
      ok(evos.length === wantN && wantN >= 1, `レベルが しんかの 境目を こえた ときだけ「しんか！」が 出る（${evos.length}回、さいごは Lv ${lvs[lvs.length - 1]}）`);
      ok(evos.every((t, i) => t.includes(names[i])), `しんか後の よび名が じゅんばんどおり（${names.slice(0, evos.length).join('→')}）`);
    }
    let pp = await player(page);
    ok(Object.keys(pp.friends).length === 36, 'なかまが 36ぴき ぜんぶ そろう');
    ok(kana === 0, 'まほうの たての なかまは はじめから 4択（かなタイルが 出ない）');
    ok(firstIsAns / firstAll < 0.45, `選択肢の ならびは 毎回 まぜる（いちばん 上が 正解だった 割合 ${Math.round(firstIsAns / firstAll * 100)}%）`);
    const expect = await page.evaluate(() => STAGES.reduce((s, st) => s + st.qs.reduce((t, q) => t + Math.round(GAME.reward[q.d].exp * (q.t === 'k' ? 0.7 : 1)), 0), 0));
    ok(pp.exp === expect, `けいけんちの 合計が 正しい（${pp.exp}／${expect}）`);
    ok(Object.values(pp.stars).every(v => v === 3) && Object.keys(pp.stars).length === 36, 'まちがえずに クリアした ステージは みんな ★3');
    { let n3 = 0; for (const g of [1, 2, 3, 4, 5, 6]) { await page.locator(`[data-tab="${g}"]`).click(); n3 += await page.locator('[data-stage] .done:has-text("★★★")').count(); }
      ok(n3 === 36, `ステージえらびの 36こ ぜんぶに ★★★（${n3}）`); }
    await page.locator('[data-act="home"]').click(); await page.locator('[data-act="friends"]').click();
    ok(await page.locator('.zk-card.unk').count() === 0 && await page.locator('[data-f]').count() === 36 && await page.locator('[data-m]').count() === 1, 'なかま図鑑：36ぴき ＋ さいしょの なかま、「？」が のこらない');
    await page.screenshot({ path: `${SHOTS}/15_friends.png` });
    await page.locator('[data-act="home"]').click(); await page.locator('[data-act="status"]').click();
    ok(await page.locator('table.rec tr').count() === 36, 'つよさ画面に 単元ごとの 正かい率（6学年 36単元）');
    {
      const st = await page.evaluate(() => window.__kanji.evoOf(window.__kanji.levelOf(window.__kanji.S.players[1].exp)));
      ok(await page.locator('.zukan .z').count() === 3 && await page.locator('.zukan .locked').count() === 3 - st && await page.locator('.zukan .z.now').count() === 1, `しんかずかん：3だんかい、まだの すがたは かげ（いま ${st}だんかい）`);
    }
    await page.screenshot({ path: `${SHOTS}/16_status.png` });
    // もう一度 遊ぶと けいけんちは 半分
    await page.locator('[data-act="home"]').click(); await page.locator('[data-act="select"]').click();
    await page.locator('[data-stage="g6-kaki"]').click(); await page.waitForTimeout(100);
    const e0 = (await player(page)).exp; await answerRight(page, false);
    ok((await player(page)).exp - e0 === 5, '一度 正かいした 問題は けいけんち 半分（10 → 5）');
    // ミミウサの「まほうの たて」と、ぼうぎょ力
    await page.evaluate(() => window.__kanji.setRand(() => 1));
    let q = await cur(page);
    await page.locator('#skill').click(); await page.waitForTimeout(100);
    ok(await page.locator('#hearts .sh').count() === 1, 'ミミウサ「まほうの たて」：たてが 出る');
    const wr = q.ch.filter(c => c !== q.a);
    await wrong(page, q, wr[0], false);
    ok(await hearts() === 3 && await page.locator('#hearts .sh').count() === 0, 'たてが 反撃を 1回 ふせぐ（ハートが へらない）');
    await wrong(page, await cur(page), wr[1], false);
    ok(await hearts() === 2, 'たてが ないと ハートが へる');
    await page.evaluate(() => window.__kanji.setRand(() => 0));
    await wrong(page, await cur(page), wr[2], false);
    ok(await hearts() === 2, `ぼうぎょ力が 高いと ときどき 反撃を ふせぐ（Lv ${await page.evaluate(() => window.__kanji.levelOf(window.__kanji.S.players[1].exp))}）`);
    await page.evaluate(() => window.__kanji.setRand(Math.random));
    ok(await page.locator('.ov:has-text("こたえ")').count() === 1, '3回 まちがえたら 解説（どの なかまでも 同じ）');
    await page.locator('.ov .btn').click();
    await page.locator('[data-act="select"]').click(); await page.locator('[data-act="home"]').click();
    // おうちの人メニュー（長おし）
    const cdp = await phone.newCDPSession(page);
    const g = await page.locator('#gear').boundingBox();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: g.x + 30, y: g.y + 30 }] });
    await page.waitForTimeout(700);
    ok(await page.locator('.ov:has-text("おうちの人")').count() === 0, 'おうちの人メニューは 短い おしでは 開かない');
    await page.waitForTimeout(1500);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    ok(await page.locator('.ov:has-text("おうちの人")').count() === 1, '2びょう 長おしで おうちの人メニュー');
    ok(await page.locator('.ov table.rec tr').count() === 36, 'おうちの人メニューに 全単元の 正かい率');
    ok(!(await page.locator('.ov').innerText()).match(/数字|まほうつかい|入力から/), 'おうちの人メニューに 算数版の 言い方が のこらない');
    await page.screenshot({ path: `${SHOTS}/17_parent.png` });
    await page.locator('#force').click();
    await page.locator('[data-pg="4"]').click(); await page.locator('.ov .btn:has-text("とじる")').click();
    await page.locator('[data-act="select"]').click();
    ok((await page.locator('[data-tab].on').innerText()).includes('4年') && await page.locator('[data-stage^="g4-"]').count() === 6, 'おうちの人メニューで 4年に すると 4年の タブが えらばれる');
    await page.locator('[data-stage="g4-yomi"]').click(); await page.waitForTimeout(150);
    ok((await cur(page)).form === 'k' && await page.locator('#disp').count() === 1, '「さいしょから かなで」に すると、ミミウサでも 読みは かなタイルから');
    await page.locator('[data-act="select"]').click();
    // フミネコ：考える 時間が 長い・「見ぬく」
    await page.locator('[data-act="home"]').click();
    await newPlayer(page, 2, 4, 'fumineko');
    await page.locator('[data-act="select"]').click(); await page.locator('[data-stage="g4-yomi"]').click(); await page.waitForTimeout(150);
    await page.evaluate(() => window.__kanji.addHelp(40));
    ok(await page.locator('#help').isDisabled(), 'フミネコは まほうの光が たまるまで 長め（4年：35秒×1.5）');
    await page.evaluate(() => window.__kanji.addHelp(13));
    ok(!(await page.locator('#help').isDisabled()), 'フミネコは 52.5秒で まほうの光が たまる');
    q = await cur(page);
    await page.locator('#skill').click(); await page.waitForTimeout(100);
    ok((await page.locator('#disp').innerText()).includes(q.a[0] + '□'.repeat(q.a.length - 1)), `フミネコ「見ぬく」：さいしょの 1文字と 文字数（${q.a[0]}${'□'.repeat(q.a.length - 1)}）`);
    await page.locator('#help').click();
    await page.locator('#skill').click(); await page.waitForTimeout(100);
    ok(await page.locator('.choices .btn').count() === 3, 'フミネコ「見ぬく」：4択では まちがいを 1つ けす');
    await page.locator('[data-act="select"]').click();
    // ぼうけんしゃ 2 と 3 は べつの データ
    pp = await player(page);
    const p2 = await page.evaluate(() => JSON.parse(JSON.stringify(window.__kanji.S.players[1])));
    ok(Object.keys(pp.friends).length === 0 && pp.grade === 4 && Object.keys(p2.friends).length === 36 && p2.grade === 4, 'ぼうけんしゃ2 と 3 の データは まざらない（3は 4年・なかま 0ひき）');
    await phone.close();
  }

  // ===== いろいろな 画面サイズ（いちばん 長い 問題で しらべる） =====
  if (want('表示')) {
    const sizes = [
      ['iPhone SE3 縦', devices['iPhone SE (3rd gen)']], ['iPhone SE3 横', devices['iPhone SE (3rd gen) landscape']],
      ['iPhone 15 縦', devices['iPhone 15']], ['iPhone 15 横', devices['iPhone 15 landscape']],
      ['Galaxy S24 縦', devices['Galaxy S24']], ['Galaxy S24 横', devices['Galaxy S24 landscape']],
      ['iPad 縦', devices['iPad (gen 7)']], ['iPad 横', devices['iPad (gen 7) landscape']],
      ['Galaxy Tab S9 縦', devices['Galaxy Tab S9']], ['Galaxy Tab S9 横', devices['Galaxy Tab S9 landscape']],
    ];
    for (const [name, dev] of sizes) {
      console.log(`\n[表示] ${name}（${dev.viewport.width}×${dev.viewport.height}）`);
      const ctx = await browser.newContext({ ...dev, serviceWorkers: 'block' });
      const p = await ctx.newPage(); watch(p);
      await p.goto(base); await p.waitForTimeout(200);
      const slug = name.replace(/\s/g, '_');
      await p.locator('[data-act="slots"]').click(); await p.locator('[data-slot="0"]').click(); await p.locator('[data-g="6"]').click();
      await p.screenshot({ path: `${SHOTS}/size_${slug}_partner.png` });
      const pickOut = await p.evaluate(() => [...document.querySelectorAll('[data-p], #go')].filter(el => { const r = el.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1; }).length);
      ok(pickOut === 0, 'なかまえらびの カードが 横に はみ出さない');
      await p.locator('[data-p="fumineko"]').click(); await p.locator('#go').click();
      await p.screenshot({ path: `${SHOTS}/size_${slug}_home.png` });
      const homeOut = await p.evaluate(() => [...document.querySelectorAll('.btn')].filter(el => { const r = el.getBoundingClientRect(); return r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -1; }).length);
      ok(homeOut === 0, 'ホームの ボタンが 画面に おさまる');
      // 問題文が いちばん 長い 読み問題・選択肢が いちばん 長い 4択・答えが いちばん 長い 読み問題（ぎゅうにゅう）
      const longest = await p.evaluate(() => { const qs = Object.values(window.__kanji.QS); const L = s => s.replace(/\{([^|]+)\|[^}]+\}/g, '$1').length;
        const k = qs.filter(q => q.t === 'k').sort((a, b) => L(b.q) - L(a.q))[0], c = qs.filter(q => q.t === 'c').sort((a, b) => (L(b.q) + b.ch.reduce((s, x) => s + L(x), 0)) - (L(a.q) + a.ch.reduce((s, x) => s + L(x), 0)))[0];
        const g = qs.find(q => q.a === 'ぎゅうにゅう');
        return [['読み・長い 問題', k.id], ['4択・長い 選択肢', c.id], ['読み・長い 答え', g.id]]; });
      for (const [kind, qid] of longest) {
        await p.evaluate(id => { const K = window.__kanji, S = K.S, P = S.players[S.cur], Q = K.QS[id], st = Q.stage;
          P.battles[st] = { order: [id], i: 0, tries: 0, ng: [], solved: [], combo: 0, exp: 0, coins: 0, lv0: 1, input: '', hearts: 3, lost: 0, rests: 0, shield: false, skill: 2, form: Q.t === 'k' ? 'k' : 'c4', perm: [0, 1, 2, 3], off: [], help: 0, reveal: false, tiles: Q.t === 'k' ? K.tilesOf(Q) : null };
          K.go('battle', st); }, qid);
        await p.waitForTimeout(250);
        const q0 = await cur(p);
        if (q0.t === 'k' && kind.includes('答え')) { for (const c of q0.a) await p.locator(`[data-t="${c}"]`).click(); }
        const m = await p.evaluate(() => {
          const vw = innerWidth, vh = innerHeight, out = [];
          const els = [...document.querySelectorAll('.qcard, #say, .scene, .choices .btn, .pad .btn, .disp, .topbar .btn, .tool, #ton')];
          for (const el of els) { const r = el.getBoundingClientRect(); if (r.left < -1 || r.top < -1 || r.right > vw + 1 || r.bottom > vh + 1) out.push(el.className || el.id); }
          const small = [...document.querySelectorAll('.choices .btn, .pad .btn, .topbar .btn, .tool, #ton')].map(b => b.getBoundingClientRect()).map(r => Math.round(Math.min(r.width, r.height)));
          const box = s => document.querySelector(s) && document.querySelector(s).getBoundingClientRect();
          const inter = (x, y) => x && y && !(x.right <= y.left || y.right <= x.left || x.bottom <= y.top || y.bottom <= x.top);
          const parts = ['.scene', '.qcard', '#say', '#ans'].map(box);
          let overlap = false; for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) if (inter(parts[i], parts[j])) overlap = true;
          const d = document.getElementById('disp'), dispFit = !d || d.scrollWidth <= d.clientWidth + 1;
          const btnFit = [...document.querySelectorAll('.choices .btn')].every(b => b.scrollWidth <= b.clientWidth + 1 && b.scrollHeight <= b.clientHeight + 1);
          const sc = box('.scene'), spill = [...document.querySelectorAll('.scene .gauge, .scene .me, .scene .tools, .scene .me-side, .scene .gname')].filter(el => { const r = el.getBoundingClientRect(); return r.width && (r.left < sc.left - 1 || r.right > sc.right + 1 || r.top < sc.top - 1 || r.bottom > sc.bottom + 1); }).map(e => e.className || e.id);
          return { out, min: Math.min(...small), overlap, dispFit, btnFit, spill, qf: getComputedStyle(document.getElementById('bt')).getPropertyValue('--qf') };
        });
        ok(m.out.length === 0, `${kind}（${qid}）：画面の 外に はみ出さない${m.out.length ? '：' + [...new Set(m.out)].join(',') : ''}`);
        ok(m.min >= 64, `${kind}：ボタン・タイルが 64px 以上（いちばん 小さい ${m.min}px、問題の 文字 ${m.qf.trim()}）`);
        ok(!m.overlap && m.spill.length === 0, `${kind}：場面・問題・ふきだし・答えが 重ならない（モンスターの ゲージも 場面の 中）${m.spill.length ? '：' + m.spill.join(',') : ''}`);
        ok(m.dispFit && m.btnFit, `${kind}：入れた かな・選択肢の 文字が わくから はみ出さない`);
        await p.screenshot({ path: `${SHOTS}/size_${slug}_${qid}.png` });
        if (kind.includes('答え')) continue;
        // まちがえて ヒント（2行）が 出ても はみ出さない
        const q = await cur(p); await wrong(p, q, Object.keys(q.w)[0], false);
        const out2 = await p.evaluate(() => [...document.querySelectorAll('.qcard, #say, .choices .btn, .pad .btn, .disp')].filter(el => { const r = el.getBoundingClientRect(); return r.bottom > innerHeight + 1 || r.right > innerWidth + 1; }).map(e => e.className || e.id));
        ok(out2.length === 0 && (await sayText(p)).includes('ヒント'), `${kind}：ヒントが 出ても はみ出さない${out2.length ? '：' + out2.join(',') : ''}`);
        if (q.t === 'k') {   // まほうの光で 4択に した ときも（「かなで こたえる」ボタンつき）
          await p.evaluate(() => window.__kanji.addHelp(999)); await p.locator('#help').click(); await p.waitForTimeout(150);
          const m3 = await p.evaluate(() => { const out = [...document.querySelectorAll('.qcard, #say, .choices .btn, #ton, .tool')].filter(el => { const r = el.getBoundingClientRect(); return r.bottom > innerHeight + 1 || r.right > innerWidth + 1; }).map(e => e.className || e.id);
            const mn = Math.min(...[...document.querySelectorAll('.choices .btn, #ton, .tool')].map(b => { const r = b.getBoundingClientRect(); return Math.round(Math.min(r.width, r.height)); })); return { out, mn }; });
          ok(m3.out.length === 0 && m3.mn >= 64, `かな → 4択に した 画面も はみ出さず 64px 以上（${m3.mn}px）${m3.out.length ? '：' + m3.out.join(',') : ''}`);
          await p.screenshot({ path: `${SHOTS}/size_${slug}_to_choice.png` });
        }
      }
      await ctx.close();
    }
  }

  // ===== オフライン =====
  if (want('オフライン')) {
    console.log('\n[オフライン]');
    const ctxSW = await browser.newContext({ ...devices['iPhone 15'] });
    const pSW = await ctxSW.newPage();
    await pSW.goto(base);
    await pSW.evaluate(() => navigator.serviceWorker.ready);
    await pSW.reload(); await pSW.waitForTimeout(500);
    await ctxSW.setOffline(true);
    await pSW.reload(); await pSW.waitForTimeout(500);
    ok(await pSW.locator('[data-act="slots"]').count() === 1 && await pSW.evaluate(() => typeof STAGES === 'object' && STAGES.length === 36 && typeof MONSTERS === 'object' && typeof GAME === 'object' && typeof KANJI === 'object'), '一度 開いたあとは、電波が なくても 開ける（問題・なかま・漢字の データも）');
    await ctxSW.close();
  }

  // ===== レビューで 見つかった こと =====
  if (want('レビュー')) {
    console.log('\n[レビュー] 最後の 問題の 直後に 再読み込み・見ぬくで 消す 選択肢');
    const ctx = await browser.newContext({ ...devices['iPhone SE (3rd gen)'], serviceWorkers: 'block' }); const page = await ctx.newPage(); watch(page);
    await page.goto(base); await page.waitForTimeout(200);
    await newPlayer(page, 0, 3, 'mimiusa');
    await page.locator('[data-act="select"]').click(); await page.locator('[data-stage="g3-kaki"]').click(); await page.waitForTimeout(100);
    for (let k = 0; k < 4; k++) await answerRight(page, false);
    const q = await cur(page); await choose(page, q, q.a, false); await page.waitForTimeout(100);
    await page.reload(); await page.waitForTimeout(300);
    await page.locator('[data-act="slots"]').click(); await page.locator('[data-slot="0"]').click(); await page.locator('[data-act="select"]').click();
    await page.locator('[data-stage="g3-kaki"]').click(); await page.waitForTimeout(200);
    const cleared = await page.locator('.ov:has-text("まほうが とけた")').count() === 1;
    await closeAfterClear(page, false);
    const pp = await player(page);
    ok(cleared && pp.friends['g3-kaki'] && pp.cleared['g3-kaki'] && !pp.battles['g3-kaki'], '最後の 問題に 正かいした 直後に 再読み込みしても、ステージに 入りなおすと クリアに なる（とちゅうで こわれない）');
    // フミネコの 見ぬく：もう まちがえた（おせない）選択肢では なく、おせる まちがいを けす
    await page.locator('[data-act="home"]').click(); await newPlayer(page, 1, 4, 'fumineko');
    await page.locator('[data-act="select"]').click(); await page.locator('[data-stage="g4-kaki"]').click(); await page.waitForTimeout(100);
    await page.evaluate(() => window.__kanji.setRand(() => 1));
    let q2 = await cur(page); await wrong(page, q2, q2.ch.find(c => c !== q2.a), false);
    const enabled = () => page.locator('.choices .btn:not([disabled])').count();
    const before = await enabled();
    await page.locator('#skill').click(); await page.waitForTimeout(100);
    ok((await enabled()) === before - 1, `見ぬく（4択）：おせる 選択肢が 1つ へる（${before} → ${await enabled()}）`);
    const live = await page.evaluate(() => { const K = window.__kanji, q = K.curQ(); return K.liveChoices().filter(k => q.ch[k] !== q.a && !K.B.ng.includes(q.ch[k])).length; });
    ok(live === 1 && await page.locator('#skill').isDisabled() === false, 'おせる まちがいが 1つ のこって いる');
    await page.locator('#skill').click(); await page.waitForTimeout(100);
    ok(await page.locator('#skill').isDisabled(), 'おせる まちがいが なくなったら 見ぬく（4択）は おせない');
    await ctx.close();
  }

  // ===== まとめ =====
  ok(external.length === 0, `外部への 通信が 0件（${external.slice(0, 3).join(' ')}）`);
  ok(errors.length === 0, `エラーが 0件（${errors.slice(0, 3).join(' / ')}）`);
  await browser.close(); srv.close();
  console.log(`\n結果：${pass} 件 OK、${fail} 件 NG`);
  process.exit(fail ? 1 : 0);
})();
