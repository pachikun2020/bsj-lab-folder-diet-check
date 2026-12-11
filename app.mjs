import {Stats, toCsv, LIMIT} from './analyze.mjs';
import {scan, statAll, scanFiles, fromEntry, fromHandle} from './reader.mjs';

const L = ['ja', 'en', 'zh'];
const copy = {
  product: ['フォルダダイエットチェック', 'FOLDER DIET CHECK', '文件夹瘦身检查'],
  title: ['階層深すぎ、何回クリックする？', 'Too many folders deep — how many clicks?', '目录太深，要点几次才找到？'],
  intro: ['共有フォルダの「探しにくさ」を数字で見ます。直すのは人。FDC は気づくところまでです。', 'See how hard your shared folder is to navigate, in numbers. People do the fixing; FDC only helps you notice.', '用数字看看共享文件夹有多难找。整理由人来做，FDC 只负责让你发现问题。'],
  drop: ['フォルダをここにドロップ', 'Drop a folder here', '将文件夹拖到这里'],
  dropWin: ['フォルダを選ぶか、ここにドロップ', 'Choose a folder, or drop it here', '选择文件夹，或拖到这里'],
  choose: ['フォルダを選ぶ', 'Choose a folder', '选择文件夹'],
  local: ['この端末の中だけで数えます。', 'Everything is counted on this device.', '全部在此设备上统计。'],
  privateFiles: ['読むのは名前・置き場所・更新日時だけ。\nファイルの中身は開きません。ネットにも送りません。\n消さない・動かさない・名前も変えません。', 'Only names, locations and modified times are read.\nFile contents are never opened or sent anywhere.\nNothing is deleted, moved or renamed.', '只读取名称、位置和修改时间。\n不打开文件内容，也不上传。\n不删除、不移动、不重命名。'],
  pickNote: ['「フォルダを選ぶ」では、ブラウザに「アップロード」と表示されることがありますが、送信はしません。', 'The browser may say "upload" when you choose a folder. Nothing is sent.', '选择文件夹时浏览器可能提示“上传”，但不会发送任何数据。'],
  pcOnly: ['スマホではフォルダを渡せません。PC で使ってください。', 'Phones cannot hand over a folder. Please use a PC.', '手机无法提供文件夹，请使用电脑。'],
  result: ['結果', 'Results', '结果'], clear: ['クリア', 'Clear', '清除'],
  idle: ['フォルダを渡すと、ここに結果が出ます。', 'Hand over a folder to see results here.', '提供文件夹后，结果会显示在这里。'],
  counting: ['数えています… {0}件', 'Counting… {0} files', '正在统计… {0} 个文件'],
  partial: ['ここまで {0}件の結果です。続きを数えています…', 'Results so far: {0} files. Still counting…', '目前 {0} 个文件的结果，仍在统计…'],
  stating: ['更新日時を数えています… {0} / {1}', 'Reading modified times… {0} / {1}', '正在读取修改时间… {0} / {1}'],
  done: ['数え終わりました（全部で {0}秒）', 'Done ({0} s in total)', '统计完成（共 {0} 秒）'],
  stopped: ['止めました。ここまでの結果です。', 'Stopped. These are the results so far.', '已停止。以下为目前的结果。'],
  limit: ['3万件で止めました。ここまでの結果です。', 'Stopped at 30,000 files. These are the results so far.', '已在 3 万个文件处停止，以下为目前的结果。'],
  limitDirs: ['フォルダが3万個を超えたため、そこまでの結果です。', 'More than 30,000 folders: these are partial results.', '文件夹超过 3 万个，以下为部分结果。'],
  peek: ['ここまでの結果を見る', 'See results so far', '查看目前的结果'], stop: ['止める', 'Stop', '停止'],
  notFolder: ['フォルダをドロップしてください（ファイルではなく、フォルダを1つ）。', 'Please drop one folder (not files).', '请拖入一个文件夹（而不是文件）。'],
  unreadable: ['このフォルダは読めませんでした。「フォルダを選ぶ」をお試しください。', 'This folder could not be read. Try "Choose a folder".', '无法读取此文件夹，请尝试“选择文件夹”。'],
  empty: ['数えられるファイルがありませんでした。', 'No countable files were found.', '没有可统计的文件。'],
  files: ['ファイル', 'files', '文件'], folders: ['フォルダ', 'folders', '文件夹'], excluded: ['除外', 'excluded', '已排除'], skipped: ['読めなかった', 'unreadable', '无法读取'],
  deepest: ['一番深いところ', 'Deepest', '最深'], levelsUnit: ['階層', ' levels', ' 层'],
  sumNote: ['除外＝Thumbs.db・desktop.ini・.DS_Store・~$ で始まる一時ファイル', 'Excluded = Thumbs.db, desktop.ini, .DS_Store, ~$ temp files', '已排除 = Thumbs.db、desktop.ini、.DS_Store、以 ~$ 开头的临时文件'],
  c1: ['一番深いところ', 'Deepest location', '最深的位置'], c1d: ['{0}階層を超えるファイル {1}件', '{1} files deeper than {0} levels', '超过 {0} 层的文件 {1} 个'],
  c2: ['「最終」「最新」「確定」などが付いた名前', 'Names like "final", "latest", "copy"', '带有“最终”“最新”“copy”等字样的名称'], c2d: ['一番多いフォルダ：{0}（{1}個）', 'Most in: {0} ({1})', '最多的文件夹：{0}（{1} 个）'],
  c3: ['同じ名前のファイル', 'Same file name in 2+ places', '多处同名的文件'], c3d: ['一番多い名前：{0}（{1}か所）', 'Most common: {0} ({1} places)', '最多的名称：{0}（{1} 处）'],
  c3f: ['中身が同じかどうかは FVC で確かめられます', 'Check whether contents match with FVC', '内容是否相同可用 FVC 确认'],
  c4: ['3年以上更新されていないファイル', 'Not modified for 3+ years', '3 年以上未更新的文件'], c4ref: ['参考', 'for reference', '仅供参考'], c4d: ['{0} / {1}件（更新日時は目安です。読むだけの資料は古くて正常です）', '{0} / {1} files (times are approximate; reference docs are fine being old)', '{0} / {1} 个文件（时间仅供参考；只读资料旧是正常的）'], c4w: ['数えています…', 'Counting…', '统计中…'], c4x: ['途中で止めたため、数えていません', 'Not counted (stopped early)', '已提前停止，未统计'], c4f: ['更新日時を読めなかったため、出せません', 'Modified times could not be read', '无法读取修改时间，无法统计'], c4s: ['日時を読めなかった {0}件は除いています', '{0} files with unreadable times are left out', '已排除 {0} 个无法读取时间的文件'],
  c5: ['入れすぎのフォルダ ／ 空のフォルダ', 'Overcrowded folders / empty folders', '过满的文件夹 / 空文件夹'], c5thr: ['{0}件以上', '{0}+ items', '{0} 项以上'], c5d: ['入れすぎ：{0}（{1}件）', 'Most items: {0} ({1})', '最多：{0}（{1} 项）'], c5ne: ['空のフォルダは、フォルダを選ぶ方法では数えられません', 'Empty folders are not visible when using "Choose a folder"', '使用“选择文件夹”时无法统计空文件夹'],
  c6: ['日付の書き方', 'Date styles in names', '名称中的日期写法'], c6none: ['名前に日付なし', 'no dates in names', '名称中没有日期'], c6one: ['そろっています', 'consistent', '写法一致'], c6mix: ['混在', 'mixed', '混用'],
  d_ymd8: ['20261129 型', '20261129', '20261129'], d_sep: ['2026-11-29 型', '2026-11-29', '2026-11-29'], d_wareki: ['R8.11.29・令和8年 型', 'R8.11.29 (Japanese era)', 'R8.11.29（日本年号）'], d_md4: ['1129 型', '1129', '1129'],
  unitFile: ['個', '', '个'], unitSet: ['組', '', '组'], unitDir: ['個', '', '个'], unitKinds: ['種類', ' kinds', ' 种'],
  list: ['場所を見る', 'Show locations', '查看位置'], more: ['ほか {0}件は CSV に出ます', '{0} more are in the CSV', '另有 {0} 项见 CSV'],
  fixTitle: ['まず直すならここ3つ', 'Where to start: top 3', '先整理这 3 处'],
  fixDepth: ['一番深い場所（{1}階層）：{0}', 'Deepest place ({1} levels): {0}', '最深的位置（{1} 层）：{0}'], fixVer: ['「最終」系が一番多いフォルダ（{1}個）：{0}', 'Folder with most "final"-style names ({1}): {0}', '“最终”类名称最多的文件夹（{1} 个）：{0}'], fixSame: ['同じ名前が一番多いファイル（{1}か所）：{0}', 'Most duplicated file name ({1} places): {0}', '同名最多的文件（{1} 处）：{0}'],
  csv: ['CSV で書き出す', 'Export CSV', '导出 CSV'], csvNote: ['CSV もこの端末の中で作ります。パスにはファイル名が入ります。', 'The CSV is also made on this device. Paths include file names.', 'CSV 同样在本机生成，路径中包含文件名。'],
  fvc: ['同じ名前のファイルの中身は FVC で比べられます →', 'Compare same-named files with FVC →', '同名文件的内容可用 FVC 比较 →'],
  note: ['点数は付けません。出すのは数字と場所だけです。「放置」「不要」とは判定しません。削除・移動・名前の変更はできません。', 'No scores — only numbers and locations. Nothing is judged "abandoned" or "unneeded". FDC cannot delete, move or rename.', '不打分，只给出数字和位置，不判断“闲置”或“不需要”。FDC 无法删除、移动或重命名。'],
  k_files: ['ファイル数', 'files', '文件数'], k_folders: ['フォルダ数', 'folders', '文件夹数'], k_junk: ['除外', 'excluded', '已排除'], k_unreadable: ['読めなかった', 'unreadable', '无法读取'],
  k_depth: ['①最深', '1 deepest', '①最深'], k_depth5: ['①5階層超', '1 over 5 levels', '①超过5层'], k_ver: ['②最終系', '2 final-style', '②最终类'], k_same: ['③同じ名前', '3 same name', '③同名'], k_old: ['④3年以上更新なし', '4 not modified 3y+', '④3年以上未更新'], k_crowd: ['⑤入れすぎ', '5 crowded', '⑤过满'], k_empty: ['⑤空', '5 empty', '⑤空'],
  k_date_ymd8: ['⑥日付20261129型', '6 date 20261129', '⑥日期20261129'], k_date_sep: ['⑥日付2026-11-29型', '6 date 2026-11-29', '⑥日期2026-11-29'], k_date_wareki: ['⑥日付R8.11.29型', '6 date R8.11.29', '⑥日期R8.11.29'], k_date_md4: ['⑥日付1129型', '6 date 1129', '⑥日期1129']
};
const el = id => document.getElementById(id);
const picker = el('files');
let language = 'ja';
const t = (key, ...a) => copy[key][L.indexOf(language)].replace(/\{(\d)\}/g, (_, i) => a[i]);
const num = n => Number(n).toLocaleString(language);
const node = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };
// Windows ではドロップが読めない場合があるため、「フォルダを選ぶ」を主にする
const isWindows = /Win/i.test(navigator.userAgentData?.platform || navigator.platform || '');
if (isWindows) document.getElementById('drop').classList.add('win');
const FIRST_RESULT_MS = 3000;
let run = null, threshold = 300;
const openDetails = new Set();

