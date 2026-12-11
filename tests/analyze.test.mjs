import test from 'node:test';
import assert from 'node:assert/strict';
import {Stats, isVersioned, dateKinds, csvCell, toCsv, LIMIT} from '../analyze.mjs';
test('版の乱立の判定', () => {
  for (const n of ['提案書_最終.pptx', '見積_最新版.xlsx', 'a_FINAL.doc', 'レポート_v2.pdf', '資料（1）.docx', 'x (2).txt', 'コピー 〜.txt', 'Copy of a.txt', '旧資料.pdf', 'old_a.txt', '確定.pdf', '修正版.doc']) assert.ok(isVersioned(n), n);
  for (const n of ['golden.txt', 'folder.txt', 'copyright.pdf', 'report.pdf', 'v2.txt']) assert.ok(!isVersioned(n), n);
});
test('日付の書き方', () => {
  assert.deepEqual(dateKinds('議事録_20261129.docx'), ['ymd8']);
  assert.deepEqual(dateKinds('2026-11-29_a.txt'), ['sep']);
  assert.deepEqual(dateKinds('2026_11_29.txt'), ['sep']);
  assert.deepEqual(dateKinds('週報_R8.11.29.xlsx'), ['wareki']);
  assert.deepEqual(dateKinds('令和8年度.xlsx'), ['wareki']);
  assert.deepEqual(dateKinds('メモ_1129.txt'), ['md4']);
  assert.deepEqual(dateKinds('IMG_1129.jpg'), []);
  assert.deepEqual(dateKinds('abc.txt'), []);
});
test('集計：深さ・同じ名前・入れすぎ・空・除外', () => {
  const s = new Stats();
  s.addDir('r', 0); s.addDir('r/a', 1); s.addDir('r/a/b', 2); s.addDir('r/e', 1); s.markEmpty('r/e'); s.addDir('r/unread', 1);
  s.addFile('r', 'x.txt'); s.addFile('r/a/b', 'X.txt'); s.addFile('r/a/b', 'Ｘ.txt'); // 大小・全角は揃える
  assert.equal(s.addFile('r', '.DS_Store'), false); assert.equal(s.addFile('r', '~$a.docx'), false);
  for (let i = 0; i < 300; i++) s.addFile('r/a', 'f' + i);
  const r = s.snapshot(300);
  assert.equal(r.files, 303); assert.equal(r.junk, 2);
  assert.equal(r.depth.max, 2); assert.equal(r.same.n, 1); assert.equal(r.same.list[0].dirs.length, 3);
  assert.deepEqual(r.crowd.list.map(x => x.path), ['r/a']); assert.deepEqual(r.crowd.empty, ['r/e']);
  assert.equal(s.snapshot(100).crowd.list.length, 1); assert.equal(s.snapshot(1000).crowd.list.length, 0);
});
test('3年以上更新なし', () => {
  const s = new Stats(); const now = Date.now(); s.addDir('r', 0);
  s.addFile('r', 'a'); s.addFile('r', 'b');
  s.noteStat(now - 3 * 365 * 864e5 - 1, now); s.noteStat(now, now);
  assert.equal(s.snapshot().old.pct, 50);
});
test('3万件で止まる', () => {
  const s = new Stats(); s.addDir('r', 0);
  for (let i = 0; i < LIMIT + 5; i++) s.addFile('r', 'f' + i);
  assert.equal(s.files, LIMIT); assert.ok(s.truncated);
});
test('CSV：式インジェクション対策・BOM・引用', () => {
  assert.equal(csvCell('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"');
  for (const c of ['+1', '-1', '@a']) assert.equal(csvCell(c)[0], "'");
  assert.equal(csvCell('a,b'), '"a,b"');
  const s = new Stats(); s.addDir('=r', 0); s.addFile('=r', '-x_最終.txt');
  const csv = toCsv(s.snapshot(), {});
  assert.ok(csv.startsWith('﻿種類,パス,値'));
  assert.ok(!/(^|,)[=+\-@]/m.test(csv.split('\r\n').slice(1).join('\n')));
});

test('画面の説明は、実際に読むものと同じ（大きさは読まないので書かない）', async () => {
  const {readFileSync} = await import('node:fs');
  const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  assert.doesNotMatch(src('app.mjs').match(/^\s*privateFiles:.*$/m)[0], /大きさ|sizes|大小/);
  for (const f of ['app.mjs', 'reader.mjs']) assert.doesNotMatch(src(f), /\b(file|f)\.size\b/);
});
