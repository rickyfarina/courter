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
//   5. on a few pages, checks zooming: names stay centred, pinch and double-tap keep the map under your finger,
//      and the tap circles of tiny countries stay big enough at full view but are capped / dropped when zoomed in.
// The "place it" pages get their own check: tapping each target in turn must reach 100%.
// The "flags" pages (*-flags.html) are played through by typing each shown flag's country, plus checks for wrong
// countries, the Niger / Nigeria wait, Skip, Give up, Reset and that every flag image loads (see testFlagsPage).
// The "look-alike flags" page (world-flagtwins.html) plays 20-country rounds of look-alike groups (see testFlagtwinsPage).
// The "pick the flag" pages (*-flagpick.html) are played by clicking the right one of 4 flag buttons each time, with checks
// on the options (4 distinct, one correct), a wrong pick, Skip, Give up, Reset and the layout (see testFlagpickPage).
// The "currencies" pages (*-currency.html) show a currency unit as text and you type its country; only countries whose ISO code is used by no other country on the map are asked; a shared unit name (Dollar...) also shows the code
// (see testCurrencyPage). The "pick the currency" pages (*-currpick.html) are played like
// pick the flag, with four text buttons (see testCurrpickPage).
// The "size compare" pages (world-size-area.html, world-size-pop.html) are played by tapping the bigger / more populous country of
// 15 pairs (see testSizePage); the area and population data behind them are checked by testSizeData.
// The "hot and cold" page (world-hotcold.html) gets its own check too: every other country is typed as a guess
// (counted, sorted by distance, band colour), then the hidden country wins; Reset and Give up are checked after.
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

// The web font is the only allowed network request; it may be blocked in test environments.
const FONT_HOST = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;

// Theme toggle: data-theme is set on load, #theme flips it, the choice survives a reload, no console errors.
// First question framing: the webfont arrives late (1.5 s), which can change the header and the map's size after the
// first glide has been computed. Once fonts and the glide settle, the target must sit in the middle of the map.
async function testFirstFrame(browser, file, fails) {
  const ctx = await browser.newContext({ ...devices['iPhone 14 Pro'] });
  try {
    await ctx.route('**/*.woff2', async r => { await new Promise(res => setTimeout(res, 1500)); r.continue(); });
    for (let attempt = 0; attempt < 8; attempt++) {
      const page = await ctx.newPage(), errs = [];
      page.on('pageerror', e => errs.push(e.message));
      await page.goto('file://' + path.join(DOCS, file));
      // islands that wrap the map edge or huge shapes clamp against the world's border: judge a mid-map target only
      const mid = await page.evaluate(() => { const t = current(); return t.cx > .25 * W && t.cx < .75 * W && t.w < .12 * W && t.h < .2 * H; });
      if (!mid) { await page.close(); continue; }
      await page.waitForFunction(() => document.fonts.status === 'loaded');
      await page.waitForTimeout(900);   // the re-frame glide
      const r = await page.evaluate(() => {
        const s = svg.getBoundingClientRect(), t = current().el.getBoundingClientRect();
        return { fx: (t.left + t.width / 2 - s.left) / s.width, fy: (t.top + t.height / 2 - s.top) / s.height, name: current().name };
      });
      if (r.fx < .2 || r.fx > .8 || r.fy < .2 || r.fy > .8) fails.push(`${file}: first target ${r.name} sits at ${r.fx.toFixed(2)},${r.fy.toFixed(2)} of the map after the font loaded`);
      // once the user has panned, a later size change must not re-frame
      await page.mouse.move(200, 500); await page.evaluate(() => { document.dispatchEvent(new Event('pointerdown')); });
      const before = await page.evaluate(() => JSON.stringify(view));
      await page.evaluate(() => { document.querySelector('.top').style.paddingBottom = '40px'; });
      await page.waitForTimeout(500);
      if (await page.evaluate(() => JSON.stringify(view)) !== before) fails.push(`${file}: the view was re-framed after the user interacted`);
      for (const e of errs) fails.push(`${file}: ${e}`);
      await page.close();
      return `first target centred after a late font (${r.name} ${r.fx.toFixed(2)}, ${r.fy.toFixed(2)})`;
    }
    fails.push(`${file}: no mid-map first target in 8 tries`);
  } finally { await ctx.close(); }
  return '';
}

async function testTheme(context, file, fails) {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const loc = m.location().url || '';
    if (FONT_HOST.test(loc)) return; // blocked web font
    if (/Failed to load resource/.test(m.text()) && !loc.startsWith('file:')) return;
    errors.push('console: ' + m.text());
  });
  const url = 'file://' + path.join(DOCS, file);
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
  await page.goto(url);
  const t0 = await theme();
  if (t0 !== 'light' && t0 !== 'dark') fails.push(`${file}: data-theme not set on load ("${t0}")`);
  await page.click('#theme');
  const t1 = await theme();
  if (t1 === t0 || (t1 !== 'light' && t1 !== 'dark')) fails.push(`${file}: #theme did not flip the theme (${t0} -> ${t1})`);
  const label = await page.getAttribute('#theme', 'aria-label');
  if (!/Switch to (light|dark) theme/.test(label) || label.includes(t1)) fails.push(`${file}: bad #theme aria-label "${label}" for ${t1}`);
  const box = await page.locator('#theme').boundingBox();
  if (box.width < 44 || box.height < 44) fails.push(`${file}: #theme is ${box.width}x${box.height}, under 44px`);
  await page.reload();
  const t2 = await theme();
  if (t2 !== t1) fails.push(`${file}: theme did not persist across reload (${t1} -> ${t2})`);
  for (const e of errors) fails.push(`${file}: ${e}`);
  console.log(`${errors.length ? 'FAIL' : 'PASS'}  theme toggle on ${file}`);
  await page.close();
}

// Results card + saved best scores. Uses a fresh browser context so localStorage starts empty.
async function testResults(browser, file, fails) {
  const context = await browser.newContext({ ...devices['iPhone 14 Pro'] });
  const page = await context.newPage();
  const errors = [], mine = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const loc = m.location().url || '';
    if (FONT_HOST.test(loc) || (/Failed to load resource/.test(m.text()) && !loc.startsWith('file:'))) return;
    errors.push('console: ' + m.text());
  });
  await page.goto('file://' + path.join(DOCS, file));
  const slug = file.replace(/\.html$/, '');
  const dlg = page.locator('[role=dialog]');
  const data = await page.evaluate(() => DATA);
  const total = data.quiz.length, place = data.mode === 'place';
  if (await dlg.isVisible()) mine.push('results dialog visible before the quiz ended');
  // Finish with a perfect run (fast: calls the page's own functions instead of typing).
  await page.evaluate(place
    ? () => { start(); for (let i = 0, id; i < items.length && (id = current() && current().id); i++) guess(id); }
    : () => { start(); items.forEach(markFound); });
  // The card opens after the ~900 ms completion wave.
  await dlg.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
  if (!(await dlg.isVisible())) mine.push('results dialog not visible after a 100% run');
  const txt = (await dlg.textContent()) || '';
  if (!txt.includes(`${total} / ${total}`) || !txt.includes('Perfect')) mine.push(`dialog text lacks score/headline: "${txt.slice(0, 80)}"`);
  if (!/New best/.test(txt)) mine.push('first perfect run should say New best');
  const done = (await page.locator('#done').textContent()) || '';
  if (!(place ? /^All \d+ placed/ : new RegExp(`^All ${total} found`)).test(done)) mine.push(`#done text changed: "${done}"`);
  const rec = JSON.parse(await page.evaluate(k => localStorage.getItem(k), 'courter:best:' + slug) || 'null');
  if (!rec || rec.best !== total || rec.total !== total || typeof rec.bestTime !== 'number' || rec.plays !== 1 || !rec.last) mine.push('bad saved best: ' + JSON.stringify(rec));
  if (!(await page.evaluate(() => document.activeElement.id === 'res-again'))) mine.push('focus did not move to Play again');
  await page.keyboard.press('Escape');
  if (await dlg.isVisible()) mine.push('Escape did not close the dialog');
  if (!(await page.evaluate(() => document.activeElement.id === 'give'))) mine.push('focus did not return to the give button');
  if ((await page.locator('#give').textContent()) !== 'Results') mine.push('#give should read Results after the quiz ends');
  await page.click('#give');
  if (!(await dlg.isVisible())) mine.push('Results button did not reopen the dialog');
  await page.click('#res-again');
  if (await dlg.isVisible()) mine.push('Play again did not hide the dialog');
  if (Number(await page.locator('#n').textContent()) !== 0) mine.push('score not 0 after Play again');
  if ((await page.locator('#give').textContent()) === 'Results') mine.push('#give label not restored on reset');
  if (!place) {
    // Give up after one answer: dialog, Missed list, Close, Results.
    await page.evaluate(() => { start(); markFound(items[0]); });
    await page.click('#give');
    if (!(await dlg.isVisible())) mine.push('give up did not show the dialog');
    const missed = await page.locator('#res-miss-list li').count();
    if (missed !== total - 1) mine.push(`missed list has ${missed}, expected ${total - 1}`);
    if (!/Missed \(\d+\)/.test(await page.locator('#res-miss-h').textContent())) mine.push('missed heading missing');
    const r2 = JSON.parse(await page.evaluate(k => localStorage.getItem(k), 'courter:best:' + slug));
    if (r2.best !== total || r2.plays !== 2) mine.push('worse run changed best or plays wrong: ' + JSON.stringify(r2));
    await page.click('#res-close');
    if (await dlg.isVisible()) mine.push('Close did not hide the dialog');
    if ((await page.locator('#give').textContent()) !== 'Results') mine.push('#give should read Results after Close');
    await page.click('#give');
    if (!(await dlg.isVisible())) mine.push('Results did not reopen the dialog after Close');
  }
  for (const e of errors) mine.push(e);
  fails.push(...mine.map(m => `${file} results: ${m}`));
  console.log(`${mine.length ? 'FAIL' : 'PASS'}  results card + best score on ${file}`);
  await context.close();
}

// Per-continent breakdown on the results card + share squares: world pages with found counters only.
async function testContBreakdown(browser, file, fails) {
  const context = await browser.newContext({ ...devices['iPhone 14 Pro'] });
  const page = await context.newPage();
  const mine = [], errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { const loc = m.location().url || ''; if (m.type() === 'error' && !FONT_HOST.test(loc) && !(/Failed to load resource/.test(m.text()) && !loc.startsWith('file:'))) errors.push('console: ' + m.text()); });
  await page.goto('file://' + path.join(DOCS, file));
  const dlg = page.locator('[role=dialog]');
  const counters = await page.evaluate(() => !!DATA.conts && !['hotcold', 'borders'].includes(DATA.mode) && !/^size/.test(DATA.mode || ''));
  if (counters) {
    const tot = await page.evaluate(() => ({ eu: items.filter(i => i.reg === 'europe').length, af: items.filter(i => i.reg === 'africa').length }));
    await page.evaluate(() => { start(); items.filter(i => i.reg === 'europe').slice(0, 20).forEach(markFound); items.filter(i => i.reg === 'africa').slice(0, 5).forEach(markFound); });
    await page.click('#give, #quit >> visible=true');
    await dlg.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
    const bd = page.locator('#res-conts');
    if (!(await bd.isVisible())) mine.push('breakdown not visible on the results card');
    const rows = await page.$$eval('#res-conts-list li', ls => ls.map(l => ({ label: l.getAttribute('aria-label'), txt: l.textContent, done: l.classList.contains('done'), h: l.getBoundingClientRect().height })));
    if (rows.length !== 5) mine.push(`breakdown has ${rows.length} rows, want 5 (no "All")`);
    const eu = rows.find(r => /^Europe /.test(r.label || '')), af = rows.find(r => /^Africa /.test(r.label || ''));
    if (!eu || eu.label !== `Europe 20 of ${tot.eu}` || !eu.txt.includes(`20/${tot.eu}`)) mine.push('Europe row wrong: ' + JSON.stringify(eu));
    if (!af || af.label !== `Africa 5 of ${tot.af}` || !af.txt.includes(`5/${tot.af}`)) mine.push('Africa row wrong: ' + JSON.stringify(af));
    if (rows.some(r => r.done)) mine.push('a row is marked done with an incomplete quiz');
    if (await page.evaluate(() => { const c = document.querySelector('.rescard'); return c.scrollWidth > c.clientWidth; })) mine.push('results card overflows horizontally at phone width');
    const share = await page.evaluate(() => shareText());
    const sq = (n, t) => { const k = Math.round(n / t * 10); return '\uD83D\uDFE9'.repeat(k) + '\u2B1C'.repeat(10 - k); };
    if (!share.includes(`Europe ${sq(20, tot.eu)} 20/${tot.eu}\n`)) mine.push('share text lacks the Europe line: ' + JSON.stringify(share));
    if (!share.includes(`Africa ${sq(5, tot.af)} 5/${tot.af}\n`)) mine.push('share text lacks the Africa line: ' + JSON.stringify(share));
    if (!/^Courter .*\n\d+\/\d+ in /.test(share)) mine.push('share text lost its heading/score line');
    // a full continent is marked done
    await page.click('#res-again');
    await page.evaluate(() => { start(); items.filter(i => i.reg === 'oceania').forEach(markFound); });
    await page.click('#give, #quit >> visible=true');
    await dlg.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
    if (!(await page.$$eval('#res-conts-list li', ls => ls.filter(l => l.classList.contains('done')).map(l => l.getAttribute('aria-label')).join()) ).startsWith('Oceania 14 of 14')) mine.push('Oceania row not marked done at 14/14');
  } else {
    await page.evaluate(() => { start && start(); });
    await page.click('#give, #quit >> visible=true');
    await dlg.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
    if (await page.locator('#res-conts').isVisible()) mine.push('breakdown visible where it should be hidden');
  }
  for (const e of errors) mine.push(e);
  fails.push(...mine.map(m => `${file} breakdown: ${m}`));
  console.log(`${mine.length ? 'FAIL' : 'PASS'}  continent breakdown + share squares on ${file}`);
  await context.close();
}

// Previous-best line and the perfect-run pulse on the results card (africa.html: fast runs through the page's own functions).
async function testResultsPrevBest(browser, file, fails) {
  const context = await browser.newContext({ ...devices['iPhone 14 Pro'] });
  const page = await context.newPage();
  const mine = [], errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('file://' + path.join(DOCS, file));
  const slug = file.replace(/\.html$/, ''), key = 'courter:best:' + slug;
  const total = await page.evaluate(() => DATA.quiz.length);
  const seed = rec => page.evaluate(([k, r]) => localStorage.setItem(k, JSON.stringify(r)), [key, rec]);
  const best = () => page.locator('#res-best');
  const tile = () => page.locator('#res-score').evaluate(e => e.closest('.tile').className);
  // previous perfect run in 1:40 (100 s): a faster perfect run says Was 1:40
  await seed({ best: total, total, bestTime: 100, plays: 1, last: new Date().toISOString() });
  await page.evaluate(() => { start(); items.forEach(markFound); });
  await page.locator('[role=dialog]').waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
  const t1 = ((await best().textContent()) || '').trim();
  if (t1 !== 'New best! Was 1:40') mine.push(`perfect faster run: expected "New best! Was 1:40", got "${t1}"`);
  if (!/\bperfect\b/.test(await tile())) mine.push('score tile lacks the perfect pulse class on a 100% run');
  const anim = await page.locator('#res-score').evaluate(e => getComputedStyle(e.closest('.tile')).animationName);
  if (anim !== 'perfectpulse') mine.push('perfect pulse animation not applied, got ' + anim);
  // a non-perfect better score: Was n / total
  await page.click('#res-again');
  await seed({ best: 3, total, bestTime: null, plays: 1, last: new Date().toISOString() });
  await page.evaluate(() => { start(); items.slice(0, 5).forEach(markFound); });
  await page.click('#give');
  const t2 = ((await best().textContent()) || '').trim();
  if (t2 !== `New best! Was 3 / ${total}`) mine.push(`better score: expected "New best! Was 3 / ${total}", got "${t2}"`);
  if (/\bperfect\b/.test(await tile())) mine.push('pulse class left on a non-perfect result');
  // no previous record: plain New best!
  await page.click('#res-close');
  await page.evaluate(k => localStorage.removeItem(k), key);
  await page.reload();
  await page.evaluate(() => { start(); items.forEach(markFound); });
  await page.locator('[role=dialog]').waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
  const t3 = ((await best().textContent()) || '').trim();
  if (t3 !== 'New best!') mine.push(`first run: expected "New best!", got "${t3}"`);
  // replays on the next perfect result
  await page.click('#res-again');
  await page.evaluate(() => { start(); items.forEach(markFound); });
  await page.locator('[role=dialog]').waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
  if (!/\bperfect\b/.test(await tile())) mine.push('pulse class missing on a repeated perfect result');
  for (const e of errors) mine.push(e);
  fails.push(...mine.map(m => `${file} previous best: ${m}`));
  console.log(`${mine.length ? 'FAIL' : 'PASS'}  results previous best + perfect pulse on ${file}`);
  await context.close();
}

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
  if (await page.evaluate(() => !!DATA.conts)) {
    const cs = await chipState(page);
    for (const c of cs) if (c.cc) { const [a, b] = c.cc.split('/'); if (a !== b) fails.push(`${file}: ${c.reg} counter ${c.cc} not complete after typing everything`); }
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

// Zoom checks, on a few representative typing pages:
//   - every name stays centred on its label point (within 2 px) at 1x, 6x and the deepest zoom;
//   - every label point is on its own country, with no neighbour's tap circle on top, at deepest zoom;
//   - tiny-country tap circles: at full view they keep their full size (hit 16 units, ring 9), zoomed in they are
//     capped at 22 px on screen, and gone once the country is 30 px across;
//   - a two-finger pinch that also slides keeps the map point under the fingers under the fingers;
//   - double-tap keeps the tapped point under the finger.
const ZOOM_PAGES = ['world.html', 'western.html', 'europe.html', 'oceania.html', 'us-states.html'];
async function testZoom(page, file, fails) {
  await page.evaluate(() => { start(); for (const it of items) markFound(it); });
  const res = await page.evaluate(() => {
    const out = { off: [], notOwn: [], hitFull: [], hitCap: [], hitBig: [] };
    const setZoom = (z, it) => { const w = W / z; view = { x: it.lx - w / 2, y: it.ly - w * aspect / 2, w, h: w * aspect }; clampView(); render(); };
    for (const z of [1, 6, DATA.maxZoom]) for (const it of items) {
      if (!it.lbl) continue;
      setZoom(z, it);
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
    // tap circles of tiny countries
    view = { x: 0, y: 0, w: W, h: H * 0 + W * aspect }; clampView(); render();
    const tiny = items.filter(it => it.hit && Math.max(it.w, it.h) * (svg.clientWidth / view.w) < 30);
    const ppu0 = svg.clientWidth / view.w;
    for (const it of tiny) {
      const hr = +it.hit.getAttribute('r');   // at full view these must stay as big as before the cap: 16 units, ring 9
      if (Math.abs(hr - 16) > .01 || Math.abs(+it.ring.getAttribute('r') - 9) > .01) out.hitFull.push(`${it.name} hit ${hr.toFixed(1)} ring ${(+it.ring.getAttribute('r')).toFixed(1)}`);
    }
    for (const it of tiny.slice(0, 40)) {
      setZoom(DATA.maxZoom, it);
      const ppu = svg.clientWidth / view.w, hr = +it.hit.getAttribute('r');
      if (Math.max(it.w, it.h) * ppu >= 30) { if (hr !== 0 || +it.ring.getAttribute('r') !== 0) out.hitBig.push(it.name); }
      else if (hr * ppu > 22.01) out.hitCap.push(`${it.name} ${(hr * ppu).toFixed(1)}px`);
    }
    view = { x: 0, y: 0, w: W, h: W * aspect }; render();
    return { ...out, tinyCount: tiny.length };
  });
  if (res.off.length) fails.push(`${file}: names off-centre when zoomed: ${res.off.slice(0, 5).join(', ')}`);
  if (res.notOwn.length) fails.push(`${file}: names sitting on another country at full zoom: ${res.notOwn.join(', ')}`);
  if (res.hitFull.length) fails.push(`${file}: tiny-country tap circles wrong size at full view: ${res.hitFull.slice(0, 5).join(', ')}`);
  if (res.hitCap.length) fails.push(`${file}: tap circles not capped when zoomed in: ${res.hitCap.slice(0, 5).join(', ')}`);
  if (res.hitBig.length) fails.push(`${file}: tap circles still on for countries big enough to tap: ${res.hitBig.slice(0, 5).join(', ')}`);
  await page.evaluate(() => reset()); await page.waitForTimeout(600);   // the finished-quiz panel would cover the map and swallow the taps
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i })) });
  await page.locator('#svg').scrollIntoViewIfNeeded();
  const box = await page.locator('#svg').boundingBox();
  const under = (x, y) => page.evaluate(([x, y]) => { rect = null; return toSvg(x, y); }, [x, y]);
  const onScreen = pt => page.evaluate(pt => { const r = svg.getBoundingClientRect(); return [r.left + (pt[0] - view.x) / view.w * r.width, r.top + (pt[1] - view.y) / view.h * r.height]; }, pt);
  const x = box.x + box.width * 0.4, y = box.y + box.height * 0.5;
  // start a bit zoomed in so the pinch is not stuck at a clamp or the edge of the map
  await page.evaluate(() => { const w = W / 3; view = { x: (W - w) / 2, y: (H - w * aspect) / 2, w, h: w * aspect }; clampView(); render(); });
  let before = await under(x, y);
  await touch('touchStart', [[x - 15, y], [x + 15, y]]);
  for (let i = 1; i <= 10; i++) await touch('touchMove', [[x - 15 - i * 3 + i * 5, y + i * 2], [x + 15 + i * 3 + i * 5, y + i * 2]]);
  await touch('touchEnd', []);
  await page.waitForTimeout(100);
  const stuck = await page.evaluate(() => ptrs.size);
  if (stuck) fails.push(`${file}: ${stuck} finger(s) still counted after the pinch ended`);
  let after = await onScreen(before);
  const end = [x + 50, y + 20], drift = Math.hypot(after[0] - end[0], after[1] - end[1]);
  if (drift > 2) fails.push(`${file}: pinch drifted ${drift.toFixed(1)}px from under the fingers`);
  await page.evaluate(() => { const w = W / 3; view = { x: (W - w) / 2, y: (H - w * aspect) / 2, w, h: w * aspect }; clampView(); render(); });
  await page.waitForTimeout(400);
  before = await under(x, y);
  await page.touchscreen.tap(x, y); await page.waitForTimeout(60); await page.touchscreen.tap(x, y); await page.waitForTimeout(500);
  after = await onScreen(before);
  const dt = Math.hypot(after[0] - x, after[1] - y), zoomed = await page.evaluate(w0 => w0 / view.w, await page.evaluate(() => W / 3));
  if (dt > 2 || zoomed < 1.2) fails.push(`${file}: double-tap moved the tapped point ${dt.toFixed(1)}px (zoom x${zoomed.toFixed(2)})`);
  return `, zoom checked`;
}

// Continent chips (world pages): counters, aria-labels, and chips following a hand pan.
const chipState = page => page.evaluate(() => [...document.querySelectorAll('#conts .chip')].map(b => ({
  reg: b.dataset.reg, cc: (b.querySelector('.cc') || {}).textContent || '', aria: b.getAttribute('aria-label') || '', on: b.getAttribute('aria-pressed') === 'true', h: b.getBoundingClientRect().height })));
