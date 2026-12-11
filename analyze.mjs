// FDC の数え方。名前・置き場所・更新日時だけを扱う（ファイルの中身は扱わない）。
export const LIMIT = 30000;          // 安全弁
export const DIR_LIMIT = 30000;    // フォルダ数の安全弁
export const OLD_MS = 3 * 365 * 864e5;
export const DEEP = 5;
export const JUNK = /^(thumbs\.db|desktop\.ini|\.ds_store)$|^~\$/i;
export const norm = s => s.normalize('NFKC').toLowerCase();
export const stem = name => { const i = name.lastIndexOf('.'); return i > 0 ? name.slice(0, i) : name; };
const VER = /最終|最新|修正|確定|final|_v\d+|\(\d+\)|コピー|(?<![a-z])copy(?![a-z])|旧|(?<![a-z])old(?![a-z])/;
const DATES = [
  ['ymd8', /(?<!\d)(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])(?!\d)/],
  ['sep', /(?<!\d)(?:19|20)\d{2}[-_.](?:0?[1-9]|1[0-2])[-_.](?:0?[1-9]|[12]\d|3[01])(?!\d)|(?<!\d)(?:19|20)\d{2}年\d{1,2}月\d{1,2}日?/],
  ['wareki', /(?<![a-z])(?:r|h)\d{1,2}[.\-_]\d{1,2}[.\-_]\d{1,2}(?!\d)|(?:令和|平成)\d{1,2}年/],
  ['md4', /(?<!\d)(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])(?!\d)/]
];
export const isVersioned = name => VER.test(norm(stem(name)));
const CAMERA = /^(img|dsc[nf]?|pxl|mvi|dji|photo|image|p)[_\- ]?\d+/;  // カメラの連番（IMG_1130 など）は日付の「1129 型」と見なさない
export const dateKinds = name => { const n = norm(stem(name)); return DATES.filter(([k, re]) => re.test(n) && !(k === 'md4' && CAMERA.test(n))).map(([k]) => k); };

