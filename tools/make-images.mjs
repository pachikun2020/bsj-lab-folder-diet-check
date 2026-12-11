// OGP とアイコンの PNG を作る（開発用。配信しない）。使い方: node tools/make-images.mjs <playwright-core を持つディレクトリ>
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {ogp, FDC} from './ogp.mjs';
const require = createRequire(process.argv[2].replace(/\/?$/, '/'));
const {chromium} = require('playwright-core');
const browser = await chromium.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true});
const page = await browser.newPage();
const svg = readFileSync(new URL('../icon.svg', import.meta.url), 'utf8');
for (const size of [192, 512]) {
  await page.setViewportSize({width: size, height: size});
  await page.setContent(`<style>body{margin:0;background:#0a1731}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  await page.screenshot({path: new URL(`../public-assets/icon-${size}.png`, import.meta.url).pathname});
}
await page.setViewportSize({width: 1200, height: 630});
await page.setContent(ogp(FDC));
await page.screenshot({path: new URL('../public-assets/ogp.png', import.meta.url).pathname});
await browser.close();