// Fresh page: sum of the continent totals must equal the page's own #tot (counters only exist in progressive modes).
async function testChipTotals(page, file, fails) {
  const mode = await page.evaluate(() => DATA.mode);
  if (['hotcold', 'daily', 'borders', 'flagtwins', 'sizearea', 'sizepop'].includes(mode)) {
    if ((await chipState(page)).some(c => c.cc)) fails.push(`${file}: continent counters must not show in ${mode} mode`);
    return;
  }
  const chips = await chipState(page);
  const sum = chips.reduce((a, c) => a + (c.cc ? Number(c.cc.split('/')[1]) : 0), 0);
  const tot = Number(await page.locator('#tot').textContent());
  if (sum !== tot) fails.push(`${file}: continent totals add up to ${sum}, page total is ${tot}`);
  if (chips.some(c => c.reg !== 'all' && c.cc && c.cc !== '0/' + c.cc.split('/')[1])) fails.push(`${file}: counters not 0 on a fresh page`);
}
async function testWorldChips(page, file, fails) {
  const want = { europe: 45, africa: 54, western: 35, asia: 49, oceania: 14 };
  const check = async (reg, n, label) => {
    const c = (await chipState(page)).find(x => x.reg === reg);
    if (!c || c.cc !== `${n}/${want[reg]}` || !c.aria.includes(`${n} of ${want[reg]}`)) fails.push(`${file}: ${label}: ${reg} chip reads "${c && c.cc}" / "${c && c.aria}", want ${n}/${want[reg]}`);
  };
  const chips = await chipState(page);
  for (const reg in want) await check(reg, 0, 'fresh');
  if (chips.find(c => c.reg === 'all').cc) fails.push(`${file}: "All" chip has a counter`);
  if (chips.some(c => c.h < 44)) fails.push(`${file}: a continent chip is shorter than 44 px`);
  await page.locator('#inp').click(); await page.keyboard.type('France');
  await page.waitForFunction(() => byId.france ? byId.france.found : items.some(i => i.name === 'France' && i.found), null, { timeout: 2000 }).catch(() => {});
  await check('europe', 1, 'after France');
  await page.evaluate(() => reset()); await page.waitForTimeout(400);
  await check('europe', 0, 'after reset');
  // pan by hand: press Africa, drag a little, the chip of the continent in view stays/gets pressed
  const pressedReg = async () => (await chipState(page)).filter(c => c.on).map(c => c.reg).join(',');
  await page.locator('#svg').scrollIntoViewIfNeeded();
  await page.locator('#conts .chip[data-reg="africa"]').click(); await page.waitForTimeout(500);
  if (await pressedReg() !== 'africa') fails.push(`${file}: Africa chip not pressed after click (${await pressedReg()})`);
  const box = await page.locator('#svg').boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  // drag east/north so Asia comes into view
  await page.mouse.move(cx, cy); await page.mouse.down();
  for (let i = 1; i <= 20; i++) await page.mouse.move(cx - i * (box.width * 0.9 / 20), cy + i * 2);
  await page.mouse.up();
  await page.evaluate(() => document.getElementById('inp').focus());   // focus set after the gesture: the sync must not take it away
  const before = await page.evaluate(() => ({ ...view }));
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => ({ ...view, focus: document.activeElement && document.activeElement.id }));
  if (Math.abs(before.x - after.x) > 1e-6 || Math.abs(before.w - after.w) > 1e-6) fails.push(`${file}: chip sync moved the map`);
  const reg = await pressedReg();
  if (reg !== 'asia') fails.push(`${file}: after dragging east from Africa the pressed chip is "${reg}", want asia`);
  if (after.focus !== 'inp') fails.push(`${file}: chip sync stole focus from the text input`);
  // drag back west: Africa again
  await page.locator('#conts .chip[data-reg="europe"]').click(); await page.waitForTimeout(500);
  if (await pressedReg() !== 'europe') fails.push(`${file}: Europe chip not pressed after click`);
  await page.locator('#zfit').click(); await page.waitForTimeout(500);
  if (await pressedReg() !== 'all') fails.push(`${file}: "All" not pressed after the fit button (${await pressedReg()})`);
  // wheel zoom far in on the empty ocean presses nothing or a continent, never throws; zooming out fully presses All
  await page.mouse.move(cx, cy); await page.mouse.wheel(0, -1500); await page.waitForTimeout(500);
  await page.mouse.wheel(0, 3000); await page.waitForTimeout(500);
  if (await pressedReg() !== 'all') fails.push(`${file}: "All" not pressed after wheel zooming back out (${await pressedReg()})`);
  // + / - buttons and double-tap zoom also move the lit chip once their glide ends (polled: timing varies)
  const waitPressed = (pred, ms = 4000) => page.waitForFunction(p => { const on = [...document.querySelectorAll('#conts .chip')].filter(c => c.getAttribute('aria-pressed') === 'true').map(c => c.dataset.reg).join(','); return new Function('on', 'return ' + p)(on); }, pred, { timeout: ms }).then(() => true, () => false);
  await page.locator('#conts .chip[data-reg="europe"]').click(); await page.waitForTimeout(500);
  await page.locator('#zin').click();
  if (!await waitPressed("on === 'europe'")) fails.push(`${file}: Europe chip lost after + (${await pressedReg()})`);
  for (let i = 0; i < 6 && await pressedReg() !== 'all'; i++) { await page.locator('#zout').click(); await page.waitForTimeout(400); }
  if (!await waitPressed("on === 'all'")) fails.push(`${file}: "All" not pressed after zooming out with the - button (${await pressedReg()})`);
  const dbl = await page.evaluate(() => {   // screen point of Africa's biggest country
    const it = items.filter(i => i.reg === 'africa').sort((a, b) => b.w * b.h - a.w * a.h)[0], r = svg.getBoundingClientRect();
    return [r.left + (it.cx - view.x) / view.w * r.width, r.top + (it.cy - view.y) / view.h * r.height];
  });
  await page.mouse.click(dbl[0], dbl[1]); await page.mouse.click(dbl[0], dbl[1]);
  if (!await waitPressed("on !== 'all' && on !== ''")) fails.push(`${file}: after double-tap zoom on Africa the pressed chip is "${await pressedReg()}", want a continent`);
  await page.evaluate(() => reset());
  return ', continent chips checked';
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
  await testPractice(page, file, fails);
  return `${total} targets placed`;
}

// "Flag on the map" pages (*-flagplace.html): place it, with a flag as the prompt (never the country's name).
async function testFlagplacePage(page, file, fails) {
  const data = await page.evaluate(() => DATA);
  const total = data.quiz.length, byId = Object.fromEntries(data.quiz.map(q => [q.id, q]));
  const state = () => page.evaluate(() => { const t = current(); return t && { id: t.id, name: t.name, src: document.getElementById('flag').getAttribute('src'), alt: document.getElementById('flag').alt, txt: document.getElementById('ask').textContent.replace(/\s+/g, ' ') }; });
  const base = f => f.split('/').pop();
  const check = (s, where) => {
    if (!s) return fails.push(`${file}: no target ${where}`);
    if (base(s.src) !== base(byId[s.id].flag)) fails.push(`${file}: ${where}: flag src ${s.src} is not ${byId[s.id].flag}`);
    if (s.txt.toLowerCase().includes(s.name.toLowerCase()) || s.alt.toLowerCase().includes(s.name.toLowerCase())) fails.push(`${file}: prompt leaks "${s.name}": "${s.txt}"`);
  };
  const s0 = await state(); check(s0, 'first question');
  const wrong = data.quiz.find(q => q.id !== s0.id);
  await page.evaluate(id => guess(id), wrong.id);
  const hint = (await page.locator('#hot').textContent()) || '';
  if (!/km|warmer|colder|hot|cold/i.test(hint)) fails.push(`${file}: wrong tap gave no hint ("${hint}")`);
  if (Number(await page.locator('#n').textContent()) !== 0) fails.push(`${file}: wrong tap scored`);
  await page.evaluate(() => reset());
  for (let i = 0; i < total; i++) {
    const s = await state(); if (!s) { fails.push(`${file}: ran out of targets after ${i}`); break; }
    check(s, `question ${i + 1}`);
    await page.evaluate(id => guess(id), s.id);
    if (!(await page.locator('#hot').textContent()).includes(s.name) && i < total - 1) fails.push(`${file}: status after a correct tap does not name ${s.name}`);
  }
  const score = Number(await page.locator('#n').textContent());
  const done = (await page.locator('#done').textContent()) || '';
  if (score !== total || !/^All \d+ placed/.test(done)) fails.push(`${file}: score ${score}/${total}, "${done}"`);
  const lay = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, fin: document.getElementById('ask').classList.contains('fin') }));
  if (lay.sw > lay.iw) fails.push(`${file}: horizontal scroll (${lay.sw} > ${lay.iw})`);
  if (!lay.fin) fails.push(`${file}: prompt not in the finished state after the last answer`);
  await page.evaluate(() => reset());
  const h = await page.evaluate(() => document.getElementById('flag').getBoundingClientRect().height);
  if (h > 0 && h > 110) fails.push(`${file}: flag is ${h}px tall`);
  await testPractice(page, file, fails);
  return `${total} flags placed`;
}

// Hot and cold: every other country is typed as a guess (sorted list, band colour, distance), then the target wins.
// Hot and cold header + direction arrows (shared by world-hotcold.html and daily.html). Call with at least one guess made
// (distance > 0) and, for the layout checks, the page in whatever state it is in.
async function checkHotHeader(page, file, fails, label) {
  const m = await page.evaluate(() => {
    const a = document.getElementById('ask').getBoundingClientRect(), st = document.querySelector('.stats').getBoundingClientRect();
    const br = document.querySelector('.hotbar') && document.querySelector('.hotbar').getBoundingClientRect();
    return { inStats: !!document.getElementById('ask').closest('.stats'), mid: (a.top + a.bottom) / 2, st: [st.top, st.bottom], sw: document.documentElement.scrollWidth, iw: innerWidth,
      bar: br && { top: br.top, h: br.height, w: br.width }, statsBottom: st.bottom, askR: a.right, askL: a.left, askW: a.width };
  });
  if (!m.inStats) fails.push(`${file}: #ask is not inside .stats (${label})`);
  if (m.mid < m.st[0] || m.mid > m.st[1]) fails.push(`${file}: #ask is not on the stats row (${label})`);
  if (m.sw > m.iw) fails.push(`${file}: horizontal overflow ${m.sw} > ${m.iw} (${label})`);
  if (!m.bar || m.bar.h > 5 || m.bar.top < m.statsBottom - 1 || m.bar.top > m.statsBottom + 8) fails.push(`${file}: closeness strip is not a thin strip under the stats row (${label}: ${JSON.stringify(m.bar)})`);
}
async function checkHotArrows(page, file, fails) {
  const r = await page.evaluate(() => {
    const out = [];
    for (const row of document.querySelectorAll('#list .grow')) {
      const q = DATA.quiz.find(x => x.id === row.dataset.id), t = DATA.quiz.find(x => x.id === courterTest.targetId());
      const svg = row.querySelector('.gd svg'), km = Number(row.dataset.km), win = row.classList.contains('win') || row.classList.contains('lost');
      const m = svg && /rotate\((-?[\d.]+)deg\)/.exec(svg.style.transform);
      out.push({ km, win, svg: !!svg, hidden: svg && svg.getAttribute('aria-hidden'), deg: m ? Number(m[1]) : null, want: Math.atan2(t.cy - q.cy, t.cx - q.cx) * 180 / Math.PI, label: row.getAttribute('aria-label') });
    }
    return out;
  });
  const g = r.filter(x => !x.win && x.km > 0);
  if (!g.length) { fails.push(`${file}: no guess rows with distance > 0 to check arrows on`); return; }
  const COMP = /(north|south|east|west)/;
  for (const x of g) {
    if (!x.svg || x.hidden !== 'true') fails.push(`${file}: guess row (${x.km} km) has no aria-hidden arrow`);
    else { const dd = Math.abs((((x.deg - x.want) % 360) + 540) % 360 - 180); if (dd > 1) { fails.push(`${file}: arrow rotation ${x.deg} vs expected ${x.want.toFixed(1)}`); break; } }
    if (!x.label || !COMP.test(x.label) || !x.label.includes('km')) { fails.push(`${file}: row aria-label lacks a compass word: "${x.label}"`); break; }
  }
  for (const x of r.filter(x => !x.win && x.km === 0)) { if (x.svg || !/borders it$/.test(x.label)) fails.push(`${file}: borders-it row should have no arrow and a "borders it" label (${JSON.stringify(x)})`); }
  for (const x of r.filter(x => x.win)) if (x.svg) fails.push(`${file}: win/answer row has an arrow`);
  const msg = await page.evaluate(() => ({ svg: !!document.querySelector('#hot svg.dir'), txt: document.getElementById('hot').textContent }));
  if (/km away/.test(msg.txt) && (!msg.svg || !/, to the (north|south|east|west)/.test(msg.txt))) fails.push(`${file}: status message lacks arrow or SR direction: "${msg.txt}"`);
}
async function testHotColdPage(page, file, fails) {
  const data = await page.evaluate(() => DATA);
  const n = data.quiz.length, inp = page.locator('#inp');
  const target = data.quiz.find(q => q.name === 'Brazil'), ti = data.quiz.indexOf(target);
  const km = (i, j) => { if (i === j) return 0; if (i > j) [i, j] = [j, i]; return data.dist[i * n - i * (i + 1) / 2 + (j - i - 1)]; };
  const band = d => d === 0 ? 0 : d < 500 ? 1 : d < 1500 ? 2 : d < 3000 ? 3 : d < 6000 ? 4 : 5;
  const dlg = page.locator('[role=dialog]');
  if (data.dist.length !== n * (n - 1) / 2) fails.push(`${file}: dist has ${data.dist.length} entries, expected ${n * (n - 1) / 2}`);
  if (!(await page.evaluate(() => typeof courterTest.targetId() === 'string'))) fails.push(`${file}: courterTest.targetId missing`);
  await page.evaluate(id => courterTest.setTarget(id), target.id);
  if ((await page.evaluate(() => courterTest.targetId())) !== target.id) fails.push(`${file}: setTarget did not stick`);
  if (!/Mystery country/.test(await page.locator('#ask').textContent()) || (await page.locator('#ask').textContent()).includes('Brazil')) fails.push(`${file}: #ask should say Mystery country and not name it`);
  const clear = () => page.evaluate(() => { inp.value = ''; clearTimeout(pendHot); });
  const typeIt = async name => { await inp.click(); await page.keyboard.type(name); };

  // every other country, in quiz order
  let guesses = 0;
  const bandsSeen = new Set();
  for (let i = 0; i < n; i++) {
    if (i === ti) continue;
    const q = data.quiz[i];
    await typeIt(q.name);
    try { await page.waitForFunction(id => byId[id].gd != null, q.id, { timeout: 1800 }); } catch { /* reported below */ }
    await clear();
    const st = await page.evaluate(id => ({
      n: Number(document.getElementById('n').textContent), rows: [...document.querySelectorAll('#list .grow')].map(r => Number(r.dataset.km)),
      cls: byId[id].el.getAttribute('class'), gd: byId[id].gd, found: byId[id].found, ids: [...document.querySelectorAll('#list .grow')].map(r => r.dataset.id),
    }), q.id);
    guesses++;
    if (guesses === 9 && await page.locator('#hintbtn').isVisible()) fails.push(`${file}: Hint button visible after only 9 guesses`);
    if (guesses === 10) {
      const hb = page.locator('#hintbtn');
      if (!(await hb.isVisible())) fails.push(`${file}: Hint button not visible after 10 guesses`);
      else {
        if ((await hb.boundingBox()).height < 44) fails.push(`${file}: Hint button under 44px tall`);
        await checkHotHeader(page, file, fails, 'hint visible');
        await checkHotArrows(page, file, fails);
        await hb.click();
        await checkHotHeader(page, file, fails, 'hint used');
        const ht = (await page.locator('#hinttxt').textContent()) || '';
        if (ht !== 'Hint: it\u2019s in the Americas' || await hb.isVisible()) fails.push(`${file}: hint text off: "${ht}"`);
        if (!(await page.evaluate(() => document.activeElement === inp))) fails.push(`${file}: Hint click did not keep focus on the input`);
      }
    }
    const d = km(i, ti), b = band(d);
    bandsSeen.add(b);
    if (st.gd !== d) { fails.push(`${file}: "${q.name}" was not counted as a guess (gd=${st.gd}, expected ${d})`); break; }
    if (st.n !== guesses || st.rows.length !== guesses) fails.push(`${file}: after "${q.name}" count=${st.n}, rows=${st.rows.length}, expected ${guesses}`);
    if (!st.cls.split(' ').includes('b' + b) || !st.cls.split(' ').includes('g')) fails.push(`${file}: "${q.name}" has class "${st.cls}", expected band b${b}`);
    if (st.found) fails.push(`${file}: "${q.name}" is marked found`);
    if (!st.ids.includes(q.id)) fails.push(`${file}: "${q.name}" missing from the guess list`);
    for (let r = 1; r < st.rows.length; r++) if (st.rows[r] < st.rows[r - 1]) { fails.push(`${file}: guess list not sorted after "${q.name}"`); break; }
    if (fails.length > 12) break;
  }
  if (bandsSeen.size !== 6) fails.push(`${file}: only bands ${[...bandsSeen].sort().join(',')} appeared across all guesses`);
  if (await dlg.isVisible()) fails.push(`${file}: results opened before the target was guessed`);

  // re-typing a guessed country adds nothing; the first one tapped on the list zooms the map; rows are 44 px tall
  await typeIt('France'); await page.waitForTimeout(150); await clear();
  if (Number(await page.locator('#n').textContent()) !== guesses) fails.push(`${file}: re-typing a guessed country changed the count`);
  if (!/already guessed/.test(await page.locator('#tip').textContent())) fails.push(`${file}: re-typing a guessed country gave no tip`);
  const row = page.locator('#list .grow').first();
  const rh = (await row.boundingBox()).height;
  if (rh < 44) fails.push(`${file}: guess row is ${rh}px tall`);
  const w0 = await page.evaluate(() => view.w);
  await row.scrollIntoViewIfNeeded(); await row.click(); await page.waitForTimeout(500);
  if (!((await page.evaluate(() => view.w)) < w0 - 1)) fails.push(`${file}: tapping a guess row did not zoom the map`);

  // the target itself wins
  await typeIt('Brazil');
  await dlg.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
  const win = await page.evaluate(() => ({ found: byId[courterTest.targetId()].found, cls: byId[courterTest.targetId()].el.getAttribute('class'), n: document.getElementById('n').textContent, done: document.getElementById('done').textContent }));
  if (!win.found || !/\bfound\b/.test(win.cls)) fails.push(`${file}: Brazil did not win (${win.cls})`);
  if (win.n !== String(n) || !new RegExp(`^Found Brazil in ${n} guesses`).test(win.done)) fails.push(`${file}: win state wrong: n=${win.n}, "${win.done}"`);
  if (!(await dlg.isVisible())) fails.push(`${file}: results card did not open after the win`);
  else {
    const t = await dlg.textContent();
    if (!t.includes('Found it') || !t.includes('Guesses') || !t.includes(String(n))) fails.push(`${file}: results text off: "${t.slice(0, 100)}"`);
  }
  const rec = JSON.parse(await page.evaluate(() => localStorage.getItem('courter:best:world-hotcold')) || 'null');
  if (!rec || rec.best !== n || rec.plays !== 1) fails.push(`${file}: bad saved best ${JSON.stringify(rec)}`);
  if ((await page.locator('#list .grow').first().getAttribute('data-id')) !== target.id) fails.push(`${file}: the target is not the first row after winning`);
  if (!(await page.evaluate(() => shareText())).split('\n')[1].endsWith(' (with hint)')) fails.push(`${file}: share text lacks "(with hint)"`);
  if (!/Hint used/.test(await page.locator('#res-best').textContent()) || !(await page.locator('#hinttxt').isVisible())) fails.push(`${file}: hint not shown as used after the win`);
  await page.keyboard.press('Escape');

  // Reset starts a new puzzle; names that must not match add no guess; Give up reveals the target
  await page.click('#reset');
  if (await dlg.isVisible()) fails.push(`${file}: results still open after Reset`);
  if (Number(await page.locator('#n').textContent()) !== 0 || await page.locator('#list .grow').count()) fails.push(`${file}: Reset did not clear guesses`);
  if (await page.locator('#hintbtn').isVisible() || await page.locator('#hinttxt').isVisible()) fails.push(`${file}: Reset did not hide the hint`);
  await page.evaluate(id => courterTest.setTarget(id), target.id);
  const negatives = MUST_NOT_MATCH.countries;
  for (const bad of negatives) {
    await typeIt(bad);
    await page.waitForTimeout(1050);
    await page.keyboard.press('Enter');
    if (Number(await page.locator('#n').textContent()) !== 0) { fails.push(`${file}: "${bad}" wrongly counted as a guess`); await page.click('#reset'); await page.evaluate(id => courterTest.setTarget(id), target.id); }
    await clear();
  }
  // one alias, one valid guess, then give up
  await typeIt('Argentina'); await page.waitForTimeout(200); await clear();
  if (Number(await page.locator('#n').textContent()) !== 1) fails.push(`${file}: Argentina after Reset was not a guess`);
  await page.click('#give');
  const gu = await page.evaluate(() => ({ cls: byId[courterTest.targetId()].el.getAttribute('class'), revealed: byId[courterTest.targetId()].revealed, tid: courterTest.targetId() }));
  if (!gu.revealed || !/\bmiss\b/.test(gu.cls) || gu.tid !== target.id) fails.push(`${file}: Give up did not reveal the target (${gu.cls})`);
  await dlg.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
  if (!(await dlg.isVisible()) || !(await dlg.textContent()).includes('The mystery country was Brazil')) fails.push(`${file}: give-up results do not show the answer`);
  const rec2 = JSON.parse(await page.evaluate(() => localStorage.getItem('courter:best:world-hotcold')));
  if (rec2.best !== n || rec2.plays !== 2) fails.push(`${file}: give up changed best or plays wrong: ${JSON.stringify(rec2)}`);
  const share = await page.evaluate(() => shareText());
  if (!/^Courter — Hot and cold\nGave up after 1 guess/.test(share) || !/[🟥-🟨🟦⬜]/u.test(share)) fails.push(`${file}: share text off: ${JSON.stringify(share)}`);
  if (/with hint/.test(share)) fails.push(`${file}: share text mentions a hint that was not used`);
  await page.keyboard.press('Escape');
  return `${guesses + 1} guesses typed, ${negatives.length} must-not-match`;
}

