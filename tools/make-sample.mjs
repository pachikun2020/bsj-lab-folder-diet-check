// 架空の共有フォルダを作る（スクリーンショット・手動確認用）。使い方: node tests/make-sample.mjs <出力先>
import {mkdirSync, writeFileSync, utimesSync} from 'node:fs';
import {join} from 'node:path';
const out = process.argv[2]; if (!out) { console.error('usage: node make-sample.mjs <dir>'); process.exit(1); }
const old = new Date(Date.now() - 4.5 * 365 * 864e5), recent = new Date(Date.now() - 30 * 864e5);
let n = 0;
const put = (dir, name, when = recent) => { mkdirSync(dir, {recursive: true}); const p = join(dir, name); writeFileSync(p, ''); utimesSync(p, when, when); n++; };
const root = join(out, '架空商事_共有');
const depts = ['営業部', '経理部', '総務部', '開発部', '企画部'];
for (const d of depts) {
  put(join(root, d), '組織図.xlsx'); put(join(root, d), '議事録_20261105.docx'); put(join(root, d), '議事録_2026-11-12.docx'); put(join(root, d), '週報_R8.11.19.xlsx');
  for (let i = 1; i <= 6; i++) put(join(root, d, '資料'), `提案書_最終${i > 1 ? '_修正' + i : ''}.pptx`, i % 2 ? old : recent);
  put(join(root, d, '資料'), '提案書(1).pptx'); put(join(root, d, '資料'), '提案書_v2.pptx'); put(join(root, d, '資料'), '見積書_コピー.xlsx', old);
  put(join(root, d, '2024年度', '案件', 'A社', '見積', '旧', '2023', '下書き', 'メモ'), '最終版_確定.docx', old);
}
let deep = join(root, '営業部');
for (const s of ['2022', '共有', '過去分', '顧客', 'A社', '契約', '原本', 'バックアップ', '最新']) deep = join(deep, s);
put(deep, '契約書_最終_確定.pdf', old); put(deep, '契約書.pdf', old);
for (let i = 0; i < 420; i++) put(join(root, '総務部', '写真置き場'), `IMG_${1000 + i}.jpg`, i % 3 ? old : recent);
for (let i = 0; i < 140; i++) put(join(root, '経理部', '請求書'), `請求書_${202601 + (i % 12)}${String(i % 28 + 1).padStart(2, '0')}_${i}.pdf`);
for (const d of ['営業部', '経理部', '開発部']) put(join(root, d, '共通'), '議事録テンプレート.docx', old);
mkdirSync(join(root, '企画部', '空のフォルダ'), {recursive: true}); mkdirSync(join(root, '開発部', '未使用', '空2'), {recursive: true});
put(join(root, '開発部'), '.DS_Store'); put(join(root, '開発部'), 'Thumbs.db'); put(join(root, '開発部'), '~$仕様書.docx'); put(join(root, '開発部'), '<script>alert(1)<>.txt'); put(join(root, '開発部'), '=HYPERLINK(x).txt');
console.log('files:', n, '→', root);
