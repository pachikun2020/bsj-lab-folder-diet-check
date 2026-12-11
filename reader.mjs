// フォルダの読み取り。ファイルの中身は読まない（名前・置き場所・更新日時のみ）。
import {Stats, LIMIT, DIR_LIMIT, JUNK} from './analyze.mjs';
export const CONC = 16;
// 1つのフォルダから一覧を取る件数の上限（ファイルとフォルダの上限に、除外分の余裕を足した値）
const LIST_CAP = LIMIT + DIR_LIMIT + 10000;
const gate = n => { let active = 0; const q = []; const next = () => { if (active < n && q.length) { active++; q.shift()(); } };
  return fn => new Promise((res, rej) => { q.push(() => fn().then(res, rej).finally(() => { active--; next(); })); next(); }); };
// 数えないファイル（Thumbs.db 等）は件数だけ控えて一覧に入れない。打ち切りの上限は、数える対象だけで測る
const isJunkFile = (name, isDir) => !isDir && JUNK.test(name);
const listing = () => { const out = []; out.junk = 0; return out; };
const readAll = (reader, halt) => new Promise((res, rej) => { const acc = listing(); const step = () => reader.readEntries(es => { if (!es.length) return res(acc); for (const x of es) { if (isJunkFile(x.name, x.isDirectory)) acc.junk++; else acc.push(x); } if (halt(acc.length)) return res(acc); step(); }, rej); step(); });
export const fromEntry = e => ({name: e.name, isDir: e.isDirectory, children: async (halt = () => false) => { const es = await readAll(e.createReader(), halt); const out = es.map(fromEntry); out.junk = es.junk; return out; }, file: () => new Promise((r, j) => e.file(r, j))});
export const fromHandle = h => ({name: h.name, isDir: h.kind === 'directory',
  children: async (halt = () => false) => { const out = listing(); for await (const c of h.values()) { if (isJunkFile(c.name, c.kind === 'directory')) out.junk++; else out.push(fromHandle(c)); if (halt(out.length)) break; } return out; },
  file: () => h.getFile()});
// entries 系（fromEntry / fromHandle）を読む。root が読めなければ例外を投げる（呼び出し側で別の読み方に切り替える）
export async function scan(root, {stats, ctl, onTick}) {
  const read = gate(CONC), leaves = [];
  const done = () => ctl.stopped || ctl.limit;
  // 順番待ちの読み取りは、実行する直前にも停止を確かめる（積んだ分が読み続けないように）
  const kids = n => read(() => done() ? Promise.resolve(null) : n.children(len => done() || len >= LIST_CAP));
  async function walk(node, path, depth) {
    if (done() || !stats.addDir(path, depth)) return;
    let list;
    try { list = await kids(node); } catch (e) { if (depth === 0) throw e; stats.unreadable++; return; }
    if (!list || done()) return;
    stats.junk += list.junk || 0;
    const subs = [];
    // 途中で打ち切った一覧は、中身が分からないので「空」と判定しない
    if (list.length >= LIST_CAP) stats.truncated = true;
    else if (list.every(c => !c.isDir && JUNK.test(c.name))) stats.markEmpty(path);
    for (const c of list) {
      if (c.isDir) { subs.push(c); continue; }
      if (JUNK.test(c.name)) { stats.junk++; continue; }
      if (stats.files >= LIMIT) { stats.truncated = true; ctl.limit = true; break; }
      stats.addFile(path, c.name); leaves.push(c);
    }
    onTick();
    await Promise.all(subs.map(s => walk(s, path + '/' + s.name, depth + 1)));
  }
  await walk(root, root.name, 0);
  return leaves;
}
export async function statAll(leaves, {stats, ctl, onTick}) {
  const now = Date.now(); let i = 0, tick = 0;
  const worker = async () => { while (i < leaves.length && !ctl.stopped) { const l = leaves[i++];
    try { const f = await l.file(); if (ctl.stopped) return; stats.noteStat(f.lastModified, now); } catch { if (ctl.stopped) return; stats.noteStatFailure(); stats.unreadable++; }
    if (++tick % 200 === 0) onTick(); } };
  await Promise.all(Array.from({length: Math.min(CONC, leaves.length)}, worker));
}
// 「フォルダを選ぶ」（input webkitdirectory）：日時は最初から分かっている。空フォルダは見えない
export async function scanFiles(fileList, {stats, ctl, onTick}) {
  const now = Date.now(); let n = 0;
  for (const f of fileList) {
    // 数えないファイルが続いても、定期的に画面へ処理を返す（「止める」を押せるように）
    if (++n % 1000 === 0) { onTick(); await new Promise(r => setTimeout(r)); }
    if (ctl.stopped) break;
    const parts = (f.webkitRelativePath || f.name).split('/');
    const name = parts.pop();
    let registered = true;
    for (let d = 0; registered && d < parts.length; d++) registered = !!stats.addDir(parts.slice(0, d + 1).join('/'), d);
    if (!registered) continue;
    if (JUNK.test(name)) { stats.junk++; continue; }
    if (stats.files >= LIMIT) { stats.truncated = true; break; }
    if (stats.addFile(parts.join('/'), name)) stats.noteStat(f.lastModified, now);
  }
}
export {Stats};