// Daily challenge (daily.html): the mystery country comes from the date (?date=YYYY-MM-DD is a dev/test aid), today's
// guesses and the streak live in localStorage. Each scenario uses a fresh browser context so storage starts empty.
// daily.html is left out of the generic type-every-answer loop (it is hot and cold, which has its own check, and it
// locks after one solve); its typing rules are the same code as world-hotcold.html's.
async function testDailyPage(browser, fails) {
  const file = 'daily.html', url = d => 'file://' + path.join(DOCS, file) + (d ? '?date=' + d : '');
  const home = d => 'file://' + path.join(DOCS, 'index.html') + (d ? '?date=' + d : '');
  const errors = [];
  const fresh = async (init) => {
    const ctx = await browser.newContext({ ...devices['iPhone 14 Pro'] });
    if (init) await ctx.addInitScript(init);
    ctx.on('page', p => {
      p.on('pageerror', e => errors.push(e.message));
      p.on('console', m => { const loc = m.location().url || ''; if (m.type() === 'error' && !FONT_HOST.test(loc) && !(/Failed to load resource/.test(m.text()) && !loc.startsWith('file:'))) errors.push('console: ' + m.text()); });
      p.on('request', r => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:') && !FONT_HOST.test(r.url())) errors.push('network request to ' + r.url()); });
    });
    return ctx;
  };
  const target = page => page.evaluate(() => courterTest.targetId());
  const nameOf = async (page, id) => page.evaluate(id => DATA.quiz.find(q => q.id === id).name, id);
  const dlg = page => page.locator('[role=dialog]');
  const solve = async page => {
    const id = await target(page), name = await nameOf(page, id);
    await page.locator('#inp').fill(name);
    await dlg(page).waitFor({ state: 'visible', timeout: 4000 }).catch(() => {});
    return id;
  };
  const resBest = page => page.locator('#res-best').textContent();
  const homeText = async (ctx, d) => {
    const hp = await ctx.newPage(); await hp.goto(home(d));
    // A brand-new page can briefly see stale localStorage written by a page that just closed (seen only under the
    // full test run). Re-open once if this page reads no daily data at all, so the check sees what was saved.
    if (!(await hp.evaluate(() => localStorage.getItem('courter:daily:streak')))) { await hp.waitForTimeout(300); await hp.reload(); }
    const r = { today: (await hp.locator('#daily-today').textContent()).trim(), streak: (await hp.locator('#daily-streak').textContent()).trim() };
    await hp.close(); return r;
  };
  const check = (cond, msg) => { if (!cond) fails.push(`${file}: ${msg}`); };

  // (a) loads without errors; header; Reset is gone
  let ctx = await fresh(), page = await ctx.newPage();
  await page.goto(url('2026-12-05'));
  check((await page.locator('#title').textContent()).includes('Daily #5'), 'header should say Daily #5 for 2026-12-05, got "' + await page.locator('#title').textContent() + '"');
  check((await page.locator('#title').textContent()).includes('2026'), 'header should show the date');
  check(!(await page.locator('#reset').isVisible()), 'Reset is visible on the daily page');
  check(await page.evaluate(() => DATA.mode === 'daily'), 'DATA.mode should be daily');
  const sig = await page.evaluate(() => document.getElementById('n').textContent);
  check(sig === '0', 'guess count should start at 0');
  await page.goto(url('2026-12-01'));
  check((await page.locator('#title').textContent()).includes('Daily #1'), 'Daily #1 expected on 2026-12-01');
  await ctx.close();

  // (b) deterministic: same date -> same target, different dates -> different targets (and across a fresh context)
  const tgt = async d => { const c = await fresh(), p = await c.newPage(); await p.goto(url(d)); const id = await target(p); await c.close(); return id; };
  const t1 = await tgt('2026-12-05'), t2 = await tgt('2026-12-05'), t3 = await tgt('2026-12-06'), t4 = await tgt('2027-03-01');
  check(t1 === t2, `same date gave different targets (${t1} vs ${t2})`);
  check(t1 !== t3 && t1 !== t4 && t3 !== t4, `different dates gave equal targets (${t1}, ${t3}, ${t4})`);
  // no repeats within 197 days: run the page's own picker over a year of dates
  ctx = await fresh(); page = await ctx.newPage(); await page.goto(url('2026-12-05'));
  const span = await page.evaluate(() => { const ord = dailyOrder(), seen = new Set(); for (let i = 0; i < items.length; i++) seen.add(ord[i]); return [seen.size, items.length]; });
  check(span[0] === span[1], `daily order has repeats within ${span[1]} days (${span[0]} distinct)`);
  await ctx.close();

  // (c) solve, results, reload restores and locks; partial progress restores too
  ctx = await fresh(); page = await ctx.newPage(); await page.goto(url('2026-12-05'));
  const id5 = await solve(page);
  check(await dlg(page).isVisible(), 'results card did not open after solving');
  const txt = (await dlg(page).textContent()) || '';
  check(/Streak 1 \u00b7 Best 1/.test(txt), 'results should show "Streak 1 · Best 1": ' + txt.replace(/\s+/g, ' ').slice(0, 160));
  check(/Next puzzle/.test(txt), 'results should have a next-puzzle line');
  check((await page.locator('#res-again').textContent()) === 'Practice' && (await page.locator('#res-again').getAttribute('href')) === 'world-hotcold.html', 'Play again should be a Practice link');
  const share = await page.evaluate(() => shareText());
  check(/^Courter Daily #5\n/.test(share) && /Found in 1 guess \u00b7 Streak 1/.test(share), 'share text off: ' + JSON.stringify(share));
  const saved = JSON.parse(await page.evaluate(() => localStorage.getItem('courter:daily:2026-12-05')) || 'null');
  check(saved && saved.solved === true && saved.gaveUp === false && saved.guesses.length === 1 && saved.guesses[0] === id5 && typeof saved.ms === 'number', 'bad saved day: ' + JSON.stringify(saved));
  const st = JSON.parse(await page.evaluate(() => localStorage.getItem('courter:daily:streak')));
  check(st && st.current === 1 && st.best === 1 && st.lastSolvedDate === '2026-12-05', 'bad streak: ' + JSON.stringify(st));
  await page.reload();
  await dlg(page).waitFor({ state: 'visible', timeout: 4000 }).catch(() => {});
  check(await dlg(page).isVisible(), 'results card not restored after reload');
  check(/Streak 1/.test(await resBest(page)), 'restored results lost the streak');
  check(await page.locator('#inp').isDisabled(), 'input is not locked after reload');
  check(await page.evaluate(id => byId[id].found && /\bfound\b/.test(byId[id].el.getAttribute('class')), id5), 'target not coloured found after reload');
  check((await page.locator('#list .grow').count()) === 1 && (await page.locator('#n').textContent()) === '1', 'guess list not restored');
  const st2 = JSON.parse(await page.evaluate(() => localStorage.getItem('courter:daily:streak')));
  check(st2.current === 1, 'reloading changed the streak: ' + JSON.stringify(st2));
  await page.close();

  // home page card
  let h = await homeText(ctx, '2026-12-05');
  check(h.today === 'Today: solved in 1 guess' && h.streak === 'Streak 1', `home card after solving: ${JSON.stringify(h)}`);
  h = await homeText(ctx, '2026-12-06');
  check(h.today === 'Today: not played' && h.streak === 'Streak 1', `home card next day (streak still alive): ${JSON.stringify(h)}`);

  // (d) next day: streak 2; skipped day: shown streak resets, solving restarts at 1
  page = await ctx.newPage(); await page.goto(url('2026-12-06'));
  const id6 = await solve(page);
  check(id6 !== id5, 'two days share a target');
  check(/Streak 2 \u00b7 Best 2/.test(await resBest(page)), 'next day should show Streak 2 · Best 2, got ' + await resBest(page));
  await page.close();
  h = await homeText(ctx, '2026-12-08');
  check(h.today === 'Today: not played' && h.streak === 'Streak 0', `skipping a day should show Streak 0: ${JSON.stringify(h)}`);
  page = await ctx.newPage(); await page.goto(url('2026-12-08'));
  await solve(page);
  check(/Streak 1 \u00b7 Best 2/.test(await resBest(page)), 'after a skipped day expected Streak 1 · Best 2, got ' + await resBest(page));
  await page.close();

  // partial progress restores and keeps the timer; give up locks and breaks the streak
  page = await ctx.newPage(); await page.goto(url('2026-12-09'));
  const tid = await target(page), wrong = (await nameOf(page, tid)) === 'France' ? 'Brazil' : 'France';
  await page.locator('#inp').fill(wrong);
  await page.waitForTimeout(250);
  check((await page.locator('#n').textContent()) === '1', 'guess did not count');
  await page.reload();
  check((await page.locator('#n').textContent()) === '1' && (await page.locator('#list .grow').count()) === 1, 'partial guesses not restored');
  check(!(await page.locator('#inp').isDisabled()) && !(await dlg(page).isVisible()), 'partial progress should stay playable');
  await page.click('#give');
  await dlg(page).waitFor({ state: 'visible', timeout: 4000 }).catch(() => {});
  check(/The mystery country was/.test(await dlg(page).textContent()) && /Streak 0 \u00b7 Best 2/.test(await resBest(page)), 'give up results off: ' + await resBest(page));
  await page.reload();
  await dlg(page).waitFor({ state: 'visible', timeout: 4000 }).catch(() => {});
  check(await page.locator('#inp').isDisabled() && await dlg(page).isVisible() && (await page.locator('#list .grow').count()) === 2, 'given-up day not restored');
  check(await page.evaluate(() => hotTarget.revealed && /\bmiss\b/.test(hotTarget.el.getAttribute('class'))), 'given-up target not shown in red after reload');
  await page.close();
  h = await homeText(ctx, '2026-12-09');
  check(h.today === 'Today: missed' && h.streak === 'Streak 0', `home card after giving up: ${JSON.stringify(h)}`);
  await ctx.close();

  // (e) optional continent hint after 10 guesses: hidden before, shown after, persists in the saved day and the share text
  ctx = await fresh(); page = await ctx.newPage(); await page.goto(url('2026-12-10'));
  const hid = await target(page), others = await page.evaluate(id => DATA.quiz.filter(q => q.id !== id).slice(0, 10).map(q => q.name), hid);
  const guessAll = names => page.evaluate(ns => ns.forEach(n => { inp.value = n; checkHot(true); }), names);
  await guessAll(others.slice(0, 9));
  check((await page.locator('#n').textContent()) === '9' && !(await page.locator('#hintbtn').isVisible()), 'Hint button should be hidden before 10 guesses');
  await guessAll(others.slice(9));
  check(await page.locator('#hintbtn').isVisible() && (await page.locator('#hintbtn').boundingBox()).height >= 44, 'Hint button should show (44px tall) after 10 guesses');
  await checkHotHeader(page, file, fails, 'daily hint visible'); await checkHotArrows(page, file, fails);
  const wantHint = await page.evaluate(() => 'Hint: it\u2019s in ' + { western: 'the Americas', europe: 'Europe', africa: 'Africa', asia: 'Asia', oceania: 'Oceania' }[hotTarget.reg]);
  await page.locator('#hintbtn').click();
  check((await page.locator('#hinttxt').textContent()) === wantHint && !(await page.locator('#hintbtn').isVisible()), 'hint text should replace the button: ' + await page.locator('#hinttxt').textContent());
  check(await page.evaluate(() => document.activeElement === inp), 'Hint click should leave focus in the input');
  check((await page.evaluate(() => JSON.parse(localStorage.getItem('courter:daily:2026-12-10')).hint)) === true, 'hint not saved in the daily JSON');
  await checkHotHeader(page, file, fails, 'daily hint used');
  await page.reload();
  check((await page.locator('#hinttxt').textContent()) === wantHint && !(await page.locator('#hintbtn').isVisible()), 'hint not restored after reload');
  await checkHotHeader(page, file, fails, 'daily restored'); await checkHotArrows(page, file, fails);   // restored guesses get arrows too
  await page.click('#give');
  await dlg(page).waitFor({ state: 'visible', timeout: 4000 }).catch(() => {});
  check(/Hint used/.test(await resBest(page)) && /guesses \(with hint\) \u00b7 Streak/.test(await page.evaluate(() => shareText())), 'results/share should mention the hint: ' + JSON.stringify(await page.evaluate(() => shareText())));
  check(await page.locator('#hinttxt').isVisible() && !(await page.locator('#hintbtn').isVisible()), 'revealed hint should stay after giving up');
  await ctx.close();

  // storage that throws: the page and the home card still work
  ctx = await fresh(() => { const boom = () => { throw new Error('storage blocked'); }; Storage.prototype.getItem = boom; Storage.prototype.setItem = boom; });
  page = await ctx.newPage(); await page.goto(url('2026-12-05'));
  await solve(page);
  check(await dlg(page).isVisible() && /Streak 1/.test(await resBest(page)), 'solving without storage failed');
  const hp = await ctx.newPage(); await hp.goto(home('2026-12-05'));
  check((await hp.locator('#daily-today').textContent()).trim() === 'Today: not played', 'home card broke without storage');
  await ctx.close();
  for (const e of errors) fails.push(`${file}: ${e}`);
  return errors.length ? 'errors' : 'ok';
}

// Flags: the page shows one flag at a time; typing its country's full name counts, nothing else does.
async function testFlagsPage(page, file, fails) {
  const data = await page.evaluate(() => DATA);
  const total = data.quiz.length, inp = page.locator('#inp'), dlg = page.locator('[role=dialog]');
  const nameOf = id => data.quiz.find(q => q.id === id).name;
  const score = async () => Number(await page.locator('#n').textContent());
  const cur = () => page.evaluate(() => current() && current().id);
  const st = id => page.evaluate(id => ({ found: byId[id].found, revealed: byId[id].revealed, cls: byId[id].el.getAttribute('class') }), id);
  const status = async () => ((await page.locator('#hot').textContent()) || '').trim();
  const clear = () => page.evaluate(() => { inp.value = ''; clearTimeout(pend); });
  const force = async id => { await clear(); await page.evaluate(id => forceTarget(id), id); };
  const type = async t => { await inp.click(); await page.keyboard.type(t); };
  const byName = n => data.quiz.find(q => q.name === n);

  // the prompt is an image that does not give the answer away
  const img = await page.evaluate(() => { const i = document.querySelector('#ask img'); if (!i) return null; const r = i.getBoundingClientRect(); return { alt: i.alt, src: i.getAttribute('src'), h: r.height, w: r.width }; });
  if (!img) { fails.push(`${file}: no flag <img> in the prompt`); return 'no image'; }
  if (img.alt !== 'Flag to identify') fails.push(`${file}: flag alt is "${img.alt}", must not reveal the answer`);
  const first = await cur();
  if (img.src !== data.quiz.find(q => q.id === first).flag) fails.push(`${file}: shown flag ${img.src} is not the current target's`);
  if (Math.abs(img.w / img.h - 4 / 3) > .05 || img.h < 60) fails.push(`${file}: flag image is ${img.w}x${img.h}`);
  if ((await page.locator('#ask').innerText()).trim()) fails.push(`${file}: prompt area shows text next to the flag`);
  if (!(await page.evaluate(() => document.querySelector('#hot').getAttribute('aria-live') === 'polite'))) fails.push(`${file}: #hot is not aria-live polite`);
  for (const id of ['give', 'quit', 'reset', 'inp']) { const b = await page.locator('#' + id).boundingBox(); if (!b || b.height < 44) fails.push(`${file}: #${id} is under 44px tall`); }

  // (a) a different country's full name does not count: no score, shake + "Not that one" on Enter
  const t1 = first, other = data.quiz.find(q => q.id !== t1 && !data.quiz.some(o => o !== q && [o.name, ...o.aliases].some(n => n.toLowerCase().startsWith(q.name.toLowerCase()))));
  await type(other.name); await page.waitForTimeout(1050);
  if (await score() || (await st(other.id)).found || (await st(t1)).found) fails.push(`${file}: "${other.name}" counted while ${nameOf(t1)} was the target`);
  await page.keyboard.press('Enter');
  if (!(await page.evaluate(() => inp.classList.contains('bad')))) fails.push(`${file}: wrong country on Enter did not shake the input`);
  if (await status() !== 'Not that one') fails.push(`${file}: wrong country status "${await status()}", expected "Not that one"`);
  if (await score() || (await cur()) !== t1) fails.push(`${file}: wrong country on Enter changed the score or moved on`);
  await clear();

  // (b) Niger / Nigeria (africa): the short name waits 900 ms; Enter does not; the other way round never matches
  if (file === 'africa-flags.html') {
    const niger = byName('Niger'), nigeria = byName('Nigeria'), guinea = byName('Guinea');
    await force(niger.id); await type('Niger'); await page.waitForTimeout(300);
    if ((await st(niger.id)).found) fails.push(`${file}: Niger counted at once; it is a prefix of Nigeria and should wait`);
    await page.waitForTimeout(900);
    if (!(await st(niger.id)).found) fails.push(`${file}: Niger not counted after the ~900 ms wait`);
    await page.evaluate(() => reset()); await force(niger.id);
    await type('Niger'); await page.keyboard.press('Enter');
    if (!(await st(niger.id)).found) fails.push(`${file}: Enter did not accept Niger immediately`);
    await page.evaluate(() => reset()); await force(nigeria.id);
    await type('Niger'); await page.waitForTimeout(1200); await page.keyboard.press('Enter');
    if ((await st(niger.id)).found || (await st(nigeria.id)).found || await score()) fails.push(`${file}: typing "Niger" for the Nigeria flag counted`);
    await clear(); await type('Nigeria'); await page.waitForTimeout(150);
    if (!(await st(nigeria.id)).found) fails.push(`${file}: Nigeria was not accepted straight away`);
    await page.evaluate(() => reset());
    await force(guinea.id); await type('Guinea'); await page.waitForTimeout(300);
    if ((await st(guinea.id)).found) fails.push(`${file}: Guinea counted at once; it is a prefix of Guinea-Bissau`);
    await page.waitForTimeout(900);
    if (!(await st(guinea.id)).found) fails.push(`${file}: Guinea not counted after the wait`);
  }
  await page.evaluate(() => reset());

  // (c) Skip: a miss, red on the map, status names the country, next flag, focus stays on the input
  const t2 = await cur(), n2 = nameOf(t2);
  await inp.click(); await page.click('#give');
  const sk = await st(t2);
  if (!sk.revealed || !/\bmiss\b/.test(sk.cls) || sk.found) fails.push(`${file}: Skip did not mark ${n2} as missed (${sk.cls})`);
  if (await score()) fails.push(`${file}: Skip scored`);
  if (await status() !== `That was ${n2}`) fails.push(`${file}: Skip status "${await status()}"`);
  if ((await cur()) === t2) fails.push(`${file}: Skip did not show the next flag`);
  if (!(await page.evaluate(() => document.activeElement.id === 'inp'))) fails.push(`${file}: Skip took focus off the input`);
  // a correct answer: green, status with icon, score, focus kept, map glides there, next flag
  const t3 = await cur();
  await type(nameOf(t3)); await page.waitForFunction(() => Number(document.getElementById('n').textContent) === 1, null, { timeout: 1800 }).catch(() => {});
  const ok = await st(t3);
  if (!ok.found || !/\bfound\b/.test(ok.cls)) fails.push(`${file}: ${nameOf(t3)} did not turn green`);
  if (!(await status()).includes(nameOf(t3)) || !(await page.evaluate(() => document.querySelector('#hot svg')))) fails.push(`${file}: correct-answer status "${await status()}" lacks the name or icon`);
  if (await page.evaluate(() => inp.value) !== '') fails.push(`${file}: input not cleared after a correct answer`);
  if (!(await page.evaluate(() => document.activeElement.id === 'inp'))) fails.push(`${file}: correct answer took focus off the input`);
  await page.waitForTimeout(400);
  const inView = await page.evaluate(id => { const it = byId[id]; return it.cx > view.x && it.cx < view.x + view.w && it.cy > view.y && it.cy < view.y + view.h; }, t3);
  if (!inView) fails.push(`${file}: map did not glide to ${nameOf(t3)}`);
  if ((await cur()) === t3) fails.push(`${file}: next flag did not appear`);

  // Give up ends it: everything left is red, results card opens with a missed list
  await page.click('#quit');
  const left = await page.evaluate(() => items.filter(i => !i.found && !i.revealed).length);
  const missed = await page.evaluate(() => items.filter(i => i.revealed).length);
  if (left || missed !== total - 1) fails.push(`${file}: Give up left ${left} unmarked, ${missed} missed (expected ${total - 1})`);
  await dlg.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
  if (!(await dlg.isVisible()) || (await page.locator('#res-miss-list li').count()) !== total - 1) fails.push(`${file}: Give up results card or missed list wrong`);
  await page.keyboard.press('Escape');
  await page.evaluate(() => reset());
  if (await score() || await page.locator('#list .chip').count() || await page.evaluate(() => items.some(i => i.found || i.revealed))) fails.push(`${file}: Reset did not clear the board`);

  // (d) world: every flag file loads (and no two countries share one)
  if (file === 'world-flags.html') {
    const bad = await page.evaluate(() => Promise.all(DATA.quiz.map(q => new Promise(res => { const i = new Image(); i.onload = () => res(i.naturalWidth > 0 ? null : q.name); i.onerror = () => res(q.name); i.src = q.flag; }))));
    const broken = bad.filter(Boolean);
    if (broken.length) fails.push(`${file}: flag images failed to load for ${broken.join(', ')}`);
    if (new Set(data.quiz.map(q => q.flag)).size !== total) fails.push(`${file}: two countries share a flag file`);
  }

  // full run: every flag, typed letter by letter, to 100% and the results card
  let typed = 0;
  for (let i = 0; i < total; i++) {
    const id = await cur();
    if (!id) { fails.push(`${file}: ran out of flags after ${i}`); break; }
    const before = await score();
    await type(nameOf(id));
    try { await page.waitForFunction(b => Number(document.getElementById('n').textContent) > b, before, { timeout: 1800 }); } catch { /* reported below */ }
    await clear(); typed++;
    if (!(await st(id)).found) { fails.push(`${file}: "${nameOf(id)}" did not light up when typed for its flag`); break; }
  }
  const fin = await score(), done = (await page.locator('#done').textContent()) || '';
  if (fin !== total || !done.startsWith(`All ${total} found`)) fails.push(`${file}: final score ${fin}/${total}, "${done}"`);
  await dlg.waitFor({ state: 'visible', timeout: 4000 }).catch(() => {});
  const txt = (await dlg.textContent()) || '';
  if (!txt.includes(`${total} / ${total}`) || !txt.includes('100%') || !txt.includes('Perfect')) fails.push(`${file}: results card text "${txt.slice(0, 90)}"`);
  const slug = file.replace(/\.html$/, ''), rec = JSON.parse(await page.evaluate(k => localStorage.getItem(k), 'courter:best:' + slug) || 'null');
  if (!rec || rec.best !== total || rec.total !== total) fails.push(`${file}: bad saved best ${JSON.stringify(rec)}`);
  await testPractice(page, file, fails);
  return `${typed} flags typed to ${fin}/${total}`;
}

// Learn: one country (or state) is outlined on the map; typing its full name counts, nothing else does.
async function testLearnPage(page, file, fails) {
  const data = await page.evaluate(() => DATA);
  const total = data.quiz.length, inp = page.locator('#inp'), dlg = page.locator('[role=dialog]');
  const nameOf = id => data.quiz.find(q => q.id === id).name;
  const score = async () => Number(await page.locator('#n').textContent());
  const cur = () => page.evaluate(() => current() && current().id);
  const st = id => page.evaluate(id => ({ found: byId[id].found, revealed: byId[id].revealed, cls: byId[id].el.getAttribute('class') }), id);
  const status = async () => ((await page.locator('#hot').textContent()) || '').trim();
  const clear = () => page.evaluate(() => { inp.value = ''; clearTimeout(pend); });
  const force = async id => { await clear(); await page.evaluate(id => forceTarget(id), id); };
  const type = async t => { await inp.click(); await page.keyboard.type(t); };
  const byName = n => data.quiz.find(q => q.name === n);

  // the prompt is a fixed question that does not give the answer away; the current target is outlined on the map
  const first = await cur();
  const q1 = data.quiz.find(q => q.id === first), thing = file.startsWith('us-') ? 'state' : 'country';
  const ask = ((await page.locator('#ask').innerText()) || '').trim();
  if (ask !== `Which ${thing} is outlined?`) fails.push(`${file}: prompt is "${ask}"`);
  for (const n of [q1.name, ...q1.aliases]) if (ask.toLowerCase().includes(n.toLowerCase())) fails.push(`${file}: prompt contains the answer "${n}"`);
  if (await page.locator('#ask img').count()) fails.push(`${file}: learn prompt has an image`);
  const outlined = () => page.evaluate(() => ({ ids: items.filter(i => i.el.classList.contains('target')).map(i => i.id), cur: current().id }));
  const o1 = await outlined();
  if (o1.ids.length !== 1 || o1.ids[0] !== first) fails.push(`${file}: outlined ${o1.ids} but the target is ${first}`);
  const sw = await page.evaluate(id => { const c = getComputedStyle(byId[id].el); const o = items.find(i => i.id !== id), oc = getComputedStyle(o.el); return { s: c.stroke, o: oc.stroke, f: c.fill, of: oc.fill }; }, first);
  if (/none/.test(sw.s) || (sw.s === sw.o && sw.f === sw.of)) fails.push(`${file}: target outline not visible (${JSON.stringify(sw)})`);
  if (!(await page.evaluate(() => document.body.classList.contains('learn')))) fails.push(`${file}: body lacks the learn class`);
  if (!(await page.evaluate(() => document.querySelector('#hot').getAttribute('aria-live') === 'polite'))) fails.push(`${file}: #hot is not aria-live polite`);
  if (file === 'world-learn.html' && !(await page.locator('.conts .chip').count())) fails.push(`${file}: continent chips missing`);
  for (const id of ['give', 'quit', 'reset', 'inp']) { const b = await page.locator('#' + id).boundingBox(); if (!b || b.height < 44) fails.push(`${file}: #${id} is under 44px tall`); }

  // (a) a different country's full name does not count: no score, shake + "Not that one" on Enter
  const t1 = first, other = data.quiz.find(q => q.id !== t1 && !data.quiz.some(o => o !== q && [o.name, ...o.aliases].some(n => n.toLowerCase().startsWith(q.name.toLowerCase()))));
  await type(other.name); await page.waitForTimeout(1050);
  if (await score() || (await st(other.id)).found || (await st(t1)).found) fails.push(`${file}: "${other.name}" counted while ${nameOf(t1)} was the target`);
  await page.keyboard.press('Enter');
  if (!(await page.evaluate(() => inp.classList.contains('bad')))) fails.push(`${file}: wrong country on Enter did not shake the input`);
  if (await status() !== 'Not that one') fails.push(`${file}: wrong country status "${await status()}", expected "Not that one"`);
  if (await score() || (await cur()) !== t1) fails.push(`${file}: wrong country on Enter changed the score or moved on`);
  await clear();

  // (b) Niger / Nigeria (africa): the short name waits 900 ms; Enter does not; the other way round never matches
  if (file === 'africa-learn.html') {
    const niger = byName('Niger'), nigeria = byName('Nigeria'), guinea = byName('Guinea');
    await force(niger.id); await type('Niger'); await page.waitForTimeout(300);
    if ((await st(niger.id)).found) fails.push(`${file}: Niger counted at once; it is a prefix of Nigeria and should wait`);
    await page.waitForTimeout(900);
    if (!(await st(niger.id)).found) fails.push(`${file}: Niger not counted after the ~900 ms wait`);
    await page.evaluate(() => reset()); await force(niger.id);
    await type('Niger'); await page.keyboard.press('Enter');
    if (!(await st(niger.id)).found) fails.push(`${file}: Enter did not accept Niger immediately`);
    await page.evaluate(() => reset()); await force(nigeria.id);
    await type('Niger'); await page.waitForTimeout(1200); await page.keyboard.press('Enter');
    if ((await st(niger.id)).found || (await st(nigeria.id)).found || await score()) fails.push(`${file}: typing "Niger" for the Nigeria flag counted`);
    await clear(); await type('Nigeria'); await page.waitForTimeout(150);
    if (!(await st(nigeria.id)).found) fails.push(`${file}: Nigeria was not accepted straight away`);
    await page.evaluate(() => reset());
    await force(guinea.id); await type('Guinea'); await page.waitForTimeout(300);
    if ((await st(guinea.id)).found) fails.push(`${file}: Guinea counted at once; it is a prefix of Guinea-Bissau`);
    await page.waitForTimeout(900);
    if (!(await st(guinea.id)).found) fails.push(`${file}: Guinea not counted after the wait`);
  }
  await page.evaluate(() => reset());

  // (c) Skip: a miss, red on the map, status names the country, next place, focus stays on the input
  const t2 = await cur(), n2 = nameOf(t2);
  await inp.click(); await page.click('#give');
  const sk = await st(t2);
  if (!sk.revealed || !/\bmiss\b/.test(sk.cls) || sk.found) fails.push(`${file}: Skip did not mark ${n2} as missed (${sk.cls})`);
  if (await score()) fails.push(`${file}: Skip scored`);
  if (await status() !== `That was ${n2}`) fails.push(`${file}: Skip status "${await status()}"`);
  if ((await cur()) === t2) fails.push(`${file}: Skip did not show the next place`);
  if (!(await page.evaluate(() => document.activeElement.id === 'inp'))) fails.push(`${file}: Skip took focus off the input`);
  // a correct answer: green, status with icon, score, focus kept, map glides there, next place
  const t3 = await cur();
  await type(nameOf(t3)); await page.waitForFunction(() => Number(document.getElementById('n').textContent) === 1, null, { timeout: 1800 }).catch(() => {});
  const ok = await st(t3);
  if (!ok.found || !/\bfound\b/.test(ok.cls)) fails.push(`${file}: ${nameOf(t3)} did not turn green`);
  if (!(await status()).includes(nameOf(t3)) || !(await page.evaluate(() => document.querySelector('#hot svg')))) fails.push(`${file}: correct-answer status "${await status()}" lacks the name or icon`);
  if (await page.evaluate(() => inp.value) !== '') fails.push(`${file}: input not cleared after a correct answer`);
  if (!(await page.evaluate(() => document.activeElement.id === 'inp'))) fails.push(`${file}: correct answer took focus off the input`);
  await page.waitForTimeout(400);
  const nxt = await cur();
  const inView = await page.evaluate(id => { const it = byId[id]; return it.cx > view.x && it.cx < view.x + view.w && it.cy > view.y && it.cy < view.y + view.h; }, nxt);
  if (!inView) fails.push(`${file}: map did not glide to the next target ${nameOf(nxt)}`);
  if (nxt === t3 || (await outlined()).ids.join() !== nxt) fails.push(`${file}: next target not outlined`);

  // Give up ends it: everything left is red, results card opens with a missed list
  await page.click('#quit');
  const left = await page.evaluate(() => items.filter(i => !i.found && !i.revealed).length);
  const missed = await page.evaluate(() => items.filter(i => i.revealed).length);
  if (left || missed !== total - 1) fails.push(`${file}: Give up left ${left} unmarked, ${missed} missed (expected ${total - 1})`);
  await dlg.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
  if (!(await dlg.isVisible()) || (await page.locator('#res-miss-list li').count()) !== total - 1) fails.push(`${file}: Give up results card or missed list wrong`);
  await page.keyboard.press('Escape');
  await page.evaluate(() => reset());
  if (await score() || await page.locator('#list .chip').count() || await page.evaluate(() => items.some(i => i.found || i.revealed))) fails.push(`${file}: Reset did not clear the board`);

  // full run: every place, typed letter by letter, to 100% and the results card
  let typed = 0;
  for (let i = 0; i < total; i++) {
    const id = await cur();
    if (!id) { fails.push(`${file}: ran out of places after ${i}`); break; }
    const before = await score();
    await type(nameOf(id));
    try { await page.waitForFunction(b => Number(document.getElementById('n').textContent) > b, before, { timeout: 1800 }); } catch { /* reported below */ }
    await clear(); typed++;
    if (!(await st(id)).found) { fails.push(`${file}: "${nameOf(id)}" did not light up when typed as the target`); break; }
  }
  const fin = await score(), done = (await page.locator('#done').textContent()) || '';
  if (fin !== total || !done.startsWith(`All ${total} found`)) fails.push(`${file}: final score ${fin}/${total}, "${done}"`);
  await dlg.waitFor({ state: 'visible', timeout: 4000 }).catch(() => {});
  const txt = (await dlg.textContent()) || '';
  if (!txt.includes(`${total} / ${total}`) || !txt.includes('100%') || !txt.includes('Perfect')) fails.push(`${file}: results card text "${txt.slice(0, 90)}"`);
  const slug = file.replace(/\.html$/, ''), rec = JSON.parse(await page.evaluate(k => localStorage.getItem(k), 'courter:best:' + slug) || 'null');
  if (!rec || rec.best !== total || rec.total !== total) fails.push(`${file}: bad saved best ${JSON.stringify(rec)}`);
  await testPractice(page, file, fails);
  return `${typed} places typed to ${fin}/${total}`;
}

// "Practise misses": the results card offers a round of only the places you missed (place it, flag on the map, flags, learn,
// currencies, pick the flag / currency; never look-alikes, borders, size, hot and cold). Drives each mode through its own code path.
async function testPractice(page, file, fails) {
  const key = 'courter:best:' + file.replace(/\.html$/, '');
  const full = await page.evaluate(() => FULL.length);
  if (full < 6) return;
  const btn = page.locator('#res-practice'), dlg = page.locator('[role=dialog]');
  const rec = () => page.evaluate(k => localStorage.getItem(k), key);
  const wait = () => page.waitForFunction(() => resEl.classList.contains('on'), null, { timeout: 5000 }).catch(() => fails.push(`${file}: practice: results card did not open`));
  // Plays the current target right, or skips it (a miss), the way the mode does it; the pick-the-flag pause is advanced by hand.
  const turn = (skip) => page.evaluate(skip => {
    const t = current(); if (!t) return null;
    if (skip) { document.getElementById('give').click(); if (FPICK) { clearTimeout(nextT); advance(); } return t.id; }
    if (PLACE) guess(t.id);
    else if (TYPED) { start(); inp.value = t.name; check(true); }
    else { pick(opts.findIndex(o => o.it === t)); clearTimeout(nextT); advance(); }
    return t.id;
  }, skip);
  const round = async nSkip => { const sk = []; for (let i = 0; i < nSkip; i++) sk.push(await turn(true)); while (await page.evaluate(() => !!current())) await turn(false); return sk; };
  const label = async () => ((await btn.textContent()) || '').trim();

  await page.evaluate(() => reset());
  const missed = await round(3);
  await wait();
  if (!(await btn.isVisible()) || (await label()) !== 'Practise misses (3)') fails.push(`${file}: practice: button is "${await label()}" (visible ${await btn.isVisible()}) after 3 misses`);
  const bh = await btn.evaluate(e => e.offsetHeight);   // layout height: the card is still sliding in, which scales boundingBox()
  if (bh < 44) fails.push(`${file}: practice: button under 44px tall`);
  const rowOrder = await page.evaluate(() => [...document.querySelectorAll('.resbtns > *')].map(b => b.id).join());
  if (rowOrder !== 'res-again,res-practice,res-share,res-close') fails.push(`${file}: practice: results button row is ${rowOrder}`);
  const rec1 = await rec();
  await btn.click();
  const tot = await page.locator('#tot').textContent(), info = await page.evaluate(() => ({ pool: pool.map(i => i.id).sort(), ord: order.map(i => items[i].id).sort(), cur: current() && current().id, open: resEl.classList.contains('on'), n: document.getElementById('n').textContent, live: null }));
  if (tot !== '3') fails.push(`${file}: practice: #tot is "${tot}", expected 3`);
  if (info.pool.join() !== missed.slice().sort().join() || info.ord.join() !== info.pool.join() || !missed.includes(info.cur)) fails.push(`${file}: practice: targets ${info.ord} are not the missed ${missed}`);
  if (info.open || info.n !== '0') fails.push(`${file}: practice: round did not start clean (card open ${info.open}, score ${info.n})`);
  await page.waitForTimeout(300);
  const said = ((await page.locator('#live').textContent()) || '').replace(/ /g, '');
  if (!/^Practice: 3 .* you missed\.$/.test(said)) fails.push(`${file}: practice: announcement is "${said}"`);
  // world pages: counters and continent rows describe the practice pool
  if (await page.evaluate(() => !!DATA.conts && contRows() !== null)) {
    const rows = await page.evaluate(() => contRows());
    if (rows.reduce((a, r) => a + r[2], 0) !== 3) fails.push(`${file}: practice: continent rows total ${rows.reduce((a, r) => a + r[2], 0)}, expected 3`);
    const chips = await page.$$eval('.conts .cc', es => es.map(e => e.textContent).filter(Boolean).map(t => Number(t.split('/')[1])).reduce((a, b) => a + b, 0));
    if (chips !== 3) fails.push(`${file}: practice: continent chip totals add up to ${chips}, expected 3`);
  }
  // practising again: miss 1 of the 3, play the rest
  await round(1); await wait();
  if ((await label()) !== 'Practise misses (1)') fails.push(`${file}: practice: button after a practice miss is "${await label()}"`);
  if (!(await page.evaluate(() => document.getElementById('res-sub').textContent.endsWith(' (practice)')))) fails.push(`${file}: practice: results heading lacks "(practice)"`);
  if (!(await page.evaluate(() => shareText().split('\n')[0].endsWith(' (practice)')))) fails.push(`${file}: practice: share text lacks "(practice)"`);
  if (/New best/.test((await page.locator('#res-best').textContent()) || '')) fails.push(`${file}: practice: results claim a new best`);
  await btn.click();
  if ((await page.locator('#tot').textContent()) !== '1') fails.push(`${file}: practice: second practice round has #tot ${await page.locator('#tot').textContent()}`);
  await round(0); await wait();
  if (await btn.isVisible()) fails.push(`${file}: practice: button still shown after a perfect practice round`);
  if (!/practice/.test((await page.locator('#res-sub').textContent()) || '') || !/Perfect/.test((await page.locator('#res-h').textContent()) || '')) fails.push(`${file}: practice: perfect practice card text is wrong`);
  if ((await rec()) !== rec1) fails.push(`${file}: practice: the saved best changed (${rec1} -> ${await rec()})`);
  // Play again returns to the full round
  await page.click('#res-again');
  const back = await page.evaluate(() => ({ tot: document.getElementById('tot').textContent, pool: pool.length, ord: order.length, practice }));
  if (back.tot !== String(full) || back.pool !== full || back.ord !== full || back.practice) fails.push(`${file}: practice: Play again did not restore the full round ${JSON.stringify(back)}`);
  // Reset during practice also returns to the full round
  await round(2); await wait(); await btn.click();
  if ((await page.locator('#tot').textContent()) !== '2') fails.push(`${file}: practice: expected a 2-place practice round`);
  await page.click('#reset');
  const back2 = await page.evaluate(() => ({ tot: document.getElementById('tot').textContent, pool: pool.length, practice }));
  if (back2.tot !== String(full) || back2.pool !== full || back2.practice) fails.push(`${file}: practice: Reset during practice did not restore the full round ${JSON.stringify(back2)}`);
  // a perfect normal round: no button
  await round(0); await wait();
  if (await btn.isVisible()) fails.push(`${file}: practice: button shown after a perfect round`);
  if (/practice/.test((await page.locator('#res-sub').textContent()) || '')) fails.push(`${file}: practice: normal round heading says practice`);
  await page.evaluate(() => reset());
}
// Modes that must never offer it: finish a round with misses and check the button stays hidden.
async function testNoPractice(page, file, fails) {
  await page.evaluate(() => { reset(); start(); finish(true); });
  await page.waitForFunction(() => resEl.classList.contains('on'), null, { timeout: 5000 }).catch(() => {});
  if (await page.locator('#res-practice').isVisible()) fails.push(`${file}: "Practise misses" is offered on a mode that must not have it`);
  await page.evaluate(() => reset());
}

// "Pick the flag" pages (*-flagpick.html): the page names a country, you pick its flag from 4 buttons.
async function testFlagpickPage(page, file, fails) {
  const data = await page.evaluate(() => DATA);
  const total = data.quiz.length, dlg = page.locator('[role=dialog]');
  const q = id => data.quiz.find(x => x.id === id), nameOf = id => q(id).name;
  const score = async () => Number(await page.locator('#n').textContent());
  const cur = () => page.evaluate(() => current() && current().id);
  const st = id => page.evaluate(id => ({ found: byId[id].found, revealed: byId[id].revealed, cls: byId[id].el.getAttribute('class') }), id);
  const status = async () => ((await page.locator('#hot').textContent()) || '').trim();
  const srcs = () => page.$$eval('#opts button img', is => is.map(i => i.getAttribute('src')));
  const btnCls = () => page.$$eval('#opts button', bs => bs.map(b => b.className));
  const nextFrom = (id, ms) => page.waitForFunction(id => (current() && current().id) !== id, id, { timeout: ms }).then(() => true, () => false);
  // index of the option that is the current country's flag
  const rightIdx = async id => (await srcs()).indexOf(q(id).flag);

  // layout and wording
  const first = await cur();
  const vpz = page.viewportSize(), compactVp = vpz.height <= 700 && vpz.width < 700;   // short phones get the one-row flag layout
  const lay = await page.evaluate(() => ({
    inp: getComputedStyle(inp).display, ask: document.getElementById('ask').innerText.replace(/\s+/g, ' ').trim(),
    bs: [...document.querySelectorAll('#opts button')].map(b => { const r = b.getBoundingClientRect(), i = b.querySelector('img').getBoundingClientRect(), bd = getComputedStyle(b.querySelector('img')).borderTopWidth;
      return { x: Math.round(r.x), y: Math.round(r.y), w: r.width, h: r.height, iw: i.width, ih: i.height, bd, label: b.getAttribute('aria-label') }; }),
    live: document.querySelector('#hot').getAttribute('aria-live'), tgt: document.getElementById('target').textContent,
  }));
  if (lay.inp !== 'none') fails.push(`${file}: the text input is visible`);
  if (lay.ask.replace(/ \?$/, '?') !== `Which flag is ${nameOf(first)}?`) fails.push(`${file}: prompt is "${lay.ask}"`);
  if (lay.bs.length !== 4) fails.push(`${file}: ${lay.bs.length} option buttons`);
  lay.bs.forEach((b, i) => {
    if (b.label !== `Flag option ${i + 1}`) fails.push(`${file}: option ${i + 1} aria-label is "${b.label}"`);
    if (b.h < (compactVp ? 44 : 64)) fails.push(`${file}: option ${i + 1} is ${b.h}px tall`);
    if (Math.abs(b.iw / b.ih - 4 / 3) > .05 || b.bd !== '1px') fails.push(`${file}: option ${i + 1} flag is ${b.iw}x${b.ih}, border ${b.bd}`);
  });
  if (compactVp ? new Set(lay.bs.map(b => b.y)).size !== 1 || new Set(lay.bs.map(b => b.x)).size !== 4 : new Set(lay.bs.map(b => b.x)).size !== 2 || new Set(lay.bs.map(b => b.y)).size !== 2) fails.push(`${file}: options are not a ${compactVp ? 'row of four' : '2x2 grid'}`);
  if (lay.live !== 'polite') fails.push(`${file}: #hot is not aria-live polite`);
  for (const id of ['give', 'quit', 'reset']) { const b = await page.locator('#' + id).boundingBox(); if (!b || b.height < 44) fails.push(`${file}: #${id} is under 44px tall`); }
  const map = await page.locator('#svg').boundingBox(), vh = page.viewportSize().height;
  if (!map || map.y + Math.min(map.height, 200) > vh) fails.push(`${file}: map is pushed off screen (top ${map && map.y})`);
  const hlOk = await page.evaluate(id => byId[id].el.classList.contains('target') && document.querySelectorAll('.c.target').length === 1, first);
  if (!hlOk) fails.push(`${file}: the named country is not the single highlighted one`);

  // (b) wrong pick: red + shake on it, right one green, a miss, no score, status names the wrong country, input ignored until next
  const t1 = first, ri = await rightIdx(t1), wi = (ri + 1) % 4, wrongSrc = (await srcs())[wi];
  const wrongName = data.quiz.find(x => x.flag === wrongSrc).name;
  await page.click(`#opts button:nth-child(${wi + 1})`);
  const cl = await btnCls();
  if (!/\bno\b/.test(cl[wi]) || !/\bok\b/.test(cl[ri])) fails.push(`${file}: wrong pick states are ${cl.join(' | ')}`);
  const w = await st(t1);
  if (!w.revealed || !/\bmiss\b/.test(w.cls) || w.found || await score()) fails.push(`${file}: wrong pick did not count as a miss (${w.cls})`);
  if (await status() !== `That was the flag of ${wrongName}`) fails.push(`${file}: wrong pick status "${await status()}"`);
  await page.click(`#opts button:nth-child(${(wi + 2) % 4 + 1})`); await page.keyboard.press('1'); await page.click('#give');
  if (await score() || (await cur()) !== t1 || (await page.evaluate(() => items.filter(i => i.revealed).length)) !== 1) fails.push(`${file}: input was not ignored while the answer showed`);
  if (!(await nextFrom(t1, 2500))) fails.push(`${file}: no next question after a wrong pick`);
  if ((await srcs()).length !== 4) fails.push(`${file}: no options after a wrong pick`);

  // (c) Skip: a miss, correct button green, next question
  const t2 = await cur(), r2 = await rightIdx(t2);
  await page.click('#give');
  const sk = await st(t2);
  if (!sk.revealed || !/\bmiss\b/.test(sk.cls) || sk.found || await score()) fails.push(`${file}: Skip did not mark ${nameOf(t2)} as missed (${sk.cls})`);
  if (!/\bok\b/.test((await btnCls())[r2])) fails.push(`${file}: Skip did not show the right flag in green`);
  if (!(await nextFrom(t2, 2500))) fails.push(`${file}: no next question after Skip`);

  // correct pick: green + pulse, map green, icon status, score, glides, next in ~600 ms
  const t3 = await cur(), r3 = await rightIdx(t3);
  await page.click(`#opts button:nth-child(${r3 + 1})`);
  const ok = await st(t3), c3 = (await btnCls())[r3];
  if (!/\bok\b/.test(c3) || !ok.found || !/\bfound\b/.test(ok.cls) || /\btarget\b/.test(ok.cls)) fails.push(`${file}: correct pick states "${c3}" / "${ok.cls}"`);
  if (await score() !== 1) fails.push(`${file}: correct pick did not score`);
  if (!(await status()).includes(nameOf(t3)) || !(await page.evaluate(() => document.querySelector('#hot svg')))) fails.push(`${file}: correct status "${await status()}" lacks the name or icon`);
  const t0 = Date.now();
  if (!(await nextFrom(t3, 2000)) || Date.now() - t0 > 1200) fails.push(`${file}: next question after a correct pick took ${Date.now() - t0} ms`);
  await page.waitForTimeout(450);
  const t4 = await cur();
  const inView = await page.evaluate(id => { const it = byId[id]; return it.cx > view.x && it.cx < view.x + view.w && it.cy > view.y && it.cy < view.y + view.h; }, t4);
  if (!inView) fails.push(`${file}: map did not glide to ${nameOf(t4)}`);
  // tapping a found country still shows its name
  await page.evaluate(id => tapCountry(byId[id].el, null), t3);
  if (!((await page.locator('#tip').textContent()) || '').includes(nameOf(t3))) fails.push(`${file}: tapping a found country shows no name`);

  // Give up ends it
  await page.click('#quit');
  const left = await page.evaluate(() => items.filter(i => !i.found && !i.revealed).length);
  const missed = await page.evaluate(() => items.filter(i => i.revealed).length);
  if (left || missed !== total - 1) fails.push(`${file}: Give up left ${left} unmarked, ${missed} missed (expected ${total - 1})`);
  await dlg.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
  if (!(await dlg.isVisible()) || (await page.locator('#res-miss-list li').count()) !== total - 1) fails.push(`${file}: Give up results card or missed list wrong`);
  await page.keyboard.press('Escape');
  await page.evaluate(() => reset());
  if (await score() || await page.locator('#list .chip').count() || await page.evaluate(() => items.some(i => i.found || i.revealed))) fails.push(`${file}: Reset did not clear the board`);
  if ((await srcs()).length !== 4 || !(await cur())) fails.push(`${file}: Reset did not show a new question`);

  // (d) world: every flag loads, no two countries share one
  if (file === 'world-flagpick.html') {
    const bad = (await page.evaluate(() => Promise.all(DATA.quiz.map(x => new Promise(res => { const i = new Image(); i.onload = () => res(i.naturalWidth > 0 ? null : x.name); i.onerror = () => res(x.name); i.src = x.flag; }))))).filter(Boolean);
    if (bad.length) fails.push(`${file}: flag images failed to load for ${bad.join(', ')}`);
    if (new Set(data.quiz.map(x => x.flag)).size !== total) fails.push(`${file}: two countries share a flag file`);
  }

  // full run: every question has 4 distinct flags with exactly one correct (world: all from one continent); play to 100%
  // by clicking the right button (every 3rd one with the 1-4 keys instead)
  let played = 0;
  for (let i = 0; i < total; i++) {
    const id = await cur();
    if (!id) { fails.push(`${file}: ran out of questions after ${i}`); break; }
    const s = await srcs(), ri = s.indexOf(q(id).flag);
    if (new Set(s).size !== 4 || s.filter(x => x === q(id).flag).length !== 1 || ri < 0) { fails.push(`${file}: ${nameOf(id)} options are ${s.join(', ')}`); break; }
    if (data.conts && s.some(x => data.quiz.find(y => y.flag === x).reg !== q(id).reg)) { fails.push(`${file}: ${nameOf(id)} has a distractor from another continent`); break; }
    const before = await score();
    if (i % 3 === 2) await page.keyboard.press(String(ri + 1)); else await page.click(`#opts button:nth-child(${ri + 1})`);
    played++;
    if (i < total - 1 && !(await nextFrom(id, 2000))) { fails.push(`${file}: stuck after ${nameOf(id)}`); break; }
    if (await score() !== before + 1) { fails.push(`${file}: ${nameOf(id)} did not score`); break; }
  }
  await dlg.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
  const fin = await score(), done = (await page.locator('#done').textContent()) || '';
  if (fin !== total || !done.startsWith(`All ${total} found`)) fails.push(`${file}: final score ${fin}/${total}, "${done}"`);
  const txt = (await dlg.textContent()) || '';
  if (!txt.includes(`${total} / ${total}`) || !txt.includes('100%') || !txt.includes('Perfect')) fails.push(`${file}: results card text "${txt.slice(0, 90)}"`);
  const slug = file.replace(/\.html$/, ''), rec = JSON.parse(await page.evaluate(k => localStorage.getItem(k), 'courter:best:' + slug) || 'null');
  if (!rec || rec.best !== total || rec.total !== total) fails.push(`${file}: bad saved best ${JSON.stringify(rec)}`);
  await testPractice(page, file, fails);
  return `${played} flags picked to ${fin}/${total}`;
}

// "Look-alike flags" (world-flagtwins.html): pick-the-flag where the choices are the target's look-alike group (src/data/lookalikes.js).
// A round is 20 countries, none twice; 2 to 4 choices, never padded with outsiders. Plays a round to 20/20, checks a wrong pick,
// and checks the layout (no horizontal scroll, readable flags, wide buttons) on 375x667 and 390x844.
async function testFlagtwinsPage(page, file, fails) {
  const data = await page.evaluate(() => DATA), LOOK = require('../src/data/lookalikes');
  const dlg = page.locator('[role=dialog]'), ROUND = 20;
  const byName = Object.fromEntries(data.quiz.map(x => [x.name, x])), byFlag = Object.fromEntries(data.quiz.map(x => [x.flag, x]));
  const groupOf = name => LOOK.find(g => g.includes(name));
  const q = id => data.quiz.find(x => x.id === id);
  const score = async () => Number(await page.locator('#n').textContent());
  const cur = () => page.evaluate(() => current() && current().id);
  const st = id => page.evaluate(id => ({ found: byId[id].found, revealed: byId[id].revealed, cls: byId[id].el.getAttribute('class') }), id);
  const status = async () => ((await page.locator('#hot').textContent()) || '').trim();
  const srcs = () => page.$$eval('#opts button img', is => is.map(i => i.getAttribute('src')));
  const nextFrom = (id, ms) => page.waitForFunction(id => (current() && current().id) !== id, id, { timeout: ms }).then(() => true, () => false);
  if (data.round !== ROUND || data.quiz.some(x => x.ask && !LOOK.flat().includes(x.name))) fails.push(`${file}: data has round ${data.round} or asks a country outside the look-alike groups`);
  if (Number(await page.locator('#tot').textContent()) !== ROUND) fails.push(`${file}: total shows ${await page.locator('#tot').textContent()}, expected ${ROUND}`);

  const pq = await page.evaluate(() => ({ ask: document.getElementById('ask').innerText.replace(/\s+/g, ' ').trim(), tgt: document.getElementById('target').textContent }));
  if (pq.ask.replace(/ \?$/, '?') !== `Which flag is ${pq.tgt}?` || /\?/.test(pq.tgt)) fails.push(`${file}: prompt is "${pq.ask}" (target "${pq.tgt}")`);

  // (a) layout at two phone sizes (a fresh page each)
  for (const vp of [{ width: 375, height: 667 }, { width: 390, height: 844 }]) {
    const ctx = await page.context().browser().newContext({ viewport: vp, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const p2 = await ctx.newPage();
    await p2.goto(page.url());
    const seen = new Set();
    for (let i = 0; i < 12; i++) {
      const m = await p2.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth,
        bs: [...document.querySelectorAll('#opts button')].map(b => { const r = b.getBoundingClientRect(), im = b.querySelector('img').getBoundingClientRect(); return { y: Math.round(r.y), w: r.width, h: r.height, ih: im.height, iw: im.width, right: r.right }; }),
        map: (() => { const r = document.getElementById('svg').getBoundingClientRect(); return { top: r.top, h: r.height }; })(), vh: innerHeight }));
      seen.add(m.bs.length);
      if (m.sw > m.iw) fails.push(`${file} at ${vp.width}x${vp.height}: horizontal scroll (${m.sw} > ${m.iw})`);
      if (m.bs.some(b => b.ih < 40 || b.right > m.iw + 1)) fails.push(`${file} at ${vp.width}x${vp.height}: a flag is under 40 px tall or off screen (${m.bs.map(b => Math.round(b.ih) + 'px').join(', ')})`);
      if (vp.height <= 700 && new Set(m.bs.map(b => b.y)).size !== 1) fails.push(`${file} at ${vp.width}x${vp.height}: ${m.bs.length} choices are not in one row`);
      if (m.bs.length < 4 && m.bs.some(b => b.w < 90)) fails.push(`${file} at ${vp.width}x${vp.height}: ${m.bs.length} choices are only ${Math.round(Math.min(...m.bs.map(b => b.w)))} px wide`);
      if (m.map.h < 150 || m.map.top + 150 > m.vh) fails.push(`${file} at ${vp.width}x${vp.height}: map is ${Math.round(m.map.h)} px tall, top ${Math.round(m.map.top)}`);
      await p2.evaluate(() => reset());
    }
    if (vp.height <= 700) {   // the map fills down to the bottom of the screen
      const m = await p2.evaluate(() => { const r = document.getElementById('svg').getBoundingClientRect(); return { b: r.bottom, vh: innerHeight }; });
      if (m.b < m.vh - 40) fails.push(`${file} at ${vp.width}x${vp.height}: map ends at ${Math.round(m.b)} of ${m.vh}, not filling the space`);
    }
    await ctx.close();
  }

  // (b) wrong pick: counted as missed, status names the flag's country, then the right one still works
  await page.evaluate(() => reset());
  const t1 = await cur(), n1 = q(t1).name, s1 = await srcs(), wrongSrc = s1.find(x => x !== q(t1).flag), wi = s1.indexOf(wrongSrc);
  await page.click(`#opts button:nth-child(${wi + 1})`);
  const w = await st(t1);
  if (!w.revealed || !/\bmiss\b/.test(w.cls) || w.found || await score()) fails.push(`${file}: wrong pick did not count as a miss (${w.cls})`);
  if (await status() !== `That was the flag of ${byFlag[wrongSrc].name}`) fails.push(`${file}: wrong pick status "${await status()}"`);
  if (!(await nextFrom(t1, 2500))) fails.push(`${file}: no next question after a wrong pick`);

  // (c) full rounds: every question's choices are exactly its group (2-4 flags, target included, no outsiders, no padding),
  // no country twice, key shortcuts work with fewer than 4 choices; round 2 must play to 20/20 with the saved best updated
  let played = 0, sizes = new Set();
  for (let round = 0; round < 2; round++) {
    await page.evaluate(() => reset());
    const asked = [];
    for (let i = 0; i < ROUND; i++) {
      const id = await cur();
      if (!id) { fails.push(`${file}: round ${round + 1}: ran out of questions after ${i}`); break; }
      const t = q(id), s = await srcs(), grp = groupOf(t.name), want = grp.map(n => byName[n].flag).sort();
      sizes.add(s.length);
      if (!grp || JSON.stringify([...s].sort()) !== JSON.stringify(want)) { fails.push(`${file}: ${t.name}: choices are ${s.map(x => byFlag[x].name).join(', ')}, expected the group ${grp && grp.join(', ')}`); break; }
      if (asked.includes(id)) { fails.push(`${file}: ${t.name} was asked twice in round ${round + 1}`); break; }
      asked.push(id);
      if (asked.length > 1 && groupOf(q(asked[asked.length - 2]).name) === grp) { fails.push(`${file}: round ${round + 1}: ${t.name} follows a country from the same group`); break; }
      const ri = s.indexOf(t.flag), before = await score();
      if (i % 3 === 2) await page.keyboard.press(String(ri + 1)); else await page.click(`#opts button:nth-child(${ri + 1})`);
      played++;
      if (i < ROUND - 1 && !(await nextFrom(id, 2000))) { fails.push(`${file}: stuck after ${t.name}`); break; }
      if (await score() !== before + 1) { fails.push(`${file}: ${t.name} did not score`); break; }
    }
    if (round === 0) { await dlg.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {}); await page.keyboard.press('Escape'); }
  }
  await dlg.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
  const fin = await score(), txt = (await dlg.textContent()) || '';
  if (fin !== ROUND || !txt.includes(`${ROUND} / ${ROUND}`) || !txt.includes('Perfect')) fails.push(`${file}: final score ${fin}/${ROUND}, results "${txt.slice(0, 90)}"`);
  const rec = JSON.parse(await page.evaluate(k => localStorage.getItem(k), 'courter:best:' + file.replace(/\.html$/, '')) || 'null');
  if (!rec || rec.best !== ROUND || rec.total !== ROUND) fails.push(`${file}: bad saved best ${JSON.stringify(rec)}`);
  if (![...sizes].every(n => n >= 2 && n <= 4) || !sizes.has(2) && !sizes.has(3)) fails.push(`${file}: choice counts seen were ${[...sizes].join(', ')}`);
  await testNoPractice(page, file, fails);
  return `${played} flags picked in 2 rounds (choice counts ${[...sizes].sort().join('/')}), 20/20`;
}

