# Courter

Geography map quizzes for your phone. Type a country, state or capital and it
lights up on the map, Sporcle-style. There's also a "place it" mode: the quiz
names a place and you tap it on the map.

Every quiz is a single web page with all its map data built in. There is no
server and nothing is downloaded while you play, so it can be hosted for free as
plain files.

## What's included (63 quizzes)

| Quiz | Pages | Answers |
|---|---|---|
| Countries | World, Western Hemisphere, Africa, Europe, Asia, Oceania | 197 / 35 / 54 / 45 / 49 / 14 |
| World capitals | the same six regions | same counts |
| US states | `us-states.html` | 50 |
| US state capitals | `us-capitals.html` | 50 |
| Place it on the map | the six world regions + US states | same counts |
| Flags | the world + the five regions (`world-flags.html`, `africa-flags.html`, ...) | 197 / 35 / 54 / 45 / 49 / 14 |
| Flag on the map | the world + the five regions (`world-flagplace.html`, `africa-flagplace.html`, ...) | 197 / 35 / 54 / 45 / 49 / 14 |
| Pick the flag | the world + the five regions (`world-flagpick.html`, `africa-flagpick.html`, ...) | 197 / 35 / 54 / 45 / 49 / 14 |
| Look-alike flags | `world-flagtwins.html` | rounds of 20 countries, choices are look-alike flags |
| Currencies (name the country) | the world + the five regions (`world-currency.html`, ...). A country is asked only if its ISO 4217 code is used by no other country on that map (so the euro, the US dollar and the CFA francs are left out, but the Fiji and New Zealand dollars are in). When the unit name is shared with a different currency (Dollar, Franc, Peso...) the code is shown under it (Dollar / FJD) | 135 / 26 / 40 / 17 / 47 / 7 |
| Pick the currency | the world + the five regions (`world-currpick.html`, ...); each of the four choices shows the unit name and its symbol (Forint / Ft) | 197 / 35 / 54 / 45 / 49 / 14 |
| Learn (name the outlined place) | the six world regions + US states (`world-learn.html`, `us-learn.html`, ...) | 197 / 35 / 54 / 45 / 49 / 14 / 50 |
| Hot and cold | `world-hotcold.html` | find 1 mystery country out of 197 |
| Borders (name the neighbours) | `world-borders.html` | rounds of 10 random countries with 2 or more land neighbours |
| Size compare | `world-size-area.html` (which is bigger by area), `world-size-pop.html` (which has more people) | rounds of 15 random pairs of countries |
| Daily challenge | `daily.html` | the same mystery country for everyone each day (hot and cold rules), with a streak saved on the device |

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
- **How to play.** The rules for each page are behind the question-mark button at
  the top; they open as a card over the map.

In the **capitals** quizzes you type the capital and its country or state lights
up. Countries with more than one capital accept any of them (see decisions below).

In **place it** mode, a wrong tap tells you roughly how many km off you were,
which direction to go, and whether you got warmer or colder. After 3 wrong taps
the answer is shown in red and the next place comes up. "Skip" does the same
straight away. Double-tap zoom is off in this mode, because every tap is a guess.

**Flag on the map** (`*-flagplace.html`, the six world regions) is place it with a flag
as the prompt: the flag is shown at the top and you tap its country. Everything else
is the same (km off, direction, warmer or colder, 3 wrong taps, Skip). The country's
name is never in the prompt; it appears in the status line once you answer or skip.

In **hot and cold**, a mystery country is picked at random. Type any country's
full name to guess. Each guess is coloured by how far it is from the mystery
country, measured between the nearest borders (worked out once by the build, so
nothing is calculated over the internet): dark red means it shares a border, then
orange, yellow, blue, and pale icy blue for 6,000 km or more. The list under the
map shows your guesses, closest first. Fewest guesses is your best score. After
10 guesses a Hint button can reveal the mystery country's continent (the results
card and share text then say a hint was used).

