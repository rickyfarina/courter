// Builds every quiz page into docs/ (the folder GitHub Pages serves).
//
//   npm run build            build everything
//   node src/build.js world  build only the pages for one map (western | africa | europe | asia | oceania | world | us)
//
// For each map it:
//   1. reads the map shapes (world-atlas for countries, us-atlas for states),
//   2. keeps the shapes inside the map's area and projects them to flat SVG paths,
//   3. pairs each shape with its entry from src/data/*.js,
//   4. pastes the result into src/template.html, once per quiz mode (names, capitals, ...).
const fs = require('fs');
const path = require('path');
const topojson = require('topojson-client');
const d3 = require('d3-geo');
const REGIONS = require('./regions');
const COUNTRIES = require('./data/countries');
const STATES = require('./data/us-states');
const { norm } = require('./match');
const ICONS = require('./icons');
// __ICON_<name>__ -> inline svg from src/icons.js (unknown names fail the build).
const withIcons = html => html.replace(/__ICON_([A-Za-z0-9]+)__/g, (m, n) => {
  if (!ICONS[n]) throw new Error(`unknown icon ${m}; known: ${Object.keys(ICONS).join(', ')}`);
  return ICONS[n];
});

const OUT = path.join(__dirname, '..', 'docs');
const TEMPLATE = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');
const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8').trim();
const THEME = { __THEME_HEAD__: read('theme-head.js'), __THEME_JS__: read('theme.js'), __THEME_BTN__: read('theme-btn.html') };
const withTheme = html => withIcons(html.replace(/__THEME_(?:HEAD|JS|BTN)__/g, k => THEME[k]));
const COUNTRY_REGIONS = ['western', 'africa', 'europe', 'asia', 'oceania'];

function readJson(pkgPath) { return JSON.parse(fs.readFileSync(require.resolve(pkgPath))); }

// Which data entries go on each map.
function entriesFor(key) {
  if (key === 'us') return STATES;
  if (key === 'world') return COUNTRY_REGIONS.flatMap(r => COUNTRIES.filter(c => c.region === r));
  return COUNTRIES.filter(c => c.region === key);
}

// ---------- step 1+2: map shapes -> projected SVG paths ----------
function countryGeometry(R, ids) {
  const quizIds = new Set(ids);
  const topo = readJson('world-atlas/countries-' + (R.res || '50m') + '.json');
  const fc = topojson.feature(topo, topo.objects.countries);
  if (R.extraFrom10m) {
    const t10 = readJson('world-atlas/countries-10m.json');
    for (const f of topojson.feature(t10, t10.objects.countries).features)
      if (R.extraFrom10m.includes(String(f.id).padStart(3, '0'))) fc.features.push(f);
  }

  // Split every feature into polygons and keep only those inside the region box.
  const kept = []; // {id, geom}
  for (const f of fc.features) {
    const g = f.geometry; if (!g) continue;
    const fid = f.properties.name === 'Kosovo' ? 'XKX' : String(f.id).padStart(3, '0');
    if ((R.keepFull || []).includes(fid)) { kept.push({ id: fid, geom: g }); continue; }
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    if (R.onlyBox && R.onlyBox[fid]) {
      const [[x0, y0], [x1, y1]] = R.onlyBox[fid], ins = [], outs = [];
      for (const p of polys) {
        const c = d3.geoCentroid({ type: 'Polygon', coordinates: p });
        (c[0] >= x0 && c[0] <= x1 && c[1] >= y0 && c[1] <= y1 ? ins : outs).push(p);
      }
      if (ins.length) kept.push({ id: fid, geom: { type: 'MultiPolygon', coordinates: ins } });
      if (outs.length) kept.push({ id: 'ctx' + fid, geom: { type: 'MultiPolygon', coordinates: outs } });
      continue;
    }
    const keep = polys.filter(p => {
      const c = d3.geoCentroid({ type: 'Polygon', coordinates: p });
      const inLon = R.wrap ? (c[0] >= R.lonRange[0] || c[0] <= R.lonRange[1]) : (c[0] >= R.lonRange[0] && c[0] <= R.lonRange[1]);
      return inLon && c[1] >= R.latRange[0] && c[1] <= R.latRange[1];
    });
    if (!keep.length) continue;
    kept.push({ id: fid, geom: { type: 'MultiPolygon', coordinates: keep } });
  }

  const W = 800;
  let corners, proj;
  if (R.proj === 'conic') {
    const pts = [];
    for (let lo = R.extent[0][0]; lo <= R.extent[1][0]; lo += 2.5)
      for (let la = R.extent[0][1]; la <= R.extent[1][1]; la += 2) pts.push([lo, la]);
    corners = { type: 'MultiPoint', coordinates: pts };
    proj = d3.geoConicConformal().rotate([-12, 0]).center([0, 52]).parallels([35, 65]).fitWidth(W, corners);
  } else if (R.proj === 'equalearth') {
    const pts = [];
    for (let lo = R.extent[0][0]; lo <= R.extent[1][0]; lo += 10)
      for (let la = R.extent[0][1]; la <= R.extent[1][1]; la += 6) pts.push([lo, la]);
    corners = { type: 'MultiPoint', coordinates: pts };
    proj = d3.geoEqualEarth().fitWidth(W, corners);
  } else {
    corners = { type: 'MultiPoint', coordinates: R.extent };
    proj = d3.geoMercator().rotate([R.rotate || 0, 0]).fitWidth(W, corners);
  }
  const H = Math.ceil(d3.geoPath(proj).bounds(corners)[1][1]);
  proj.clipExtent([[0, 0], [W, H]]);
  return finishGeometry(kept, quizIds, proj, W, H);
}