// "Currencies" pages (*-currency.html): the prompt is a currency unit (text); type the country that uses it.
async function testCurrencyPage(page, file, fails) {
  const data = await page.evaluate(() => DATA);
  const asked = data.quiz.filter(q => q.ask), notAsked = data.quiz.filter(q => !q.ask);
  const total = asked.length, inp = page.locator('#inp'), dlg = page.locator('[role=dialog]');
  const nameOf = id => data.quiz.find(q => q.id === id).name, unitOf = id => data.quiz.find(q => q.id === id).currencyUnit;
  const score = async () => Number(await page.locator('#n').textContent());
  const cur = () => page.evaluate(() => current() && current().id);
  const st = id => page.evaluate(id => ({ found: byId[id].found, revealed: byId[id].revealed, cls: byId[id].el.getAttribute('class') }), id);
  const status = async () => ((await page.locator('#hot').textContent()) || '').trim();
  const clear = () => page.evaluate(() => { inp.value = ''; clearTimeout(pend); });
  const force = async id => { await clear(); await page.evaluate(id => forceTarget(id), id); };
  const type = async t => { await inp.click(); await page.keyboard.type(t); };
  const norm = t => t.toLowerCase().replace(/[^a-z]/g, '');
  const prefixOfOther = q => data.quiz.some(o => o !== q && [o.name, ...o.aliases].some(n => norm(n).startsWith(norm(q.name))));

  // data: asked countries have an ISO code no other country on the page has; the total counts only them
  const codes = asked.map(q => q.currencyCode);
  if (new Set(codes).size !== total) fails.push(`${file}: two asked countries share a currency code`);
  for (const q of asked) if (data.quiz.filter(o => o.currencyCode === q.currencyCode).length !== 1) fails.push(`${file}: ${q.name} is asked but its code "${q.currencyCode}" is used by another country on the map`);
  // the code is a clue only where the unit name is shared with a different currency
  const needsCode = q => data.quiz.some(o => o !== q && o.currencyUnit === q.currencyUnit && o.currencyCode !== q.currencyCode);
  for (const q of data.quiz) if (q.showCode !== needsCode(q)) fails.push(`${file}: ${q.name} showCode is ${q.showCode}, expected ${needsCode(q)}`);
  if (total < 5) fails.push(`${file}: only ${total} asked countries`);
  if (await page.locator('#tot').textContent() !== String(total)) fails.push(`${file}: total shows ${await page.locator('#tot').textContent()}, expected ${total}`);
  if (await page.evaluate(() => pool.length) !== total) fails.push(`${file}: pool size is not the asked count`);

  // the prompt: small question + big unit, never the country's name
  const first = await cur();
  const pr = await page.evaluate(() => ({ b: document.querySelector('#ask b').textContent, bs: parseFloat(getComputedStyle(document.querySelector('#ask b')).fontSize), bw: getComputedStyle(document.querySelector('#ask b')).fontWeight, sp: document.querySelector('#ask span').textContent, imgs: document.querySelectorAll('#ask img').length, txt: document.getElementById('ask').innerText }));
  if (pr.b !== unitOf(first)) fails.push(`${file}: prompt shows "${pr.b}", expected "${unitOf(first)}"`);
  // (a) code line visible exactly when needed, and the accessible label carries it
  const codeState = async () => page.evaluate(() => { const c = document.querySelector('#ask .code'), a = document.getElementById('ask'); return { vis: !!c && c.offsetParent !== null && getComputedStyle(c).display !== 'none', txt: c ? c.textContent : '', label: a.getAttribute('aria-label') || '', sz: c ? parseFloat(getComputedStyle(c).fontSize) : 0, bsz: parseFloat(getComputedStyle(document.querySelector('#ask b')).fontSize), over: a.scrollWidth > a.clientWidth + 1 }; });
  let seenShown = false, seenHidden = false;
  for (const q of asked) {
    await force(q.id);
    const cs = await codeState(), want = needsCode(q);
    if (cs.vis !== want) fails.push(`${file}: ${q.name} (${q.currencyUnit}) code line visible=${cs.vis}, expected ${want}`);
    if (want) { seenShown = true; if (cs.txt !== q.currencyCode || !cs.label.includes(`${q.currencyUnit}, code ${q.currencyCode}`) || cs.sz >= cs.bsz) fails.push(`${file}: ${q.name} code line "${cs.txt}" / label "${cs.label}" / ${cs.sz}px wrong`); }
    else { seenHidden = true; if (cs.label.includes('code ') || cs.txt) fails.push(`${file}: ${q.name} shows or announces a code it should not ("${cs.txt}", "${cs.label}")`); }
    if (cs.over) fails.push(`${file}: prompt overflows for ${q.name}`);
  }
  await force(first);
  if (pr.bs < 24 || Number(pr.bw) < 600 || !/currency/i.test(pr.sp) || pr.imgs) fails.push(`${file}: prompt styling/label wrong (${pr.bs}px, ${pr.bw}, "${pr.sp}", ${pr.imgs} imgs)`);
  for (const q of data.quiz) if ([q.name, ...q.aliases].some(n => norm(n).length > 3 && (' ' + pr.txt.toLowerCase().replace(/[^a-z]+/g, ' ') + ' ').includes(' ' + n.toLowerCase().replace(/[^a-z]+/g, ' ').trim() + ' '))) fails.push(`${file}: prompt "${pr.txt}" contains the country ${q.name}`);
  if (!(await page.evaluate(() => document.querySelector('#hot').getAttribute('aria-live') === 'polite'))) fails.push(`${file}: #hot is not aria-live polite`);
  for (const id of ['give', 'quit', 'reset', 'inp']) { const b = await page.locator('#' + id).boundingBox(); if (!b || b.height < 44) fails.push(`${file}: #${id} is under 44px tall`); }
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) fails.push(`${file}: horizontal scroll`);

  // (a) another asked country's full name does not count; an excluded country's name does not count either; Enter says "Not that one"
  const t1 = first, other = asked.find(q => q.id !== t1 && !prefixOfOther(q));
  await type(other.name); await page.waitForTimeout(1050);
  if (await score() || (await st(other.id)).found || (await st(t1)).found) fails.push(`${file}: "${other.name}" counted while ${nameOf(t1)} was the target`);
  await page.keyboard.press('Enter');
  if (!(await page.evaluate(() => inp.classList.contains('bad')))) fails.push(`${file}: wrong country on Enter did not shake the input`);
  if (await status() !== 'Not that one') fails.push(`${file}: wrong country status "${await status()}", expected "Not that one"`);
  if (await score() || (await cur()) !== t1) fails.push(`${file}: wrong country on Enter changed the score or moved on`);
  await clear();
  const ex = notAsked.find(q => !prefixOfOther(q));
  if (ex) {
    await type(ex.name); await page.waitForTimeout(1050); await page.keyboard.press('Enter');
    if (await score() || (await st(ex.id)).found || (await st(ex.id)).revealed) fails.push(`${file}: excluded country ${ex.name} counted`);
    if (await status() !== 'Not that one') fails.push(`${file}: excluded country status "${await status()}"`);
    await clear();
  }

  // (b) prefix delay (Niger / Nigeria style) when both are asked on this page
  const pair = asked.flatMap(a => asked.filter(b => b !== a && norm(b.name).startsWith(norm(a.name))).map(b => [a, b]))[0];
  if (pair) {
    const [a] = pair;
    await force(a.id); await type(a.name); await page.waitForTimeout(300);
    if ((await st(a.id)).found) fails.push(`${file}: ${a.name} counted at once; it is a prefix of ${pair[1].name} and should wait`);
    await page.waitForTimeout(900);
    if (!(await st(a.id)).found) fails.push(`${file}: ${a.name} not counted after the ~900 ms wait`);
    await page.evaluate(() => reset()); await force(a.id); await type(a.name); await page.keyboard.press('Enter');
    if (!(await st(a.id)).found) fails.push(`${file}: Enter did not accept ${a.name} immediately`);
  } // else: no asked country's name starts another asked one here (Niger shares the CFA franc, so is not asked in Africa)
  await page.evaluate(() => reset());

  // (c) Skip: a miss, red, status names the country and its currency, next prompt, focus kept
  const t2 = await cur(), n2 = nameOf(t2), cur2 = data.quiz.find(q => q.id === t2).currency;
  await inp.click(); await page.click('#give');
  const sk = await st(t2);
  if (!sk.revealed || !/\bmiss\b/.test(sk.cls) || sk.found) fails.push(`${file}: Skip did not mark ${n2} as missed (${sk.cls})`);
  if (await score()) fails.push(`${file}: Skip scored`);
  if (await status() !== `That was ${n2} (${cur2})`) fails.push(`${file}: Skip status "${await status()}"`);
  if ((await cur()) === t2) fails.push(`${file}: Skip did not show the next currency`);
  if (!(await page.evaluate(() => document.activeElement.id === 'inp'))) fails.push(`${file}: Skip took focus off the input`);
  if ((await page.locator('#ask b').textContent()) !== unitOf(await cur())) fails.push(`${file}: prompt did not update after Skip`);
  // a correct answer: green, glides, status, focus kept
  const t3 = await cur();
  await type(nameOf(t3)); await page.waitForFunction(() => Number(document.getElementById('n').textContent) === 1, null, { timeout: 1800 }).catch(() => {});
  const ok = await st(t3);
  if (!ok.found || !/\bfound\b/.test(ok.cls) || /\btarget\b/.test(ok.cls)) fails.push(`${file}: ${nameOf(t3)} did not turn green (${ok.cls})`);
  if (!(await status()).includes(nameOf(t3)) || !(await page.evaluate(() => document.querySelector('#hot svg')))) fails.push(`${file}: correct-answer status "${await status()}" lacks the name or icon`);
  if (!(await page.evaluate(() => document.activeElement.id === 'inp'))) fails.push(`${file}: correct answer took focus off the input`);
  await page.waitForTimeout(400);
  const inView = await page.evaluate(id => { const it = byId[id]; return it.cx > view.x && it.cx < view.x + view.w && it.cy > view.y && it.cy < view.y + view.h; }, t3);
  if (!inView) fails.push(`${file}: map did not glide to ${nameOf(t3)}`);
  // nothing is outlined in advance (that would give the answer away)
  if (await page.evaluate(() => document.querySelectorAll('.c.target').length)) fails.push(`${file}: a country is outlined in advance`);

  // Give up: only asked countries are marked and listed
  await page.click('#quit');
  const left = await page.evaluate(() => pool.filter(i => !i.found && !i.revealed).length);
  const missed = await page.evaluate(() => items.filter(i => i.revealed).length);
  if (left || missed !== total - 1) fails.push(`${file}: Give up left ${left} unmarked, ${missed} missed (expected ${total - 1})`);
  await dlg.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
  if (!(await dlg.isVisible()) || (await page.locator('#res-miss-list li').count()) !== total - 1) fails.push(`${file}: Give up results card or missed list wrong`);
  await page.keyboard.press('Escape');
  await page.evaluate(() => reset());
  if (await score() || await page.locator('#list .chip').count() || await page.evaluate(() => items.some(i => i.found || i.revealed))) fails.push(`${file}: Reset did not clear the board`);

  // full run: every asked country typed letter by letter, to 100%, results card, saved best
  let typed = 0;
  for (let i = 0; i < total; i++) {
    const id = await cur();
    if (!id) { fails.push(`${file}: ran out of currencies after ${i}`); break; }
    if (!data.quiz.find(q => q.id === id).ask) { fails.push(`${file}: asked a country that is not in the asked set`); break; }
    const before = await score();
    await type(nameOf(id));
    try { await page.waitForFunction(b => Number(document.getElementById('n').textContent) > b, before, { timeout: 1800 }); } catch { /* reported below */ }
    await clear(); typed++;
    if (!(await st(id)).found) { fails.push(`${file}: "${nameOf(id)}" did not light up when typed for ${unitOf(id)}`); break; }
  }
  const fin = await score(), done = (await page.locator('#done').textContent()) || '';
  if (fin !== total || !done.startsWith(`All ${total} found`)) fails.push(`${file}: final score ${fin}/${total}, "${done}"`);
  await dlg.waitFor({ state: 'visible', timeout: 4000 }).catch(() => {});
  const txt = (await dlg.textContent()) || '';
  if (!txt.includes(`${total} / ${total}`) || !txt.includes('100%') || !txt.includes('Perfect')) fails.push(`${file}: results card text "${txt.slice(0, 90)}"`);
  const slug = file.replace(/\.html$/, ''), rec = JSON.parse(await page.evaluate(k => localStorage.getItem(k), 'courter:best:' + slug) || 'null');
  if (!rec || rec.best !== total || rec.total !== total) fails.push(`${file}: bad saved best ${JSON.stringify(rec)}`);
  await testPractice(page, file, fails);
  return `${typed} currencies typed to ${fin}/${total} (${notAsked.length} shared units not asked)`;
}

