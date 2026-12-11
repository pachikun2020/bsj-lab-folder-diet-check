// 受け入れ確認（開発用。配信しない）
// 使い方: node tools/accept.mjs <URL> <playwright-core を持つディレクトリ> <架空フォルダ> [実フォルダ 期待値JSON] [3万件超フォルダ]
import {createRequire} from 'node:module';
import {readFileSync, writeFileSync, readdirSync} from 'node:fs';
const [,, url, pw, sample, real, expectJson, big] = process.argv;
const require = createRequire(pw.replace(/\/?$/, '/'));
const {chromium} = require('playwright-core');
const browser = await chromium.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  // 公開直後で手元の DNS が古いときは FDC_IP=<公開 DNS の IP> を指定する（TLS の検証はホスト名のまま）
  // 手元の wrangler dev（自己署名の https）で確かめるときは FDC_INSECURE=1
  args: [...(process.env.FDC_IP ? [`--host-resolver-rules=MAP ${new URL(url).hostname} ${process.env.FDC_IP}`] : []), ...(process.env.FDC_INSECURE ? ['--ignore-certificate-errors'] : [])]});
let failed = 0;
const check = (ok, label, extra = '') => { if (!ok) failed++; console.log((ok ? 'PASS ' : 'FAIL ') + label + (extra ? ' | ' + extra : '')); };
async function open(opts = {}) {
  const ctx = await browser.newContext({viewport: {width: 1365, height: 900}, acceptDownloads: true, ...opts});
  const page = await ctx.newPage();
  const seen = {logs: [], reqs: [], dialogs: 0};
  page.on('console', m => seen.logs.push(m.type() + ': ' + m.text()));
  page.on('pageerror', e => seen.logs.push('pageerror: ' + e.message));
  page.on('dialog', d => { seen.dialogs++; d.dismiss(); });
  const res = await page.goto(url, {waitUntil: 'networkidle'});
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(500);
  ctx.on('request', r => seen.reqs.push(r.url()));
  return {ctx, page, seen, res, cdp: await ctx.newCDPSession(page)};
}
async function drop(s, path) {
  const b = await s.page.locator('#drop').boundingBox(); const x = b.x + b.width / 2, y = b.y + 60;
  const data = {items: [], files: [path], dragOperationsMask: 1};
  for (const type of ['dragEnter', 'dragOver', 'drop']) await s.cdp.send('Input.dispatchDragEvent', {type, x, y, data});
}
const status = s => s.page.locator('#status').textContent();
const waitStatus = (s, re) => s.page.waitForFunction(src => new RegExp(src).test(document.getElementById('status').textContent), re.source, {timeout: 120000, polling: 50});
const nums = s => s.page.evaluate(() => {
  const n = t => Number(String(t).replace(/,/g, ''));
  const v = [...document.querySelectorAll('.cards .card .v')].map(e => e.firstChild.textContent);
  const sum = [...document.querySelectorAll('.sum div')].map(d => ({v: d.querySelector('b').textContent, l: d.childNodes[1].textContent}));
  const get = l => n(sum.find(x => x.l === l)?.v ?? 0);
  return {files: get('ファイル'), folders: get('フォルダ'), junk: get('除外'), unreadable: get('読めなかった'), maxDepth: n(v[0]), ver: n(v[1]), same: n(v[2]), oldPct: n(v[3]), over: n(v[4].split('/')[0]), empty: v[4].split('/')[1].trim()};
});

