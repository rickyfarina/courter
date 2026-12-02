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
const crypto = require('crypto');
const path = require('path');
const topojson = require('topojson-client');
const d3 = require('d3-geo');
const REGIONS = require('./regions');
const COUNTRIES = require('./data/countries');
const LOOKALIKES = require('./data/lookalikes');   // groups of look-alike flags (country names), for the flagtwins page
const STATES = require('./data/us-states');
const { norm } = require('./match');
const ICONS = require('./icons');
const BORDERS = require('./data/borders');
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
  const geo = finishGeometry(kept, quizIds, proj, W, H);
  if (R.contBoxes) {   // hand-tuned continent boxes (lon/lat) -> map units; sample the edges, Equal Earth meridians/parallels curve
    geo.contBoxes = {};
    for (const [reg, [[a, b], [c, d]]] of Object.entries(R.contBoxes)) {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (let i = 0; i <= 20; i++) for (const [lo, la] of [[a + (c - a) * i / 20, b], [a + (c - a) * i / 20, d], [a, b + (d - b) * i / 20], [c, b + (d - b) * i / 20]]) {
        const [x, y] = proj([lo, la]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      geo.contBoxes[reg] = [x0, y0, x1, y1].map(v => Math.round(v * 10) / 10);
    }
  }
  return geo;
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
  const shapes = {}, context = [], geoms = {};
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
      geoms[k.id] = k.geom;   // the real-world polygons behind the drawn shape (used for border distances)
    }
  }
  return { W, H, shapes, geoms, context: context.join('') };
}


// ---------- border-to-border distances (hot and cold mode) ----------
// distance(a, b) = shortest great-circle distance between any border point of a and any border point of b,
// in km. Each country is its drawn polygons' vertices as unit vectors on the sphere, thinned to an even
// spacing. A coarse set (<= 300 points) gives every pair a first answer; pairs that could be nearer than
// REFINE_KM are measured again with the dense set. Pairs <= TOUCH_KM apart count as 0 ("borders it").
const EARTH_KM = 6371, TOUCH_KM = 25, REFINE_KM = 6500, COARSE_MAX = 300, FINE_MAX = 1600;
function ringVectors(geom) {       // [[ [x,y,z]... ] per ring]
  const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
  return polys.flatMap(p => p.map(ring => ring.map(([lo, la]) => {
    const l = lo * Math.PI / 180, f = la * Math.PI / 180, c = Math.cos(f);
    return [c * Math.cos(l), c * Math.sin(l), Math.sin(f)];
  })));
}
function thinRings(rings, minKm) {
  const cosMin = Math.cos(minKm / EARTH_KM), out = [];
  for (const ring of rings) {
    let last = null;
    for (const v of ring) if (!last || last[0] * v[0] + last[1] * v[1] + last[2] * v[2] < cosMin) { out.push(v); last = v; }
  }
  return out;
}
const flat3 = pts => { const a = new Float64Array(pts.length * 3); pts.forEach((v, i) => a.set(v, i * 3)); return a; };
function maxDot(A, B) {
  let best = -2;
  for (let i = 0; i < A.length; i += 3) {
    const x = A[i], y = A[i + 1], z = A[i + 2];
    for (let j = 0; j < B.length; j += 3) { const d = x * B[j] + y * B[j + 1] + z * B[j + 2]; if (d > best) best = d; }
  }
  return best;
}
const dotToKm = d => Math.acos(Math.max(-1, Math.min(1, d))) * EARTH_KM;
function borderDistances(geoms, ids) {
  const C = ids.map(id => {
    const rings = ringVectors(geoms[id]);
    let fine = [], sp = 6;
    do { fine = thinRings(rings, sp); sp *= 1.4; } while (fine.length > FINE_MAX);
    const step = Math.max(1, Math.ceil(fine.length / COARSE_MAX));
    const coarse = fine.filter((_, i) => i % step === 0);
    const F = flat3(fine), K = flat3(coarse);
    // slack: how far any dense point is from its nearest coarse point (the coarse distance can be too long by this much)
    let slack = 0;
    for (let i = 0; i < F.length; i += 3) slack = Math.max(slack, dotToKm(maxDot(F.subarray(i, i + 3), K)));
    // centroid + radius for a cheap lower bound
    let cx = 0, cy = 0, cz = 0; for (const v of coarse) { cx += v[0]; cy += v[1]; cz += v[2]; }
    const n = Math.hypot(cx, cy, cz) || 1; cx /= n; cy /= n; cz /= n;
    let r = 0; for (const v of coarse) r = Math.max(r, dotToKm(v[0] * cx + v[1] * cy + v[2] * cz));
    return { F, K, slack, c: [cx, cy, cz], r };
  });
  const n = ids.length, out = new Array(n * (n - 1) / 2);
  let k = 0, refined = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const a = C[i], b = C[j];
    let d = dotToKm(maxDot(a.K, b.K));
    const lower = Math.max(0, dotToKm(a.c[0] * b.c[0] + a.c[1] * b.c[1] + a.c[2] * b.c[2]) - a.r - b.r, d - a.slack - b.slack);
    if (lower < REFINE_KM && (a.F.length > a.K.length || b.F.length > b.K.length)) { d = Math.min(d, dotToKm(maxDot(a.F, b.F))); refined++; }
    out[k++] = d <= TOUCH_KM ? 0 : Math.round(d / 10) * 10;
  }
  return { tri: out, refined };
}

