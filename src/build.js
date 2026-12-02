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

const OUT = path.join(__dirname, '..', 'docs');
const TEMPLATE = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');
const COUNTRY_REGIONS = ['western', 'africa', 'europe', 'asia', 'oceania'];

function readJson(pkgPath) { return JSON.parse(fs.readFileSync(require.resolve(pkgPath))); }

// Which data entries go on each map.
function entriesFor(key) {
  if (key === 'us') return STATES;
  if (key === 'world') return COUNTRY_REGIONS.flatMap(r => COUNTRIES.filter(c => c.region === r));
  return COUNTRIES.filter(c => c.region === key);
}

// ---------- step 1+2: map shapes -> projected SVG paths ----------
// The projection for a country region, fitted to width W. Returns the map height too.
function regionProjection(R, W) {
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
  return { proj, H };
}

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

  const W = 800, { proj, H } = regionProjection(R, W);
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

// Where to put a place's name: the point inside its biggest piece of land that is farthest from
// any border (the "pole of inaccessibility"). The plain centre of a shape can fall outside it:
// the United States' centre lands in Canada because of Alaska, Chile's lands in Argentina.
// Works on the projected path string ("M x,y L x,y ... Z"), so clipped edges count as borders too.
function labelPoint(d) {
  const rings = d.split('M').filter(Boolean).map(r => r.replace(/Z/g, '').split('L').map(p => p.split(',').map(Number)));
  const area = r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); return Math.abs(a / 2); };
  const main = rings.reduce((a, b) => area(b) > area(a) ? b : a);
  const inside = (x, y) => { // even-odd over every ring, so holes (Lesotho inside South Africa) count as outside
    let c = false;
    for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i], [xj, yj] = r[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const edgeDist = (x, y) => {
    let m = Infinity;
    for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [ax, ay] = r[j], [bx, by] = r[i], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
      const t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0;
      m = Math.min(m, (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2);
    }
    return Math.sqrt(m);
  };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of main) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  // Coarse grid over the main piece, then zoom in around the best point a few times.
  let best = null, bestD = -1, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hw = (x1 - x0) / 2, hh = (y1 - y0) / 2;
  for (let round = 0; round < 5; round++) {
    const N = round ? 8 : 24;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
      const x = cx - hw + 2 * hw * i / N, y = cy - hh + 2 * hh * j / N;
      if (!inside(x, y)) continue;
      const dd = edgeDist(x, y);
      if (dd > bestD) { bestD = dd; best = [x, y]; }
    }
    if (!best) break;
    [cx, cy] = best; hw /= N / 2.5; hh /= N / 2.5;
  }
  return best && [+best[0].toFixed(1), +best[1].toFixed(1)];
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
      [s.lx, s.ly] = labelPoint(d) || [s.cx, s.cy];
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
  if (mode === 'names') return {
    file: isUS ? 'us-states.html' : `${key}.html`,
    title: isUS ? 'US States Map Quiz' : `${R.title} Map Quiz`,
    heading: isUS ? 'United States — States' : `${R.title} — Countries`,
    placeholder: `Type a ${thing}…`, noun: isUS ? 'states' : 'countries',
  };
  if (mode === 'capitals') return {
    file: isUS ? 'us-capitals.html' : `${key}-capitals.html`,
    title: isUS ? 'US State Capitals Map Quiz' : `${R.title} Capitals Map Quiz`,
    heading: isUS ? 'United States — State Capitals' : `${R.title} — Capitals`,
    placeholder: 'Type a capital…', noun: 'capitals',
  };
  if (mode === 'place') return {
    file: isUS ? 'us-place.html' : `${key}-place.html`,
    title: isUS ? 'Place the US States' : `Place the Countries: ${R.title}`,
    heading: isUS ? 'United States \u2014 Place It' : `${R.title} \u2014 Place It`,
    placeholder: '', noun: isUS ? 'states' : 'countries',
  };
  throw new Error('unknown mode ' + mode);
}

