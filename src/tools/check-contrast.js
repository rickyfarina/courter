// Prints WCAG 2.x contrast ratios for the text / background pairs Courter really uses, in both themes,
// reading the colour tokens straight from src/styles/courter.css. Exits 1 if any checked pair fails.
//
//   npm run contrast
//
// Text needs 4.5:1 (3:1 for large text: 24px, or 18.66px bold, which is "large" in WCAG) and UI parts that must be
// seen (the focus ring) need 3:1. "info" rows are printed but never fail the run (decorative borders, map fills).
// Colours made with color-mix() in the CSS (selected chips, right / wrong answer buttons...) are mixed here the same way
// (plain sRGB interpolation, which is what `color-mix(in srgb, ...)` does).
const fs = require('fs');
const path = require('path');

const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'courter.css'), 'utf8');

// ---- read the tokens: the first :root block is dark, :root[data-theme="light"] overrides it for light ----
function block(re) {
  const m = css.match(re);
  if (!m) throw new Error('courter.css: block not found: ' + re);
  return m[1];
}
function tokens(body) {
  const t = {};
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) t[m[1]] = m[2].trim();
  return t;
}
const dark = tokens(block(/:root\s*\{([^}]*)\}/));
const light = { ...dark, ...tokens(block(/:root\[data-theme="light"\]\s*\{([^}]*)\}/)) };
// The prefers-color-scheme fallback (JS off) must carry the same light values.
const fallback = tokens(block(/:root:not\(\[data-theme="dark"\]\)\s*\{([^}]*)\}/));
const drift = Object.keys(fallback).filter(k => fallback[k] !== light[k]);

function resolve(theme, name, depth = 0) {
  let v = theme[name];
  if (v === undefined) throw new Error('unknown token ' + name);
  const m = v.match(/^var\((--[\w-]+)\)$/);
  return m && depth < 8 ? resolve(theme, m[1], depth + 1) : v;
}
function parse(c) {
  c = c.trim();
  let m = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (m) { let h = m[1]; if (h.length === 3) h = [...h].map(x => x + x).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); }
  m = c.match(/^rgba?\(([^)]+)\)$/);
  if (m) return m[1].split(',').slice(0, 3).map(Number);
  throw new Error('cannot parse colour ' + c);
}
const mix = (a, b, pa) => a.map((x, i) => x * pa + b[i] * (1 - pa));   // color-mix(in srgb, a pa%, b)
const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };

// [label, foreground, background, minimum ratio, kind]; fg / bg are token names or functions of (c) -> rgb
// c(name) is the resolved colour of a token in the current theme.
const PAIRS = [
  ['ink on page background',                         c => c('--ink'),    c => c('--bg'), 4.5],
  ['ink on card (chips, buttons, inputs, tip)',      c => c('--ink'),    c => c('--card'), 4.5],
  ['muted on page background (hint, timer, tile labels)', c => c('--muted'), c => c('--bg'), 4.5],
  ['muted on card (home card text, guess distances)', c => c('--muted'), c => c('--card'), 4.5],
  ['muted on daily card tint',                       c => c('--muted'),  c => mix(c('--accent'), c('--card'), .08), 4.5],
  ['on-accent on accent (primary button, selected chip)', c => c('--on-accent'), c => c('--accent'), 4.5],
  ['on-accent at 85% on accent (home wide card subtitle)', c => mix(c('--on-accent'), c('--accent'), .85), c => c('--accent'), 4.5],
  ['accent as text on card ("New best!")',           c => c('--accent'), c => c('--card'), 4.5],
  ['accent as text on page background',              c => c('--accent'), c => c('--bg'), 4.5],
  ['found-text on page background (hot.good, daily result, home Best)', c => c('--found-text'), c => c('--bg'), 4.5],
  ['found-text on card (winning guess row)',         c => c('--found-text'), c => c('--card'), 4.5],
  ['miss-text on page background (hot.bad)',         c => c('--miss-text'), c => c('--bg'), 4.5],
  ['miss-text on card (missed chip, results list)',  c => c('--miss-text'), c => c('--card'), 4.5],
  ['ink on right-answer button (found 28% on card)', c => c('--ink'),    c => mix(c('--found'), c('--card'), .28), 4.5],
  ['ink on wrong-answer button (miss 28% on card)',  c => c('--ink'),    c => mix(c('--miss'), c('--card'), .28), 4.5],
  ['ink on new guess row flash (accent 28% on card)', c => c('--ink'),   c => mix(c('--accent'), c('--card'), .28), 4.5],
  ['focus ring (accent) on page background',         c => c('--accent'), c => c('--bg'), 3, 'ui'],
  ['focus ring (accent) on card',                    c => c('--accent'), c => c('--card'), 3, 'ui'],
  ['focus ring (on-accent) inside a selected chip',  c => c('--on-accent'), c => c('--accent'), 3, 'ui'],
  ['found fill vs sea (map)',                        c => c('--found'),  c => c('--sea'), 3, 'info'],
  ['miss fill vs sea (map)',                         c => c('--miss'),   c => c('--sea'), 3, 'info'],
  ['text field border (--line) on card',             c => c('--line'),   c => c('--card'), 3, 'info'],
];

let failed = 0;
for (const [name, theme] of [['dark', dark], ['light', light]]) {
  const c = n => parse(resolve(theme, n));
  console.log(`\n${name} theme`);
  for (const [label, fg, bg, min, kind] of PAIRS) {
    const r = ratio(fg(c), bg(c)), ok = r >= min;
    if (!ok && kind !== 'info') failed++;
    console.log(`  ${ok ? 'pass' : kind === 'info' ? 'info' : 'FAIL'}  ${r.toFixed(2).padStart(5)}:1  (need ${min})  ${label}`);
  }
}
if (drift.length) { console.log('\nFAIL  the prefers-color-scheme fallback block differs from [data-theme="light"] for: ' + drift.join(', ')); failed++; }
console.log(failed ? `\n${failed} check(s) failed.` : '\nAll checked pairs pass.');
process.exit(failed ? 1 : 0);