// "Pick the currency" pages (*-currpick.html): the page names a country, you pick its currency unit from 4 text buttons.
async function testCurrpickPage(page, file, fails) {
  const data = await page.evaluate(() => DATA);
  const total = data.quiz.length, dlg = page.locator('[role=dialog]');
  const q = id => data.quiz.find(x => x.id === id), nameOf = id => q(id).name;
  const score = async () => Number(await page.locator('#n').textContent());
  const cur = () => page.evaluate(() => current() && current().id);
  const st = id => page.evaluate(id => ({ found: byId[id].found, revealed: byId[id].revealed, cls: byId[id].el.getAttribute('class') }), id);
  const status = async () => ((await page.locator('#hot').textContent()) || '').trim();
  const labels = () => page.$$eval('#opts button', bs => bs.map(b => b.querySelector('.nm').textContent));
  const syms = () => page.$$eval('#opts button', bs => bs.map(b => b.querySelector('.sym').textContent));
  const btnCls = () => page.$$eval('#opts button', bs => bs.map(b => b.className));
  const nextFrom = (id, ms) => page.waitForFunction(id => (current() && current().id) !== id, id, { timeout: ms }).then(() => true, () => false);
  const rightIdx = async id => (await labels()).indexOf(q(id).currencyUnit);

  const first = await cur();
  const lay = await page.evaluate(() => ({
    inp: getComputedStyle(inp).display, ask: document.getElementById('ask').innerText.replace(/\s+/g, ' ').trim(),
    bs: [...document.querySelectorAll('#opts button')].map(b => { const r = b.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: r.width, h: r.height, right: r.right, over: b.scrollWidth > b.clientWidth + 1, label: b.getAttribute('aria-label') }; }),
    live: document.querySelector('#hot').getAttribute('aria-live'), sw: document.documentElement.scrollWidth, iw: innerWidth,
  }));
  if (lay.inp !== 'none') fails.push(`${file}: the text input is visible`);
  if (lay.ask.replace(/ \?$/, '?') !== `Currency of ${nameOf(first)}?`) fails.push(`${file}: prompt is "${lay.ask}"`);
  if (lay.bs.length !== 4) fails.push(`${file}: ${lay.bs.length} option buttons`);
  lay.bs.forEach((b, i) => {
    if (!new RegExp(`^Currency option ${i + 1}: `).test(b.label)) fails.push(`${file}: option ${i + 1} aria-label is "${b.label}"`);
    if (b.h < 44) fails.push(`${file}: option ${i + 1} is ${b.h}px tall`);
    if (b.right > lay.iw || b.over) fails.push(`${file}: option ${i + 1} does not fit the screen`);
  });
  if (lay.sw > lay.iw) fails.push(`${file}: horizontal scroll`);
  // each choice shows a non-empty symbol, and the right one is the target's own symbol (also in the accessible name)
  {
    const ss = await syms(), ls = await labels(), ri0 = ls.indexOf(q(first).currencyUnit);
    ss.forEach((x, i) => { if (!x.trim()) fails.push(`${file}: option ${i + 1} has no symbol`); if (lay.bs[i].label !== `Currency option ${i + 1}: ${ls[i]}, symbol ${x}`) fails.push(`${file}: option ${i + 1} aria-label is "${lay.bs[i].label}"`); });
    if (ri0 < 0 || ss[ri0] !== q(first).currencySymbol || !q(first).currencySymbol) fails.push(`${file}: right option's symbol is "${ss[ri0]}", expected "${q(first).currencySymbol}"`);
  }
  if (new Set(lay.bs.map(b => b.x)).size !== 2 || new Set(lay.bs.map(b => b.y)).size !== 2) fails.push(`${file}: options are not a 2x2 grid`);
  if (lay.live !== 'polite') fails.push(`${file}: #hot is not aria-live polite`);
  for (const id of ['give', 'quit', 'reset']) { const b = await page.locator('#' + id).boundingBox(); if (!b || b.height < 44) fails.push(`${file}: #${id} is under 44px tall`); }
  const hlOk = await page.evaluate(id => byId[id].el.classList.contains('target') && document.querySelectorAll('.c.target').length === 1, first);
  if (!hlOk) fails.push(`${file}: the named country is not the single highlighted one`);

  // wrong pick: red on it, right one green, a miss, no score, status gives the right currency
  const t1 = first, ri = await rightIdx(t1), wi = (ri + 1) % 4;
  await page.click(`#opts button:nth-child(${wi + 1})`);
  const cl = await btnCls();
  if (!/\bno\b/.test(cl[wi]) || !/\bok\b/.test(cl[ri])) fails.push(`${file}: wrong pick states are ${cl.join(' | ')}`);
  const w = await st(t1);
  if (!w.revealed || !/\bmiss\b/.test(w.cls) || w.found || await score()) fails.push(`${file}: wrong pick did not count as a miss (${w.cls})`);
  if (await status() !== `Wrong: ${nameOf(t1)} uses the ${q(t1).currency} (${q(t1).currencySymbol})`) fails.push(`${file}: wrong pick status "${await status()}"`);
  await page.click(`#opts button:nth-child(${(wi + 2) % 4 + 1})`); await page.keyboard.press('1');
  if (await score() || (await cur()) !== t1) fails.push(`${file}: input was not ignored while the answer showed`);
  if (!(await nextFrom(t1, 2500))) fails.push(`${file}: no next question after a wrong pick`);

  // Skip: a miss, correct button green, status names the currency
  const t2 = await cur(), r2 = await rightIdx(t2);
  await page.click('#give');
  const sk = await st(t2);
  if (!sk.revealed || !/\bmiss\b/.test(sk.cls) || sk.found || await score()) fails.push(`${file}: Skip did not mark ${nameOf(t2)} as missed (${sk.cls})`);
  if (!/\bok\b/.test((await btnCls())[r2])) fails.push(`${file}: Skip did not show the right currency in green`);
  if (!(await status()).includes(q(t2).currency)) fails.push(`${file}: Skip status "${await status()}" lacks the currency`);
  if (!(await nextFrom(t2, 2500))) fails.push(`${file}: no next question after Skip`);

  // correct pick: green, status is the full currency name
  const t3 = await cur(), r3 = await rightIdx(t3);
  await page.click(`#opts button:nth-child(${r3 + 1})`);
  const ok = await st(t3), c3 = (await btnCls())[r3];
  if (!/\bok\b/.test(c3) || !ok.found || !/\bfound\b/.test(ok.cls)) fails.push(`${file}: correct pick states "${c3}" / "${ok.cls}"`);
  if (await score() !== 1) fails.push(`${file}: correct pick did not score`);
  if (!(await status()).includes(q(t3).currency) || !(await page.evaluate(() => document.querySelector('#hot svg')))) fails.push(`${file}: correct status "${await status()}" lacks the currency or icon`);
  if (!(await nextFrom(t3, 2000))) fails.push(`${file}: no next question after a correct pick`);

  // Give up
  await page.click('#quit');
  const left = await page.evaluate(() => items.filter(i => !i.found && !i.revealed).length);
  const missed = await page.evaluate(() => items.filter(i => i.revealed).length);
  if (left || missed !== total - 1) fails.push(`${file}: Give up left ${left} unmarked, ${missed} missed (expected ${total - 1})`);
  await dlg.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
  if (!(await dlg.isVisible()) || (await page.locator('#res-miss-list li').count()) !== total - 1) fails.push(`${file}: Give up results card or missed list wrong`);
  await page.keyboard.press('Escape');
  await page.evaluate(() => reset());
  if (await score() || await page.locator('#list .chip').count() || await page.evaluate(() => items.some(i => i.found || i.revealed))) fails.push(`${file}: Reset did not clear the board`);
  if ((await labels()).length !== 4 || !(await cur())) fails.push(`${file}: Reset did not show a new question`);

  // full run: 4 distinct units with exactly one correct (world: same continent where it has 3 other distinct units); 100%
  const unitsByReg = {};
  if (data.conts) for (const x of data.quiz) (unitsByReg[x.reg] ||= new Set()).add(x.currencyUnit);
  let played = 0;
  for (let i = 0; i < total; i++) {
    const id = await cur();
    if (!id) { fails.push(`${file}: ran out of questions after ${i}`); break; }
    const s = await labels(), ri = s.indexOf(q(id).currencyUnit);
    if (new Set(s).size !== 4 || s.filter(x => x === q(id).currencyUnit).length !== 1 || ri < 0) { fails.push(`${file}: ${nameOf(id)} options are ${s.join(', ')}`); break; }
    if (data.conts && unitsByReg[q(id).reg].size >= 4) {
      const bad = s.filter(u => !unitsByReg[q(id).reg].has(u));
      if (bad.length) { fails.push(`${file}: ${nameOf(id)} has distractors from another continent: ${bad.join(', ')}`); break; }
    }
    const before = await score();
    if (i % 3 === 2) await page.keyboard.press(String(ri + 1)); else await page.click(`#opts button:nth-child(${ri + 1})`);
    played++;
    if (i < total - 1 && !(await nextFrom(id, 2000))) { fails.push(`${file}: stuck after ${nameOf(id)}`); break; }
    if (await score() !== before + 1) { fails.push(`${file}: ${nameOf(id)} did not score`); break; }
  }
  await dlg.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
  const fin = await score(), done = (await page.locator('#done').textContent()) || '';
  if (fin !== total || !done.startsWith(`All ${total} found`)) fails.push(`${file}: final score ${fin}/${total}, "${done}"`);
  const txt = (await dlg.textContent()) || '';
  if (!txt.includes(`${total} / ${total}`) || !txt.includes('100%') || !txt.includes('Perfect')) fails.push(`${file}: results card text "${txt.slice(0, 90)}"`);
  const slug = file.replace(/\.html$/, ''), rec = JSON.parse(await page.evaluate(k => localStorage.getItem(k), 'courter:best:' + slug) || 'null');
  if (!rec || rec.best !== total || rec.total !== total) fails.push(`${file}: bad saved best ${JSON.stringify(rec)}`);
  await testPractice(page, file, fails);
  return `${played} currencies picked to ${fin}/${total}`;
}