function usGeometry(R, ids) {
  const topo = readJson('us-atlas/states-10m.json');
  const fc = topojson.feature(topo, topo.objects.states);
  const W = 800;
  // Albers USA moves Alaska and Hawaii into insets; places it can't show (Puerto Rico, Guam, ...) come out empty.
  const proj = d3.geoAlbersUsa().fitWidth(W - 8, fc);
  proj.translate([proj.translate()[0] + 4, proj.translate()[1] + 4]);
  const H = Math.ceil(d3.geoPath(proj).bounds(fc)[1][1] + 4);
  const kept = fc.features.map(f => ({ id: String(f.id).padStart(2, '0'), geom: f.geometry }));
  return finishGeometry(kept, new Set(ids), proj, W, H);
}

// Turn kept polygons into one SVG path per quiz place plus one gray "context" path for everything else.
function finishGeometry(kept, quizIds, proj, W, H) {
  const pathGen = d3.geoPath(proj).digits(1);
  const shapes = {}, context = [];
  for (const k of kept) {
    const d = pathGen(k.geom);
    if (!d) continue;
    if (!quizIds.has(k.id)) { context.push(d); continue; }
    const bb = pathGen.bounds(k.geom), cen = pathGen.centroid(k.geom);
    const s = { d, cx: +cen[0].toFixed(1), cy: +cen[1].toFixed(1), w: +(bb[1][0] - bb[0][0]).toFixed(1), h: +(bb[1][1] - bb[0][1]).toFixed(1) };
    // Duplicate ids (Australia also has the tiny Ashmore and Cartier Islands): keep the largest.
    if (!shapes[k.id] || s.w * s.h > shapes[k.id].w * shapes[k.id].h) {
      // Real-world centre, used by the "place it" mode to say how far off a wrong tap was.
      const g = d3.geoCentroid(k.geom);
      s.lon = +g[0].toFixed(2); s.lat = +g[1].toFixed(2);
      shapes[k.id] = s;
    }
  }
  return { W, H, shapes, context: context.join('') };
}

// ---------- step 3+4: data + shapes -> page ----------
const MODES = {
  // What the player has to come up with in each mode, and which other answers count.
  names: { answer: e => e.name, aliases: e => e.aliases },        // type the country/state name
  capitals: { answer: e => e.capital, aliases: e => e.capitalAliases }, // type the capital
  place: { answer: e => e.name, aliases: () => [] },              // the page names a place; tap it on the map
};

function pageMeta(key, mode) {
  const R = REGIONS[key], isUS = key === 'us';
  const thing = isUS ? 'state' : 'country';
  const zoom = `Drag to pan; pinch, double-tap or use + / − to ${R.tapHint}.`;
  if (mode === 'names') return {
    file: isUS ? 'us-states.html' : `${key}.html`,
    title: isUS ? 'US States Map Quiz' : `${R.title} Map Quiz`,
    heading: isUS ? 'United States — States' : `${R.title} — Countries`,
    placeholder: `Type a ${thing}…`, noun: isUS ? 'states' : 'countries',
    hint: `${isUS ? 'States' : 'Countries'} light up as you type them. ${zoom} Full names are required${isUS ? '' : ' (St. is fine for Saint)'}. ${R.note || ''}`.trim(),
  };
  if (mode === 'capitals') return {
    file: isUS ? 'us-capitals.html' : `${key}-capitals.html`,
    title: isUS ? 'US State Capitals Map Quiz' : `${R.title} Capitals Map Quiz`,
    heading: isUS ? 'United States — State Capitals' : `${R.title} — Capitals`,
    placeholder: 'Type a capital…', noun: 'capitals',
    hint: `Type a capital city and its ${thing} lights up. ${zoom} Full names are required (St. is fine for Saint). ${isUS ? '' : 'Where a country has more than one capital, any of them counts. '}${R.note || ''}`.trim(),
  };
  if (mode === 'place') return {
    file: isUS ? 'us-place.html' : `${key}-place.html`,
    title: isUS ? 'Place the US States' : `Place the Countries: ${R.title}`,
    heading: isUS ? 'United States \u2014 Place It' : `${R.title} \u2014 Place It`,
    placeholder: '', noun: isUS ? 'states' : 'countries',
    hint: `Tap the ${thing} named at the top. A wrong tap tells you how far off you were and which way to go, plus warmer or colder than your last tap. After 3 wrong taps the answer is shown in red. Drag to pan; pinch or use + / \u2212 to zoom (double-tap zoom is off here, because every tap is a guess). ${R.note || ''}`.trim(),
  };
  throw new Error('unknown mode ' + mode);
}

