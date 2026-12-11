// OGP の型（FVC の OGP と同じ構成・書体・色）。note などは中央だけを切り出すので、文字は中央の正方形（x=285〜915）に収める
const rules = Array.from({length: 30}, (_, i) => `<line x1="${i * 64 + 32}" y1="0" x2="${i * 64 + 32 - 302}" y2="630"/>`).join('');
const folder = (x, y) => `<path d="M${x} ${y + 24}v-16q0-8 8-8h38q6 0 9 5l8 11h56q8 0 8 8v136q0 8-8 8H${x + 8}q-8 0-8-8z"/>`;
const side = (back, front, line) => `<g fill="none" stroke="#f4b942" stroke-opacity=".13" stroke-width="2">${folder(back, 258)}${folder(front, 276)}</g>
<g stroke="#e8722a" stroke-opacity=".25" stroke-width="2">${[325, 350, 375].map(y => `<line x1="${line}" y1="${y + 16}" x2="${line + 76}" y2="${y + 16}"/>`).join('')}</g>`;
export const ogp = ({issue, name, code, question, yellow, host, sideShape}) => `<!doctype html><meta charset="utf-8"><style>body{margin:0}svg{display:block}text{text-anchor:middle}
.e{font-family:Georgia,serif;font-weight:700}.j{font-family:"Hiragino Mincho ProN",serif;font-weight:300}.s{font-family:"Hiragino Sans",Helvetica,sans-serif;font-weight:500}</style>
<svg width="1200" height="630" viewBox="0 0 1200 630">
<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1731"/><stop offset="1" stop-color="#12254c"/></linearGradient></defs>
<rect width="1200" height="630" fill="url(#bg)"/>
<g stroke="#b4c0d8" stroke-opacity=".055" stroke-width="1">${rules}</g>
<rect x="48.5" y="48.5" width="1103" height="533" fill="none" stroke="#f4b942" stroke-opacity=".24"/>
<rect x="540" y="47" width="120" height="3" fill="#f4b942"/>
${sideShape ?? side(85, 67, 92) + side(1025, 1007, 1032)}
<text class="s" x="600" y="85" font-size="22" fill="#f4b942">${issue}</text>
<text class="e" x="600" y="152" font-size="43" fill="#f7f2e8">${name}</text>
<text class="e" x="600" y="283" font-size="143" fill="#e8722a">${code}</text>
<text class="j" x="600" y="361" font-size="36" fill="#f7f2e8">${question}</text>
<text class="j" x="600" y="435" font-size="36" fill="#f4b942">${yellow}</text>
<rect x="550" y="474" width="100" height="3" fill="#e8722a"/>
<text class="s" x="600" y="519" font-size="22" fill="#b4c0d8">${host}</text>
<text class="e" x="600" y="563" font-size="19" fill="#f7f2e8">MERYDS</text>
</svg>`;
export const FDC = {issue: 'BSJ LAB #004', name: 'Folder Diet Check', code: 'FDC', question: '階層深すぎ、何回クリックする？', yellow: 'まず直すならここ3つ', host: 'fdc.meryds.com'};