// Area and population data (src/data/countries.js): every country has both, plus a few well-known anchors.
function testSizeData(fails) {
  const C = require('../src/data/countries'), f = m => fails.push('size data: ' + m);
  const by = n => C.find(c => c.name === n);
  if (C.length !== 197) f(`${C.length} countries`);
  for (const c of C) {
    if (!(c.area > 0) || !(c.pop > 0)) f(`${c.name} has area ${c.area}, pop ${c.pop}`);
    if (!Number.isInteger(c.pop)) f(`${c.name} population is not an integer`);
  }
  const top = (k, d) => [...C].sort((a, b) => d * (b[k] - a[k]))[0].name;
  if (top('area', 1) !== 'Russia') f(`largest area is ${top('area', 1)}`);
  if (top('area', -1) !== 'Vatican City') f(`smallest area is ${top('area', -1)}`);
  if (top('pop', -1) !== 'Vatican City') f(`smallest population is ${top('pop', -1)}`);
  if (top('pop', 1) !== 'India') f(`largest population is ${top('pop', 1)}`);
  const anchors = { Russia: 17098246, Canada: 9984670, China: 9596961, 'United States': 9833517, 'Vatican City': 0.49, Monaco: 2.02, Nauru: 21, Tuvalu: 26,
    Denmark: 42933, Netherlands: 41850, France: 643801, Morocco: 446550, Ukraine: 603550, Serbia: 77474, Sudan: 1861484, 'South Sudan': 619745 };
  for (const [n, a] of Object.entries(anchors)) if (by(n).area !== a) f(`${n} area is ${by(n).area}, expected ${a}`);
  if (by('India').pop < 1.4e9 || by('China').pop < 1.4e9 || by('India').pop <= by('China').pop) f('India / China population order');
  if (by('United States').pop < 3.4e8 || by('Vatican City').pop !== 496) f('United States / Vatican population anchors');
  for (const k of ['area', 'pop']) if (new Set(C.map(c => c[k])).size !== C.length) f(`two countries share a ${k}`);
  const total = C.reduce((a, c) => a + c.pop, 0);
  if (total < 7.9e9 || total > 8.3e9) f(`populations add up to ${total}`);
  return `${C.length} countries, area and population anchors ok`;
}

// "Size compare" pages: 15 pairs a round, tap the bigger / more populous country.
async function testSizePage(page, file, fails) {
  const data = await page.evaluate(() => DATA), area = data.mode === 'sizearea', M = area ? 'area' : 'pop';
  const q = id => data.quiz.find(x => x.id === id), dlg = page.locator('[role=dialog]');
  const ratio = (a, b) => Math.max(q(a)[M], q(b)[M]) / Math.min(q(a)[M], q(b)[M]);
  const slug = file.replace(/\.html$/, ''), RU = '643', CA = '124', IN = '356', CN = '156';
  const score = async () => Number(await page.locator('#n').textContent());
  const status = async () => ((await page.locator('#hot').textContent()) || '').trim();
  const pairs = () => page.evaluate(() => sizePairs.map(p => [p.a.id, p.b.id]));
  const pos = () => page.evaluate(() => sizePos);
  const names = () => page.$$eval('#opts button', bs => bs.map(b => b.getAttribute('aria-label')));
  const vals = () => page.$$eval('#opts button .val', vs => vs.map(v => v.textContent));
  const cls = () => page.$$eval('#opts button', bs => bs.map(b => b.className));
  const mapCls = id => page.evaluate(id => byId[id].el.getAttribute('class'), id);
  const bigOf = ([a, b]) => q(a)[M] > q(b)[M] ? a : b;
  const waitPos = async n => { try { await page.waitForFunction(n => sizePos >= n || over, n, { timeout: 4000 }); return true; } catch (e) { return false; } };
  const f = m => fails.push(`${file}: ${m}`);
  const verbs = area ? 'bigger' : 'more people';

  // data on the page: only these pages carry area / pop; each entry has a flag
  if (data.quiz.length !== 197 || data.quiz.some(x => !(x.area > 0) || !(x.pop > 0) || !x.flag)) f('quiz entries lack area / pop / flag');
  if (data.heading !== (area ? 'World — Bigger by Area' : 'World — More People')) f(`heading is "${data.heading}"`);

  // (a) the round: 15 pairs, ratio in [1.15, 8], no country twice, about half from the same continent; checked on 300 fresh rounds too
  const checkRound = (ps, label) => {
    if (ps.length !== 15) return f(`${label}: ${ps.length} pairs`);
    const ids = ps.flat();
    if (new Set(ids).size !== 30) f(`${label}: a country appears twice`);
    for (const [a, b] of ps) { const r = ratio(a, b); if (!(r >= 1.15 && r <= 8)) f(`${label}: ${q(a).name} vs ${q(b).name} ratio ${r.toFixed(3)}`); if (a === b) f(`${label}: ${a} paired with itself`); }
    const same = ps.filter(([a, b]) => q(a).reg === q(b).reg).length;
    if (same < 6 || same > 9) f(`${label}: ${same} same-continent pairs`);
  };
  checkRound(await pairs(), 'first round');
  const many = await page.evaluate(() => Array.from({ length: 300 }, () => sizeRound().map(p => [p.a.id, p.b.id])));
  many.forEach((r, i) => checkRound(r, `generated round ${i}`));
  const sameTotal = many.reduce((a, r) => a + r.filter(([x, y]) => q(x).reg === q(y).reg).length, 0) / (300 * 15);
  if (sameTotal < .4 || sameTotal > .6) f(`same-continent share is ${sameTotal.toFixed(2)}`);

  // (b) layout, wording, accessibility
  const first = (await pairs())[0];
  const lay = await page.evaluate(() => ({
    inp: getComputedStyle(inp).display, ask: document.getElementById('ask').innerText.replace(/\s+/g, ' ').trim(), live: document.querySelector('#hot').getAttribute('aria-live'),
    sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, give: giveBtn.textContent, tot: document.getElementById('tot').textContent,
    bs: [...document.querySelectorAll('#opts button')].map(b => { const r = b.getBoundingClientRect(), i = b.querySelector('img'), m = b.querySelector('.mk');
      return { w: r.width, h: r.height, x: Math.round(r.x), y: Math.round(r.y), label: b.getAttribute('aria-label'), flag: i && i.getAttribute('src'), mk: getComputedStyle(m).backgroundColor }; }),
    out: [...document.querySelectorAll('.c.pa, .c.pb')].map(e => getComputedStyle(e).stroke),
    marked: document.querySelectorAll('.c.pa, .c.pb').length,
  }));
  if (lay.inp !== 'none') f('the text input is visible');
  if (lay.ask !== (area ? 'Which is bigger?' : 'Which has more people?')) f(`prompt is "${lay.ask}"`);
  if (lay.bs.length !== 2) f(`${lay.bs.length} choice buttons`);
  lay.bs.forEach((b, i) => {
    if (b.label !== q(first[i]).name) f(`button ${i + 1} aria-label is "${b.label}"`);
    if (b.flag !== q(first[i]).flag) f(`button ${i + 1} shows the wrong flag`);
    if (b.h < 56) f(`button ${i + 1} is ${b.h}px tall`);
    if (b.w < 300) f(`button ${i + 1} is only ${b.w}px wide`);
  });
  if (lay.bs.length === 2 && lay.bs[0].mk === lay.bs[1].mk) f('the two colour markers are the same colour');
  if (lay.marked !== 2 || lay.out[0] === lay.out[1]) f(`map outlines: ${lay.marked} marked, ${lay.out.join(' / ')}`);
  if (lay.bs.length === 2 && (lay.out[0] !== lay.bs[0].mk || lay.out[1] !== lay.bs[1].mk)) f(`map outlines ${lay.out.join(' / ')} do not match the button markers ${lay.bs.map(b => b.mk).join(' / ')}`);
  if (lay.live !== 'polite') f('#hot is not aria-live polite');
  if (lay.sw > lay.cw) f(`horizontal scroll: page is ${lay.sw}px in a ${lay.cw}px window`);
  if (lay.give !== 'Skip' || lay.tot !== '15') f(`Skip label "${lay.give}", total "${lay.tot}"`);
  for (const id of ['give', 'quit', 'reset']) { const b = await page.locator('#' + id).boundingBox(); if (!b || b.height < 44) f(`#${id} is under 44px tall`); }
  const map = await page.locator('#svg').boundingBox(), vh = page.viewportSize().height;
  if (!map || map.y + Math.min(map.height, 200) > vh) f(`map is pushed off screen (top ${map && map.y})`);
  if (await page.evaluate(() => started)) f('the timer was running before the first answer');
  if ((await status()) !== 'Pair 1 of 15') f(`first status is "${await status()}"`);

  // (c) value formatting
  const fm = await page.evaluate(() => ({ a: [0.49, 2.02, 21, 9.96, 10, 17098246, 9984670].map(fmtArea), p: [1450935791, 1e9, 38800000, 1e6, 496000, 11300, 9646, 496, 9999].map(fmtPop) }));
  const wantA = ['0.5 km²', '2.0 km²', '21 km²', '10.0 km²', '10 km²', '17,098,246 km²', '9,984,670 km²'];
  const wantP = ['1.45 billion', '1.00 billion', '38.8 million', '1.0 million', '496 thousand', '11 thousand', '9,646', '496', '9,999'];
  if (JSON.stringify(fm.a) !== JSON.stringify(wantA)) f(`fmtArea gives ${fm.a.join(' | ')}`);
  if (JSON.stringify(fm.p) !== JSON.stringify(wantP)) f(`fmtPop gives ${fm.p.join(' | ')}`);

  // (d) forced pair, correct pick by tapping the right button
  const [A, B] = area ? [RU, CA] : [IN, CN], right = A;   // Russia is bigger; India has more people in the 2024 data
  await page.evaluate(([a, b]) => forcePair(a, b), [A, B]);
  const nm = await names(), ri = nm.indexOf(q(right).name);
  if (nm.length !== 2 || ri < 0 || nm.indexOf(q(B).name) < 0) f(`forced pair shows ${nm.join(', ')}`);
  await page.click(`#opts button:nth-child(${ri + 1})`);
  if (!(await page.evaluate(() => started))) f('the timer did not start at the first answer');
  const cl = await cls(), v = await vals();
  if (!/\bok\b/.test(cl[ri]) || /\bno\b/.test(cl[0] + cl[1])) f(`correct pick button states ${cl.join(' | ')}`);
  if (await score() !== 1) f('a correct pick did not score');
  const wantV = area ? ['17,098,246 km²', '9,984,670 km²'] : ['1.45 billion', '1.42 billion'];
  if (v[ri] !== wantV[0] || v[1 - ri] !== wantV[1]) f(`reveal values are ${v.join(' | ')}, expected ${wantV.join(' / ')}`);
  const wantMsg = area ? 'Russia is 1.7× bigger' : 'India has 1.0× more people';
  if ((await status()) !== wantMsg || !(await page.evaluate(() => document.querySelector('#hot svg')))) f(`reveal line is "${await status()}", expected "${wantMsg}" with an icon`);
  if (!/\bfound\b/.test(await mapCls(right)) || /\b(found|miss)\b/.test(await mapCls(B))) f(`map classes after a correct pick: ${await mapCls(right)} / ${await mapCls(B)}`);
  await page.locator('#opts button').nth(1 - ri).click(); await page.keyboard.press('1');   // locked while the answer shows
  if (await score() !== 1 || (await page.evaluate(() => sizeResults.length)) !== 1) f('input was not ignored while the answer showed');
  const t0 = Date.now();
  if (!(await waitPos(1)) || Date.now() - t0 > 2200) f(`next pair came after ${Date.now() - t0} ms`);
  if ((await pos()) !== 1 || (await names()).length !== 2 || (await status()) !== 'Pair 2 of 15') f('the second pair did not come up');
  if (await page.evaluate(() => document.querySelectorAll('.c.found, .c.miss').length)) f('the previous pair is still coloured');

  // (e) keys 1 and 2, and a wrong pick through the hook: red + green, miss on the map, score stays
  await page.evaluate(([a, b]) => forcePair(a, b), [A, B]);
  const nm2 = await names(), want1 = nm2[0] === q(right).name;   // key 1 picks the first button
  await page.keyboard.press('1');
  const k1 = await cls();
  if (want1 ? await score() !== 2 : await score() !== 1) f(`key 1 scored wrongly (score ${await score()})`);
  if (!/\bno\b/.test(want1 ? '' : k1[0]) && !want1) f(`key 1 wrong pick states ${k1.join(' | ')}`);
  if (!want1) {
    if (!/\bok\b/.test(k1[1]) || !/\bmiss\b/.test(await mapCls(B)) || !/\bfound\b/.test(await mapCls(right))) f(`wrong pick map ${await mapCls(right)} / ${await mapCls(B)}`);
    if (!(await status()).startsWith('Not quite.') || !(await status()).includes(wantMsg)) f(`wrong pick line "${await status()}"`);
  }
  await waitPos(2);
  await page.evaluate(([a, b]) => forcePair(a, b), [A, B]);
  const nm3 = await names(); await page.keyboard.press('2');
  const k2 = await cls(), want2 = nm3[1] === q(right).name;
  if (!/\bok\b/.test(k2[nm3.indexOf(q(right).name)]) || (!want2 && !/\bno\b/.test(k2[1]))) f(`key 2 states ${k2.join(' | ')}`);
  await waitPos(3);

  // (f) Skip: counts as wrong, reveals, moves on; Give up ends the round with everything left missed; Reset
  await page.evaluate(() => reset());
  if (await score() || (await pos()) !== 0 || await page.locator('#list .chip').count() || await page.evaluate(() => document.querySelectorAll('.c.found, .c.miss, .c.pa, .c.pb').length) !== 2) f('Reset did not start a clean round');
  checkRound(await pairs(), 'round after Reset');
  await page.click('#give');
  if (await score() || !(await status()).startsWith('Skipped.') || !(await vals()).every(Boolean) || !(await cls()).some(c => /\bok\b/.test(c))) f(`Skip: score ${await score()}, line "${await status()}"`);
  if (!(await waitPos(1))) f('no next pair after Skip');
  await page.click('#quit');
  await dlg.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
  const gu = await page.evaluate(() => ({ over, n: sizeMissed.length, res: sizeResults.length }));
  if (!gu.over || gu.n !== 15 || gu.res !== 15 || !(await dlg.isVisible()) || (await page.locator('#res-miss-list li').count()) !== 15) f(`Give up: ${JSON.stringify(gu)}`);
  if ((await page.locator('#res-score').textContent()) !== '0 / 15') f(`Give up score "${await page.locator('#res-score').textContent()}"`);
  await page.keyboard.press('Escape');

  // (g) a full round answered correctly by reading the data: 15/15, results card, best score saved
  await page.evaluate(() => { try { localStorage.removeItem(BEST_KEY); } catch (e) {} reset(); });
  for (let i = 0; i < 15; i++) {
    const [a, b] = (await pairs())[i], big = bigOf([a, b]);
    const idx = (await names()).indexOf(q(big).name);
    if (idx < 0) { f(`pair ${i + 1} (${q(a).name} vs ${q(b).name}) shows ${(await names()).join(', ')}`); break; }
    await page.click(`#opts button:nth-child(${idx + 1})`);
    if (await score() !== i + 1) { f(`score after pair ${i + 1} is ${await score()}`); break; }
    if (i < 14 && !(await waitPos(i + 1))) { f(`no next pair after pair ${i + 1}`); break; }
  }
  await dlg.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
  if (!(await dlg.isVisible()) || (await page.locator('#res-score').textContent()) !== '15 / 15' || (await page.locator('#res-h').textContent()) !== 'Perfect!') f('the 15/15 results card did not appear');
  if (await page.locator('#res-miss').isVisible()) f('the missed list shows after a perfect round');
  const best = JSON.parse(await page.evaluate(k => localStorage.getItem(k), 'courter:best:' + slug) || 'null');
  if (!best || best.best !== 15 || best.total !== 15) f(`best score record is ${JSON.stringify(best)}`);
  const share1 = await page.evaluate(() => shareText());
  if (!share1.startsWith(`Courter Size compare (${area ? 'area' : 'population'}) 15/15\n${'🟩'.repeat(15)}\n`)) f(`share text is ${JSON.stringify(share1)}`);
  await page.keyboard.press('Escape');

  // (h) a round with one wrong pick: 14/15, the missed list names the pair and which was bigger, share text has one red square
  await page.evaluate(() => reset());
  const rd = await pairs(); let wrongIdx = 6;
  for (let i = 0; i < 15; i++) {
    const [a, b] = rd[i], big = bigOf([a, b]), pick = i === wrongIdx ? (big === a ? b : a) : big;
    await page.click(`#opts button:nth-child(${(await names()).indexOf(q(pick).name) + 1})`);
    if (i < 14 && !(await waitPos(i + 1))) { f(`no next pair after pair ${i + 1}`); break; }
  }
  await dlg.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
  if ((await page.locator('#res-score').textContent()) !== '14 / 15' || (await page.locator('#res-h').textContent()) !== 'Quiz over') f(`one-wrong score "${await page.locator('#res-score').textContent()}"`);
  const li = await page.$$eval('#res-miss-list li', ls => ls.map(l => l.textContent)), [wa, wb] = rd[wrongIdx];
  if (li.length !== 1 || !li[0].startsWith(`${q(wa).name} vs ${q(wb).name}: ${q(bigOf(rd[wrongIdx])).name} ${area ? 'is bigger' : 'has more people'}`)) f(`missed list is ${JSON.stringify(li)}`);
  if (!(await page.locator('#res-miss-h').textContent()).includes('(1)')) f('missed heading is not "(1)"');
  const share2 = await page.evaluate(() => shareText()), row = share2.split('\n')[1] || '';
  if (!share2.startsWith(`Courter Size compare (${area ? 'area' : 'population'}) 14/15\n`) || [...row].filter(c => c === '🟩').length !== 14 || [...row].filter(c => c === '🟥').length !== 1 || row.indexOf('🟥') !== wrongIdx * 2) f(`share text is ${JSON.stringify(share2)}`);
  const best2 = JSON.parse(await page.evaluate(k => localStorage.getItem(k), 'courter:best:' + slug) || 'null');
  if (!best2 || best2.best !== 15 || best2.plays < 2) f(`best score after a worse round is ${JSON.stringify(best2)}`);
  await page.keyboard.press('Escape');
  await page.evaluate(() => { try { localStorage.removeItem(BEST_KEY); } catch (e) {} });
  return `15 pairs x 300 generated rounds ok, 15/15 and 14/15 rounds played`;
}

// Borders data (src/data/borders.js): symmetric, covers all 197 ids, and matches well-known facts.
function testBordersData(fails) {
  const B = require('../src/data/borders'), C = require('../src/data/countries');
  const id = n => { const c = C.find(x => x.name === n); if (!c) throw new Error('no country ' + n); return c.id; };
  const nm = i => C.find(x => x.id === i).name;
  const f = m => fails.push('borders.js: ' + m);
  const ids = C.map(c => c.id).sort();
  if (JSON.stringify(Object.keys(B).sort()) !== JSON.stringify(ids)) f(`keys are not exactly the ${ids.length} country ids`);
  for (const a of ids) {
    const list = B[a] || [];
    if (new Set(list).size !== list.length || JSON.stringify(list) !== JSON.stringify([...list].sort())) f(`${nm(a)} list is not sorted/unique`);
    for (const b of list) {
      if (b === a) f(`${nm(a)} borders itself`);
      else if (!B[b]) f(`${nm(a)} lists unknown id ${b}`);
      else if (!B[b].includes(a)) f(`${nm(a)} lists ${nm(b)} but not the other way round`);
    }
  }
  const has = (a, b) => B[id(a)].includes(id(b));
  const count = (n, k) => { if (B[id(n)].length !== k) f(`${n} has ${B[id(n)].length} neighbours, expected ${k}`); };
  count('China', 14); count('Russia', 14); count('Brazil', 9); count('Germany', 9); count('Lesotho', 1); count('Vatican City', 1);
  count('San Marino', 1); count('France', 8); count('Netherlands', 2); count('United Kingdom', 1); count('Israel', 5); count('Palestine', 3);
  count('Democratic Republic of the Congo', 9); count('Austria', 8); count('Spain', 4); count('Denmark', 1); count('Portugal', 1);
  const only = (n, list) => { if (JSON.stringify(B[id(n)]) !== JSON.stringify(list.map(id).sort())) f(`${n} neighbours are ${B[id(n)].map(nm)}, expected ${list}`); };
  only('Lesotho', ['South Africa']); only('Vatican City', ['Italy']); only('San Marino', ['Italy']);
  only('Israel', ['Egypt', 'Jordan', 'Lebanon', 'Palestine', 'Syria']); only('Palestine', ['Egypt', 'Israel', 'Jordan']);
  only('United Kingdom', ['Ireland']);
  for (const n of ['North Korea', 'Lithuania', 'Poland']) if (!has('Russia', n)) f(`Russia should border ${n}`);   // Kaliningrad counts
  if (!has('Spain', 'Morocco')) f('Spain should border Morocco (Ceuta, Melilla)');
  for (const n of ['Brazil', 'Suriname', 'Guyana']) if (has('France', n)) f(`France must not border ${n} (overseas territory)`);
  if (has('France', 'Netherlands') || has('United Kingdom', 'Spain') || has('United Kingdom', 'Cyprus')) f('an overseas territory created a border');
  for (const n of ['Japan', 'Australia', 'New Zealand', 'Iceland', 'Madagascar', 'Cuba', 'Cyprus', 'Taiwan', 'Philippines', 'Sri Lanka', 'Malta', 'Bahrain', 'Fiji', 'Jamaica'])
    count(n, 0);
  return `${ids.length} countries, symmetric, sanity cases ok`;
}