In **flags** mode the page shows one flag at a time and you type that country's
name. No Enter needed; the same strict name rules and aliases apply, but only the
flag on screen counts (typing another country does nothing, and Enter says "Not that
one"). A short name that is the start of another country's name (Niger / Nigeria)
still waits about 0.9 seconds. A correct answer turns the country green and the map
glides to it, then the next flag appears. Skip shows the answer in red and counts
as missed; Give up ends the quiz. The flags are SVG files shipped with the site
(`docs/flags/`), so nothing is fetched from the internet.

In **pick the flag** mode the page names a country and outlines it on the map
(which glides to it); you tap its flag from four choices (or press 1 to 4). The
three wrong flags come from other countries on the same page, and on the world page
from the same continent where possible. A right pick turns the button and the
country green and moves on after about 0.6 s. A wrong pick turns that button red,
shows the right one in green, says which country the wrong flag belongs to, marks
the country red as a miss, and moves on after about 1.2 s. Skip also counts as
missed; Give up ends the quiz.

In **look-alike flags** mode (`world-flagtwins.html`, world only) it is pick the flag with the
hardest choices: the page names a country (outlined, the map glides to it) and the
choices are the flags that look like its own (Chad, Romania, Andorra and Moldova; Norway,
Iceland, Finland and Sweden; and so on). A round is 20 countries, each from a random group,
and a country is never asked twice in a round. A group has 2 to 4 flags, so you see 2, 3
or 4 buttons (never padded with unrelated flags); keys 1 to 4 pick. Scoring, wrong-pick
feedback, Skip, Give up, Reset, the results card and the saved best work as in pick the
flag. The groups are in `src/data/lookalikes.js` (country names exactly as in
`countries.js`; the build fails on a name that does not match or on a country in two groups).

In the one-target-at-a-time modes (place it, flag on the map, flags, learn, currencies, pick the flag / currency) the results card has a **Practise misses (N)** button that replays only the places you missed; a practice round never changes the saved best.

In **borders** mode a country is outlined on the map and the map moves to show it and its
neighbours. Type the names of the countries it shares a land border with (no Enter needed, same strict
names and ~0.9 s short-name wait); only its neighbours count. Each one turns green; when you have them all
the next country comes up. A round is 10 random countries with at least 2 neighbours. Score is neighbours
found out of all neighbours in the round. Skip shows the missing ones in red for a moment and moves on; Give
up ends the round. The border list is `src/data/borders.js`, generated by `node src/tools/make-borders.js`
(rules and fixes in `src/data/NOTES.md`).

In **size compare** mode (`world-size-area.html` and `world-size-pop.html`) two countries are outlined on the map,
each in its own colour (violet and amber) that matches the small marker on its button, and the map glides to fit both.
Tap the one with the bigger total area (or more people), or press 1 or 2. Both values are then shown ("17,098,246 km²",
"1.45 billion", "38.8 million", "496 thousand") with a line such as "Russia is 1.7× bigger" or "India has 1.0× more people",
the right country turns green (and a wrongly picked one red) and the next pair comes up after about 1.4 s. A round is 15
pairs picked at random: the bigger value is between 1.15 and 8 times the smaller (never a coin toss, never obvious), no country
appears twice, and about half the pairs are from the same continent. The score is the number of pairs right out of 15.
Skip shows the answer and counts as wrong; Give up ends the round and counts the pairs left as wrong. The results card lists
the missed pairs ("Canada vs Russia: Russia is bigger") and Share copies "Courter Size compare (area) 11/15" with a row
of green and red squares. Area is total area (land and inland water) and population is the UN's mid-2024 estimate; every
judgement call (France with its overseas departments, Denmark without Greenland, Morocco without Western Sahara, ...)
is in `src/data/NOTES.md`.

## Install on your phone

Courter is an installable app (PWA). On an iPhone, open the site in Safari, tap Share, then Add to Home Screen. On Android, open it in Chrome and tap Install app.

It works offline for the home page and for any quiz you have opened before (quiz pages are saved the first time you visit them). The Outfit font is bundled with the site (`docs/fonts/`, SIL OFL licence alongside), so nothing at all is downloaded from other sites.

The app icons are drawn from `src/assets/logo.svg`; `npm run icons` regenerates the PNGs (it needs Playwright; the build only copies them). The service worker (`src/sw.js`) gets a new cache name from a hash of `docs/` on every build, so updates reach installed copies automatically.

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

## Check the Lighthouse score

```bash
npm run build
npm run lighthouse                      # home, Europe, World, World flag pick, Daily
npm run lighthouse -- --runs 5 us-states.html
```

It serves `docs/` on localhost (gzip on, like GitHub Pages), runs Lighthouse with its
default mobile settings, and prints the median score per page for performance,
accessibility, best practices and SEO, plus the failing audits for any score under
90. It exits with code 1 if any score is under 90 (`--threshold N` changes that).
`--runs N` sets how many runs are medianed (default 3). A short JSON summary goes to
your temp folder (`courter-lighthouse.json`), not into the repo. It needs a Chrome or
Chromium: it uses Playwright's, or the one named in `CHROME_PATH`.

## Put it online

`npm run build` writes the site into `docs/`, and the built pages are committed to
the repo, so hosting is just pointing a free host at that folder.

**GitHub Pages.** GitHub Pages is free only for **public** repositories, and this
repo is currently private. To use it, either make the repo public (Settings →
General → Danger Zone → Change visibility) or have a paid GitHub plan. Then:

1. On GitHub, open the repo → **Settings** → **Pages**.
2. Under "Build and deployment", set **Source** to "Deploy from a branch".
3. Set **Branch** to `main` and the folder to `/docs`, then **Save**.
4. After a minute or two the site is at `https://rickyfarina.github.io/courter/`.

Every time you push a rebuilt `docs/` folder to `main`, the site updates.

**Netlify (works with a private repo, free).** Go to
[app.netlify.com/drop](https://app.netlify.com/drop) and drag the `docs` folder
onto the page. You get a link straight away. Drag the folder again after each rebuild.

On the iPhone, open the link in Safari and use Share → **Add to Home Screen** to
get an app-like icon.

## How the code is organised

```
src/
  build.js          the build: reads map shapes, projects them, writes docs/*.html
  template.html     the whole quiz page (look, map controls, game logic)
  index.html        the home page template
  match.js          the answer-matching rules (pasted into every page by the build)
  icons.js          the inline SVG icons, used in pages as __ICON_name__
  regions.js        map settings per region: area shown, projection, small-country rings
  data/
    countries.js    the 197 countries: name, aliases, capital, capital aliases, region, iso2, flag, currency, area, population
    us-states.js    the 50 states: same shape
    lookalikes.js   groups of look-alike flags for world-flagtwins.html
    NOTES.md        every judgement call about answers and aliases, and why
test/
  run-tests.js      the Playwright test described above
docs/               the built site (what gets hosted). Don't edit by hand; rebuild instead.
  flags/            the 197 flag SVGs (copied from the flag-icons package by the build, with its MIT licence)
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

- Show a dot at each capital's real location in the capitals quizzes (needs
  capital coordinates added to the data files).
- Best times saved on the phone, per-continent scores on the World quiz, a taller
  default map on phones (from the handoff's idea list).
- Very thin countries (Chile, Norway, Vietnam) are narrower than their name, so
  the name hangs over the coast or the neighbour. It's centred on the country,
  but there is no room inside.