// 1 読み込みとドロップ（架空フォルダ）
let s = await open();
check(s.res.status() === 200, 'トップが 200', String(s.res.status()));
await drop(s, sample); await waitStatus(s, /数え終わりました/);
let r = await nums(s);
check(r.files > 600 && r.maxDepth === 10 && r.empty === '2', '架空フォルダで6項目が出る', JSON.stringify(r));
const text = await s.page.locator('#out').innerText();
await s.page.locator('.card details summary').nth(1).click();
check(s.seen.dialogs === 0 && (await s.page.evaluate(() => document.querySelectorAll('#out script').length)) === 0, '<script> を含むファイル名を実行しない');
await s.page.locator('#thr').selectOption('100'); await s.page.waitForTimeout(200);
check((await nums(s)).over > r.over, '「入れすぎ」の設定で数がその場で変わる');
const [dl] = await Promise.all([s.page.waitForEvent('download'), s.page.getByText('CSV で書き出す').click()]);
const csv = readFileSync(await dl.path(), 'utf8');
const cells = csv.slice(1).split('\r\n').flatMap(l => l.split(','));
check(csv.startsWith('﻿種類,パス,値') && !cells.some(c => /^"?[=+\-@]/.test(c)), 'CSV：BOM と式の対策', csv.split('\r\n').length + ' 行');
check(csv.includes('CANARY_fdc_9b2'), 'CSV にはパス（ファイル名）が入る');
const store = await s.page.evaluate(async () => ({local: localStorage.length, session: sessionStorage.length, idb: (await indexedDB.databases()).length, cookie: document.cookie, url: location.href,
  cached: (await Promise.all((await caches.keys()).map(async k => (await (await caches.open(k)).keys()).map(q => new URL(q.url).pathname)))).flat()}));
check(!store.local && !store.session && !store.idb && !store.cookie && !store.url.includes('CANARY'), '保存なし（localStorage・IndexedDB・Cookie・URL）', JSON.stringify({...store, cached: undefined}));
check(store.cached.every(p => /^\/($|[\w.-]+\.(mjs|css|svg|png|webmanifest)$)/.test(p)), 'Service Worker が保存するのはアプリ本体だけ', store.cached.join(' '));
check(s.seen.reqs.filter(u => !u.startsWith('blob:')).length === 0, 'フォルダ操作中の通信 0 件', JSON.stringify(s.seen.reqs));
check(!s.seen.logs.length, 'コンソール出力・エラー 0 件', JSON.stringify(s.seen.logs));
for (const lang of ['en', 'zh', 'ja']) {
  await s.page.locator(`[data-lang=${lang}]`).click();
  const body = await s.page.locator('body').innerText();
  check(!/undefined|\{\d\}/.test(body), '言語切替 ' + lang);
}
await s.page.locator('#clear').click();
check((await s.page.locator('#out').innerText()) === '' && /フォルダを渡すと/.test(await status(s)), 'クリアで破棄');
await drop(s, sample + '/営業部/組織図.xlsx'); await s.page.waitForTimeout(300);
check(/フォルダをドロップしてください/.test(await status(s)), 'ファイルのドロップは案内を出す');
// 2 オフライン
await s.ctx.setOffline(true); await s.page.reload(); await drop(s, sample); await waitStatus(s, /数え終わりました/);
check((await nums(s)).files === r.files, 'オフラインで再読み込みして数えられる');
await s.ctx.close();
// 2b 応答ヘッダーの CSP
s = await open();
const csp = s.res.headers()['content-security-policy'] || '';
check(csp.includes("connect-src 'none'") && csp.includes("frame-ancestors 'none'"), 'CSP が応答ヘッダーにもある', csp.slice(0, 60));
await s.ctx.close();
// 2c フォルダを選ぶ（Chrome・Edge の読み方）。選択の窓は自動操作できないので、窓が返すフォルダだけを差し替える
const tree = readdirSync(sample, {recursive: true, withFileTypes: true}).map(d => ({dir: d.isDirectory(), path: (d.parentPath + '/' + d.name).slice(sample.replace(/\/$/, '').length + 1)}));
s = await open();
await s.page.evaluate(async ({tree, name}) => {
  const top = await (await navigator.storage.getDirectory()).getDirectoryHandle(name, {create: true});
  for (const e of tree) {
    const parts = e.path.split('/'); const leaf = parts.pop(); let h = top;
    for (const part of parts) h = await h.getDirectoryHandle(part, {create: true});
    await h[e.dir ? 'getDirectoryHandle' : 'getFileHandle'](leaf, {create: true});
  }
  window.showDirectoryPicker = async () => top;
}, {tree, name: sample.replace(/\/$/, '').split('/').pop()});
await s.page.locator('#choose').click(); await waitStatus(s, /数え終わりました/);
const h = await nums(s);
check(['files', 'folders', 'junk', 'maxDepth', 'ver', 'same', 'over', 'empty'].every(k => h[k] === r[k]), '「フォルダを選ぶ」（順に読む）でドロップと同じ数', JSON.stringify(h));
check(s.seen.reqs.length === 0 && !s.seen.logs.length, '同：通信・ログ 0 件', JSON.stringify([s.seen.reqs, s.seen.logs.slice(0, 3)]));
// 上限と停止（作り物のフォルダ：1,000個 × 40件）
await s.page.locator('#clear').click();
await s.page.evaluate(() => {
  const dir = (name, n, make) => ({name, kind: 'directory', values: async function* () { for (let i = 0; i < n; i++) { if (i % 20 === 0) await new Promise(done => setTimeout(done)); yield make(i); } }});
  const leaf = i => ({name: 'f' + i + '.txt', kind: 'file', getFile: async () => ({lastModified: 0})});
  window.showDirectoryPicker = async () => dir('big', 1000, i => dir('d' + i, 40, leaf));
});
await s.page.locator('#choose').click(); await waitStatus(s, /3万件で止めました/);
check((await nums(s)).files === 30000, '「フォルダを選ぶ」でも3万件で止まる');
await s.page.locator('#clear').click();
await s.page.locator('#choose').click(); await s.page.locator('#stop').click();
const stopped = (await nums(s)).files; await s.page.waitForTimeout(1500);
check(/止めました/.test(await status(s)) && stopped < 30000 && stopped === (await nums(s)).files, '「フォルダを選ぶ」の直後でも「止める」が効く', stopped + '件');
// 取り消し／使えない場合
await s.page.locator('#clear').click();
const idle = await status(s);
let choosers = 0; s.page.on('filechooser', () => choosers++);
await s.page.evaluate(() => { window.showDirectoryPicker = async () => { throw new DOMException('cancel', 'AbortError'); }; });
await s.page.locator('#choose').click(); await s.page.waitForTimeout(500);
check(choosers === 0 && (await status(s)) === idle, '選択を取り消したら何もしない');
await s.page.evaluate(() => { window.showDirectoryPicker = async () => { throw new DOMException('blocked', 'SecurityError'); }; });
await s.page.locator('#choose').click(); await s.page.waitForTimeout(500);
check(choosers === 1, '順に読む方式が使えない設定では、従来の選び方に切り替わる');
await s.page.evaluate(() => { window.showDirectoryPicker = undefined; });
await s.page.locator('#choose').click(); await s.page.waitForTimeout(500);
check(choosers === 2, '順に読む方式がないブラウザは、従来の選び方');
await s.ctx.close();
// 3 フォルダを選ぶ（従来の選び方）
s = await open();
await s.page.addInitScript(() => Object.defineProperty(navigator, 'userAgentData', {get: () => ({platform: 'Windows'})}));
await s.page.reload({waitUntil: 'networkidle'});
check((await s.page.locator('#drop h2').textContent()).startsWith('フォルダを選ぶか'), 'Windows では「選ぶ」を主にした見出し');
await s.page.locator('#files').setInputFiles(sample); await waitStatus(s, /数え終わりました/);
const p = await nums(s);
check(p.files === r.files && p.maxDepth === r.maxDepth && p.ver === r.ver && p.same === r.same && p.oldPct === r.oldPct && p.empty === '?', '「フォルダを選ぶ」でドロップと同じ数', JSON.stringify(p));
await s.ctx.close();
// 4 390px
s = await open({viewport: {width: 390, height: 844}});
await drop(s, sample); await waitStatus(s, /数え終わりました/);
const w = await s.page.evaluate(() => document.documentElement.scrollWidth);
check(w <= 390, '390px で横にはみ出さない', 'scrollWidth=' + w);
await s.ctx.close();
// 5 実フォルダ
if (real) {
  s = await open();
  const t0 = Date.now(); await drop(s, real); await waitStatus(s, /ここまで|数え終わりました/); const first = Date.now() - t0;
  await waitStatus(s, /数え終わりました|止めました/); const all = Date.now() - t0;
  const got = await nums(s), exp = JSON.parse(expectJson);
  const diff = Object.keys(exp).filter(k => Number(got[k]) !== exp[k]).map(k => `${k}: 画面 ${got[k]} / 別集計 ${exp[k]}`);
  check(!diff.length, '実フォルダが別集計と一致', diff.join(', ') || JSON.stringify(got));
  console.log(`     実フォルダ: 最初の結果 ${first}ms・全部 ${all}ms・読めなかった ${got.unreadable}`);
  check(s.seen.reqs.length === 0 && !s.seen.logs.length, '実フォルダ：通信・ログ 0 件', JSON.stringify([s.seen.reqs, s.seen.logs.slice(0, 3)]));
  await s.ctx.close();
}
// 6 3万件の安全弁と「止める」
if (big) {
  s = await open();
  let t0 = Date.now(); await drop(s, big); await waitStatus(s, /ここまで|止めました/); const first = Date.now() - t0;
  await waitStatus(s, /3万件で止めました/); const got = await nums(s);
  check(got.files === 30000 && Number.isFinite(got.oldPct) && first < 5000, '3万件で止まり、そこまでの結果が出る', `最初 ${first}ms・全部 ${Date.now() - t0}ms・④ ${got.oldPct}%`);
  await s.page.locator('#clear').click();
  await drop(s, big); await s.page.locator('#stop').click(); await waitStatus(s, /止めました/);
  const a = await status(s); await s.page.waitForTimeout(1500);
  check(a === await status(s) && await s.page.locator('#stop').isHidden(), '「止める」で止まる', a + ' / ' + (await nums(s)).files + '件');
  await s.ctx.close();
}
await browser.close();
console.log(failed ? `NG: ${failed} 件` : 'ALL PASS');
process.exit(failed ? 1 : 0);