// "Borders" page (world-borders.html): a country is outlined; you type all its neighbours. Rounds of 10 random countries.
async function testBordersPage(page, file, fails) {
  const inp = page.locator('#inp'), dlg = page.locator('[role=dialog]');
  const B = require('../src/data/borders'), C = require('../src/data/countries');
  const st = () => page.evaluate(() => courterTest.state());
  const score = async () => Number(await page.locator('#n').textContent());
  const clear = () => page.evaluate(() => { inp.value = ''; clearTimeout(pend); });
  const type = async t => { await inp.click(); await page.keyboard.type(t); };
  const force = async id => { await clear(); await page.evaluate(id => courterTest.force(id), id); };
  const status = async () => ((await page.locator('#hot').textContent()) || '').trim();
  const cls = id => page.evaluate(id => byId[id].el.getAttribute('class'), id);
  const nameOf = id => C.find(c => c.id === id).name;
  const idOf = n => C.find(c => c.name === n).id;
  // plain-land check: nothing on the map is green, red or outlined except what the current country shows
  const marked = () => page.evaluate(() => items.filter(i => /\b(found|miss|target)\b/.test(i.el.getAttribute('class'))).map(i => i.id));
  const startedAt = Date.now();

  // setup: 10 countries, each with >= 2 neighbours, total = sum of their neighbours
  const s0 = await st();
  if (s0.order.length !== 10 || new Set(s0.order).size !== 10) fails.push(`${file}: round has ${s0.order.length} countries, expected 10 distinct`);
  if (s0.order.some(i => B[i].length < 2)) fails.push(`${file}: a country with fewer than 2 neighbours is in the round`);
  if (s0.total !== s0.order.reduce((a, i) => a + B[i].length, 0) || Number(await page.locator('#tot').textContent()) !== s0.total) fails.push(`${file}: total ${s0.total} is not the sum of the neighbours`);
  if (JSON.stringify(s0.nbs.map(n => n.id).sort()) !== JSON.stringify(B[s0.id])) fails.push(`${file}: page neighbours of ${s0.name} differ from borders.js`);
  const prompt = async () => ((await page.locator('#ask').innerText()) || '').trim().replace(/\s+/g, ' ');
  if (await prompt() !== `Neighbours of ${s0.name} · 0/${s0.nbs.length}`) fails.push(`${file}: prompt is "${await prompt()}"`);
  if (!(await page.evaluate(() => document.body.classList.contains('learn')))) fails.push(`${file}: body lacks the learn class`);
  if ((await marked()).join() !== s0.id) fails.push(`${file}: only ${s0.name} should be outlined, got ${(await marked())}`);
  const sw = await page.evaluate(id => { const c = getComputedStyle(byId[id].el), o = getComputedStyle(items.find(i => i.id !== id).el); return { s: c.stroke, o: o.stroke, f: c.fill, of: o.fill }; }, s0.id);
  if (/none/.test(sw.s) || (sw.s === sw.o && sw.f === sw.of)) fails.push(`${file}: outlined country not visible (${JSON.stringify(sw)})`);
  for (const id of ['give', 'quit', 'reset', 'inp']) { const b = await page.locator('#' + id).boundingBox(); if (!b || b.height < 44) fails.push(`${file}: #${id} is under 44px tall`); }
  await page.waitForTimeout(400);
  const framed = await page.evaluate(() => { const s = courterTest.state(); return [byId[s.id], ...s.nbs.map(n => byId[n.id])].map(it => it.cx > view.x && it.cx < view.x + view.w && it.cy > view.y && it.cy < view.y + view.h); });
  if (framed.some(x => !x)) fails.push(`${file}: map does not frame ${s0.name} and its neighbours`);

  // (a) a country that is not a neighbour does nothing (no score, nothing lit), even on Enter (shake + message)
  const other = C.find(c => c.id !== s0.id && !B[s0.id].includes(c.id) && !C.some(o => o !== c && [o.name, ...o.aliases].some(n => n.toLowerCase().startsWith(c.name.toLowerCase()))));
  await type(other.name); await page.waitForTimeout(1050);
  if (await score() || (await marked()).join() !== s0.id) fails.push(`${file}: non-neighbour "${other.name}" changed the map or score`);
  await page.keyboard.press('Enter');
  if (!(await page.evaluate(() => inp.classList.contains('bad'))) || !(await status()).startsWith('Not a neighbour')) fails.push(`${file}: non-neighbour on Enter: status "${await status()}"`);
  await clear();
  // the country itself is not its own neighbour
  await type(s0.name); await page.waitForTimeout(1050);
  if (await score()) fails.push(`${file}: the outlined country itself counted as a neighbour`);
  await clear();

  // (b) Niger / Nigeria: Algeria's neighbour "Niger" waits ~900 ms; Enter accepts at once; Chad has both
  await force(idOf('Algeria')); await type('Niger'); await page.waitForTimeout(300);
  if ((await cls(idOf('Niger'))).includes('found')) fails.push(`${file}: Niger counted at once; it is a prefix of Nigeria and should wait`);
  await page.waitForTimeout(900);
  if (!(await cls(idOf('Niger'))).includes('found')) fails.push(`${file}: Niger not counted after the ~900 ms wait`);
  await page.evaluate(() => reset()); await force(idOf('Algeria')); await type('Niger'); await page.keyboard.press('Enter');
  if (!(await cls(idOf('Niger'))).includes('found')) fails.push(`${file}: Enter did not accept Niger immediately`);
  await page.evaluate(() => reset()); await force(idOf('Chad')); await type('Nigeria'); await page.waitForTimeout(250);
  if (!(await cls(idOf('Nigeria'))).includes('found')) fails.push(`${file}: Nigeria (Chad) was not accepted straight away`);
  await clear(); await type('Niger'); await page.waitForTimeout(1250);
  if (!(await cls(idOf('Niger'))).includes('found') || await score() !== 2) fails.push(`${file}: Niger (Chad) not counted after Nigeria`);
  await page.evaluate(() => reset());
  await force(idOf('Mali')); await type('Guinea'); await page.waitForTimeout(300);
  if ((await cls(idOf('Guinea'))).includes('found')) fails.push(`${file}: Guinea counted at once; it is a prefix of Guinea-Bissau`);
  await page.waitForTimeout(900);
  if (!(await cls(idOf('Guinea'))).includes('found')) fails.push(`${file}: Guinea not counted after the wait`);
  await page.evaluate(() => reset());

  // (c) Skip: missing neighbours turn red (labelled in the list) for ~1.5 s, then the next country; colours are cleared
  await force(idOf('Germany'));
  await type('Austria'); await page.waitForFunction(() => Number(document.getElementById('n').textContent) === 1, null, { timeout: 2500 });
  if (!(await cls(idOf('Austria'))).includes('found') || (await page.locator('#list .chip').first().textContent()) !== 'Austria') fails.push(`${file}: Austria did not turn green with a chip`);
  if (!(await prompt()).endsWith('1/9')) fails.push(`${file}: prompt did not update to 1/9: "${await prompt()}"`);
  await clear(); const gerOrder = (await st()).order;
  await page.click('#give'); await page.waitForTimeout(150);
  const sk = await st();
  if (!sk.nbs.every(n => n.found || n.revealed) || sk.nbs.filter(n => n.revealed).length !== 8) fails.push(`${file}: Skip did not reveal the 8 missing neighbours`);
  if (!(await cls(idOf('Poland'))).includes('miss') || (await page.locator('#list .chip.miss').count()) !== 8) fails.push(`${file}: skipped neighbours are not red / listed`);
  if (sk.id !== idOf('Germany') || !sk.locked) fails.push(`${file}: Skip moved on at once instead of showing the answer`);
  await type('Poland'); await page.waitForTimeout(200);
  if (await score() !== 1) fails.push(`${file}: typing while the answer is shown scored`);
  await clear();
  await page.waitForFunction(() => !courterTest.state().locked && courterTest.state().id !== '276', null, { timeout: 3000 }).catch(() => {});
  const after = await st();
  if (after.id === idOf('Germany') || after.pos !== sk.pos + 1) fails.push(`${file}: Skip did not move to the next country`);
  if ((await marked()).join() !== after.id) fails.push(`${file}: previous country's colours were not cleared: ${await marked()}`);
  if (await page.locator('#list .chip').count()) fails.push(`${file}: chips of the previous country were not cleared`);
  if (await score() !== 1) fails.push(`${file}: Skip changed the score`);

  // (d) a neighbour of the PREVIOUS country does nothing now (unless it is also a neighbour of this one)
  const stray = sk.nbs.map(n => n.id).find(i => !after.nbs.some(n => n.id === i) && i !== after.id && !C.some(o => o.id !== i && [o.name, ...o.aliases].some(n => n.toLowerCase().startsWith(nameOf(i).toLowerCase()))));
  if (!stray) fails.push(`${file}: no stray neighbour to test`);
  else {
    const sc = await score();
    await type(nameOf(stray)); await page.waitForTimeout(1050);
    if (await score() !== sc || (await marked()).join() !== after.id) fails.push(`${file}: ${nameOf(stray)} (a neighbour of the previous country) counted for ${after.name}`);
    await clear();
  }

  // (e) Give up ends the round: results card with "Country: neighbour, ..." lines; Reset starts a fresh round
  await page.evaluate(() => reset());
  await force(idOf('Germany')); await type('France'); await page.waitForFunction(() => Number(document.getElementById('n').textContent) === 1, null, { timeout: 2500 });
  await page.click('#quit');
  const gu = await st();
  await dlg.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
  const totalAll = await page.evaluate(() => courterTest.state().total);
  const items0 = await page.locator('#res-miss-list li').allTextContents();
  const germanyLine = items0.find(l => l.startsWith('Germany: '));
  if (!gu.over || !germanyLine || germanyLine.includes('France') || !germanyLine.includes('Austria')) fails.push(`${file}: Give up missed list wrong: ${JSON.stringify(items0.slice(0, 2))}`);
  const missedN = items0.reduce((a, l) => a + l.split(': ')[1].split(', ').length, 0);
  if (missedN !== totalAll - 1) fails.push(`${file}: Give up counted ${missedN} missed, expected ${totalAll - 1}`);
  const txt = (await dlg.textContent()) || '';
  if (!txt.includes(`1 / ${totalAll}`)) fails.push(`${file}: results card lacks 1 / ${totalAll}: "${txt.slice(0, 80)}"`);
  await page.keyboard.press('Escape');
  await page.evaluate(() => reset());
  const r = await st();
  if (r.over || r.score || r.pos || await score() || await page.locator('#list .chip').count() || (await marked()).join() !== r.id) fails.push(`${file}: Reset did not start a clean round`);
  if (r.order.join() === s0.order.join() && r.order.join() === gu.order.join()) fails.push(`${file}: Reset kept the same round`);
  await page.evaluate(() => reset());

  // full round, every neighbour of all 10 countries typed letter by letter, to total/total and the results card
  const first = await st(), total = first.total; let typed = 0;
  for (let k = 0; k < 10; k++) {
    const cur = await st();
    if (cur.over || !cur.id) { fails.push(`${file}: round ended after ${k} countries`); break; }
    for (const n of cur.nbs) {
      const before = await score();
      await type(n.name);
      try { await page.waitForFunction(b => Number(document.getElementById('n').textContent) > b, before, { timeout: 2500 }); } catch { fails.push(`${file}: "${n.name}" did not light up for ${cur.name}`); break; }
      typed++;
    }
    if (await score() !== (await st()).score) fails.push(`${file}: score mismatch`);
    try { await page.waitForFunction(id => courterTest.state().over || courterTest.state().id !== id, cur.id, { timeout: 3000 }); } catch { fails.push(`${file}: did not move on after ${cur.name}`); break; }
  }
  const fin = await score(), done = (await page.locator('#done').textContent()) || '';
  if (fin !== total || typed !== total || !done.startsWith(`All ${total} neighbours`)) fails.push(`${file}: final score ${fin}/${total} (typed ${typed}), "${done}"`);
  await dlg.waitFor({ state: 'visible', timeout: 4000 }).catch(() => {});
  const ctxt = (await dlg.textContent()) || '';
  if (!ctxt.includes(`${total} / ${total}`) || !ctxt.includes('100%') || !ctxt.includes('Perfect')) fails.push(`${file}: results card text "${ctxt.slice(0, 90)}"`);
  const rec = JSON.parse(await page.evaluate(k => localStorage.getItem(k), 'courter:best:world-borders') || 'null');
  if (!rec || rec.best < total || rec.total < 1) fails.push(`${file}: bad saved best ${JSON.stringify(rec)}`);
  if (!(await page.evaluate(() => document.getElementById('time').textContent !== '0:00'))) fails.push(`${file}: timer did not run`);
  await testNoPractice(page, file, fails);
  return `10 countries, ${typed} neighbours typed to ${fin}/${total}`;
}

// ---------- accessibility ----------
// axe-core on the home page and one page per layout, in both themes, plus the results dialog. Only 'serious' and 'critical'
// violations fail. Nothing is switched off: if a rule must be silenced for one selector, add it to AXE_EXCLUDE with the reason
// (the map's country paths are not an issue today: the svg is role=img, so axe treats the paths as decoration).
const AXE_PAGES = ['index', 'world', 'europe-flags', 'world-flagpick', 'world-hotcold', 'daily', 'world-borders', 'world-size-area', 'us-place'];
const AXE_EXCLUDE = [];   // [{ rule, selector, why }]
async function runAxe(page, label, fails) {
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const res = await page.evaluate(async skip => {
    const rules = {}; for (const r of skip) rules[r.rule] = { enabled: false };
    const r = await axe.run(document, { rules, resultTypes: ['violations'] });
    return r.violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => ({ id: v.id, impact: v.impact, help: v.help, targets: v.nodes.map(n => n.target.join(' ')) }));
  }, AXE_EXCLUDE);
  for (const v of res) fails.push(`${label}: axe ${v.impact} ${v.id} (${v.help}): ${v.targets.slice(0, 4).join(' | ')}${v.targets.length > 4 ? ` (+${v.targets.length - 4} more)` : ''}`);
  return res.length;
}
// Narrow phones: typed modes with Skip / Give up / Reset put the input on its own full-width line and the three buttons on the next.
// "How to play": the help text lives in a panel over the map, opened by a title-row button.
async function testHowTo(browser, file, fails) {
  const ctx = await browser.newContext({ ...devices['iPhone 14 Pro'] });
  const page = await ctx.newPage();
  await page.goto('file://' + path.join(DOCS, file));
  const btn = page.locator('#howtobtn'), panel = page.locator('#howto');
  const hint = await page.evaluate(() => DATA.hint);
  const check = (ok, msg) => { if (!ok) fails.push(`${file}: how-to-play: ${msg}`); };
  check(await panel.isHidden() && await page.locator('#hint').isHidden(), 'hint is visible before opening');
  const bb = await btn.boundingBox();
  check(bb.width >= 44 && bb.height >= 44, `button is ${bb.width}x${bb.height}`);
  check((await btn.getAttribute('aria-label')) === 'How to play' && (await btn.getAttribute('aria-expanded')) === 'false', 'button aria attributes');
  check(await btn.evaluate(b => b.classList.contains('new')), 'first-visit dot missing');
  const map0 = await page.locator('#mapcard').boundingBox();
  await btn.click();
  await page.waitForTimeout(300);
  check(await panel.isVisible() && (await page.locator('#hint').textContent()) === hint, 'panel not shown with DATA.hint');
  check((await btn.getAttribute('aria-expanded')) === 'true', 'aria-expanded not true when open');
  const map1 = await page.locator('#mapcard').boundingBox();
  check(Math.abs(map1.y - map0.y) < 1 && Math.abs(map1.height - map0.height) < 1, 'map moved when the panel opened');
  check(!(await btn.evaluate(b => b.classList.contains('new'))), 'first-visit dot stays after opening');
  check((await page.evaluate(() => localStorage.getItem('courter:howto-seen'))) === '1', 'seen flag not stored');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  check(await panel.isHidden(), 'Escape did not close the panel');
  await btn.click(); await page.waitForTimeout(250);
  await btn.click(); await page.waitForTimeout(250);
  check(await panel.isHidden(), 'second tap on the button did not close the panel');
  await btn.click(); await page.waitForTimeout(250);
  await page.locator('#howto-close').click(); await page.waitForTimeout(250);
  check(await panel.isHidden(), 'close button did not close the panel');
  await btn.click(); await page.waitForTimeout(250);
  await page.mouse.click(200, 700); await page.waitForTimeout(250);
  check(await panel.isHidden(), 'tapping outside did not close the panel');
  await page.reload();
  check(!(await page.locator('#howtobtn').evaluate(b => b.classList.contains('new'))), 'dot came back after reload');
  await ctx.close();
  return 'how to play panel';
}
async function testTwoRowHeader(browser, fails) {
  const measure = page => page.evaluate(() => {
    const r = e => { const b = e.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, w: b.width, h: b.height }; };
    const btns = [...document.querySelectorAll('.top .row button')].filter(b => b.offsetParent).map(r);
    return { inp: r(document.getElementById('inp')), btns, map: r(document.getElementById('mapcard')), sw: document.documentElement.scrollWidth, vh: window.innerHeight };
  });
  const run = async (viewport, file, fn) => {
    const ctx = await browser.newContext(viewport);
    const page = await ctx.newPage();
    await page.goto('file://' + path.join(DOCS, file));
    await page.waitForTimeout(300);
    const m = await measure(page);
    await ctx.close();
    return fn(m);
  };
  const iphone = { ...devices['iPhone 14 Pro'] };
  let n = 0;
  for (const base of ['europe-learn', 'europe-flags', 'europe-currency', 'world-borders']) {
    const file = base + '.html';
    if (!fs.existsSync(path.join(DOCS, file))) { fails.push(`two-row: ${file} is missing`); continue; }
    await run(iphone, file, m => {
      n++;
      if (m.btns.length !== 3) return fails.push(`${file}: expected 3 buttons next to the input, saw ${m.btns.length}`);
      if (m.inp.w < 300) fails.push(`${file}: input is only ${Math.round(m.inp.w)} px wide`);
      if (m.btns.some(b => Math.abs(b.top - m.btns[0].top) > 2)) fails.push(`${file}: buttons are not on one line`);
      if (m.btns.some(b => b.h < 44)) fails.push(`${file}: a button is shorter than 44 px (${m.btns.map(b => Math.round(b.h))})`);
      if (m.btns.some(b => b.top < m.inp.bottom - 1)) fails.push(`${file}: buttons are not below the input`);
      if (Math.max(...m.btns.map(b => b.w)) - Math.min(...m.btns.map(b => b.w)) > 2) fails.push(`${file}: buttons are not equal width`);
      if (m.sw > 393) fails.push(`${file}: page overflows horizontally (${m.sw})`);
      if (m.map.bottom > m.vh) fails.push(`${file}: map card ends at ${Math.round(m.map.bottom)} below the ${m.vh} px viewport`);
    });
  }
  await run(iphone, 'europe.html', m => {
    n++;
    if (m.btns.some(b => Math.abs(b.top - m.inp.top) > 12)) fails.push(`europe.html: input and buttons are no longer on one line`);
  });
  await run({ viewport: { width: 1280, height: 800 } }, 'europe-learn.html', m => {
    n++;
    if (m.btns.some(b => b.top >= m.inp.bottom - 1)) fails.push('europe-learn.html: desktop should keep the input and buttons on one row');
  });
  // pick the flag, compact layout: short phone (375x667) puts the four flags in one row; a tall phone keeps the 2x2 grid
  for (const [vp, compact] of [[{ width: 375, height: 667 }, true], [{ width: 393, height: 852 }, false]]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const pg = await ctx.newPage();
    await pg.goto('file://' + path.join(DOCS, 'world-flagpick.html'));
    await pg.waitForTimeout(300);
    const m = await pg.evaluate(() => ({
      bs: [...document.querySelectorAll('#opts button')].map(b => { const r = b.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), h: r.height }; }),
      map: document.getElementById('svg').getBoundingClientRect().height, sw: document.documentElement.scrollWidth, iw: window.innerWidth,
    }));
    await ctx.close();
    n++;
    const tag = `world-flagpick.html at ${vp.width}x${vp.height}`;
    if (m.bs.length !== 4) { fails.push(`${tag}: ${m.bs.length} option buttons`); continue; }
    if (m.sw > m.iw) fails.push(`${tag}: page scrolls sideways (${m.sw} > ${m.iw})`);
    const ys = new Set(m.bs.map(b => b.y)).size, xs = new Set(m.bs.map(b => b.x)).size;
    if (compact) {
      if (ys !== 1 || xs !== 4) fails.push(`${tag}: flags are not in one row of four`);
      if (m.bs.some(b => b.h < 44)) fails.push(`${tag}: a flag button is under 44 px tall (${m.bs.map(b => Math.round(b.h))})`);
      if (m.map < 300) fails.push(`${tag}: map is only ${Math.round(m.map)} px tall (the old layout gave 253)`);
    } else if (ys !== 2 || xs !== 2) fails.push(`${tag}: tall phones must keep the 2x2 grid`);
  }
  return `${n} header layouts (iPhone 14 Pro, desktop, short + tall flag pick)`;
}

async function testA11y(browser, fails) {
  let n = 0;
  for (const theme of ['dark', 'light']) {
    const context = await browser.newContext({ ...devices['iPhone 14 Pro'] });
    await context.addInitScript(t => { try { localStorage.setItem('courter-theme', t); } catch (e) {} }, theme);
    for (const name of [...AXE_PAGES, 'europe:dialog']) {
      const [f, state] = name.split(':'), file = f + '.html';
      if (!fs.existsSync(path.join(DOCS, file))) { fails.push(`a11y: ${file} is missing`); continue; }
      const page = await context.newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => { const loc = m.location().url || ''; if (m.type() === 'error' && !FONT_HOST.test(loc) && !(/Failed to load resource/.test(m.text()) && !loc.startsWith('file:'))) errors.push('console: ' + m.text()); });
      await page.goto('file://' + path.join(DOCS, file));
      const label = `a11y ${file}${state ? ' (' + state + ')' : ''} [${theme}]`;
      if ((await page.evaluate(() => document.documentElement.dataset.theme)) !== theme) fails.push(`${label}: theme was not applied`);
      if (state === 'dialog') {   // give up on Europe, then check the results card
        await page.click('#give');
        await page.locator('[role=dialog]').waitFor({ state: 'visible', timeout: 3000 });
        await page.waitForTimeout(400);   // the card fades in
      }
      for (const e of errors) fails.push(`${label}: ${e}`);   // (axe itself fetches the stylesheet by XHR, which file:// pages log as a CORS error, so it runs after this check)
      await runAxe(page, label, fails);
      n++;
      await page.close();
    }
    await context.close();
  }
  return `${n} page states x axe (serious / critical), dark and light`;
}

// Structure that screen readers rely on and axe cannot judge: map label, icon buttons, list roles, the live region.
async function testA11yStructure(browser, fails) {
  const context = await browser.newContext({ ...devices['iPhone 14 Pro'] });
  const open = async f => { const p = await context.newPage(); await p.goto('file://' + path.join(DOCS, f)); return p; };
  let p = await open('europe.html');
  const info = await p.evaluate(() => ({
    role: svg.getAttribute('role'), label: svg.getAttribute('aria-label'), live: document.querySelectorAll('[aria-live]').length,
    liveRole: document.getElementById('live').getAttribute('aria-live'), srOnly: getComputedStyle(document.getElementById('live')).position,
    icons: ['zin', 'zout', 'zfit', 'theme'].map(id => document.getElementById(id).getAttribute('aria-label')),
    svgsHidden: [...document.querySelectorAll('button svg, .logo')].every(s => s.getAttribute('aria-hidden') === 'true'),
    main: document.querySelectorAll('main').length, list: document.getElementById('list').getAttribute('role'),
  }));
  if (info.role !== 'img' || info.label !== 'Map of Europe') fails.push(`europe.html: map svg role/label is "${info.role}" / "${info.label}"`);
  if (info.liveRole !== 'polite' || info.srOnly !== 'absolute') fails.push('europe.html: #live is not a visually hidden polite region');
  if (info.icons.some(l => !l)) fails.push(`europe.html: icon buttons without aria-label: ${info.icons.join(', ')}`);
  if (!info.svgsHidden) fails.push('europe.html: an icon svg is not aria-hidden');
  if (info.main !== 1 || info.list !== 'list') fails.push('europe.html: expected one <main> and a role=list answers list');
  // found answers are announced with the running count (the text is replaced, not appended), and finishing is announced
  const inp = p.locator('#inp'), live = p.locator('#live');
  await inp.pressSequentially('France', { delay: 10 });
  await p.waitForFunction(() => /^France\. 1 of 45\./.test(document.getElementById('live').textContent), null, { timeout: 2000 }).catch(() => {});
  const t1 = (await live.textContent()).trim();
  if (t1 !== 'France. 1 of 45.') fails.push(`europe.html: live text after France is "${t1}"`);
  await inp.pressSequentially('Spain', { delay: 5 }); await inp.pressSequentially('Italy', { delay: 5 });   // fast typing: only the latest is kept
  await p.waitForTimeout(400);
  const t2 = (await live.textContent()).trim();
  if (t2 !== 'Italy. 3 of 45.') fails.push(`europe.html: after fast typing live text is "${t2}", expected only the latest`);
  await p.click('#give'); await p.waitForTimeout(400);
  const t3 = (await live.textContent()).trim();
  if (!/^Finished: 3 of 45 in \d+:\d\d\.$/.test(t3)) fails.push(`europe.html: finish announcement is "${t3}"`);
  await p.close();

  // hot and cold: the guess list is a real list, rows are buttons, the guess is announced by the #hot status line with the name
  p = await open('world-hotcold.html');
  await p.evaluate(() => courterTest.setTarget('250'));   // France
  await p.locator('#inp').pressSequentially('Spain', { delay: 10 });
  await p.waitForSelector('#list .grow');
  const hc = await p.evaluate(() => ({ list: document.getElementById('list').getAttribute('role'), li: document.querySelectorAll('#list > [role=listitem] > button.grow').length,
    hot: document.getElementById('hot').textContent, live: document.getElementById('hot').getAttribute('aria-live'), rowName: document.querySelector('#list .grow').textContent }));
  if (hc.list !== 'list' || hc.li !== 1) fails.push(`world-hotcold.html: guess list is not role=list > listitem > button (${JSON.stringify(hc)})`);
  if (!/^Spain: \w+ — [\d,]+ km away|^Spain: Burning — borders it/.test(hc.hot) || hc.live !== 'polite') fails.push(`world-hotcold.html: guess status is "${hc.hot}" (aria-live ${hc.live})`);
  await p.close();

  // place it: the screen reader note, and Skip by keyboard
  p = await open('us-place.html');
  const note = await p.evaluate(() => { const n = document.getElementById('place-note'); return { text: n && n.textContent, desc: svg.getAttribute('aria-describedby'), pos: n && getComputedStyle(n).position }; });
  if (!note.text || !/tap/.test(note.text) || note.desc !== 'place-note' || note.pos !== 'absolute') fails.push('us-place.html: missing hidden "needs tapping" note');
  await p.evaluate(() => { const h = document.querySelector('h1'); h.tabIndex = -1; h.focus(); });
  for (let i = 0; i < 4 && (await p.evaluate(() => document.activeElement.id)) !== 'give'; i++) await p.keyboard.press('Tab');
  if ((await p.evaluate(() => document.activeElement.id)) !== 'give') fails.push('us-place.html: Tab did not reach Skip');
  await p.keyboard.press('Enter');
  if (!(await p.evaluate(() => items.some(i => i.revealed) && /is the one in red/.test(document.getElementById('hot').textContent)))) fails.push('us-place.html: Skip by keyboard did not reveal the answer');
  await p.close();
  await context.close();
  return 'map label, icon buttons, list roles, live announcements, place-it note';
}

