# Courter

Geography map quizzes for your phone. Type a country, state or capital and it
lights up on the map, Sporcle-style. There's also a "place it" mode: the quiz
names a place and you tap it on the map.

Every quiz is a single web page with all its map data built in. There is no
server and nothing is downloaded while you play, so it can be hosted for free as
plain files.

## What's included (21 quizzes)

| Quiz | Pages | Answers |
|---|---|---|
| Countries | World, Western Hemisphere, Africa, Europe, Asia, Oceania | 197 / 35 / 54 / 45 / 49 / 14 |
| World capitals | the same six regions | same counts |
| US states | `us-states.html` | 50 |
| US state capitals | `us-capitals.html` | 50 |
| Place it on the map | the six world regions + US states | same counts |

`docs/index.html` is the home page, with a link to every quiz.

The 197 countries are the 193 UN members plus Vatican City, Kosovo, Palestine and
Taiwan. The regions don't overlap: Cyprus, Georgia, Armenia, Azerbaijan,
Kazakhstan and Turkey count as Asia, and Russia counts as Europe.

## How the quizzes behave

These rules come from the original handoff and are kept on every page:

- **Type to light up.** No need to press Enter.
- **Strict full names.** "St. Kitts and Nevis" works; "St Kitts" doesn't. "Congo"
  and "Korea" match nothing. Case, accents, punctuation and spaces don't matter,
  "St" = "Saint", "&" = "and", and a leading "The" is ignored. Only the aliases
  listed in the data files are accepted (USA, UK, Ivory Coast, Burma, ...).
- **Short-name wait.** If what you typed is a full answer but also the start of
  another one you haven't found yet (Niger / Nigeria, Dominica / Dominican
  Republic), the quiz waits about 0.9 seconds in case you keep typing. Enter
  accepts right away.
- **Phone-friendly map.** Drag to pan, pinch or double-tap to zoom, and the
  + / − buttons. Zooming keeps the spot under your finger(s) in place, even if
  you slide while pinching. Tiny countries get a dotted ring and a bigger
  invisible tap area, which switch off once you've zoomed in far enough to tap
  the country itself. Tap a found country to see its name.