// ---------- step 3+4: data + shapes -> page ----------
const MODES = {
  // What the player has to come up with in each mode, and which other answers count.
  names: { answer: e => e.name, aliases: e => e.aliases },        // type the country/state name
  capitals: { answer: e => e.capital, aliases: e => e.capitalAliases }, // type the capital
  place: { answer: e => e.name, aliases: () => [] },              // the page names a place; tap it on the map
  hotcold: { answer: e => e.name, aliases: e => e.aliases },      // world only: guess countries by name, each is coloured by distance to a hidden one
  daily: { answer: e => e.name, aliases: e => e.aliases },        // world only: hot and cold with one seeded mystery country per day (docs/daily.html)
  flagplace: { answer: e => e.name, aliases: () => [] },          // world regions only: the page shows a flag; tap its country on the map (place-it with a flag prompt)
  flags: { answer: e => e.name, aliases: e => e.aliases },        // countries only: the page shows a flag, you type its country
  flagpick: { answer: e => e.name, aliases: () => [] },           // countries only: the page names a country (highlighted on the map), you pick its flag from 4
  flagtwins: { answer: e => e.name, aliases: () => [] },          // world only: pick-the-flag with look-alike flags as the choices; a round is 20 countries from src/data/lookalikes.js
  currency: { answer: e => e.name, aliases: e => e.aliases },     // countries only: the page shows a currency unit as text, you type the country that uses it
  currpick: { answer: e => e.name, aliases: () => [] },           // countries only: the page names a country (highlighted on the map), you pick its currency from 4
  learn: { answer: e => e.name, aliases: e => e.aliases },        // one place is outlined on the map; you type its name
  borders: { answer: e => e.name, aliases: e => e.aliases },      // world only: a country is outlined; you type all its land neighbours (src/data/borders.js)
  sizearea: { answer: e => e.name, aliases: () => [] },           // world only: 15 pairs of countries; pick the one with the bigger area
  sizepop: { answer: e => e.name, aliases: () => [] },            // world only: 15 pairs of countries; pick the one with more people
};
const SIZE_MODES = ['sizearea', 'sizepop'];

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
  if (mode === 'flagplace') return {
    file: `${key}-flagplace.html`,
    title: `Flag on the Map: ${R.title}`,
    heading: `${R.title} \u2014 Flag on the Map`,
    placeholder: '', noun: 'flags',
    hint: `A flag is shown at the top. Tap its country on the map. A wrong tap tells you how far off you were and which way to go, plus warmer or colder than your last tap. After 3 wrong taps the answer is shown in red. Drag to pan; pinch or use + / \u2212 to zoom (double-tap zoom is off here, because every tap is a guess). ${R.note || ''}`.trim(),
  };
  if (mode === 'flags') return {
    file: `${key}-flags.html`,
    title: `Flags of ${key === 'world' ? 'the World' : R.title}`,
    heading: `${R.title} \u2014 Flags`,
    placeholder: 'Type the country\u2026', noun: 'flags',
    hint: `A flag is shown at the top. Type the name of its country and the country lights up on the map. No need to press Enter. Skip shows the answer in red and moves on, and counts as missed; Give up ends the quiz. Only the country shown counts. ${zoom} Full names are required (St. is fine for Saint). ${R.note || ''}`.trim(),
  };
  if (mode === 'flagpick') return {
    file: `${key}-flagpick.html`,
    title: `Pick the Flag: ${R.title}`,
    heading: `${R.title} \u2014 Pick the Flag`,
    placeholder: '', noun: 'flags',
    hint: `A country is named at the top and outlined on the map. Tap its flag from the four choices (or press 1 to 4). A wrong pick shows which country that flag belongs to and counts as missed; Skip shows the right flag and counts as missed; Give up ends the quiz. ${zoom} ${R.note || ''}`.trim(),
  };
  if (mode === 'flagtwins') return {
    file: `${key}-flagtwins.html`,
    title: 'Look-alike Flags',
    heading: `${R.title} \u2014 Look-alike Flags`,
    placeholder: '', noun: 'flags',
    hint: `A country is named at the top and outlined on the map. Tap its flag, but the choices are flags that look alike (the blue-yellow-red stripes of Chad and Romania, say), so look closely. Each round is 20 countries, and a country never comes up twice. A group can have 2, 3 or 4 flags, so you may see fewer than four choices. Use the number keys 1 to 4 if you like. A wrong pick shows which country that flag belongs to and counts as missed; Skip shows the right flag and counts as missed; Give up ends the quiz. ${zoom} ${R.note || ''}`.trim(),
  };
  if (mode === 'currency') return {
    file: `${key}-currency.html`,
    title: `Currencies: ${R.title}`,
    heading: `${R.title} \u2014 Currencies`,
    placeholder: 'Type the country\u2026', noun: 'currencies',
    hint: `A currency is shown at the top. Type the name of the country that uses it and the country lights up on the map. No need to press Enter. Currencies shared by several countries on this map, like the euro or the US dollar, are left out. When two currencies share a name (like the dollar), the currency code is shown under it. Skip shows the answer in red and moves on, and counts as missed; Give up ends the quiz. Only the currency shown counts. ${zoom} Full names are required (St. is fine for Saint). ${R.note || ''}`.trim(),
  };
  if (mode === 'currpick') return {
    file: `${key}-currpick.html`,
    title: `Pick the Currency: ${R.title}`,
    heading: `${R.title} \u2014 Pick the Currency`,
    placeholder: '', noun: 'currencies',
    hint: `A country is named at the top and outlined on the map. Tap its currency from the four choices (or press 1 to 4); each shows the unit name and its symbol. A wrong pick shows the right currency and counts as missed; Skip shows the right one and counts as missed; Give up ends the quiz. ${zoom} ${R.note || ''}`.trim(),
  };
  if (mode === 'learn') return {
    file: isUS ? 'us-learn.html' : `${key}-learn.html`,
    title: isUS ? 'Learn the US States' : `Learn the Countries: ${R.title}`,
    heading: isUS ? 'United States \u2014 Learn' : `${R.title} \u2014 Learn`,
    placeholder: `Type the ${thing}\u2026`, noun: isUS ? 'states' : 'countries',
    hint: `One ${thing} is outlined on the map, and the map moves to show it. Type its name; no need to press Enter. Skip shows the answer in red and moves on, and counts as missed; Give up ends the quiz. Only the ${thing} outlined counts. ${zoom} Full names are required${isUS ? '' : ' (St. is fine for Saint)'}. ${R.note || ''}`.trim(),
  };
  if (mode === 'borders') return {
    file: 'world-borders.html',
    title: 'Borders: Name the Neighbours',
    heading: 'World \u2014 Borders',
    placeholder: 'Type a neighbour\u2026', noun: 'countries',
    hint: `A country is outlined on the map, and the map moves to show it and its neighbours. Type the names of the countries it shares a land border with; no need to press Enter. Only its neighbours count. When you have them all, the next country comes up. A round is 10 countries. Skip shows the missing neighbours in red and moves on; Give up ends the round. Borders of the main territory only: overseas territories don't count (French Guiana does not make Brazil a neighbour of France). ${zoom} Full names are required (St. is fine for Saint).`,
  };
  if (mode === 'sizearea' || mode === 'sizepop') {
    const area = mode === 'sizearea';
    return {
      file: area ? 'world-size-area.html' : 'world-size-pop.html',
      title: area ? 'Size Compare: Area' : 'Size Compare: Population',
      heading: area ? 'World \u2014 Bigger by Area' : 'World \u2014 More People',
      placeholder: '', noun: 'pairs',
      hint: `Two countries are outlined on the map, each in its own colour that matches the marker on its button. Tap the one with ${area ? 'the bigger total area (land and inland water)' : 'more people (UN estimate for 2024)'}, or press 1 or 2. Then both values are shown and the next pair comes up. A round is 15 pairs, picked at random: the bigger one is never more than 8 times the smaller one, never less than 1.15 times, and no country appears twice. About half the pairs are from the same continent. Skip shows the answer and counts as wrong; Give up ends the round. ${zoom} ${R.note || ''}`.trim(),
    };
  }
  if (mode === 'hotcold') return {
    file: 'world-hotcold.html',
    title: 'Hot and Cold Country Game',
    heading: 'World \u2014 Hot and Cold',
    placeholder: 'Guess a country\u2026', noun: 'countries',
    hint: `A mystery country is hiding on the map. Type a country's full name to guess it. Each guess is coloured by how far it is from the mystery country, measured between the nearest borders: deep red means it shares a border, then orange, then yellow, then blue, and icy blue means the other side of the world. The list shows your guesses, closest first, and tapping a row shows that country on the map. An arrow beside each guess points towards the mystery country on the map. Find the mystery country in as few guesses as you can. Give up shows the answer. ${zoom} Full names are required (St. is fine for Saint).`,
  };
  if (mode === 'daily') return {
    file: 'daily.html',
    title: 'Daily Country Challenge',
    heading: 'Daily Challenge',
    placeholder: 'Guess a country\u2026', noun: 'countries',
    hint: `One mystery country a day, the same for everyone. Type a country's full name to guess it. Each guess is coloured by how far it is from the mystery country, measured between the nearest borders: deep red means it shares a border, then orange, then yellow, then blue, and icy blue means the other side of the world. The list shows your guesses, closest first, and an arrow beside each points towards the mystery country on the map. Once you find it or give up, today's puzzle is locked until tomorrow. Solve it on consecutive days to build a streak; giving up or missing a day resets it. ${zoom} Full names are required (St. is fine for Saint).`,
  };
  throw new Error('unknown mode ' + mode);
}