// Keyboard-only play and visible focus.
async function testKeyboard(browser, fails) {
  const context = await browser.newContext({ ...devices['iPhone 14 Pro'] });
  const errors = [];
  const watch = p => {
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { const loc = m.location().url || ''; if (m.type() === 'error' && !FONT_HOST.test(loc) && !(/Failed to load resource/.test(m.text()) && !loc.startsWith('file:'))) errors.push('console: ' + m.text()); });
  };
  // "the top of the page": make the title the sequential-focus starting point, so the next Tab is the first control
  const toTop = p => p.evaluate(() => { const h = document.querySelector('h1'); h.tabIndex = -1; h.focus(); });
  const active = p => p.evaluate(() => { const a = document.activeElement; return a ? (a.id || a.tagName) : ''; });
  const ring = p => p.evaluate(() => { const c = getComputedStyle(document.activeElement); return `${c.outlineStyle} ${c.outlineWidth} ${c.outlineColor}`; });
  const accent = p => p.evaluate(() => { const d = document.createElement('i'); d.style.color = 'var(--accent)'; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; });

  // --- europe.html ---
  let p = await context.newPage(); watch(p);
  await p.goto('file://' + path.join(DOCS, 'europe.html'));
  await toTop(p);
  const order = [], rings = [];
  for (let i = 0; i < 5; i++) { await p.keyboard.press('Tab'); order.push(await active(p)); rings.push(await ring(p)); }
  if (order.join() !== 'howtobtn,theme,inp,give,reset') fails.push(`europe.html: Tab order is ${order.join(', ')}, expected howtobtn, theme, inp, give, reset`);
  const acc = await accent(p);
  for (let i = 0; i < rings.length; i++) if (rings[i] !== `solid 2px ${acc}`) fails.push(`europe.html: focus ring on ${order[i]} is "${rings[i]}", expected "solid 2px ${acc}"`);
  await p.keyboard.press('Shift+Tab');   // back to Give up
  await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Tab');
  if ((await active(p)) !== 'give') fails.push('europe.html: could not return to Give up with Shift+Tab / Tab');
  const dlg = p.locator('[role=dialog]');
  await p.keyboard.press('Enter');
  await dlg.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
  if (!(await dlg.isVisible())) fails.push('europe.html: Enter on Give up did not open the results dialog');
  const inDlg = () => p.evaluate(() => !!document.activeElement.closest('[role=dialog]'));
  if (!(await inDlg())) fails.push(`europe.html: focus is not inside the dialog after it opens (on ${await active(p)})`);
  for (let i = 0; i < 8; i++) { await p.keyboard.press('Tab'); if (!(await inDlg())) { fails.push('europe.html: Tab left the open dialog'); break; } }
  for (let i = 0; i < 8; i++) { await p.keyboard.press('Shift+Tab'); if (!(await inDlg())) { fails.push('europe.html: Shift+Tab left the open dialog'); break; } }
  await p.keyboard.press('Escape');
  if (await dlg.isVisible()) fails.push('europe.html: Escape did not close the dialog');
  // the answer box is disabled once the quiz is over, so focus goes back to the button that reopens the card
  if ((await active(p)) !== 'give') fails.push(`europe.html: after Escape focus is on "${await active(p)}", expected the Results button`);
  await p.keyboard.press('Enter');
  if (!(await dlg.isVisible())) fails.push('europe.html: Enter on Results did not reopen the dialog');
  for (let i = 0; i < 8 && (await active(p)) !== 'res-close'; i++) await p.keyboard.press('Tab');
  if ((await active(p)) !== 'res-close') fails.push('europe.html: Tab did not reach Close');
  await p.keyboard.press('Enter');
  if (await dlg.isVisible() || (await active(p)) !== 'give') fails.push('europe.html: Close by keyboard did not close the dialog and return focus');
  await p.keyboard.press('Tab');   // Reset
  if ((await active(p)) !== 'reset') fails.push(`europe.html: expected Reset after Results, on "${await active(p)}"`);
  await p.keyboard.press('Space');
  if ((await active(p)) !== 'inp' || !(await p.evaluate(() => !inp.disabled && !over))) fails.push('europe.html: Reset by keyboard did not give the answer box focus');
  // typing is not interrupted: focus stays in the box while answers land
  await p.keyboard.type('Norway');
  if ((await active(p)) !== 'inp' || (await p.locator('#n').textContent()) !== '1') fails.push('europe.html: typing after Reset lost focus or did not score');
  await p.close();

  // --- world-flagpick.html: 3 questions with Tab + Enter only ---
  p = await context.newPage(); watch(p);
  await p.goto('file://' + path.join(DOCS, 'world-flagpick.html'));
  await toTop(p);
  const optIndex = () => p.evaluate(() => opts.findIndex(o => o.b === document.activeElement));
  for (let i = 0; i < 12 && (await optIndex()) < 0; i++) await p.keyboard.press('Tab');
  if ((await optIndex()) !== 0) fails.push(`world-flagpick.html: Tab did not reach the first flag choice (on "${await active(p)}")`);
  if ((await ring(p)) !== `solid 2px ${acc}`) fails.push(`world-flagpick.html: focus ring on a flag choice is "${await ring(p)}"`);
  let right = 0;
  for (let q = 0; q < 3; q++) {
    const want = await p.evaluate(() => opts.findIndex(o => o.it === current())), tid = await p.evaluate(() => current().id);
    if ((await optIndex()) !== 0) { fails.push(`world-flagpick.html: question ${q + 1}: focus did not start on the first choice`); break; }
    for (let i = 0; i < want; i++) await p.keyboard.press('Tab');
    if ((await optIndex()) !== want) { fails.push(`world-flagpick.html: question ${q + 1}: could not Tab to choice ${want + 1}`); break; }
    await p.keyboard.press('Enter');
    right = Number(await p.locator('#n').textContent());
    try { await p.waitForFunction(id => current() && current().id !== id && !locked, tid, { timeout: 4000 }); } catch { fails.push(`world-flagpick.html: question ${q + 1} did not advance`); break; }
  }
  if (right !== 3) fails.push(`world-flagpick.html: score after 3 keyboard answers is ${right}`);
  if ((await optIndex()) !== 0) fails.push('world-flagpick.html: focus did not move to the next question\'s first choice');
  await p.close();

  // --- reduced motion: map glides jump, CSS transitions off ---
  const rm = await browser.newContext({ ...devices['iPhone 14 Pro'], reducedMotion: 'reduce' });
  p = await rm.newPage(); watch(p);
  await p.goto('file://' + path.join(DOCS, 'europe.html'));
  const w0 = await p.evaluate(() => view.w);
  await p.click('#zin'); await p.waitForTimeout(60);   // a 180 ms glide would still be underway
  const w1 = await p.evaluate(() => view.w);
  if (Math.abs(w1 - w0 * .5) > .5) fails.push(`europe.html: reduced motion: zoom did not jump (${w0} -> ${w1})`);
  const td = await p.evaluate(() => getComputedStyle(document.querySelector('.c')).transitionDuration + ' ' + getComputedStyle(document.getElementById('bar')).transitionDuration);
  if (td !== '0s 0s') fails.push(`europe.html: reduced motion: transitions are "${td}"`);
  await rm.close();
  for (const e of errors) fails.push(`keyboard tests: ${e}`);
  await context.close();
  return 'europe Tab order + focus rings + dialog focus / Escape, flagpick by Tab + Enter, reduced motion';
}

// Installable app + offline: serves docs/ over http on a free local port (service workers need http, not file://) and checks
// the manifest, icons, service worker, that nothing is fetched from another host, and that the home page and one quiz
// open and play with the network switched off.
async function testPWA(browser, fails) {
  const http = require('http');
  const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml' };
  const server = http.createServer((req, res) => {
    let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.join(DOCS, rel);
    const type = TYPES[path.extname(file)];
    if (!file.startsWith(DOCS + path.sep) || !type || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': type });
    res.end(fs.readFileSync(file));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const context = await browser.newContext({ ...devices['iPhone 14 Pro'] });
  try {
    const page = await context.newPage();
    const errors = [], outside = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    page.on('request', r => { if (new URL(r.url()).hostname !== '127.0.0.1') outside.push(r.url()); });

    await page.goto(base + 'index.html');
    await page.evaluate(() => navigator.serviceWorker.ready);
    if (!await page.evaluate(() => !!navigator.serviceWorker.controller)) { await page.reload(); await page.waitForFunction(() => !!navigator.serviceWorker.controller); }
    await page.goto(base + 'europe.html');
    await page.waitForLoadState('load');

    // manifest + icons
    const man = await (await context.request.get(base + 'manifest.webmanifest')).json();
    if (man.name !== 'Courter — geography quizzes' || man.short_name !== 'Courter' || man.start_url !== './' || man.display !== 'standalone') fails.push(`pwa: manifest fields are wrong: ${JSON.stringify(man)}`);
    if (!(man.icons || []).some(i => i.purpose === 'maskable') || !(man.icons || []).some(i => i.purpose === 'any' && i.sizes === '192x192') || !(man.icons || []).some(i => i.purpose === 'any' && i.sizes === '512x512')) fails.push('pwa: manifest needs 192 and 512 "any" icons and a maskable one');
    for (const ic of man.icons || []) {
      if (/^\/|^[a-z]+:/i.test(ic.src)) fails.push(`pwa: icon path ${ic.src} is not relative`);
      const r = await context.request.get(base + ic.src);
      const b = await r.body();
      const isPng = b.length > 24 && b.subarray(1, 4).toString() === 'PNG';
      if (r.status() !== 200 || !isPng) { fails.push(`pwa: icon ${ic.src} is not a 200 PNG`); continue; }
      const size = `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`;
      if (size !== ic.sizes) fails.push(`pwa: icon ${ic.src} is ${size}, manifest says ${ic.sizes}`);
    }
    for (const f of ['icons/favicon.svg', 'icons/apple-touch-icon.png', 'fonts/outfit-latin-wght.woff2', 'fonts/LICENSE'])
      if (!fs.existsSync(path.join(DOCS, f))) fails.push(`pwa: docs/${f} is missing`);

    // service worker source
    const sw = fs.readFileSync(path.join(DOCS, 'sw.js'), 'utf8');
    if (sw.includes('__VERSION__') || !/courter-[0-9a-f]{8,}/.test(sw)) fails.push('pwa: sw.js has no real cache name');

    // online, a page that is not saved yet must load as itself (not fall back to the home page)
    await page.goto(base + 'asia.html');
    const homeTitle = /<title>(.*?)<\/title>/.exec(fs.readFileSync(path.join(DOCS, 'index.html'), 'utf8'))[1];
    if (await page.title() === homeTitle) fails.push('pwa: asia.html loaded as the home page');
    if (await page.locator('#inp').count() !== 1) fails.push('pwa: asia.html did not load as a quiz page');

    // go offline: both pages must still render and play
    await context.setOffline(true);
    await page.goto(base + 'index.html');
    if (await page.locator('a.rb').count() < 20) fails.push('pwa: offline index.html shows no game cards');
    if (!await page.evaluate(() => document.fonts.check('16px Outfit'))) fails.push('pwa: Outfit font is not loaded from the local file');
    await page.goto(base + 'europe.html');
    await page.locator('#inp').fill('France');
    await page.waitForFunction(() => document.getElementById('n').textContent === '1', null, { timeout: 5000 }).catch(() => {});
    const score = (await page.locator('#n').textContent()).trim();
    if (score !== '1') fails.push(`pwa: offline europe.html: typing France gave score "${score}"`);
    await page.reload();
    if (await page.locator('#inp').count() !== 1) fails.push('pwa: offline reload of europe.html did not render');

    for (const e of errors) fails.push('pwa: ' + e);
    for (const u of outside) fails.push('pwa: request to another host: ' + u);
  } finally {
    await context.close();
    await new Promise(r => server.close(r));
  }
  return 'manifest + icons, service worker, no outside requests, index + europe offline';
}

(async () => {
  const filters = process.argv.slice(2);
  if (!fs.existsSync(DOCS)) { console.error('No docs/ folder. Run "npm run build" first.'); process.exit(1); }
  const files = fs.readdirSync(DOCS).filter(f => f.endsWith('.html') && f !== 'index.html' && f !== 'daily.html')   // daily.html: testDailyPage
    .filter(f => !filters.length || filters.some(w => f.includes(w))).sort();
  const browser = await chromium.launch();
  const context = await browser.newContext({ ...devices['iPhone 14 Pro'] }); // mobile first
  const fails = [];
  let dailyRan = false;
  if (!filters.length || filters.some(w => 'size'.includes(w) || w.includes('size'))) { const b = fails.length; const r = testSizeData(fails); console.log(`${fails.length > b ? 'FAIL' : 'PASS'}  area / population data   ${r}`); }
  if (!filters.length || filters.some(w => 'borders'.includes(w) || w.includes('borders'))) { const b = fails.length; const r = testBordersData(fails); console.log(`${fails.length > b ? 'FAIL' : 'PASS'}  src/data/borders.js     ${r}`); }

  // Home page: every link must point at a page that exists.
  if (!filters.length || filters.some(w => 'index.html'.includes(w))) {
    const page = await context.newPage();
    await page.goto('file://' + path.join(DOCS, 'index.html'));
    const links = await page.$$eval('a', as => as.map(a => a.getAttribute('href')));
    for (const l of links) if (!fs.existsSync(path.join(DOCS, l))) fails.push(`index.html links to missing ${l}`);
    const pages = fs.readdirSync(DOCS).filter(f => f.endsWith('.html') && f !== 'index.html');
    for (const p of pages) if (!links.includes(p)) fails.push(`index.html has no link to ${p}`);
    console.log(`index.html: ${links.length} links`);
    for (const [slug, label] of [['world-size-area', 'By area'], ['world-size-pop', 'By population']]) {
      const a = page.locator(`a[data-slug="${slug}"]`);
      if (await a.count() !== 1 || (await a.locator('.rl').textContent()) !== label || (await a.locator('.rs').textContent()).trim() !== '15 pairs a round' || await a.getAttribute('data-total') !== '15') fails.push(`index.html: Size compare card for ${slug} is wrong`);
    }
    { const a = page.locator('a[data-slug="world-flagtwins"]');
      if (await a.count() !== 1 || (await a.locator('.rl').textContent()) !== 'World' || (await a.locator('.rs').textContent()).trim() !== '20 flags a round' || await a.getAttribute('data-total') !== '20' || (await a.evaluate(x => x.closest('section').querySelector('h2').textContent)) !== 'Flags') fails.push('index.html: Look-alike flags card is wrong'); }
    if ((await page.locator('#g10').textContent()) !== 'Size compare' || await page.locator('#g10').evaluate(h => h.closest('section').previousElementSibling.querySelector('h2').textContent) !== 'Borders') fails.push('index.html: Size compare card is not right after Borders');
    await page.close();

    // Daily card: last-7-days strip, ending on ?date= (a week that crosses a DST change in many zones).
    for (const seeded of [true, false]) {
      const wc = await browser.newContext({ ...devices['iPhone 14 Pro'], viewport: { width: 390, height: 844 } });
      const wp = await wc.newPage(), werrs = [];
      wp.on('pageerror', e => werrs.push(e.message));
      if (seeded) await wc.addInitScript(() => {
        const sv = (d, v) => localStorage.setItem('courter:daily:' + d, typeof v === 'string' ? v : JSON.stringify(v));
        sv('2026-03-25', { guesses: [1, 2, 3, 4], solved: true, gaveUp: false, ms: 1000 });
        sv('2026-03-26', { guesses: [1, 2], solved: false, gaveUp: true, ms: 1000 });
        sv('2026-03-27', '{not json');
        sv('2026-03-28', { guesses: [5], solved: false, gaveUp: false, ms: 0 });
        sv('2026-03-30', { guesses: [9], solved: true, gaveUp: false, ms: 500 });
      });
      await wp.goto('file://' + path.join(DOCS, 'index.html?date=2026-03-30'));
      const cells = wp.locator('#daily-week > li'), tag = `index.html daily strip (${seeded ? 'seeded' : 'empty'})`;
      if (await cells.count() !== 7) fails.push(`${tag}: expected 7 cells, got ${await cells.count()}`);
      else {
        const dates = await cells.evaluateAll(l => l.map(x => x.getAttribute('data-date')));
        const want = ['2026-03-24', '2026-03-25', '2026-03-26', '2026-03-27', '2026-03-28', '2026-03-29', '2026-03-30'];
        if (dates.join() !== want.join()) fails.push(`${tag}: dates ${dates.join()}`);
        const states = await cells.evaluateAll(l => l.map(x => x.className.replace(' today', '')));
        const wantS = seeded ? ['none', 'solved', 'missed', 'none', 'progress', 'none', 'solved'] : Array(7).fill('none');
        if (states.join() !== wantS.join()) fails.push(`${tag}: states ${states.join()}`);
        const labels = (await cells.evaluateAll(l => l.map(x => x.querySelector('.wl').textContent + ' ' + x.querySelector('.vh').textContent)));
        const wantL = seeded
          ? ['Tu Tuesday 24 March: not played', 'We Wednesday 25 March: solved in 4 guesses', 'Th Thursday 26 March: missed', 'Fr Friday 27 March: not played', 'Sa Saturday 28 March: in progress', 'Su Sunday 29 March: not played', 'Mo Monday 30 March: solved in 1 guess']
          : ['Tu Tuesday 24 March: not played', 'We Wednesday 25 March: not played', 'Th Thursday 26 March: not played', 'Fr Friday 27 March: not played', 'Sa Saturday 28 March: not played', 'Su Sunday 29 March: not played', 'Mo Monday 30 March: not played'];
        if (labels.join('|') !== wantL.join('|')) fails.push(`${tag}: labels ${JSON.stringify(labels)}`);
        if (await wp.locator('#daily-week > li.today').count() !== 1 || await wp.locator('#daily-week > li:last-child.today').count() !== 1) fails.push(`${tag}: today is not the last cell`);
        if (await wp.locator('#daily-week').getAttribute('aria-label') !== 'Last 7 days') fails.push(`${tag}: missing aria-label`);
        if (await wp.locator('#daily-week .wm:not([aria-hidden=true])').count()) fails.push(`${tag}: marker not aria-hidden`);
      }
      const ov = await wp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (ov > 0) fails.push(`${tag}: horizontal overflow ${ov}px`);
      const today = (await wp.locator('#daily-today').textContent());
      if (today !== (seeded ? 'Today: solved in 1 guess' : 'Today: not played')) fails.push(`${tag}: status line "${today}"`);
      for (const e of werrs) fails.push(`${tag}: ${e}`);
      await wc.close();
    }

    // Best scores: the home page reads courter:best:<slug> from localStorage.
    const bp = await context.newPage();
    const berrs = [];
    bp.on('pageerror', e => berrs.push(e.message));
    bp.on('console', m => { if (m.type() === 'error' && !FONT_HOST.test(m.location().url || '') && !/Failed to load resource/.test(m.text())) berrs.push(m.text()); });
    await bp.addInitScript(() => {
      localStorage.setItem('courter:best:africa', JSON.stringify({ best: 54, total: 54, bestTime: 372, plays: 1, last: '2026-01-01' }));
      localStorage.setItem('courter:best:europe', JSON.stringify({ best: 20, total: 45, bestTime: null, plays: 2, last: '2026-01-01' }));
      localStorage.setItem('courter:best:asia', '{not json');
      localStorage.setItem('courter:best:world-size-area', JSON.stringify({ best: 11, total: 15, bestTime: null, plays: 3, last: '2026-01-01' }));
    });
    await bp.goto('file://' + path.join(DOCS, 'index.html'));
    const sub = async slug => (await bp.locator(`a[data-slug="${slug}"] .rs`).textContent()).trim();
    if (!(await sub('africa')).includes('6:12')) fails.push(`index.html: africa should show 6:12, got "${await sub('africa')}"`);
    if (!(await sub('europe')).includes('20/45')) fails.push(`index.html: europe should show 20/45, got "${await sub('europe')}"`);
    if (!(await sub('world-size-area')).includes('11/15')) fails.push(`index.html: size compare should show 11/15, got "${await sub('world-size-area')}"`);
    if (/Best/.test(await sub('asia'))) fails.push('index.html: malformed best-score value was not ignored');
    if (!/1 of \d+ quizzes completed/.test(await bp.locator('#summary').textContent())) fails.push('index.html: completed summary chip missing');
      await bp.close();

    const cc = await browser.newContext({ ...devices['iPhone 14 Pro'] });
    const cp = await cc.newPage(), cerrs = [];
    cp.on('pageerror', e => cerrs.push(e.message));
    const contUrl = 'file://' + path.join(DOCS, 'index.html');
    await cp.goto(contUrl);
    await cp.waitForLoadState('load');
    await cp.waitForTimeout(300);   // let the page script run; the row is hidden until records exist
    if (await cp.locator('#cont').isVisible()) fails.push('index.html: Continue row visible with no records');
    for (const e of cerrs) fails.push('index.html: ' + e);
    await cc.close();
    // seeded run: a fresh context whose init script writes the records before the page script runs
    const sc = await browser.newContext({ ...devices['iPhone 14 Pro'] });
    await sc.addInitScript(() => {
      const ago = d => new Date(Date.now() - d * 864e5).toISOString();
      localStorage.setItem('courter:best:africa', JSON.stringify({ best: 5, total: 54, bestTime: null, plays: 1, last: ago(5) }));
      localStorage.setItem('courter:best:europe', JSON.stringify({ best: 5, total: 45, bestTime: null, plays: 1, last: ago(1) }));
      localStorage.setItem('courter:best:asia', '{not json');
      localStorage.setItem('courter:best:oceania', JSON.stringify({ best: 1, total: 14, last: 'garbage' }));
      localStorage.setItem('courter:best:world', '42');
    });
    const sp = await sc.newPage(), serrs = [];
    sp.on('pageerror', e => serrs.push(e.message));
    await sp.goto(contUrl);
    const cont = sp.locator('#cont');
    const shown = await cont.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false);
    if (!shown) fails.push('index.html: Continue row hidden despite records');
    if (shown) {
      if ((await cont.getAttribute('href')) !== 'europe.html') fails.push(`index.html: Continue should link to europe.html, got ${await cont.getAttribute('href')}`);
      const ct = ((await cont.textContent()) || '').replace(/\s+/g, ' ');
      if (!/Play again: Countries/.test(ct) || !/Europe/.test(ct) || !/yesterday/.test(ct)) fails.push(`index.html: Continue text wrong: "${ct}"`);
      const bb = await cont.boundingBox();
      if (bb.height < 48 || bb.width < 300) fails.push(`index.html: Continue row is ${bb.width}x${bb.height}`);
    }
    for (const e of serrs) fails.push('index.html: ' + e);
    await sc.close();
    for (const e of berrs) fails.push('index.html: ' + e);
  }

  if (fs.existsSync(path.join(DOCS, 'daily.html')) && (!filters.length || filters.some(w => 'daily.html'.includes(w)))) {
    dailyRan = true;
    const t0 = Date.now(), before = fails.length;
    const r = await testDailyPage(browser, fails).catch(e => { fails.push('daily.html: crashed: ' + e.message); return 'crashed'; });
    console.log(`${fails.length > before ? 'FAIL' : 'PASS'}  daily.html               ${r}  (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  }

  for (const f of ['index.html', 'europe.html']) if (!filters.length && fs.existsSync(path.join(DOCS, f))) await testTheme(context, f, fails);
  for (const f of ['europe.html', 'world-hotcold.html'])
    if (fs.existsSync(path.join(DOCS, f)) && (!filters.length || filters.some(w => f.includes(w) || w === 'howto'))) {
      const t0 = Date.now(), before = fails.length;
      const r = await testHowTo(browser, f, fails).catch(e => { fails.push(`${f}: how-to-play crashed: ${e.message}`); return 'crashed'; });
      console.log(`${fails.length > before ? 'FAIL' : 'PASS'}  ${f.padEnd(24)} ${r}  (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
    }

  for (const [word, name, fn] of [['pwa', 'installable + offline  ', testPWA], ['layout', 'two-row header      ', testTwoRowHeader], ['a11y', 'accessibility (axe)  ', testA11y], ['a11y', 'accessibility markup ', testA11yStructure], ['keyboard', 'keyboard play       ', testKeyboard]])
    if (!filters.length || filters.some(w => word.includes(w) || w.includes(word) || (word === 'a11y' && /^(axe|access)/.test(w)))) {
      const t0 = Date.now(), before = fails.length;
      const r = await fn(browser, fails).catch(e => { fails.push(`${name.trim()}: crashed: ${e.message}`); return 'crashed'; });
      console.log(`${fails.length > before ? 'FAIL' : 'PASS'}  ${name} ${r}  (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
    }

  for (const f of ['africa.html', 'africa-place.html'])
    if (fs.existsSync(path.join(DOCS, f)) && (!filters.length || filters.some(w => f.includes(w)))) await testResults(browser, f, fails);
  for (const f of ['world.html', 'world-capitals.html', 'europe.html', 'world-hotcold.html', 'world-borders.html'])
    if (fs.existsSync(path.join(DOCS, f)) && (!filters.length || filters.some(w => f.includes(w)))) await testContBreakdown(browser, f, fails);
  if (fs.existsSync(path.join(DOCS, 'africa.html')) && (!filters.length || filters.some(w => 'africa.html'.includes(w)))) await testResultsPrevBest(browser, 'africa.html', fails);

  // Test several pages at once; each page waits a lot (prefix delays), so this saves time.
  const queue = files.slice();
  const worker = async () => { for (let file; (file = queue.shift());) await testFile(file); };
  async function testFile(file) {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { const loc = m.location().url || ''; if (m.type() === 'error' && !FONT_HOST.test(loc) && !(/Failed to load resource/.test(m.text()) && !loc.startsWith('file:'))) errors.push('console: ' + m.text()); });
    page.on('request', r => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:') && !FONT_HOST.test(r.url())) errors.push('network request to ' + r.url()); });
    await page.goto('file://' + path.join(DOCS, file));
    const t0 = Date.now(), mine = [];
    let summary;
    try {
      const mode = await page.evaluate(() => DATA.mode);
      if (await page.evaluate(() => !!DATA.conts)) await testChipTotals(page, file, mine);
      const chipSummary = file === 'world.html' ? await testWorldChips(page, file, mine) : '';
      summary = mode === 'place' ? await testPlacePage(page, file, mine) : mode === 'flagplace' ? await testFlagplacePage(page, file, mine) : mode === 'hotcold' ? await testHotColdPage(page, file, mine) : mode === 'flags' ? await testFlagsPage(page, file, mine) : mode === 'flagpick' ? await testFlagpickPage(page, file, mine) : mode === 'flagtwins' ? await testFlagtwinsPage(page, file, mine) : mode === 'currency' ? await testCurrencyPage(page, file, mine) : mode === 'currpick' ? await testCurrpickPage(page, file, mine) : mode === 'sizearea' || mode === 'sizepop' ? await testSizePage(page, file, mine) : mode === 'learn' ? await testLearnPage(page, file, mine) : mode === 'borders' ? await testBordersPage(page, file, mine) : await testTypingPage(page, file, mine);
      summary += chipSummary;
      if (['world-learn.html', 'world-flagpick.html'].includes(file)) summary += '; ' + await testFirstFrame(browser, file, mine);
      if (mode !== 'place' && mode !== 'flagplace' && summary && ZOOM_PAGES.includes(file) && !['hotcold','flags','flagpick','flagtwins','currency','currpick','sizearea','sizepop','learn','borders'].includes(mode)) summary += await testZoom(page, file, mine);
    } catch (e) { mine.push(`${file}: crashed: ${e.message}`); }
    for (const e of errors) mine.push(`${file}: ${e}`);
    fails.push(...mine);
    console.log(`${mine.length ? 'FAIL' : 'PASS'}  ${file.padEnd(24)} ${summary || ''}  (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
    await page.close();
  }
  await Promise.all(Array.from({ length: Number(process.env.TEST_WORKERS) || 4 }, worker));
  await browser.close();
  if (fails.length) { console.log('\nProblems:\n  ' + fails.join('\n  ')); process.exit(1); }
  console.log(`\nAll ${files.length + (dailyRan ? 1 : 0)} pages passed.`);
})();