- **Names stay centred.** Names of found countries sit on the roomiest spot
  inside the country (so "United States" isn't pulled onto Canada by Alaska)
  and stay centred and the same size on screen at every zoom level.
- **Extras.** Timer from the first keystroke, Give up (shows what you missed in
  red), Reset, progress bar, a list of what you found, and a shake when Enter
  doesn't match.

**Look.** One dark "night ocean" theme with an amber accent, green for found and
red for missed. The home page has a slowly spinning globe behind it (still if
your phone is set to reduce motion). Each region is a card with a small map of it
and buttons for its three quizzes; tapping one makes the card grow to fill the
screen, then the game opens.

Each game is a **full-screen map**. The score, typing box and buttons float at the
top, the zoom buttons at the bottom right, and what you've found runs along the
bottom as a strip you can swipe sideways. The map starts fitted into the space
between them; pinch to zoom in, and you can't zoom out past the whole map. Where
a regional map's data ends, the land fades into the sea instead of stopping at a
hard edge. Wrong taps in "place it" mode are coloured by heat, from red (burning
hot) to blue (cold). There is no help text under the maps.

In the **capitals** quizzes you type the capital and its country or state lights
up. Countries with more than one capital accept any of them (see decisions below).

In **place it** mode, a wrong tap tells you roughly how many km off you were,
which direction to go, and whether you got warmer or colder. After 3 wrong taps
the answer is shown in red and the next place comes up. "Skip" does the same
straight away. Double-tap zoom is off in this mode, because every tap is a guess.

## Build it

You need [Node.js](https://nodejs.org) (the LTS version is fine). In a terminal
in this folder:

```bash
npm install
```

```bash
npm run build
```

That writes every page into the `docs/` folder. Open `docs/index.html` in a
browser to try them. To rebuild only one map's pages (faster while tinkering):

```bash
node src/build.js europe
```

The map names are `world`, `western`, `africa`, `europe`, `asia`, `oceania` and `us`.

## Test it

The test opens every page in a phone-sized Chrome window (Playwright), types every
answer letter by letter, checks the score reaches 100%, tries every alias, and
checks that names like "Congo", "Korea" and "St Kitts" do **not** match. It also
checks the Niger / Nigeria wait, and plays each "place it" page through. On
five pages it also checks zooming: names stay centred within 2 px at every zoom,
no name sits on a neighbouring country, and pinch and double-tap keep the map
under your finger.

First time only, download the test browser:

```bash
npx playwright install chromium
```

Then, after building:

```bash
npm test
```

It takes a few minutes, because it waits about a second on each short name and
each must-not-match name. You can test only some pages by naming part of the file:

```bash
npm test -- world us-states
```

## Put it online (GitHub Pages)

`npm run build` writes the whole site into `docs/`, and `docs/` is committed, so
GitHub Pages only has to serve that folder. Nothing else runs on a server.

**One-time setup**

1. **Merge the pull request into `main`.** Pages will serve `main`.
2. **Make the repo public.** GitHub Pages is free only for public repos. Go to
   Settings → General → Danger Zone → Change visibility. A paid GitHub plan also
   works if you want to keep the repo private.
3. **Turn on Pages.** Go to Settings → **Pages**. Under "Build and deployment",
   set Source to **Deploy from a branch**, Branch to **`main`**, folder to **`/docs`**,
   then click **Save**.
4. After a minute or two the site is live at **https://rickyfarina.github.io/courter/**.

From then on, every push to `main` that includes a rebuilt `docs/` updates the site.
Phones pick up the new version the next time the app is opened while online.

**Put it on your iPhone like an app**

Open the link in **Safari**, tap Share → **Add to Home Screen** → Add. You get the
Courter globe icon. It opens full-screen, with no address bar. Any quiz you've opened
once also works offline.

**Link it from LinkedIn**

LinkedIn can't host the site itself. Paste the link above into your profile's
Featured section, your Contact info → Website, or a post.

**How the "web app" part works** (all generated by `npm run build`)

- `docs/manifest.webmanifest` tells the phone the app's name, icon and colors,
  and that it should open full-screen.
- `docs/icons/` holds the app icons. They're drawn from `src/icons/icon.svg`. After
  changing the SVG, run `node scripts/make-icons.js` to redraw the PNGs.
- `docs/sw.js` is the offline helper (a "service worker"). The phone runs it in the
  background. It keeps a copy of each page you open, and refreshes those copies when
  you're online. Each build stamps it with a new version, so old copies get replaced.
  It only switches on at a real web address, so opening the files directly still works.

**Without GitHub Pages:** drag the `docs` folder onto
[app.netlify.com/drop](https://app.netlify.com/drop) (free, and works with a private
repo). Drag it again after each rebuild.

## How the code is organised

```
src/
  build.js          the build: reads map shapes, projects them, writes docs/*.html
  template.html     the whole quiz page (look, map controls, game logic)
  index.html        the home page template
  match.js          the answer-matching rules (pasted into every page by the build)
  regions.js        map settings per region: area shown, projection, small-country rings
  data/
    countries.js    the 197 countries: name, aliases, capital, capital aliases, region, flag, currency
    us-states.js    the 50 states: same shape
    NOTES.md        every judgement call about answers and aliases, and why
test/
  run-tests.js      the Playwright test described above
docs/               the built site (what gets hosted). Don't edit by hand; rebuild instead.
scripts/make-icons.js  redraws the app-icon PNGs from src/icons/icon.svg
ROADMAP.md          design notes for flags, currencies and further modes
```

To change an answer or add an alias, edit `src/data/countries.js` or
`src/data/us-states.js`, note why in `src/data/NOTES.md`, then rebuild and test.
The build refuses to finish if two places would share an answer.

## Decisions made

- **Capitals.** Each country has one primary capital (shown when you get it or
  give up) plus accepted alternates. Countries with split capitals accept all of
  them: Bolivia (Sucre; La Paz), South Africa (Pretoria; Cape Town, Bloemfontein),
  Eswatini (Mbabane; Lobamba), Benin (Porto-Novo; Cotonou), Côte d'Ivoire
  (Yamoussoukro; Abidjan), Burundi (Gitega; Bujumbura), Tanzania (Dodoma; Dar es
  Salaam), Netherlands (Amsterdam; The Hague), Malaysia (Kuala Lumpur; Putrajaya),
  Sri Lanka (Sri Jayawardenepura Kotte; Kotte, Colombo). Palestine's primary is
  Ramallah, with East Jerusalem accepted. Old or alternative spellings are accepted
  where common (Kiev, Ulan Bator, Nur-Sultan). Short forms like "Guatemala" for
  Guatemala City or "Delhi" for New Delhi are **not** accepted. The full list with
  reasons is in [`src/data/NOTES.md`](src/data/NOTES.md).
- **Spaces are ignored when matching.** New compared with the handoff, so that
  "Sanaa", "Sana'a", "Port au Prince" and "Port-au-Prince" all work. It doesn't
  let partial names through.
- **US states.** Accepted aliases are only "Washington State" and "New York State".
  Postal codes (NY, CA) are not accepted: they would make the quiz trivial, and
  several are ordinary words (IN, OK, OR, ME). Washington, D.C. is drawn gray.
  The map uses the Albers USA projection, so Alaska and Hawaii are insets.
  Territories like Puerto Rico aren't shown.
- **US capitals.** Full names required (Salt Lake City, Jefferson City, Carson
  City). "St. Paul" and "Saint Paul" both work.
- **Built pages are committed** in `docs/`, so hosting needs no build step on
  GitHub's side. The cost is that you must remember to run `npm run build` and
  commit `docs/` after changing anything in `src/`.
- **Country maps are unchanged.** The country quizzes use exactly the same map
  shapes as the handoff versions. Only the file layout changed.

## What's left / ideas

- Fill in `flag` and `currency` in the data files, and build flag and currency
  quizzes on top (design notes in [`ROADMAP.md`](ROADMAP.md)).
- Show a dot at each capital's real location in the capitals quizzes (needs
  capital coordinates added to the data files).
- Best times saved on the phone, per-continent scores on the World quiz, a taller
  default map on phones (from the handoff's idea list).
- Very thin countries (Chile, Norway, Vietnam) are narrower than their name, so
  the name hangs over the coast or the neighbour. It's centred on the country,
  but there is no room inside.