function buildPage(key, geo, entries, mode, dist) {
  const R = REGIONS[key], M = MODES[mode], meta = pageMeta(key, mode);
  const missing = entries.filter(e => !geo.shapes[e.id]).map(e => e.name);
  if (missing.length) throw new Error(`${key}: no map shape for ${missing.join(', ')}`);

  // Currency quiz: a country is only asked if its ISO code is used by no other country on this page (one right answer). The map
  // still draws every country; the others carry ask: false and never count. When the unit name is shared with a different
  // currency (Dollar, Franc, Peso...) the prompt also shows the code (showCode), so it is a fair clue.
  const codeCount = {}, unitCodes = {};
  for (const e of entries) { codeCount[e.currencyCode] = (codeCount[e.currencyCode] || 0) + 1; (unitCodes[e.currencyUnit] ||= new Set()).add(e.currencyCode); }
  // Look-alike flags: every country in src/data/lookalikes.js must exist and sit in one group only (the page asks members only).
  const lookGroup = {};
  if (mode === 'flagtwins') {
    const known = new Set(entries.map(e => e.name));
    LOOKALIKES.forEach((g, gi) => {
      if (g.length < 2 || g.length > 4) throw new Error(`lookalikes group ${gi + 1} has ${g.length} countries (need 2 to 4)`);
      for (const n of g) {
        if (!known.has(n)) throw new Error(`lookalikes.js: "${n}" is not a country in countries.js`);
        if (lookGroup[n] !== undefined) throw new Error(`lookalikes.js: "${n}" is in two groups`);
        lookGroup[n] = gi;
      }
    });
    if (Object.keys(lookGroup).length < 20) throw new Error('lookalikes.js: fewer than 20 countries, a round needs 20');
  }
  const quiz = entries.map(e => ({ id: e.id, name: M.answer(e), aliases: M.aliases(e), place: ['names', 'hotcold', 'daily', 'flags', 'flagplace', 'flagpick', 'flagtwins', 'learn', 'currency', 'currpick', 'borders', ...SIZE_MODES].includes(mode) ? '' : e.name, ...(mode === 'flags' || mode === 'flagplace' || mode === 'flagpick' || mode === 'flagtwins' || SIZE_MODES.includes(mode) ? { flag: e.flag } : {}),
    ...(mode === 'sizearea' || mode === 'sizepop' ? { area: e.area, pop: e.pop } : {}),
    ...(mode === 'currency' || mode === 'currpick' ? { currency: e.currency, currencyUnit: e.currencyUnit } : {}), ...(mode === 'currpick' ? { currencySymbol: e.currencySymbol } : {}), ...(mode === 'currency' ? { ask: codeCount[e.currencyCode] === 1, currencyCode: e.currencyCode, showCode: unitCodes[e.currencyUnit].size > 1 } : {}), ...(mode === 'flagtwins' ? { ask: lookGroup[e.name] !== undefined, grp: lookGroup[e.name] } : {}), ...(mode === 'borders' ? { nb: BORDERS[e.id] } : {}), ...(key === 'world' ? { reg: e.region } : {}), ...geo.shapes[e.id] }));

  // Two places must never share an answer, or typing it would be ambiguous.
  const seen = {};
  for (const q of quiz) for (const k of new Set([q.name, ...q.aliases].map(norm))) {
    if (seen[k]) throw new Error(`${meta.file}: "${k}" is an answer for both ${seen[k]} and ${q.place || q.name}`);
    seen[k] = q.place || q.name;
  }

  const asked = quiz.filter(q => q.ask !== false).length;
  if (mode === 'currency' && asked < 5) { console.log(`${meta.file.padEnd(24)} skipped: only ${asked} currencies are asked on this map`); return null; }
  const data = {
    W: geo.W, H: geo.H, mode, title: R.title, heading: meta.heading, placeholder: meta.placeholder, noun: meta.noun, thing: key === 'us' ? 'state' : 'country', hint: meta.hint,
    tinyArea: R.tinyArea || 0, noLabel: R.noLabel || [], tinyDim: R.tinyDim || 22, maxZoom: R.maxZoom || 14,
    dynLabels: !!R.dynLabels, conts: key === 'world', contBoxes: key === 'world' ? geo.contBoxes : undefined, atolls: R.atolls || [], context: geo.context, quiz,
  };
  // Hot and cold: border distances in km (rounded to 10; 0 = borders it) for each pair i < j in quiz order,
  // row by row: index of (i, j) is i * n - i * (i + 1) / 2 + (j - i - 1).
  if (mode === 'hotcold' || mode === 'daily') data.dist = dist;
  if (mode === 'flagtwins') data.round = 20;
  const html = withTheme(TEMPLATE)
    .replace('__TITLE__', () => meta.title)
    .replace('__DESCRIPTION__', () => `${meta.title}: a free geography quiz from Courter. Plays on your phone, works offline, no sign-up.`)
    .replace('__NORM__', () => norm.toString())
    .replace('__DATA__', () => JSON.stringify(data));
  fs.writeFileSync(path.join(OUT, meta.file), html);
  console.log(`${meta.file.padEnd(24)} ${String(asked).padStart(3)} places  ${String(Math.round(html.length / 1024)).padStart(5)} KB`);
  return { key, mode, file: meta.file, count: mode === 'flagtwins' ? 20 : mode === 'borders' ? quiz.filter(q => q.nb.length >= 2).length : SIZE_MODES.includes(mode) ? 15 : asked, title: meta.title };
}

