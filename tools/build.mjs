// 配信物を dist/ に作る。ここに列挙したファイルだけが配信される（tests/・tools/・shots/・README・LICENSE は入れない）
import {readFileSync, writeFileSync, copyFileSync, mkdirSync, rmSync, readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root = new URL('../', import.meta.url), dist = new URL('dist/', root);
const BASE = 'https://fdc.meryds.com/';
const TITLE = 'BSJ LAB #004 FDC｜階層深すぎ、何回クリックする？';
const DESC = '共有フォルダの探しにくさを数字で見るツール。ファイルの中身は開かず、ネットにも送りません。';
rmSync(dist, {recursive: true, force: true}); mkdirSync(dist);
for (const f of ['app.mjs', 'analyze.mjs', 'reader.mjs', 'style.css', 'icon.svg']) copyFileSync(new URL(f, root), new URL(f, dist));
for (const f of ['icon-192.png', 'icon-512.png', 'ogp.png']) copyFileSync(new URL('public-assets/' + f, root), new URL(f, dist));
// 参照先は版つきの名前（各サービスの古い画像キャッシュを避ける）。旧 URL の ogp.png も同じ画像にしておく
const OGP = 'ogp-v2.png', OGP_ALT = 'BSJ LAB #004 FDC Folder Diet Check 階層深すぎ、何回クリックする？ まず直すならここ3つ';
copyFileSync(new URL('public-assets/ogp.png', root), new URL(OGP, dist));
const manifest = JSON.parse(readFileSync(new URL('manifest.webmanifest', root), 'utf8'));
manifest.scope = './';
for (const s of [192, 512]) manifest.icons.push({src: `icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png'});
writeFileSync(new URL('manifest.webmanifest', dist), JSON.stringify(manifest, null, 2) + '\n');
const meta = [`<title>${TITLE}</title>`, `<link rel="canonical" href="${BASE}">`, `<meta name="description" content="${DESC}">`,
  ...Object.entries({'og:type': 'website', 'og:locale': 'ja_JP', 'og:site_name': 'BSJ LAB', 'og:title': TITLE, 'og:description': DESC, 'og:url': BASE,
    'og:image': BASE + OGP, 'og:image:type': 'image/png', 'og:image:width': '1200', 'og:image:height': '630', 'og:image:alt': OGP_ALT}).map(([k, v]) => `<meta property="${k}" content="${v}">`),
  ...Object.entries({'twitter:card': 'summary_large_image', 'twitter:title': TITLE, 'twitter:description': DESC, 'twitter:image': BASE + OGP, 'twitter:image:alt': OGP_ALT})
    .map(([k, v]) => `<meta name="${k}" content="${v}">`)].join('\n');
const html = readFileSync(new URL('index.html', root), 'utf8');
const csp = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/)?.[1];
if (!csp) throw new Error('CSP meta not found');
const out = html.replace(/<title>.*?<\/title>/, meta);
if (out === html) throw new Error('title not found');
writeFileSync(new URL('index.html', dist), out);
// CSP は画面内の指定（meta）と同じ内容を応答ヘッダーにも付ける。frame-ancestors はヘッダーでしか効かない。
// sw.js は自分で本体を取得して保存するので、connect-src 'none' を外して同じ出所だけ許す
writeFileSync(new URL('_headers', dist), '/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  X-Frame-Options: DENY\n  Strict-Transport-Security: max-age=31536000\n  Cache-Control: no-cache, no-transform\n'
  + `  Content-Security-Policy: ${csp}; frame-ancestors 'none'\n`
  + "/sw.js\n  ! Content-Security-Policy\n  Content-Security-Policy: default-src 'none'; connect-src 'self'\n");
writeFileSync(new URL('404.html', dist), '<!doctype html><html lang="ja"><meta charset="utf-8"><title>404 | FDC</title><h1>404</h1><a href="/">FDC</a></html>\n');
// 版番号には配信するもの全部（_headers を含む）と sw.js の中身を入れる。どれを直しても利用者の保存が入れ替わる
const template = readFileSync(new URL('sw.js', root), 'utf8');
const hash = createHash('sha256').update(template);
for (const f of readdirSync(dist).sort()) hash.update(f).update(readFileSync(new URL(f, dist)));
// 書き換え先が見つからない時は失敗させる（版番号が固定のままだと、利用者の保存が入れ替わらない）
const swap = (text, from, to) => { if (!text.includes(from)) throw new Error(`sw.js: "${from}" が見つからない`); return text.replace(from, to); };
let sw = swap(template, "'./icon.svg'", "'./icon.svg','./icon-192.png','./icon-512.png'");
sw = swap(sw, 'bsj-fdc-shell-v1', 'bsj-fdc-shell-' + hash.digest('hex').slice(0, 12));
writeFileSync(new URL('sw.js', dist), sw);
console.log(readdirSync(dist).sort().join(' '));
