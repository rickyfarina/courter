// End-to-end test for every built quiz page.
//
//   npm run build && npm test           test every page
//   npm test -- world us-states         test only pages whose file name contains one of these words
//
// For each page it opens the file in a phone-sized Chromium window and:
//   1. types every answer letter by letter (like a person would) and checks the score reaches 100%;
//   2. types every alias on its own and checks it lights up the right place and nothing else;
//   3. types names that must NOT match (e.g. "Congo", "Korea", "St Kitts") and checks nothing lights up,
//      even after waiting and pressing Enter;
//   4. on a few pages, checks the ~900 ms wait for names that are the start of a longer name (Niger / Nigeria);
//   5. on a few pages, checks zooming: names stay centred, pinch and double-tap keep the map under your finger.
// The "place it" pages get their own check: tapping each target in turn must reach 100%.
const fs = require('fs');
const path = require('path');
const { chromium, devices } = require('playwright');

const DOCS = path.join(__dirname, '..', 'docs');

// Names that must never be accepted on any page of the given kind. They are typed letter by
// letter, so none may START with a real answer ("Washington DC" would rightly light Washington
// as soon as "Washington" is typed).
const MUST_NOT_MATCH = {
  countries: ['Congo', 'Korea', 'St Kitts', 'Saint Vincent', 'St Vincent and Grenadines', 'Trinidad', 'Bosnia', 'Antigua',
    'Papua', 'Sao Tome', 'Macedonia', 'Timor', 'Emirates', 'Dominican', 'Marshall', 'Solomon', 'Bissau', 'S Sudan',
    'Central Africa', 'Arab Emirates', 'Vatican', 'Federated Micronesia'],
  capitals: ['Guatemala', 'Panama', 'Mexico', 'Kuwait', 'Delhi', 'Port', 'Santo', 'Abu', 'Tel Aviv', 'Sao', 'Bandar',
    'Kuala', 'Addis', 'Sri', 'Dar', 'Port of', 'DC', 'Johns', 'Jayawardenepura Kotte'],
  states: ['Carolina', 'Dakota', 'Hampshire', 'Jersey', 'Wash', 'DC', 'District of Columbia', 'Rhode', 'Virgina', 'Mass',
    'NY', 'CA', 'Mexico', 'York', 'West'],
  'state capitals': ['Salt Lake', 'Jefferson', 'Oklahoma', 'Carson', 'Little', 'Paul', 'Baton', 'Santa', 'Des', 'Lake City',
    'Minnesota St Paul', 'Rock'],
};
// [page, prefix name, longer name]: typing the prefix must wait ~900 ms before it counts.
const AMBIGUOUS = [
  ['africa.html', 'Niger', 'Nigeria'], ['africa.html', 'Guinea', 'Guinea-Bissau'],
  ['western.html', 'Dominica', 'Dominican Republic'],
];

function kindOf(data) {
  if (data.mode === 'capitals') return data.noun === 'capitals' && data.title === 'United States' ? 'state capitals' : 'capitals';
  return data.noun === 'states' ? 'states' : 'countries';
}

