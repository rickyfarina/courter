// One-off: renders src/assets/logo.svg to the PNG app icons in src/assets/ (they are checked in).
//   npm run icons
// The build only copies the PNGs, so it does not need Playwright.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const dir = path.join(__dirname, '..', 'assets');
const svg = fs.readFileSync(path.join(dir, 'logo.svg'), 'utf8');
const uri = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
// The art already keeps to the central 80%, so the maskable icon is the same picture.
const ICONS = [['icon-192.png', 192], ['icon-512.png', 512], ['icon-maskable-512.png', 512], ['apple-touch-icon.png', 180]];

(async () => {
  const browser = await chromium.launch();
  for (const [file, size] of ICONS) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    // The tile is full-bleed and opaque, so the PNGs have no transparency.
    await page.setContent(`<body style="margin:0;background:#0d1117"><img src="${uri}" width="${size}" height="${size}" style="display:block">`);
    await page.evaluate(() => document.images[0].decode());
    fs.writeFileSync(path.join(dir, file), await page.screenshot({ clip: { x: 0, y: 0, width: size, height: size } }));
    await page.close();
    console.log(file);
  }
  await browser.close();
})();