export class Stats {
  constructor({emptyKnown = true} = {}) {
    this.emptyKnown = emptyKnown;
    this.files = 0; this.junk = 0; this.unreadable = 0;
    this.dirs = new Map();       // path -> {depth, files, subdirs}
    this.names = new Map();      // norm(name) -> {name, dirs[]}
    this.versioned = [];         // {dir, name}
    this.dateKinds = new Map();  // kind -> {n, example}
    this.statDone = 0; this.statFailed = 0; this.old = 0;
    this.truncated = false; this.dirLimit = false;
  }
  addDir(path, depth) {
    if (this.dirs.has(path)) return this.dirs.get(path);
    if (this.dirs.size >= DIR_LIMIT) { this.truncated = true; this.dirLimit = true; return null; }
    const d = {depth, files: 0, subdirs: 0};
    this.dirs.set(path, d);
    const i = path.lastIndexOf('/');
    if (i > 0) { const p = this.dirs.get(path.slice(0, i)); if (p) p.subdirs++; }
    return d;
  }
  // 中を読み終えて何も無かったフォルダだけを「空」とする（未読・読めなかったフォルダは数えない）
  markEmpty(path) { const d = this.dirs.get(path); if (d) d.empty = true; }
  addFile(dir, name) {
    if (JUNK.test(name)) { this.junk++; return false; }
    if (this.files >= LIMIT) { this.truncated = true; return false; }
    this.files++;
    const d = this.dirs.get(dir); if (d) d.files++;
    const key = norm(name);
    const g = this.names.get(key);
    if (g) g.dirs.push(dir); else this.names.set(key, {name, dirs: [dir]});
    if (isVersioned(name)) this.versioned.push({dir, name});
    for (const k of dateKinds(name)) {
      const e = this.dateKinds.get(k);
      if (e) e.n++; else this.dateKinds.set(k, {n: 1, example: dir + '/' + name});
    }
    return true;
  }
  noteStat(lastModified, now) {
    if (!Number.isFinite(lastModified)) return this.noteStatFailure();
    this.statDone++;
    if (now - lastModified > OLD_MS) this.old++;
  }
  // 読めなかったものは割合の分母に入れない（「古くない」と数えない）
  noteStatFailure() { this.statDone++; this.statFailed++; }
  snapshot(threshold = 300) {
    const dirs = [...this.dirs];
    const withFiles = dirs.filter(([, d]) => d.files > 0);
    let maxDepth = 0, deepest = '';
    for (const [p, d] of withFiles) if (!deepest || d.depth > maxDepth) { maxDepth = d.depth; deepest = p; }   // 直下だけでも場所を出す
    let over5 = 0;
    for (const [, d] of withFiles) if (d.depth > DEEP) over5 += d.files;
    const deepList = withFiles.filter(([, d]) => d.depth > DEEP).sort((a, b) => b[1].depth - a[1].depth).map(([p, d]) => ({path: p, depth: d.depth, files: d.files}));
    const verBy = new Map();
    for (const v of this.versioned) verBy.set(v.dir, (verBy.get(v.dir) || 0) + 1);
    const verDirs = [...verBy].sort((a, b) => b[1] - a[1]).map(([path, n]) => ({path, n}));
    const same = [...this.names.values()].filter(g => g.dirs.length > 1).sort((a, b) => b.dirs.length - a.dirs.length);
    const crowd = dirs.map(([p, d]) => ({path: p, n: d.files + d.subdirs})).filter(x => x.n >= threshold).sort((a, b) => b.n - a.n);
    const empty = this.emptyKnown ? dirs.filter(([, d]) => d.empty).map(([p]) => p) : [];
    const kinds = [...this.dateKinds].map(([kind, v]) => ({kind, ...v}));
    const fix = [];
    if (this.files) {
      if (maxDepth > 0) fix.push({type: 'depth', path: deepest, n: maxDepth});
      if (verDirs[0]) fix.push({type: 'ver', path: verDirs[0].path, n: verDirs[0].n});
      if (same[0]) fix.push({type: 'same', name: same[0].name, n: same[0].dirs.length});
    }
    return {
      files: this.files, folders: this.dirs.size, junk: this.junk, unreadable: this.unreadable, truncated: this.truncated,
      depth: {max: maxDepth, path: deepest, over5, list: deepList},
      ver: {n: this.versioned.length, dirs: verDirs, files: this.versioned},
      same: {n: same.length, list: same},
      old: {done: this.statDone - this.statFailed, failed: this.statFailed, old: this.old, pct: this.statDone > this.statFailed ? Math.round(100 * this.old / (this.statDone - this.statFailed)) : null},
      crowd: {threshold, list: crowd, empty, emptyKnown: this.emptyKnown},
      dates: {kinds, mixed: kinds.length >= 2},
      fix
    };
  }
}

// CSV の式インジェクション対策：セルが = + - @（全角も）・タブ・改行で始まる場合は ' を前置する
export const csvCell = v => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r\n＝＋－＠]/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
export function toCsv(r, label) {
  const rows = [['種類', 'パス', '値']];
  const add = (k, p, v = '') => rows.push([label[k] || k, p, v]);
  add('files', '', r.files); add('folders', '', r.folders); add('junk', '', r.junk); add('unreadable', '', r.unreadable);
  add('depth', r.depth.path, r.depth.max);
  for (const x of r.depth.list) add('depth5', x.path, x.depth);
  for (const x of r.ver.files) add('ver', x.dir + '/' + x.name);
  for (const g of r.same.list) for (const d of g.dirs) add('same', d + '/' + g.name, g.dirs.length);
  if (r.old.pct !== null) add('old', '', r.old.pct + '%');
  for (const x of r.crowd.list) add('crowd', x.path, x.n);
  for (const p of r.crowd.empty) add('empty', p);
  for (const k of r.dates.kinds) add('date_' + k.kind, k.example, k.n);
  return '﻿' + rows.map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