async function testTypingPage(page, file, fails) {
  const data = await page.evaluate(() => DATA);
  const inp = page.locator('#inp');
  const total = data.quiz.length;
  const isFound = id => page.evaluate(id => byId[id].found, id);
  const foundIds = () => page.evaluate(() => items.filter(i => i.found).map(i => i.id));
  const clear = () => page.evaluate(() => { inp.value = ''; clearTimeout(pend); });
  async function typeAndWait(text, id) {
    await inp.click();
    await page.keyboard.type(text);
    try { await page.waitForFunction(id => byId[id].found, id, { timeout: 1600 }); } catch { /* checked by caller */ }
    await clear();
  }

  // 1. every primary answer
  for (const q of data.quiz) {
    await typeAndWait(q.name, q.id);
    if (!(await isFound(q.id))) fails.push(`${file}: "${q.name}" did not light up ${q.place || q.name}`);
  }
  const score = Number(await page.locator('#n').textContent());
  const done = (await page.locator('#done').textContent()) || '';
  if (score !== total || !done.startsWith(`All ${total} found`)) fails.push(`${file}: score ${score}/${total}, finish message "${done}"`);

  // 2. every alias, one at a time from a fresh board
  let aliasCount = 0;
  for (const q of data.quiz) for (const a of q.aliases) {
    await page.evaluate(() => reset());
    await typeAndWait(a, q.id);
    const ids = await foundIds();
    aliasCount++;
    if (ids.length !== 1 || ids[0] !== q.id) fails.push(`${file}: alias "${a}" lit [${ids.join(',')}] instead of ${q.id} (${q.place || q.name})`);
  }

  // 3. names that must not match (typed, waited on, then Enter)
  await page.evaluate(() => reset());
  const negatives = MUST_NOT_MATCH[kindOf(data)];
  for (const bad of negatives) {
    await inp.click();
    await page.keyboard.type(bad);
    await page.waitForTimeout(1050);
    await page.keyboard.press('Enter');
    const ids = await foundIds();
    if (ids.length) { fails.push(`${file}: "${bad}" wrongly matched ${ids.join(',')}`); await page.evaluate(() => reset()); }
    await clear();
  }

  // 4. the prefix wait
  for (const [f, short, long] of AMBIGUOUS) if (f === file) {
    await page.evaluate(() => reset());
    const it = data.quiz.find(q => q.name === short);
    await inp.click(); await page.keyboard.type(short);
    await page.waitForTimeout(300);
    const early = await isFound(it.id);
    await page.waitForTimeout(900);
    const late = await isFound(it.id);
    if (early || !late) fails.push(`${file}: "${short}" (prefix of ${long}) should wait ~900 ms: found at 300 ms=${early}, at 1200 ms=${late}`);
    await clear();
  }
  return `${total} answers, ${aliasCount} aliases, ${negatives.length} must-not-match`;
}

// Zoom checks, on a few representative pages:
//   - every name stays centred on its label point (within 2 px) at 1x, 6x and the deepest zoom;
//   - every label point is on its own country, with no neighbour's tap circle on top, at deepest zoom;
//   - a two-finger pinch that also slides keeps the map point under the fingers under the fingers;
//   - double-tap keeps the tapped point under the finger.
const ZOOM_PAGES = ['world.html', 'western.html', 'europe.html', 'oceania.html', 'us-states.html'];
async function testZoom(page, file, fails) {
  await page.evaluate(() => { start(); for (const it of items) markFound(it); });
  const res = await page.evaluate(() => {
    const out = { off: [], notOwn: [] };
    for (const z of [1, 6, DATA.maxZoom]) for (const it of items) {
      if (!it.lbl) continue;
      const w = W / z; view = { x: it.lx - w / 2, y: it.ly - w * H / W / 2, w }; clampView(); render();
      if (it.lbl.style.display === 'none') continue;
      const r = svg.getBoundingClientRect(), bb = it.lbl.getBoundingClientRect();
      const ax = r.left + (it.lx - view.x) / view.w * r.width, ay = r.top + (it.ly - view.y) / view.h * r.height;
      const off = Math.hypot(bb.left + bb.width / 2 - ax, bb.top + bb.height / 2 - ay);
      if (off > 2) out.off.push(`${it.name} ${off.toFixed(1)}px at ${z}x`);
      if (z === DATA.maxZoom) { // must not land on a different country (sea is fine for island groups)
        const el = document.elementFromPoint(ax, ay), id = el && el.getAttribute('data-id');
        if (id && id !== it.id) out.notOwn.push(`${it.name} (on ${byId[id].name})`);
      }
    }
    view = { ...FIT }; render();
    return out;
  });
  if (res.off.length) fails.push(`${file}: names off-centre when zoomed: ${res.off.slice(0, 5).join(', ')}`);
  if (res.notOwn.length) fails.push(`${file}: names sitting on another country at full zoom: ${res.notOwn.join(', ')}`);
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i })) });
  await page.locator('#svg').scrollIntoViewIfNeeded();
  const box = await page.locator('#svg').boundingBox();
  const under = (x, y) => page.evaluate(([x, y]) => toSvg(x, y), [x, y]);
  const onScreen = pt => page.evaluate(pt => { const r = svg.getBoundingClientRect(); return [r.left + (pt[0] - view.x) / view.w * r.width, r.top + (pt[1] - view.y) / view.h * r.height]; }, pt);
  const x = box.x + box.width * 0.4, y = box.y + box.height * 0.5;
  let before = await under(x, y);
  await touch('touchStart', [[x - 15, y], [x + 15, y]]);
  for (let i = 1; i <= 10; i++) await touch('touchMove', [[x - 15 - i * 3 + i * 5, y + i * 2], [x + 15 + i * 3 + i * 5, y + i * 2]]);
  await touch('touchEnd', []);
  let after = await onScreen(before), end = [x + 50, y + 20];
  const drift = Math.hypot(after[0] - end[0], after[1] - end[1]);
  if (drift > 2) fails.push(`${file}: pinch drifted ${drift.toFixed(1)}px from under the fingers`);
  await page.evaluate(() => { view = { ...FIT }; render(); });
  await page.waitForTimeout(400);
  before = await under(x, y);
  await page.touchscreen.tap(x, y); await page.waitForTimeout(60); await page.touchscreen.tap(x, y); await page.waitForTimeout(400);
  after = await onScreen(before);
  const dt = Math.hypot(after[0] - x, after[1] - y), zoomed = await page.evaluate(() => W / view.w);
  if (dt > 2 || zoomed < 1.5) fails.push(`${file}: double-tap moved the tapped point ${dt.toFixed(1)}px (zoom ${zoomed.toFixed(2)}x)`);
  await page.evaluate(() => reset());
  return `, zoom checked`;
}