function buildMap(key) {
  const R = REGIONS[key], entries = entriesFor(key), ids = entries.map(e => e.id);
  if (new Set(ids).size !== ids.length) throw new Error(`${key}: duplicate ids`);
  const geo = key === 'us' ? usGeometry(R, ids) : countryGeometry(R, ids);
  let dist = null;
  return Object.keys(MODES).filter(m => ((m !== 'hotcold' && m !== 'daily' && m !== 'borders' && m !== 'flagtwins' && !SIZE_MODES.includes(m)) || key === 'world') && !(key === 'us' && ['flagtwins', 'flags', 'flagplace', 'flagpick', 'currency', 'currpick'].includes(m))).map(mode => {
    if ((mode === 'hotcold' || mode === 'daily') && !dist) {
      const t0 = Date.now(); dist = borderDistances(geo.geoms, ids);
      console.log(`border distances: ${ids.length} countries, ${dist.refined} refined pairs, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
      dist = dist.tri;
    }
    return buildPage(key, geo, entries, mode, dist);
  }).filter(Boolean);
}

// ---------- home page ----------
function buildIndex(pages) {
  const noun = p => p.mode === 'capitals' ? p.mode : p.mode === 'flags' || p.mode === 'flagpick' || p.mode === 'flagtwins' || p.mode === 'flagplace' ? 'flags' : p.mode === 'currency' || p.mode === 'currpick' ? (p.mode === 'currency' ? 'currencies' : 'countries') : p.key === 'us' ? 'states' : 'countries';
  const link = p => `<a class="rb${p.key === 'world' && !SIZE_MODES.includes(p.mode) ? ' wide' : ''}" href="${p.file}" data-slug="${p.file.replace(/\.html$/, '')}" data-total="${p.count}"${p.mode === 'hotcold' ? ' data-lower="1"' : ''}>` +
    `<span class="rl">${p.label}</span><span class="rs">${p.mode === 'borders' ? '10 countries a round' : p.mode === 'flagtwins' ? '20 flags a round' : SIZE_MODES.includes(p.mode) ? '15 pairs a round' : `${p.count} ${noun(p)}`}</span></a>`;
  const label = p => SIZE_MODES.includes(p.mode) ? (p.mode === 'sizearea' ? 'By area' : 'By population') : p.key === 'us' ? ({ names: 'States', capitals: 'State capitals', place: 'US states', learn: 'US states' })[p.mode] : REGIONS[p.key].title;
  const order = ['world', ...COUNTRY_REGIONS];
  const group = (mode, keys) => keys.map(k => pages.find(p => p.key === k && p.mode === mode)).filter(Boolean).map(p => link({ ...p, label: label(p) })).join('\n      ');
  const html = withTheme(fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8'))
    .replace('__COUNTRIES__', () => group('names', order))
    .replace('__CAPITALS__', () => group('capitals', order))
    .replace('__US__', () => group('names', ['us']) + '\n      ' + group('capitals', ['us']))
    .replace('__PLACE__', () => group('place', [...order, 'us']))
    .replace('__DAILY__', () => `<a class="rb daily-go" id="daily-go" href="daily.html">Play today's puzzle</a>`)
    .replace('__HOTCOLD__', () => group('hotcold', ['world']))
    .replace('__FLAGS__', () => group('flags', order))
    .replace('__FLAGPICK__', () => group('flagpick', order))
    .replace('__FLAGTWINS__', () => group('flagtwins', ['world']))
    .replace('__FLAGPLACE__', () => group('flagplace', order))
    .replace('__CURRENCY__', () => group('currency', order))
    .replace('__CURRPICK__', () => group('currpick', order))
    .replace('__BORDERS__', () => group('borders', ['world']))
    .replace('__SIZE__', () => group('sizearea', ['world']) + '\n      ' + group('sizepop', ['world']))
    .replace('__LEARN__', () => group('learn', [...order, 'us']));
  fs.writeFileSync(path.join(OUT, 'index.html'), html);
  console.log('index.html');
}

// ---------- flag images ----------
// Every country's iso2 must have a file in flag-icons (MIT, node_modules/flag-icons); exactly those files, plus the
// licence, are copied to docs/flags/<iso2>.svg so the site works offline without any other flag files.
function copyFlags() {
  const src = path.join(__dirname, '..', 'node_modules', 'flag-icons'), dir = path.join(src, 'flags', '4x3');
  if (!fs.existsSync(dir)) throw new Error('flag-icons is not installed (expected ' + dir + '); run "npm install"');
  const bad = COUNTRIES.filter(c => !c.iso2 || c.flag !== `flags/${c.iso2}.svg` || !fs.existsSync(path.join(dir, c.iso2 + '.svg')));
  if (bad.length) throw new Error('no flag file in flag-icons for: ' + bad.map(c => `${c.name} (${c.iso2})`).join(', '));
  const codes = COUNTRIES.map(c => c.iso2);
  if (new Set(codes).size !== codes.length) throw new Error('two countries share an iso2 code');
  const out = path.join(OUT, 'flags');
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  for (const c of codes) fs.copyFileSync(path.join(dir, c + '.svg'), path.join(out, c + '.svg'));
  fs.copyFileSync(path.join(src, 'LICENSE'), path.join(out, 'LICENSE'));
  console.log(`flags/: ${codes.length} flags + LICENSE`);
}

// ---------- app assets: font, icons, manifest, service worker ----------
// The Outfit font (OFL) is served from the site itself, so no page loads anything from another host.
function copyAppAssets() {
  const font = path.join(__dirname, '..', 'node_modules', '@fontsource-variable', 'outfit');
  const woff = path.join(font, 'files', 'outfit-latin-wght-normal.woff2');
  if (!fs.existsSync(woff)) throw new Error('@fontsource-variable/outfit is not installed (expected ' + woff + '); run "npm install"');
  fs.mkdirSync(path.join(OUT, 'fonts'), { recursive: true });
  fs.copyFileSync(woff, path.join(OUT, 'fonts', 'outfit-latin-wght.woff2'));
  fs.copyFileSync(path.join(font, 'LICENSE'), path.join(OUT, 'fonts', 'LICENSE'));

  // App icons (made by "npm run icons") are checked in under src/assets/; here they are only copied.
  const assets = path.join(__dirname, 'assets');
  fs.mkdirSync(path.join(OUT, 'icons'), { recursive: true });
  fs.copyFileSync(path.join(assets, 'logo.svg'), path.join(OUT, 'icons', 'favicon.svg'));
  for (const f of ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png']) fs.copyFileSync(path.join(assets, f), path.join(OUT, 'icons', f));

  // All paths are relative so the site works under a sub-path such as /courter/.
  const manifest = {
    name: 'Courter \u2014 geography quizzes', short_name: 'Courter',
    description: 'Mobile-first geography map quizzes: name countries, capitals, flags and more.',
    id: './', start_url: './', scope: './', display: 'standalone', orientation: 'portrait',
    background_color: '#0d1117', theme_color: '#0d1117',
    icons: [
      { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
  fs.writeFileSync(path.join(OUT, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2) + '\n');
}

// The service worker's cache name is a short hash of every other file in docs/ (names and contents, in a fixed order),
// so any change to the site gives a new cache and an unchanged rebuild gives the same one. Run last.
function buildServiceWorker() {
  const files = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p); else if (p !== path.join(OUT, 'sw.js')) files.push(p);
    }
  })(OUT);
  const hash = crypto.createHash('sha1');
  for (const f of files) hash.update(path.relative(OUT, f).split(path.sep).join('/') + '\0').update(fs.readFileSync(f));
  const swSource = fs.readFileSync(path.join(__dirname, 'sw.js'), 'utf8');
  hash.update(swSource); // a change to the worker itself also gives a new cache name
  const version = hash.digest('hex').slice(0, 10);
  fs.writeFileSync(path.join(OUT, 'sw.js'), swSource.replace(/__VERSION__/g, version));
  console.log(`sw.js: cache courter-${version} (${files.length} files)`);
}

// ---------- run ----------
fs.mkdirSync(OUT, { recursive: true });
copyFlags();
fs.copyFileSync(path.join(__dirname, 'styles', 'courter.css'), path.join(OUT, 'courter.css'));
copyAppAssets();
fs.writeFileSync(path.join(OUT, 'robots.txt'), 'User-agent: *\nAllow: /\n');
fs.writeFileSync(path.join(OUT, '.nojekyll'), ''); // tells GitHub Pages to serve files as-is
const only = process.argv[2];
const keys = only ? [only] : ['world', ...COUNTRY_REGIONS, 'us'];
for (const k of keys) if (!REGIONS[k]) { console.error(`Unknown map "${k}". Use one of: ${Object.keys(REGIONS).join(', ')}`); process.exit(1); }
const pages = keys.flatMap(buildMap);
if (!only) buildIndex(pages);
buildServiceWorker();
