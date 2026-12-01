// Builds a self-contained map quiz page from world-atlas data.
const fs = require('fs');
const topojson = require('topojson-client');
const d3 = require('d3-geo');

const region = process.argv[2] || 'western';
const REGIONS = {
  western: {
    title: 'Western Hemisphere',
    hint: 'Countries light up as you type them. Drag to pan; pinch, double-tap or use + / \u2212 to zoom in on the Caribbean. Full names are required (St. is fine for Saint). Dotted rings mark small island countries.',
    tinyArea: 0,
    extent: [[-170, -56], [-28, 73]],
    lonRange: [-175, -25], latRange: [-60, 85],
    countries: [
      ['032','Argentina'],['028','Antigua and Barbuda'],
      ['044','Bahamas'],['052','Barbados'],['084','Belize'],['068','Bolivia'],['076','Brazil'],
      ['124','Canada'],['152','Chile'],['170','Colombia'],['188','Costa Rica'],['192','Cuba'],
      ['212','Dominica'],['214','Dominican Republic'],['218','Ecuador'],
      ['222','El Salvador'],['308','Grenada'],['320','Guatemala'],['328','Guyana'],['332','Haiti'],
      ['340','Honduras'],['388','Jamaica'],['484','Mexico'],['558','Nicaragua'],['591','Panama'],
      ['600','Paraguay'],['604','Peru'],['659','Saint Kitts and Nevis'],
      ['662','Saint Lucia'],
      ['670','Saint Vincent and the Grenadines'],
      ['740','Suriname'],['780','Trinidad and Tobago'],
      ['840','United States',['usa','us','u.s.','u.s.a.','united states of america','america']],
      ['858','Uruguay'],['862','Venezuela']
    ]
  },
  africa: {
    title: 'Africa',
    hint: 'Countries light up as you type them. Drag to pan; pinch, double-tap or use + / \u2212 to zoom in on small countries. Full names are required (St. is fine for Saint). Western Sahara is not a UN member and is left gray.',
    tinyArea: 600,
    extent: [[-26, -36], [60, 38]],
    lonRange: [-30, 65], latRange: [-40, 40],
    countries: [
      ['012','Algeria'],['024','Angola'],['204','Benin'],['072','Botswana'],['854','Burkina Faso'],['108','Burundi'],
      ['132','Cape Verde',['cabo verde']],['120','Cameroon'],['140','Central African Republic'],['148','Chad'],
      ['174','Comoros'],['180','Democratic Republic of the Congo',['drc','congo kinshasa','dr congo']],
      ['178','Republic of the Congo',['congo brazzaville']],['384',"Cote d'Ivoire",['ivory coast']],
      ['262','Djibouti'],['818','Egypt'],['226','Equatorial Guinea'],['232','Eritrea'],['748','Eswatini',['swaziland']],
      ['231','Ethiopia'],['266','Gabon'],['270','Gambia'],['288','Ghana'],['324','Guinea'],['624','Guinea-Bissau'],
      ['404','Kenya'],['426','Lesotho'],['430','Liberia'],['434','Libya'],['450','Madagascar'],['454','Malawi'],
      ['466','Mali'],['478','Mauritania'],['480','Mauritius'],['504','Morocco'],['508','Mozambique'],['516','Namibia'],
      ['562','Niger'],['566','Nigeria'],['646','Rwanda'],['678','Sao Tome and Principe'],['686','Senegal'],
      ['690','Seychelles'],['694','Sierra Leone'],['706','Somalia'],['710','South Africa'],['728','South Sudan'],
      ['729','Sudan'],['834','Tanzania'],['768','Togo'],['788','Tunisia'],['800','Uganda'],['894','Zambia'],['716','Zimbabwe']
    ]
  },
  europe: {
    title: 'Europe',
    hint: 'Countries light up as you type them. Drag to pan; pinch, double-tap or use + / \u2212 to zoom in on the small states. Full names are required (St. is fine for Saint). Dotted rings mark tiny countries.',
    tinyArea: 900, proj: 'conic', noLabel: ['620'], keepFull: ['643'],
    extent: [[-25, 34], [50, 72]], lonRange: [-30, 70], latRange: [30, 76],
    countries: [
      ['008','Albania'],['020','Andorra'],['040','Austria'],['112','Belarus'],['056','Belgium'],
      ['070','Bosnia and Herzegovina'],['100','Bulgaria'],['191','Croatia'],['203','Czechia',['czech republic']],
      ['208','Denmark'],['233','Estonia'],['246','Finland'],['250','France'],['276','Germany'],['300','Greece'],
      ['348','Hungary'],['352','Iceland'],['372','Ireland'],['380','Italy'],['XKX','Kosovo'],['428','Latvia'],
      ['438','Liechtenstein'],['440','Lithuania'],['442','Luxembourg'],['470','Malta'],['498','Moldova'],
      ['492','Monaco'],['499','Montenegro'],['528','Netherlands'],['807','North Macedonia'],['578','Norway'],
      ['616','Poland'],['620','Portugal'],['642','Romania'],['643','Russia'],['674','San Marino'],['688','Serbia'],
      ['703','Slovakia'],['705','Slovenia'],['724','Spain'],['752','Sweden'],['756','Switzerland'],['804','Ukraine'],
      ['826','United Kingdom',['uk','great britain','united kingdom of great britain and northern ireland']],
      ['336','Vatican City',['holy see']]
    ]
  },
  asia: {
    title: 'Asia',
    hint: 'Countries light up as you type them. Drag to pan; pinch, double-tap or use + / \u2212 to zoom in on small countries. Full names are required. Includes Palestine and Taiwan; Russia is counted as European. Dotted rings mark tiny countries.',
    tinyArea: 600, noLabel: ['458'], keepFull: ['643'],
    extent: [[25, -12], [154, 56]], lonRange: [10, 180], latRange: [-20, 62],
    countries: [
      ['004','Afghanistan'],['051','Armenia'],['031','Azerbaijan'],['048','Bahrain'],['050','Bangladesh'],['064','Bhutan'],
      ['096','Brunei'],['116','Cambodia'],['156','China'],['196','Cyprus'],['268','Georgia'],['356','India'],['360','Indonesia'],
      ['364','Iran'],['368','Iraq'],['376','Israel'],['392','Japan'],['400','Jordan'],['398','Kazakhstan'],['414','Kuwait'],
      ['417','Kyrgyzstan'],['418','Laos'],['422','Lebanon'],['458','Malaysia'],['462','Maldives'],['496','Mongolia'],
      ['104','Myanmar',['burma']],['524','Nepal'],['408','North Korea'],['512','Oman'],['586','Pakistan'],['275','Palestine'],
      ['608','Philippines'],['634','Qatar'],['682','Saudi Arabia'],['702','Singapore'],['410','South Korea'],['144','Sri Lanka'],
      ['760','Syria'],['158','Taiwan'],['762','Tajikistan'],['764','Thailand'],['626','Timor-Leste',['east timor']],
      ['792','Turkey',['turkiye']],['795','Turkmenistan'],['784','United Arab Emirates',['uae']],['860','Uzbekistan'],
      ['704','Vietnam'],['887','Yemen']
    ]
  },
  oceania: {
    title: 'Oceania',
    hint: 'Countries light up as you type them. Drag to pan; pinch, double-tap or use + / \u2212 to zoom in on the island nations. Full names are required. Dotted rings mark tiny countries, so zoom in to find the atolls.',
    tinyArea: 600, noLabel: ['090'], atolls: ['296','584','583','798','520','585'], res: '10m', wrap: true, rotate: -165,
    extent: [[110, -48], [-145, 22]], lonRange: [110, -145], latRange: [-52, 26],
    countries: [
      ['036','Australia'],['242','Fiji'],['296','Kiribati'],['584','Marshall Islands'],['583','Micronesia',['federated states of micronesia']],
      ['520','Nauru'],['554','New Zealand'],['585','Palau'],['598','Papua New Guinea'],['882','Samoa'],
      ['090','Solomon Islands'],['776','Tonga'],['798','Tuvalu'],['548','Vanuatu']
    ]
  },
};
REGIONS.world = {
  title: 'World',
  hint: 'Every country on Earth: 197 in all, including Vatican City, Kosovo, Palestine and Taiwan. Countries light up as you type them. Pinch, double-tap or use + / \u2212 to zoom in; names appear on found countries once they are big enough to read. Full names are required. Dotted rings mark the tiniest countries.',
  tinyArea: 0, tinyDim: 10, maxZoom: 45, dynLabels: true, proj: 'equalearth',
  extraFrom10m: ['798'],
  extent: [[-180, -58], [180, 84]], lonRange: [-180, 180], latRange: [-60, 90],
  onlyBox: { '250': [[-10, 40], [12, 52]], '528': [[3, 50], [8, 54]], '578': [[-10, 57], [35, 82]] },
  countries: [].concat(REGIONS.western.countries, REGIONS.africa.countries, REGIONS.europe.countries, REGIONS.asia.countries, REGIONS.oceania.countries)
};
const R = REGIONS[region];
if (new Set(R.countries.map(c => c[0])).size !== R.countries.length) { console.error('DUPLICATE IDS'); process.exit(1); }
const topo = JSON.parse(fs.readFileSync('node_modules/world-atlas/countries-' + (R.res || '50m') + '.json'));
const fc = topojson.feature(topo, topo.objects.countries);
const quizIds = new Set(R.countries.map(c => c[0]));
if (R.extraFrom10m) {
  const t10 = JSON.parse(fs.readFileSync('node_modules/world-atlas/countries-10m.json'));
  const f10 = topojson.feature(t10, t10.objects.countries).features;
  for (const f of f10) if (R.extraFrom10m.includes(String(f.id).padStart(3, '0'))) fc.features.push(f);
}