async function testPlacePage(page, file, fails) {
  const data = await page.evaluate(() => DATA);
  const total = data.quiz.length;
  // A wrong tap first: it must not score and must give a hint.
  const first = await page.evaluate(() => current().id);
  const wrong = data.quiz.find(q => q.id !== first);
  await page.evaluate(id => guess(id), wrong.id);
  const hint = (await page.locator('#hot').textContent()) || '';
  if (!/km|warmer|colder|hot|cold/i.test(hint)) fails.push(`${file}: wrong tap gave no hot/cold hint ("${hint}")`);
  if (Number(await page.locator('#n').textContent()) !== 0) fails.push(`${file}: wrong tap scored`);
  await page.evaluate(() => reset());
  // Then the right answer every time, through a real tap on the shape when possible.
  for (let i = 0; i < total; i++) {
    const id = await page.evaluate(() => current() && current().id);
    if (!id) { fails.push(`${file}: ran out of targets after ${i}`); break; }
    await page.evaluate(id => guess(id), id);
  }
  const score = Number(await page.locator('#n').textContent());
  const done = (await page.locator('#done').textContent()) || '';
  if (score !== total || !/^All \d+ placed/.test(done)) fails.push(`${file}: place score ${score}/${total}, "${done}"`);
  // A real finger tap on a big country must count as a guess.
  await page.evaluate(() => reset());
  // Pick the biggest place whose centre point is actually on its own shape (the US centre, pulled
  // north by Alaska, lands on Canada), scroll the map into view, then tap there with a finger.
  await page.locator('#svg').scrollIntoViewIfNeeded();
  const cen = await page.evaluate(() => {
    const r = svg.getBoundingClientRect();
    for (const it of items.slice().sort((a, b) => b.w * b.h - a.w * a.h)) {
      const x = r.left + (it.cx - view.x) / view.w * r.width, y = r.top + (it.cy - view.y) / view.h * r.height;
      const el = document.elementFromPoint(x, y);
      if (el && el.getAttribute('data-id') === it.id) { forceTarget(it.id); return [x, y]; }
    }
    return null;
  });
  if (!cen) fails.push(`${file}: no tappable place found for the touch test`);
  else {
    await page.touchscreen.tap(cen[0], cen[1]);
    await page.waitForTimeout(400);
    if (Number(await page.locator('#n').textContent()) !== 1) fails.push(`${file}: tapping the target on screen did not score`);
  }
  return `${total} targets placed`;
}