function rerender() {
  document.documentElement.lang = language;
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === language)));
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t === 'drop' && isWindows ? 'dropWin' : e.dataset.t); });
  document.querySelector('#privacy span').style.whiteSpace = 'pre-line';
  paint();
}
function statusText() {
  if (!run) return t('idle');
  if (run.error) return t(run.error);
  const s = run.stats;
  const limit = () => t(s.dirLimit && s.files < LIMIT ? 'limitDirs' : 'limit');
  if (run.phase === 'done') return s.truncated ? limit() : t('done', (run.total / 1000).toFixed(1));
  if (run.phase === 'stopped') return s.truncated ? limit() : t('stopped');
  if (run.phase === 'stat') return run.show ? t('partial', num(s.files)) + ' ' + t('stating', num(s.statDone), num(s.files)) : t('stating', num(s.statDone), num(s.files));
  return run.show ? t('partial', num(s.files)) : t('counting', num(s.files));
}
function paint() {
  el('status').textContent = statusText();
  el('clear').hidden = !run;
  const working = run && !run.error && run.phase !== 'done' && run.phase !== 'stopped';
  el('stop').hidden = !working;
  el('peek').hidden = !(working && !run.show);
  el('bar').hidden = !working;
  if (working) {
    const s = run.stats;
    el('bar').firstChild.style.width = (run.phase === 'stat' && s.files ? 50 + 50 * s.statDone / s.files : Math.min(50, 50 * s.files / LIMIT * 4)) + '%';
  }
  const out = el('out');
  if (!run || run.error || !run.show) { out.replaceChildren(); return; }
  out.replaceChildren(...view(run.stats.snapshot(threshold), working));
}
function item(list, rowText, cap = 100) {
  const d = node('details'); const id = rowText.id; d.open = openDetails.has(id);
  d.ontoggle = () => d.open ? openDetails.add(id) : openDetails.delete(id);
  d.append(node('summary', t('list')));
  const ol = node('ol');
  for (const x of list.slice(0, cap)) ol.append(node('li', rowText(x)));
  if (list.length > cap) ol.append(node('li', t('more', num(list.length - cap))));
  d.append(ol); return d;
}
function card(n, title, value, unit, desc, extra, cls) {
  const c = node('section', '', 'card' + (cls ? ' ' + cls : ''));
  c.append(node('div', n, 'n'), node('div', title, 't'));
  const v = node('div', '', 'v'); v.append(document.createTextNode(value));
  if (unit) v.append(node('small', unit));
  c.append(v);
  if (desc) c.append(node('div', desc, 'd'));
  if (extra) c.append(extra);
  return c;
}
function view(r, working) {
  const parts = [];
  const sum = node('div', '', 'sum');
  const stat = (v, l, small) => { const d = node('div'); d.append(node('b', v), document.createTextNode(l)); if (small) d.append(node('small', small)); return d; };
  sum.append(stat(num(r.files), t('files')), stat(num(r.folders), t('folders')), stat(r.depth.max + t('levelsUnit'), t('deepest')));
  if (r.junk) sum.append(stat(num(r.junk), t('excluded')));
  if (r.unreadable) sum.append(stat(num(r.unreadable), t('skipped')));
  parts.push(sum);
  const cards = node('div', '', 'cards');
  // ①
  cards.append(card('①', t('c1'), String(r.depth.max), t('levelsUnit').trim(), r.depth.path + (r.depth.over5 ? '\n' + t('c1d', 5, num(r.depth.over5)) : ''), r.depth.list.length ? item(r.depth.list, mk('d1', x => x.path + ' — ' + x.depth + t('levelsUnit'))) : null));
  // ②
  cards.append(card('②', t('c2'), num(r.ver.n), t('unitFile'), r.ver.dirs[0] ? t('c2d', r.ver.dirs[0].path, num(r.ver.dirs[0].n)) : '', r.ver.n ? item(r.ver.files, mk('d2', x => x.dir + '/' + x.name)) : null));
  // ③
  const c3 = node('div');
  if (r.same.n) { c3.append(item(r.same.list, mk('d3', g => g.name + ' ×' + g.dirs.length + '\n' + g.dirs.slice(0, 3).join(' | ')))); c3.append(node('div', t('c3f'), 'd')); }
  cards.append(card('③', t('c3'), num(r.same.n), t('unitSet'), r.same.list[0] ? t('c3d', r.same.list[0].name, num(r.same.list[0].dirs.length)) : '', r.same.n ? c3 : null));
  // ④
  cards.append(card('④ ' + t('c4ref'), t('c4'), r.old.pct === null ? '-' : r.old.pct, r.old.pct === null ? '' : '%', r.old.pct === null ? t(working ? 'c4w' : r.old.failed ? 'c4f' : 'c4x') : t('c4d', num(r.old.old), num(r.old.done)) + (r.old.failed ? '\n' + t('c4s', num(r.old.failed)) : ''), null, 'ref'));
  // ⑤
  const sel = node('select'); sel.id = 'thr'; sel.setAttribute('aria-label', t('c5'));
  for (const v of [100, 300, 500, 1000]) { const o = node('option', t('c5thr', num(v))); o.value = v; o.selected = v === threshold; sel.append(o); }
  sel.onchange = () => { threshold = Number(sel.value); paint(); };
  const c5x = node('div');
  c5x.append(sel);
  if (r.crowd.list.length || r.crowd.empty.length) c5x.append(item([...r.crowd.list.map(x => x.path + ' — ' + num(x.n)), ...r.crowd.empty.map(p => p + ' — 0')], mk('d5', x => x)));
  const emptyTxt = r.crowd.emptyKnown ? num(r.crowd.empty.length) : '?';
  cards.append(card('⑤', t('c5'), num(r.crowd.list.length) + ' / ' + emptyTxt, t('unitDir'), (r.crowd.list[0] ? t('c5d', r.crowd.list[0].path, num(r.crowd.list[0].n)) : '') + (r.crowd.emptyKnown ? '' : '\n' + t('c5ne')), c5x));
  // ⑥
  const nk = r.dates.kinds.length;
  const d6 = r.dates.kinds.map(k => t('d_' + k.kind) + ' ×' + num(k.n)).join(' / ');
  cards.append(card('⑥', t('c6'), nk ? String(nk) : '0', t('unitKinds').trim() + ' ' + (nk === 0 ? t('c6none') : r.dates.mixed ? t('c6mix') : t('c6one')), d6));
  parts.push(cards);
  if (r.fix.length) {
    const fix = node('div', '', 'fix'); fix.append(node('h3', t('fixTitle')));
    const ol = node('ol');
    const F = {depth: x => t('fixDepth', x.path, x.n), ver: x => t('fixVer', x.path, num(x.n)), same: x => t('fixSame', x.name, num(x.n))};
    for (const x of r.fix) ol.append(node('li', F[x.type](x)));
    fix.append(ol); parts.push(fix);
  }
  const tools = node('div', '', 'tools');
  const csv = node('button', t('csv')); csv.onclick = () => download(r);
  const a = node('a', t('fvc')); a.href = 'https://fvc.meryds.com/'; a.target = '_blank'; a.rel = 'noopener noreferrer';
  tools.append(csv, a, node('p', t('csvNote')), node('p', t('sumNote')));
  parts.push(tools);
  return parts;
}
const mk = (id, fn) => { fn.id = id; return fn; };
function download(r) {
  const label = Object.fromEntries(Object.keys(copy).filter(k => k.startsWith('k_')).map(k => [k.slice(2), t(k)]));
  const url = URL.createObjectURL(new Blob([toCsv(r, label)], {type: 'text/csv;charset=utf-8'}));
  const a = document.createElement('a'); a.href = url; a.download = 'FDC_result.csv'; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
function newRun(stats) {
  if (run) { clearTimeout(run.timer); run.ctl.stopped = true; }
  const my = {stats, ctl: {stopped: false}, phase: 'count', show: false, error: null, t0: performance.now(), last: 0};
  run = my; openDetails.clear();
  my.timer = setTimeout(() => { if (run === my && !my.show) { my.show = true; paint(); } }, FIRST_RESULT_MS);
  my.tick = () => { if (run !== my) return; const n = performance.now(); if (n - my.last > 400) { my.last = n; paint(); } };
  return my;
}
function finish(my) {
  if (run !== my) return;
  clearTimeout(my.timer);
  my.total = performance.now() - my.t0; my.show = my.show || !my.error;
  my.phase = my.ctl.stopped ? 'stopped' : 'done';
  if (!my.stats.files && !my.error && !my.ctl.stopped && !my.stats.truncated) my.error = my.stats.unreadable ? 'unreadable' : 'empty';
  paint();
}
async function viaTree(rootFactory, label) {
  const my = newRun(new Stats());
  const attempt = async node => {
    const io = () => ({stats: my.stats, ctl: my.ctl, onTick: my.tick});
    const leaves = await scan(node, io());
    if (run !== my) return;
    if (!my.stats.files && my.stats.unreadable) throw new Error('unreadable');
    my.show = true; if (!my.ctl.stopped) { my.phase = 'stat'; paint(); }
    else my.phase = 'stopped';
    await statAll(leaves, io());
  };
  try { await attempt(await rootFactory.primary()); }
  catch (e) {
    if (run !== my) return;
    if (rootFactory.fallback) {
      try { const h = await rootFactory.fallback(); if (!h) throw e; my.stats = new Stats(); await attempt(h); }
      catch { if (run === my) { my.error = 'unreadable'; } }
    } else my.error = 'unreadable';
  }
  finish(my);
}
async function viaFiles(files) {
  const my = newRun(new Stats({emptyKnown: false}));
  await scanFiles(files, {stats: my.stats, ctl: my.ctl, onTick: my.tick}); my.show = true;
  finish(my);
}
function reset() { if (run) { clearTimeout(run.timer); run.ctl.stopped = true; } run = null; picker.value = ''; openDetails.clear(); paint(); }
// Chrome・Edge はフォルダを受け取ってから順に読む（読み始めから上限と「止める」が効く）。
// ほかのブラウザは <input> を使う。この場合は、ブラウザが一覧を作り終えるまでアプリは動けない
el('choose').onclick = async () => {
  if (!window.showDirectoryPicker) return picker.click();
  let handle;
  try { handle = await window.showDirectoryPicker({mode: 'read'}); }
  catch (e) { if (e.name !== 'AbortError') picker.click(); return; }   // 取り消しは何もしない。使えない設定なら <input> へ
  viaTree({primary: async () => fromHandle(handle)});
};
picker.onchange = () => { if (picker.files.length) viaFiles(picker.files); };   // 全件を配列に写さない
el('clear').onclick = reset;
el('stop').onclick = () => {
  if (!run) return;
  clearTimeout(run.timer);
  run.ctl.stopped = true; run.show = true; run.phase = 'stopped';
  paint();   // 読み取りの後片付けを待たずに、その場で画面を確定する
};
el('peek').onclick = () => { if (run) { run.show = true; paint(); } };
document.querySelectorAll('[data-lang]').forEach(b => { b.onclick = () => { language = b.dataset.lang; rerender(); }; });
const drop = el('drop');
window.addEventListener('dragover', e => e.preventDefault());
window.addEventListener('drop', e => e.preventDefault());
drop.ondragover = () => drop.classList.add('over');
drop.ondragleave = () => drop.classList.remove('over');
drop.ondrop = e => {
  e.preventDefault(); drop.classList.remove('over');
  // dataTransfer は drop の最中にしか読めないので、ここで全部取り出しておく
  const items = [...e.dataTransfer.items].filter(i => i.kind === 'file').map(i => ({entry: i.webkitGetAsEntry?.(), handle: i.getAsFileSystemHandle?.()?.catch?.(() => null)}));
  const dir = items.find(i => i.entry?.isDirectory);
  if (!dir) { reset(); run = {stats: new Stats(), ctl: {}, error: 'notFolder', phase: 'done', show: false}; paint(); return; }
  viaTree({
    primary: async () => fromEntry(dir.entry),
    fallback: dir.handle ? async () => { const h = await dir.handle; return h && h.kind === 'directory' ? fromHandle(h) : null; } : null
  });
};
window.addEventListener('pagehide', reset);
rerender();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});
