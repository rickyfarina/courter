# Roadmap: design notes for future modes

These are plans, not finished features. The aim is to add new quizzes by adding
**data** to `src/data/*.js` and a **mode** to the build, without rewriting the
map or matching code.

## Where things plug in

- Facts about a place go in `src/data/countries.js` / `src/data/us-states.js`.
  Every entry already has `flag: null` and `currency: null` slots.
- A "mode" is an entry in `MODES` in `src/build.js`. It says what the answer is
  (`answer: e => e.capital`) and which aliases count. `pageMeta()` sets the page's
  file name, title and help text.
- `src/template.html` runs the page. Typing modes (`names`, `capitals`) share one
  code path; `place` has its own small section at the bottom of the script.
- `src/index.html` is the home page; add a section for any new mode.

## Place it on the map (started)

Status: built for all six world regions and the US (`*-place.html`), and tested.

How it works now: the page shuffles the places, names one at a time, and you tap
the map. A correct tap turns it green. A wrong tap shows:

- **how far off:** great-circle distance in km between the centre of the country
  you tapped and the right one. Taps on the sea use a rough km-per-map-unit
  estimate instead.
- **which way:** an arrow and compass word, measured on screen (up = north on
  these maps).
- **hot or cold:** a word from "Burning hot" to "Cold", scaled to the size of the
  quiz area so it means the same on the US map and the world map, plus "Warmer" /
  "Colder" compared with your last tap.

After 3 wrong taps the answer turns red and the next place comes up.

Possible improvements:
- Zoom the map to the answer when it's revealed (useful for tiny islands).
- An "easy" option that skips the micro-states, or one that zooms to the
  continent first on the World page.
- Use the capital's position instead of the country centre for distances on
  big countries (Russia, Canada), once capital coordinates are in the data.
- A capitals version: name the capital, tap the country.

## Flags

Data: fill `flag` with the emoji flag (for example `'🇫🇷'`). Emoji flags are built
from the 2-letter ISO code, so add an `iso2` field and generate them, rather than
typing 197 emoji by hand. Kosovo uses `XK` (not official, but emoji support it on
iPhone). US states have no emoji flags; they would need small SVG images in
`docs/flags/`, which works without any network calls as long as the files ship
with the site.

Modes:
1. **Flag → country (typing):** show a flag at the top, type the country; the
   country lights up. Same matching rules as the names quiz. This is a new
   "prompted typing" mode: like `place`, the page picks one target at a time,
   but you answer by typing.
2. **Flag → map (tapping):** show a flag, tap the country. This is the `place`
   mode with the prompt changed from a name to a flag, so it should be a small
   option on `place`.

Check: iPhones show emoji flags; Windows desktop browsers show two letters
instead. Since the phone is the main target that's acceptable, but SVG flags would
look the same everywhere if that matters later.

## Currencies

Data: fill `currency` with an object, for example
`{ name: 'Euro', code: 'EUR' }`. Several countries share a currency (euro, CFA
franc, East Caribbean dollar, US dollar), so the quiz must not need you to name a
currency once per country.

Modes:
1. **Currency → countries:** type a currency name and **every** country using it
   lights up. Score is counted per currency, not per country. This needs a small
   change to the typing code: one answer can light several places.
2. **Country → currency (prompted):** name a country, type its currency. Keep
   the strict rule: full name ("Canadian dollar", not "dollar"), with aliases
   such as "Loonie" only if clearly wanted.

Decisions to write down in `src/data/NOTES.md` when filling the data: countries
with two official currencies (Zimbabwe, Panama, Cuba), dollarised countries
(Ecuador, El Salvador, Timor-Leste), and Kosovo / Montenegro using the euro
without being in the eurozone.

## Learn mode (from the handoff idea list)

Flash a country on the map and ask for its name: the reverse of the names quiz.
It is the "prompted typing" mode from the flags section with the prompt being a
highlighted shape, so build that mode once and use it for both.
