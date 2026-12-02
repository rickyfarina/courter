// Map settings for each quiz region: what part of the globe to show, which
// projection to use and a few drawing tweaks. Which countries belong to each
// region comes from src/data/countries.js (the `region` field), not from here.
//
// Options (all optional except title/extent/lonRange/latRange):
//   proj         'conic' | 'equalearth' | 'albersusa' | default Mercator
//   rotate       Mercator rotation (used to centre Oceania on the Pacific)
//   wrap         region crosses the 180° line
//   res          '50m' (default) or '10m' world-atlas detail
//   keepFull     country ids whose every polygon is kept (Russia)
//   onlyBox      { id: [[lon0,lat0],[lon1,lat1]] } keep only polygons inside the box; the rest go gray
//   tinyArea     countries smaller than this (w*h, in map units) get a ring + bigger tap target
//   tinyDim      ... or both sides smaller than this
//   atolls       ids drawn with a thick outline when found or missed
//   noLabel      ids that never get a text label
//   dynLabels    labels appear only when big enough on screen at the current zoom
//   maxZoom      deepest zoom level (default 14)
//   extraFrom10m ids pulled from the 10m file (Tuvalu only exists there)
//   contBoxes    { western|europe|africa|asia|oceania: [[lon0,lat0],[lon1,lat1]] } hand-tuned framing of the World map's continent chips
//   tapHint      the region-specific part of the help text

const REGIONS = {
  western: {
    title: 'Western Hemisphere', tapHint: 'zoom in on the Caribbean',
    tinyArea: 0,
    extent: [[-170, -56], [-28, 73]],
    lonRange: [-175, -25], latRange: [-60, 85],
  },
  africa: {
    title: 'Africa', tapHint: 'zoom in on small countries', note: 'Western Sahara is not a UN member and is left gray.',
    tinyArea: 600,
    extent: [[-26, -36], [60, 38]],
    lonRange: [-30, 65], latRange: [-40, 40],
  },
  europe: {
    title: 'Europe', tapHint: 'zoom in on the small states', note: 'Dotted rings mark tiny countries.',
    tinyArea: 900, proj: 'conic', noLabel: ['620'], keepFull: ['643'],
    extent: [[-25, 34], [50, 72]], lonRange: [-30, 70], latRange: [30, 76],
  },
  asia: {
    title: 'Asia', tapHint: 'zoom in on small countries', note: 'Includes Palestine and Taiwan; Russia is counted as European. Dotted rings mark tiny countries.',
    tinyArea: 600, noLabel: ['458'], keepFull: ['643'],
    extent: [[25, -12], [154, 56]], lonRange: [10, 180], latRange: [-20, 62],
  },
  oceania: {
    title: 'Oceania', tapHint: 'zoom in on the island nations', note: 'Dotted rings mark tiny countries, so zoom in to find the atolls.',
    tinyArea: 600, noLabel: ['090'], atolls: ['296', '584', '583', '798', '520', '585'], res: '10m', wrap: true, rotate: -165,
    extent: [[110, -48], [-145, 22]], lonRange: [110, -145], latRange: [-52, 26],
  },
  world: {
    title: 'World', tapHint: 'zoom in', note: 'All 197 countries, including Vatican City, Kosovo, Palestine and Taiwan. Names appear on found countries once they are big enough to read. Dotted rings mark the tiniest countries.',
    tinyArea: 0, tinyDim: 10, maxZoom: 45, dynLabels: true, proj: 'equalearth',
    extraFrom10m: ['798'],
    contBoxes: { western: [[-170, -56], [-30, 72]], europe: [[-25, 34], [60, 71]], africa: [[-26, -36], [60, 38]], asia: [[25, -11], [150, 56]], oceania: [[110, -48], [180, 10]] },
    extent: [[-180, -58], [180, 84]], lonRange: [-180, 180], latRange: [-60, 90],
    onlyBox: { '250': [[-10, 40], [12, 52]], '528': [[3, 50], [8, 54]], '578': [[-10, 57], [35, 82]] },
  },
  us: {
    title: 'United States', tapHint: 'zoom in on New England', note: 'Alaska and Hawaii are shown as insets. Dotted rings mark the smallest states.',
    proj: 'albersusa', tinyArea: 700, maxZoom: 14, dynLabels: true,
  },
};

module.exports = REGIONS;
