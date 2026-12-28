# Handoff: World Countries Map Quiz (Sporcle-style)

> **Historical note.** This is the original handoff from claude.ai chat. The project has since been set up as described in `README.md`: country data now lives in `src/data/countries.js`, map settings in `src/regions.js`, and `npm run build` writes every page to `docs/`. The setup and file paths below are out of date; the behavior rules still apply.

## What this is
A set of self-contained HTML map quizzes for memorizing every country. The user types a country name, and that country lights up on a map. There are 6 pages: Western Hemisphere, Africa, Europe, Asia, Oceania, plus a World "mega quiz" with all 197 countries. Each page is one static `.html` file with all data inlined, so there's no server and no runtime network access.

The user is learning software. They want plain explanations with no jargon dumps, no flattery, direct and concise answers, and free tools where possible. They're on Windows 11 (Surface Laptop, 6 years old) with an iPhone 14 Pro, and they use the quizzes on the phone, so mobile is the primary target.

## Current state (all done and tested)
| Page | Countries | File built | Notes |
|---|---|---|---|
| Western Hemisphere | 35 | `western.html` | Mercator, 50m data |
| Africa | 54 | `africa.html` | Mercator |
| Europe | 45 | `europe.html` | Conic conformal; Russia counted as Europe |
| Asia | 49 | `asia.html` | Mercator; includes Palestine and Taiwan |
| Oceania | 14 | `oceania.html` | 10m data, Pacific-centered, atolls get thick outline |
| World | 197 | `world.html` | Equal Earth, dynamic labels, max zoom 45x |

197 = 193 UN members + Vatican City + Kosovo + Palestine + Taiwan. The regions don't overlap. Cyprus, Georgia, Armenia, Azerbaijan, Kazakhstan and Turkey are Asia; Russia is Europe.

These were published as claude.ai artifacts from chat, and the links are private to the user. Moving to Claude Code is meant to give them a proper project they can host themselves, for example on GitHub Pages or Netlify, which are free.

## Files in this handoff
- `src/build.js`: Node build script. Reads world-atlas TopoJSON, filters and projects to SVG paths, and injects the data into the template.
- `src/template.html`: the entire quiz UI and logic (CSS and JS inline), with `__DATA__` and `__TITLE__` placeholders.
- `HANDOFF.md`: this file.

## Setup and build
```
npm init -y
npm install world-atlas@2 topojson-client d3-geo
mkdir src            # put build.js and template.html here
node src/build.js world      # or: western | africa | europe | asia | oceania
```
Output is `<region>.html` in the project root. Open it directly in a browser. `d3-geo` v3 is needed for `fitWidth`.

## How it works
- **Data:** `world-atlas` `countries-50m.json`, with `countries-10m.json` for Oceania, because Tuvalu exists only in 10m. The world build pulls Tuvalu from 10m and everything else from 50m.
- **Region config:** the `REGIONS` object in `build.js`. Each region has a list of `[numericISOid, 'Display Name', [aliases]]` entries, plus extent, projection and tuning options. The world region is the concatenation of the other five.
- **Pipeline:**
  1. Split every feature into polygons, keeping those whose centroid is in the region's lon/lat range. This keeps overseas bits out, such as French Guiana from France.
  2. Project with d3-geo and clip to the extent.
  3. Output one SVG path per quiz country, plus one merged "context" path for neighbors, drawn gray.
  4. Per country, store the centroid and the projected bounding-box width and height.
- **Region options:** `proj` (`'conic'` | `'equalearth'` | default Mercator), `rotate`, `wrap` (antimeridian-crossing regions), `res`, `keepFull` (keep every polygon, used for Russia), `onlyBox` (keep only polygons inside a box and send the rest to gray context, used for France, Netherlands and Norway in world), `tinyArea` and `tinyDim` (when to draw a ring and bigger hit target), `atolls` (thick outline when found), `noLabel`, `dynLabels`, `maxZoom`, `extraFrom10m`.
- **Kosovo** has no numeric ID in world-atlas, so the build assigns it `XKX` by name. Duplicate IDs are de-duplicated (Australia has a second feature, the Ashmore and Cartier Islands, so the larger one is kept).

## Behavior the user explicitly asked for (keep these)
1. **Type to light up:** matching happens as you type, with no Enter needed.
2. **Strict full names:** "St Kitts" must NOT match; "St. Kitts and Nevis" must. Specifically:
   - Allowed normalizations: case, accents, punctuation, `&` ↔ `and`, `St` ↔ `Saint`, and a leading "The".
   - Allowed aliases are only the ones in the config (for example USA/US/America, UK/Great Britain, Ivory Coast, Cabo Verde, Swaziland, DRC, Congo-Brazzaville, Czech Republic, Burma, East Timor, Turkiye, UAE, Holy See).
   - Plain "Congo", "Korea", "Guinea" (when it would mean another country) and similar must not match.
3. **Prefix ambiguity delay:** if the typed text exactly matches one country but is also the start of another unfound country (Dominica / Dominican Republic, Guinea / Guinea-Bissau, Niger / Nigeria, Sudan, Vatican / Vatican City, and so on), wait about 900 ms before accepting. Enter accepts immediately.
4. **Responsive on mobile:** pan, pinch, double-tap zoom, animated + / − buttons, `requestAnimationFrame`-batched viewBox updates, and larger invisible tap targets for tiny countries. A tap on a found or missed country shows its name.
5. **Extras that exist:** a timer that starts at the first keystroke; "Give up" shows the missed countries in red; Reset; a progress bar and score; a list of found-country chips; a gentle shake on a wrong Enter; and tapping an already-found country pulses it.

## Gotchas learned
- Small countries are invisible on the map, so rings plus bigger invisible hit circles (`.hit`) matter. Atoll nations need a thick outline when found, or the lit-up country is 1 px.
- Labels: regional pages show a label only for big countries (width > 90 and height > 40 SVG units). The world page uses dynamic labels, shown only when the country is wide enough on screen at the current zoom. Font and stroke sizes are divided by the pixels-per-unit so they stay constant on screen.
- Stroke width scales with zoom, so the world page sets `--sw` and `--asw` CSS variables on each render. The regional pages do not do this yet.
- On a portrait phone the world map is only about 175 px tall at full view. Users have to zoom, so a taller initial view or an auto-zoom on a continent could help.
- Antimeridian: Oceania uses `rotate: -165` and `wrap: true`. Alaska's Aleutians and Chukotka get cut and clipped, which is fine.
- Testing: Playwright with the system Chrome (`executable_path='/usr/bin/google-chrome'`) typed every country name into the page and checked the score. A loop over `DATA.quiz` names is a good regression test. On Windows, use Playwright's bundled Chromium instead.
- The ambiguity delay also bites tests: after typing "Guinea" or "Niger", wait about 1 s.

## Ideas not yet done (none requested)
- One shell page with a tab per region instead of 6 separate pages.
- Continent-colored progress, per-continent score on the world quiz, and a best-time record in `localStorage`.
- Shared stroke-width scaling across all pages, and a taller default map on phones.
- Deploy to GitHub Pages or Netlify so the links are shareable.
- A "learn mode" that flashes a country and asks for its name, which is the reverse of this quiz.
