// Renders src/icons/icon.svg to the PNG sizes phones want. Run once after changing the icon:
//   node scripts/make-icons.js
// (Uses the same Playwright browser as the tests.) The PNGs are committed, so a normal build doesn't need this.
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');
const DIR = path.join(__dirname, '..', 'src', 'icons');
const svg = fs.readFileSync(path.join(DIR, 'icon.svg'), 'utf8');
(async () => {
  const b = await chromium.launch();
  for (const [file, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
    const p = await b.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    await p.setContent(`<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
    await p.screenshot({ path: path.join(DIR, file), omitBackground: false });
    await p.close();
    console.log(file, size + 'px');
  }
  await b.close();
})();
