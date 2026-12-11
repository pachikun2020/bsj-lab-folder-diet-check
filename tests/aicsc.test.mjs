// AI CSC 点検の指摘が戻らないことを確かめる
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync, cpSync, mkdtempSync, appendFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Stats, csvCell, DIR_LIMIT, LIMIT} from '../analyze.mjs';
import {scan, statAll, scanFiles, fromEntry} from '../reader.mjs';
const noop = () => {};
const io = (stats, ctl) => ({stats, ctl, onTick: noop});
const file = (name, lastModified = 0) => ({name, isDir: false, file: async () => ({lastModified})});
const bad = name => ({name, isDir: false, file: async () => { throw new Error('denied'); }});
const dir = (name, kids, hook) => ({name, isDir: true, children: async () => { hook?.(); return kids; }});

test('停止：順番待ちの読み取りを実行せず、件数も増えない', async () => {
  const stats = new Stats(), ctl = {stopped: false}; let calls = 0, filesAtStop = -1;
  const hook = () => { if (++calls === 50) { ctl.stopped = true; filesAtStop = stats.files; } };
  const subs = Array.from({length: 2000}, (_, i) => dir('s' + i, Array.from({length: 10}, (_, j) => file('f' + j)), hook));
  await scan(dir('root', subs, hook), io(stats, ctl));
  assert.equal(stats.files, filesAtStop);
  assert.ok(calls <= 50 + 16, 'reads after stop: ' + (calls - 50));
});
test('停止：大きな1フォルダの一覧取りも途中で打ち切る', async () => {
  let batches = 0; const ctl = {stopped: false};
  const reader = () => ({readEntries: ok => setTimeout(() => { if (++batches === 3) ctl.stopped = true; ok(batches > 1000 ? [] : [{name: 'a' + batches, isDirectory: false}]); })});
  await scan(fromEntry({name: 'r', isDirectory: true, createReader: reader}), io(new Stats(), ctl));
  assert.ok(batches <= 4, 'batches: ' + batches);
});
test('停止：日時の取得中に止めたら、それ以上は足さない', async () => {
  const stats = new Stats(), ctl = {stopped: false}; let n = 0;
  const leaf = {file: async () => { if (++n === 20) ctl.stopped = true; return {lastModified: 0}; }};
  await statAll(Array(500).fill(leaf), io(stats, ctl));
  assert.ok(stats.statDone <= 20, 'statDone: ' + stats.statDone);
});
test('フォルダ数の上限（ドロップ）：上限で打ち切り、数えた分のファイルは残る', async () => {
  const stats = new Stats(), ctl = {stopped: false};
  const subs = Array.from({length: DIR_LIMIT + 5000}, (_, i) => dir('d' + i, i < 3 ? [file('a')] : []));
  await scan(dir('root', subs), io(stats, ctl));
  assert.equal(stats.dirs.size, DIR_LIMIT);
  assert.ok(stats.truncated && stats.dirLimit);
  assert.equal(stats.files, 3);
});
test('フォルダ数の上限（フォルダを選ぶ）', async () => {
  const stats = new Stats({emptyKnown: false});
  const list = Array.from({length: LIMIT}, (_, i) => ({webkitRelativePath: `r/a${i}/b/c.txt`, lastModified: 0}));
  await scanFiles(list, io(stats, {stopped: false}));
  assert.equal(stats.dirs.size, DIR_LIMIT);
  assert.ok(stats.truncated && stats.dirLimit);
});
test('フォルダを選ぶ：除外ファイルが続いても画面に処理を返す（止められる）', async () => {
  const stats = new Stats(), ctl = {stopped: false}; let seen = 0;
  const list = Array.from({length: 5000}, () => ({get webkitRelativePath() { seen++; return 'r/.DS_Store'; }}));
  setTimeout(() => { ctl.stopped = true; });
  await scanFiles(list, io(stats, ctl));
  assert.ok(seen < 5000, 'seen: ' + seen);
});
test('CSV：改行と全角の記号で始まるセルも無効化する', () => {
  for (const v of ['\n=1', '＝1+1', '＋1', '－1', '＠x', '=1', '+1', '-1', '@x', '\t=1', '\r=1']) assert.ok(csvCell(v).replace(/^"/, '').startsWith("'"), JSON.stringify(v));
  assert.equal(csvCell('a=1'), 'a=1');
});
test('日時が読めない：全部失敗なら割合を出さない', async () => {
  const stats = new Stats(), ctl = {stopped: false};
  const leaves = await scan(dir('root', [bad('a'), bad('b'), bad('c')]), io(stats, ctl));
  await statAll(leaves, io(stats, ctl));
  const r = stats.snapshot();
  assert.equal(r.old.pct, null); assert.equal(r.old.failed, 3);
});
test('日時が読めない：分母は読めた件数だけ', async () => {
  const stats = new Stats(), ctl = {stopped: false};
  const leaves = await scan(dir('root', [file('old', 0), bad('x'), bad('y')]), io(stats, ctl));
  await statAll(leaves, io(stats, ctl));
  const r = stats.snapshot();
  assert.deepEqual([r.old.pct, r.old.done, r.old.failed], [100, 1, 2]);
});
const root = fileURLToPath(new URL('../', import.meta.url));
const build = dir => { execFileSync(process.execPath, [join(dir, 'tools/build.mjs')], {stdio: 'ignore'}); return f => readFileSync(join(dir, 'dist', f), 'utf8'); };
const copy = () => { const d = mkdtempSync(join(tmpdir(), 'fdc-build-')); cpSync(root, d, {recursive: true, filter: s => !/\/(\.git|dist|shots|\.wrangler)(\/|$)/.test(s.slice(root.length - 1))}); return d; };
const cacheName = sw => sw.match(/bsj-fdc-shell-[0-9a-f]{12}/)[0];
test('配信：HSTS があり、すべての http は Worker を通る', () => {
  const out = build(copy());
  assert.match(out('_headers'), /Strict-Transport-Security: max-age=31536000/);
  assert.match(readFileSync(join(root, 'wrangler.jsonc'), 'utf8'), /"run_worker_first": true/);
});
test('版番号：ヘッダーや sw.js だけの修正でも変わる', () => {
  const d = copy(); const a = cacheName(build(d)('sw.js'));
  const edit = (file, from, to) => { const p = join(d, file); const s = readFileSync(p, 'utf8'); assert.ok(s.includes(from), from); execFileSync(process.execPath, ['-e', 'require("fs").writeFileSync(process.argv[1], process.argv[2])', p, s.replace(from, to)]); };
  edit('tools/build.mjs', 'Referrer-Policy: no-referrer', 'Referrer-Policy: same-origin');
  const b = cacheName(build(d)('sw.js'));
  assert.notEqual(a, b);
  appendFileSync(join(d, 'sw.js'), '// changed\n');
  assert.notEqual(b, cacheName(build(d)('sw.js')));
});
test('Service Worker：更新したら古い保存を消してすぐ切り替える', async () => {
  const handlers = {}, store = new Set(['bsj-fdc-shell-old', 'bsj-fdc-shell-v1', 'other-app']); let skipped = 0, claimed = 0;
  const caches = {keys: async () => [...store], delete: async k => store.delete(k), open: async k => { store.add(k); return {addAll: async () => {}}; }};
  const self = {registration: {scope: 'https://x.test/'}, addEventListener: (t, f) => { handlers[t] = f; }, skipWaiting: () => skipped++, clients: {claim: async () => claimed++}};
  const src = readFileSync(join(root, 'sw.js'), 'utf8').replace('bsj-fdc-shell-v1', 'bsj-fdc-shell-new');
  new Function('self', 'caches', 'Request', 'URL', src)(self, caches, class { constructor(url) { this.url = url; } }, URL);
  for (const type of ['install', 'activate']) { let p; assert.ok(handlers[type], type); handlers[type]({waitUntil: x => { p = x; }}); await p; }
  assert.deepEqual([...store].sort(), ['bsj-fdc-shell-new', 'other-app']);
  assert.ok(skipped && claimed);
});