function buildPage(key, geo, entries, mode) {
  const R = REGIONS[key], M = MODES[mode], meta = pageMeta(key, mode);
  const missing = entries.filter(e => !geo.shapes[e.id]).map(e => e.name);
  if (missing.length) throw new Error(`${key}: no map shape for ${missing.join(', ')}`);

  const quiz = entries.map(e => ({ id: e.id, name: M.answer(e), aliases: M.aliases(e), place: mode === 'names' ? '' : e.name, ...geo.shapes[e.id] }));

  // Two places must never share an answer, or typing it would be ambiguous.
  const seen = {};
  for (const q of quiz) for (const k of new Set([q.name, ...q.aliases].map(norm))) {
    if (seen[k]) throw new Error(`${meta.file}: "${k}" is an answer for both ${seen[k]} and ${q.place || q.name}`);
    seen[k] = q.place || q.name;
  }

  const data = {
    W: geo.W, H: geo.H, mode, title: R.title, heading: meta.heading, placeholder: meta.placeholder, noun: meta.noun,
    tinyArea: R.tinyArea || 0, noLabel: R.noLabel || [], tinyDim: R.tinyDim || 22, maxZoom: R.maxZoom || 14,
    dynLabels: !!R.dynLabels, atolls: R.atolls || [], context: geo.context, quiz,
  };
  const html = TEMPLATE
    .replace('__TITLE__', () => meta.title)
    .replace('__BG_CSS__', () => BG.css).replace('__BG_HTML__', () => BG.html)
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

// ---------- decoration: panning world background + region thumbnails ----------
// Rounds a path to whole pixels and drops the points that then repeat, so small decorative maps stay small.
function compactPath(d) {
  let out = '', prev = '';
  for (const cmd of d.match(/[MLZ][^MLZ]*/g) || []) {
    if (cmd[0] === 'L' && cmd === prev) continue;
    out += cmd; prev = cmd;
  }
  return out;
}

// A world map strip (two copies side by side) that slowly slides sideways behind every page.
// It is plain inline SVG + CSS animation: no images to download, and it stops for people who
// ask their phone to reduce motion.
function background() {
  const land = readJson('world-atlas/land-110m.json');
  const proj = d3.geoEquirectangular().fitExtent([[0, 0], [1600, 800]], { type: 'Sphere' });
  const p = d3.geoPath(proj).digits(0);
  const landD = compactPath(p(topojson.feature(land, land.objects.land)));
  const grat = compactPath(p(d3.geoGraticule().step([20, 20])()));
  const html = `<div class="bg" aria-hidden="true"><svg class="bg-map" viewBox="0 0 3200 800" preserveAspectRatio="xMinYMid slice">
<defs><g id="bgw"><path class="bg-grat" d="${grat}"/><path class="bg-land" d="${landD}"/></g></defs>
<use href="#bgw"/><use href="#bgw" x="1600"/></svg></div>`;
  const css = `/* Panning world background (generated in build.js) */
  .bg { position: fixed; inset: 0; z-index: -1; overflow: hidden; pointer-events: none;
    background: radial-gradient(110% 70% at 50% 0%, #0c2a4d 0%, #071a33 45%, #020617 100%); }
  .bg::after { content: ""; position: absolute; inset: 0;
    background: radial-gradient(120% 80% at 50% 45%, transparent 30%, rgba(2,6,23,.35) 75%, rgba(2,6,23,.75) 100%); }
  .bg-map { position: absolute; top: 50%; left: 0; height: 115vh; width: auto; aspect-ratio: 4 / 1;
    transform: translate3d(0, -50%, 0); animation: bgpan 240s linear infinite; will-change: transform;
    animation-delay: -60s; /* start over the Atlantic / Europe / Africa instead of the empty Pacific */ }
  .bg-land { fill: #2563eb; fill-opacity: .32; stroke: #93c5fd; stroke-opacity: .35; stroke-width: 1.2; }
  .bg-grat { fill: none; stroke: #93c5fd; stroke-opacity: .1; stroke-width: 1; }
  @keyframes bgpan { to { transform: translate3d(-50%, -50%, 0); } }
  @media (prefers-reduced-motion: reduce) { .bg-map { animation: none; } }`;
  return { html, css };
}

// Coastlines for the spinning globe on the home page: each land outline as a flat list of
// [lon*2, lat*2, lon*2, lat*2, ...] whole numbers (half-degree detail is plenty for a background).
// The page draws them itself every frame, so the globe can turn smoothly without images.
function globeData() {
  const land = readJson('world-atlas/land-110m.json'), rings = [];
  for (const f of topojson.feature(land, land.objects.land).features) {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const p of polys) {
      const flat = [];
      for (const [x, y] of p[0]) {
        const a = Math.round(x * 2), b = Math.round(y * 2);
        if (flat.length && flat[flat.length - 2] === a && flat[flat.length - 1] === b) continue;
        flat.push(a, b);
      }
      if (flat.length >= 8) rings.push(flat);
    }
  }
  return JSON.stringify(rings);
}