// Split every feature into polygons and keep only those inside the region box.
const kept = []; // {id, name, geom}
for (const f of fc.features) {
  const g = f.geometry; if (!g) continue;
  const fid = f.properties.name === 'Kosovo' ? 'XKX' : String(f.id).padStart(3, '0');
  if ((R.keepFull || []).includes(fid)) { kept.push({ id: fid, name: f.properties.name, geom: g }); continue; }
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  if (R.onlyBox && R.onlyBox[fid]) {
    const [[x0, y0], [x1, y1]] = R.onlyBox[fid], ins = [], outs = [];
    for (const p of polys) {
      const c = d3.geoCentroid({ type: 'Polygon', coordinates: p });
      (c[0] >= x0 && c[0] <= x1 && c[1] >= y0 && c[1] <= y1 ? ins : outs).push(p);
    }
    if (ins.length) kept.push({ id: fid, name: f.properties.name, geom: { type: 'MultiPolygon', coordinates: ins } });
    if (outs.length) kept.push({ id: 'ctx' + fid, name: f.properties.name, geom: { type: 'MultiPolygon', coordinates: outs } });
    continue;
  }
  const keep = polys.filter(p => {
    const c = d3.geoCentroid({ type: 'Polygon', coordinates: p });
    const inLon = R.wrap ? (c[0] >= R.lonRange[0] || c[0] <= R.lonRange[1]) : (c[0] >= R.lonRange[0] && c[0] <= R.lonRange[1]);
    return inLon && c[1] >= R.latRange[0] && c[1] <= R.latRange[1];
  });
  if (!keep.length) continue;
  kept.push({ id: fid, name: f.properties.name,
    geom: { type: 'MultiPolygon', coordinates: keep } });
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
let path = d3.geoPath(proj);
const b = path.bounds(corners);
const H = Math.ceil(b[1][1]);
proj.clipExtent([[0, 0], [W, H]]);
path = d3.geoPath(proj).digits(1);

const nameById = Object.fromEntries(R.countries.map(c => [c[0], c]));
const out = { W, H, title: R.title, hint: R.hint, tinyArea: R.tinyArea, noLabel: R.noLabel || [], tinyDim: R.tinyDim || 22, maxZoom: R.maxZoom || 14, dynLabels: !!R.dynLabels, context: [], quiz: [] };
for (const k of kept) {
  const d = path(k.geom);
  if (!d) continue;
  if (!quizIds.has(k.id)) { out.context.push(d); continue; }
  const bb = path.bounds(k.geom);
  const cen = path.centroid(k.geom);
  const w = bb[1][0] - bb[0][0], h = bb[1][1] - bb[0][1];
  const c = nameById[k.id];
  out.quiz.push({ id: k.id, name: c[1], aliases: c[2] || [], d,
    cx: +cen[0].toFixed(1), cy: +cen[1].toFixed(1), w: +w.toFixed(1), h: +h.toFixed(1) });
}
// de-duplicate entries sharing an id (keep the largest)
const best = {};
for (const q of out.quiz) if (!best[q.id] || q.w * q.h > best[q.id].w * best[q.id].h) best[q.id] = q;
out.quiz = out.quiz.filter(q => best[q.id] === q);
out.atolls = R.atolls || [];
const missing = R.countries.filter(c => !out.quiz.find(q => q.id === c[0])).map(c => c[1]);
if (missing.length) { console.error('MISSING', missing); process.exit(1); }
// Combine context into one path string
out.context = out.context.join('');
const tpl = fs.readFileSync('src/template.html', 'utf8');
const html = tpl.replace('__DATA__', JSON.stringify(out)).replace('__TITLE__', R.title + ' Map Quiz');
fs.writeFileSync(`${region}.html`, html);
console.log(region, 'quiz', out.quiz.length, 'size KB', Math.round(html.length / 1024), 'H', H);