function buildPage(key, geo, entries, mode) {
  const R = REGIONS[key], M = MODES[mode], meta = pageMeta(key, mode);
  const missing = entries.filter(e => !geo.shapes[e.id]).map(e => e.name);
  if (missing.length) throw new Error(`${key}: no map shape for ${missing.join(', ')}`);

  const quiz = entries.map(e => ({ id: e.id, name: M.answer(e), aliases: M.aliases(e), place: mode === 'names' ? '' : e.name, ...(key === 'world' ? { reg: e.region } : {}), ...geo.shapes[e.id] }));

  // Two places must never share an answer, or typing it would be ambiguous.
  const seen = {};
  for (const q of quiz) for (const k of new Set([q.name, ...q.aliases].map(norm))) {
    if (seen[k]) throw new Error(`${meta.file}: "${k}" is an answer for both ${seen[k]} and ${q.place || q.name}`);
    seen[k] = q.place || q.name;
  }

  const data = {
    W: geo.W, H: geo.H, mode, title: R.title, heading: meta.heading, placeholder: meta.placeholder, noun: meta.noun, hint: meta.hint,
    tinyArea: R.tinyArea || 0, noLabel: R.noLabel || [], tinyDim: R.tinyDim || 22, maxZoom: R.maxZoom || 14,
    dynLabels: !!R.dynLabels, conts: key === 'world', atolls: R.atolls || [], context: geo.context, quiz,
  };
  const html = withTheme(TEMPLATE)
    .replace('__TITLE__', () => meta.title)
    .replace('__NORM__', () => norm.toString())
    .replace('__DATA__', () => JSON.stringify(data));
  fs.writeFileSync(path.join(OUT, meta.file), html);
  console.log(`${meta.file.padEnd(24)} ${String(quiz.length).padStart(3)} places  ${String(Math.round(html.length / 1024)).padStart(5)} KB`);
  return { key, mode, file: meta.file, count: quiz.length, title: meta.title };
}

function buildMap(key) {
  const R = REGIONS[key], entries = entriesFor(key), ids = entries.map(e => e.id);
  if (new Set(ids).size !== ids.length) throw new Error(`${key}: duplicate ids`);
  const geo = key === 'us' ? usGeometry(R, ids) : countryGeometry(R, ids);
  return Object.keys(MODES).map(mode => buildPage(key, geo, entries, mode));
}

// ---------- home page ----------
function buildIndex(pages) {
  const noun = p => p.mode === 'capitals' ? 'capitals' : p.key === 'us' ? 'states' : 'countries';
  const link = p => `<a class="rb${p.key === 'world' ? ' wide' : ''}" href="${p.file}" data-slug="${p.file.replace(/\.html$/, '')}" data-total="${p.count}">` +
    `<span class="rl">${p.label}</span><span class="rs">${p.count} ${noun(p)}</span></a>`;
  const label = p => p.key === 'us' ? ({ names: 'States', capitals: 'State capitals', place: 'US states' })[p.mode] : REGIONS[p.key].title;
  const order = ['world', ...COUNTRY_REGIONS];
  const group = (mode, keys) => keys.map(k => pages.find(p => p.key === k && p.mode === mode)).filter(Boolean).map(p => link({ ...p, label: label(p) })).join('\n      ');
  const html = withTheme(fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8'))
    .replace('__COUNTRIES__', () => group('names', order))
    .replace('__CAPITALS__', () => group('capitals', order))
    .replace('__US__', () => group('names', ['us']) + '\n      ' + group('capitals', ['us']))
    .replace('__PLACE__', () => group('place', [...order, 'us']));
  fs.writeFileSync(path.join(OUT, 'index.html'), html);
  console.log('index.html');
}

// ---------- run ----------
fs.mkdirSync(OUT, { recursive: true });
fs.copyFileSync(path.join(__dirname, 'styles', 'courter.css'), path.join(OUT, 'courter.css'));
fs.writeFileSync(path.join(OUT, '.nojekyll'), ''); // tells GitHub Pages to serve files as-is
const only = process.argv[2];
const keys = only ? [only] : ['world', ...COUNTRY_REGIONS, 'us'];
for (const k of keys) if (!REGIONS[k]) { console.error(`Unknown map "${k}". Use one of: ${Object.keys(REGIONS).join(', ')}`); process.exit(1); }
const pages = keys.flatMap(buildMap);
if (!only) buildIndex(pages);
