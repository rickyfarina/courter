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

const REGIONS = {
  western: {
    title: 'Western Hemisphere',
    tinyArea: 0,
    extent: [[-170, -56], [-28, 73]],
    lonRange: [-175, -25], latRange: [-60, 85],
  },
  africa: {
    title: 'Africa',
    tinyArea: 600,
    extent: [[-26, -36], [60, 38]],
    lonRange: [-30, 65], latRange: [-40, 40],
  },
  europe: {
    title: 'Europe',
    tinyArea: 900, proj: 'conic', noLabel: ['620'], keepFull: ['643'],
    extent: [[-25, 34], [50, 72]], lonRange: [-30, 70], latRange: [30, 76],
  },
  asia: {
    title: 'Asia',
    tinyArea: 600, noLabel: ['458'], keepFull: ['643'],
    extent: [[25, -12], [154, 56]], lonRange: [10, 180], latRange: [-20, 62],
  },
  oceania: {
    title: 'Oceania',
    tinyArea: 600, noLabel: ['090'], atolls: ['296', '584', '583', '798', '520', '585'], res: '10m', wrap: true, rotate: -165,
    extent: [[110, -48], [-145, 22]], lonRange: [110, -145], latRange: [-52, 26],
  },
  world: {
    title: 'World',
    tinyArea: 0, tinyDim: 10, maxZoom: 45, dynLabels: true, proj: 'equalearth',
    extraFrom10m: ['798'],
    extent: [[-180, -58], [180, 84]], lonRange: [-180, 180], latRange: [-60, 90],
    onlyBox: { '250': [[-10, 40], [12, 52]], '528': [[3, 50], [8, 54]], '578': [[-10, 57], [35, 82]] },
  },
  us: {
    title: 'United States',
    proj: 'albersusa', tinyArea: 700, maxZoom: 14, dynLabels: true,
  },
};

module.exports = REGIONS;