// A small silhouette of each region for its card on the home page.
function thumbnail(key) {
  const W = 160;
  if (key === 'us') {
    const topo = readJson('us-atlas/states-10m.json'), nation = topojson.feature(topo, topo.objects.nation);
    const proj = d3.geoAlbersUsa().fitWidth(W, nation), H = Math.ceil(d3.geoPath(proj).bounds(nation)[1][1]);
    return { W, H, d: compactPath(d3.geoPath(proj).digits(0)(nation)) };
  }
  const R = REGIONS[key], { proj, H } = regionProjection(R, W);
  proj.clipExtent([[0, 0], [W, H]]);
  const ids = new Set(entriesFor(key).map(e => e.id));
  const topo = readJson('world-atlas/countries-110m.json');
  const feats = topojson.feature(topo, topo.objects.countries).features.filter(f => ids.has(String(f.id).padStart(3, '0')));
  return { W, H, d: compactPath(d3.geoPath(proj).digits(0)({ type: 'FeatureCollection', features: feats })) };
}

// ---------- home page ----------
function buildIndex(pages) {
  const order = ['world', ...COUNTRY_REGIONS, 'us'];
  const MODE_LABEL = { names: k => k === 'us' ? 'States' : 'Countries', capitals: () => 'Capitals', place: () => 'Place it' };
  const cards = order.map(k => {
    const mine = pages.filter(p => p.key === k);
    if (!mine.length) return '';
    const t = thumbnail(k), count = mine[0].count, R = REGIONS[k];
    const modes = ['names', 'capitals', 'place'].map(m => mine.find(p => p.mode === m)).filter(Boolean)
      .map(p => `<a class="mode mode-${p.mode}" href="${p.file}" data-eyebrow="${R.title}" data-title="${p.mode === 'place' ? 'Place it' : MODE_LABEL[p.mode](k)}">${MODE_LABEL[p.mode](k)}</a>`).join('');
    return `<section class="card${k === 'world' ? ' feature' : ''}">
      <svg class="thumb" viewBox="0 0 ${t.W} ${t.H}" aria-hidden="true"><path d="${t.d}"/></svg>
      <div class="meta"><h2>${R.title}</h2><span>${count} ${k === 'us' ? 'states' : 'countries'}</span></div>
      <nav class="modes">${modes}</nav>
    </section>`;
  }).join('\n    ');
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8')
    .replace('__GLOBE__', () => globeData()).replace('__CARDS__', () => cards);
  fs.writeFileSync(path.join(OUT, 'index.html'), html);
  console.log('index.html');
}

// ---------- run ----------
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, '.nojekyll'), ''); // tells GitHub Pages to serve files as-is
const only = process.argv[2];
const keys = only ? [only] : ['world', ...COUNTRY_REGIONS, 'us'];
for (const k of keys) if (!REGIONS[k]) { console.error(`Unknown map "${k}". Use one of: ${Object.keys(REGIONS).join(', ')}`); process.exit(1); }
const BG = background();
const pages = keys.flatMap(buildMap);
if (!only) buildIndex(pages);