// Web-app check: serve docs/ at http://localhost (like GitHub Pages would), then check the manifest
// and icons load, the offline helper installs, and a visited quiz still opens with the network off.
async function testWebApp(browser, fails) {
  const http = require('http');
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
    const file = path.join(DOCS, rel);
    if (!file.startsWith(DOCS) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(r => server.listen(0, 'localhost', r));
  const base = `http://localhost:${server.address().port}/`;
  const context = await browser.newContext({ ...devices['iPhone 14 Pro'] });
  try {
    const page = await context.newPage();
    await page.goto(base);
    const man = await page.evaluate(async () => (await fetch(document.querySelector('link[rel=manifest]').href)).json());
    if (man.display !== 'standalone' || !man.icons || man.icons.length < 2) fails.push('web app: manifest is missing display/icons');
    for (const ic of man.icons) { const r = await page.request.get(base + ic.src); if (!r.ok()) fails.push(`web app: icon ${ic.src} missing`); }
    const ok = await page.evaluate(() => Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise(r => setTimeout(() => r(false), 5000))]));
    if (!ok) fails.push('web app: offline helper (sw.js) did not install');
    await page.reload(); await page.waitForLoadState('networkidle');      // now controlled by the helper
    await page.goto(base + 'europe.html'); await page.waitForLoadState('networkidle');
    await context.setOffline(true);
    for (const u of ['index.html', 'europe.html']) {
      try {
        await page.goto(base + u);
        const ok2 = await page.evaluate(() => !!document.querySelector(location.pathname.endsWith('index.html') ? '.card' : '#svg path'));
        if (!ok2) fails.push(`web app: ${u} opened offline but is empty`);
      } catch (e) { fails.push(`web app: ${u} did not open offline (${e.message.split('\n')[0]})`); }
    }
    console.log('web app: manifest, icons, offline helper and offline reload checked');
  } finally { await context.close(); server.close(); }
}

(async () => {
  const filters = process.argv.slice(2);
  if (!fs.existsSync(DOCS)) { console.error('No docs/ folder. Run "npm run build" first.'); process.exit(1); }
  const files = fs.readdirSync(DOCS).filter(f => f.endsWith('.html') && f !== 'index.html')
    .filter(f => !filters.length || filters.some(w => f.includes(w))).sort();
  const browser = await chromium.launch();
  const context = await browser.newContext({ ...devices['iPhone 14 Pro'] }); // mobile first
  const fails = [];

  // Home page: every link must point at a page that exists.
  if (!filters.length) {
    const page = await context.newPage();
    await page.goto('file://' + path.join(DOCS, 'index.html'));
    const links = await page.$$eval('a', as => as.map(a => a.getAttribute('href')));
    for (const l of links) if (!fs.existsSync(path.join(DOCS, l))) fails.push(`index.html links to missing ${l}`);
    const pages = fs.readdirSync(DOCS).filter(f => f.endsWith('.html') && f !== 'index.html');
    for (const p of pages) if (!links.includes(p)) fails.push(`index.html has no link to ${p}`);
    // Tapping a quiz plays the "card grows to full screen" animation, then must open the game.
    await page.locator('a[href="europe-capitals.html"]').tap();
    try { await page.waitForURL(/europe-capitals\.html$/, { timeout: 3000 }); }
    catch { fails.push('index.html: tapping Europe > Capitals did not open the quiz'); }
    console.log(`index.html: ${links.length} links, tap-to-open checked`);
    await page.close();
  }

  // Test several pages at once; each page waits a lot (prefix delays), so this saves time.
  const queue = files.slice();
  const worker = async () => { for (let file; (file = queue.shift());) await testFile(file); };
  async function testFile(file) {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', r => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:')) errors.push('network request to ' + r.url()); });
    await page.goto('file://' + path.join(DOCS, file));
    const t0 = Date.now(), mine = [];
    let summary;
    try {
      const mode = await page.evaluate(() => DATA.mode);
      summary = mode === 'place' ? await testPlacePage(page, file, mine) : await testTypingPage(page, file, mine);
      if (ZOOM_PAGES.includes(file)) summary += await testZoom(page, file, mine);
    } catch (e) { mine.push(`${file}: crashed: ${e.message}`); }
    for (const e of errors) mine.push(`${file}: ${e}`);
    fails.push(...mine);
    console.log(`${mine.length ? 'FAIL' : 'PASS'}  ${file.padEnd(24)} ${summary || ''}  (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
    await page.close();
  }
  if (!filters.length) await testWebApp(browser, fails);
  await Promise.all(Array.from({ length: Number(process.env.TEST_WORKERS) || 4 }, worker));
  await browser.close();
  if (fails.length) { console.log('\nProblems:\n  ' + fails.join('\n  ')); process.exit(1); }
  console.log(`\nAll ${files.length} pages passed.`);
})();
