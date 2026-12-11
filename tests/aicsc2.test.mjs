// AI CSC 再点検の指摘が戻らないことを確かめる
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync, writeFileSync, cpSync, mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Stats} from '../analyze.mjs';
import {scan, fromEntry, fromHandle} from '../reader.mjs';
const noop = () => {};
const run = async node => { const stats = new Stats(); const leaves = await scan(node, {stats, ctl: {stopped: false}, onTick: noop}); return {stats, leaves, r: stats.snapshot()}; };
const file = name => ({name, isDir: false, file: async () => ({lastModified: 0})});
const dir = (name, kids) => ({name, isDir: true, children: async () => kids});

test('直下にしかファイルがなくても「一番深い場所」が出る。浅くする提案は出さない', async () => {
  const {r} = await run(dir('root', [file('a.txt'), file('b.txt')]));
  assert.deepEqual([r.depth.max, r.depth.path], [0, 'root']);
  assert.ok(!r.fix.some(x => x.type === 'depth'));
});

// ドロップ（entry）と「フォルダを選ぶ」（handle）の両方の読み方を、実物と同じ形の偽物で確かめる
const entryRoot = names => fromEntry({name: 'root', isDirectory: true, createReader: () => {
  let i = 0;
  return {readEntries: ok => { const batch = names.slice(i, i += 100).map(name => ({name, isDirectory: false})); queueMicrotask(() => ok(batch)); }};
}});
const handleRoot = names => fromHandle({name: 'root', kind: 'directory', values: async function* () { for (const name of names) yield {name, kind: 'file'}; }});
const junk = n => Array.from({length: n}, (_, i) => '~$tmp' + i);

for (const [label, make] of [['ドロップ', entryRoot], ['フォルダを選ぶ', handleRoot]]) {
  test(`除外ファイルが7万件を超えても、後ろのファイルを数えて「空」にしない（${label}）`, async () => {
    const {stats, r} = await run(make([...junk(80000), 'real.xlsx']));
    assert.deepEqual([r.files, r.junk, r.crowd.empty, stats.truncated], [1, 80000, [], false]);
  });
  test(`除外ファイルだけのフォルダは今までどおり「空」で、除外数も数える（${label}）`, async () => {
    const {r} = await run(make(['Thumbs.db', '.DS_Store']));
    assert.deepEqual([r.files, r.junk, r.crowd.empty], [0, 2, ['root']]);
  });
}

test('一覧を途中で打ち切ったフォルダは「空」にしない', async () => {
  const all = [...junk(70000).map(file), file('real.xlsx')];
  const root = {name: 'root', isDir: true, children: async (halt = () => false) => { const out = []; for (const c of all) { out.push(c); if (halt(out.length)) break; } return out; }};
  const {r} = await run(root);
  assert.deepEqual([r.crowd.empty, r.truncated], [[], true]);
});

const root = fileURLToPath(new URL('../', import.meta.url));
const copy = () => { const d = mkdtempSync(join(tmpdir(), 'fdc-build2-')); cpSync(root, d, {recursive: true, filter: s => !/\/(\.git|dist|shots|\.wrangler)(\/|$)/.test(s.slice(root.length - 1))}); return d; };
const build = d => execFileSync(process.execPath, [join(d, 'tools/build.mjs')], {stdio: 'pipe'});
const edit = (d, name, from, to) => { const p = join(d, name), s = readFileSync(p, 'utf8'); assert.ok(s.includes(from), from); writeFileSync(p, s.replace(from, to)); };

for (const [from, to] of [["'./icon.svg'", '"./icon.svg"'], ['bsj-fdc-shell-v1', 'bsj-fdc-shell-v2']]) {
  test(`sw.js の ${from} が書き換えられない時は、ビルドが失敗する`, () => {
    const d = copy(); edit(d, 'sw.js', from, to);
    assert.throws(() => build(d), /sw\.js/);
  });
}

test('CSP を応答ヘッダーにも付ける。sw.js には取得を止めない別の指定を付ける', () => {
  const d = copy(); build(d);
  const meta = readFileSync(join(d, 'index.html'), 'utf8').match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  const blocks = Object.fromEntries(readFileSync(join(d, 'dist/_headers'), 'utf8').trim().split(/\n(?=\/)/).map(b => { const [path, ...lines] = b.split('\n'); return [path, lines.map(l => l.trim())]; }));
  assert.ok(blocks['/*'].includes(`Content-Security-Policy: ${meta}; frame-ancestors 'none'`));
  assert.deepEqual(blocks['/sw.js'], ['! Content-Security-Policy', "Content-Security-Policy: default-src 'none'; connect-src 'self'"]);
});
