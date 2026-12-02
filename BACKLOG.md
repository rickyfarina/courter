# Courter backlog

This is the working to-do list for the automated build agents. Each run takes the
top unchecked items, builds and tests them, ticks them off, and adds new ideas at the bottom.
The user can reorder or add items at any time.

## Design direction
- **Look and feel:** a modern, polished, game-like app. Use a dark theme by default, with a light theme too, and one bold accent color. Use smooth but quick animations (150–250 ms), large touch targets, and a clean sans-serif font (a free Google Font such as Inter or Outfit). The map is the hero and fills the screen on phones.
- **Inspiration (don't copy):** globely.io is a hub of short daily geography games. Its ideas are worth learning from: a stats row (timer, streak, right/missed), a clear single question prompt, a "lock in" confirm step, distance bands from cold to hot, results screens, and streaks saved on the device. Courter must use its own names, colors, layout and branding, and must not recreate that site.
- **Home page:** a grid of game cards, each with an icon, a one-line description, and your best score or streak.
- **Everything static:** no server, no sign-up, works offline, mobile first (iPhone 14 Pro).

## Core (from the first build, finish these first if they're missing)
- [x] Project builds into a GitHub Pages folder; home page links to every quiz
- [x] Country quizzes (6 regions) rebuilt and passing tests
- [x] US states quiz; US state capitals quiz
- [x] World capitals quizzes for every region
- [x] Shared data files (name, aliases, capital, region, and slots for flag and currency)

## Design pass
- [x] Design tokens (colors, spacing, radius, font sizes) in one CSS file shared by every page
- [x] Dark and light themes with a toggle; respect the system setting
- [x] Redesigned home page with game cards and best scores
- [x] Results screen after finishing or giving up: time, score, missed list, share button (copy text to clipboard)
- [x] Taller default map on portrait phones; auto-zoom to a continent on the world quiz
- [x] Stroke-width scaling on every page (the world page already does it)
- [x] Polished found animation (pulse plus a color fill) and a satisfying completion animation
- [x] Use an inline SVG icon set; no emoji in the UI chrome

## New game modes
- [x] **Place it:** the app names a country or state and you tap it on the map; wrong taps show the correct one
- [x] **Hot and cold:** guess a country by name; each guess colors it from icy blue to red by distance to the hidden target, and the guess list is sorted by distance
- [x] **Flags:** add flag images (free, public-domain SVGs bundled locally, for example from the `flag-icons` npm package); a flag quiz (see the flag, type the country) and a reverse mode
- [x] **Currencies:** add currency data; a quiz to type the country for a currency, or the reverse
- [x] **Learn mode:** flash a highlighted country and ask for its name (the reverse of the main quiz)
- [x] **Daily challenge:** one seeded puzzle per day (same for everyone), with a streak counter saved in `localStorage`
- [x] **Borders:** name all the neighbors of a given country
- [x] **Size compare:** which of two countries is bigger, by area or population

## Quality
- [x] Best times and scores per quiz in `localStorage` (wrapped in try/catch)
- [x] Accessibility: keyboard play, visible focus, ARIA live announcements for found answers, color contrast checked
- [x] Installable as a home-screen app (PWA manifest plus an offline service worker)
- [x] Playwright regression tests cover every page and mode
- [x] Lighthouse mobile score of 90 or better

## Ideas added by agents
<!-- Agents: add new ideas here -->
- [x] Results card: on 100% runs, add a short confetti-free celebration (pulse the score tile) and show the previous best time beside the new one.
- [x] Home page: a "Continue" row showing the quiz you played most recently (the saved `last` date makes this easy).
- [x] Share text could include a simple row of squares per region on the world quiz (found vs missed), made from plain characters.
- [x] Continent chips could light up automatically to show which continent you're looking at after you pan by hand (today only "All" re-highlights, via the fit button).
- [x] World quiz: a small per-continent counter on each continent chip (for example "Europe 12/45").
- [x] Continent boxes for the world map are worked out from country centres; a hand-tuned box per continent (stored in regions.js) would frame Europe and Oceania more tightly.
- [x] Portrait phones: the hint text under the map is now below the fold; consider a collapsible "How to play" line instead.
- [x] (Already covered: the Daily challenge uses hot and cold rules.) Hot and cold: a "Daily" version with one seeded mystery country per day would tie in neatly with the Daily challenge item.
- [x] Hot and cold: an optional hint after 10 guesses (for example the continent of the mystery country).
- [x] Hot and cold: the header is tall on phones because "Mystery country" takes its own row; it could share the row with the guess count.
- [x] (Done with a direction arrow on each guess.) Hot and cold: island countries never get "Borders it". Treating sea neighbours within ~150 km as close (or showing a direction arrow) would make island targets fairer.
- [x] (Already in place: role="list" rows and the spoken distance.) Make the guess list on Hot and cold a proper list for screen readers (role="list" and announce each new guess's distance).
- [x] Flags: a "Flag → tap the map" version (the place-it mode with a flag instead of a name), as ROADMAP.md suggests.
- [x] Pick the flag: on short phones (iPhone SE) the header with four flag buttons is tall; a compact layout (flags in one row of four) could kick in below ~700 px of height.
- [x] Flags: a "tricky flags" practice set of look-alikes (Chad/Romania, Indonesia/Monaco, Ireland/Côte d'Ivoire, Netherlands/Luxembourg) shown side by side.
- [x] Name the flag: the small text box next to three buttons is tight on a 390 px phone; moving Skip/Give up/Reset to a second row would give the text box the full width.
- [x] Currencies: Oceania has no "name the country" page because only 4 of its currencies are used by just one country. A mixed Oceania + Asia page, or showing the currency code as an extra clue for shared units, could bring it back.
- [x] Pick the currency: show the currency symbol (for example ¥, ₹, €) on each choice button as a second clue; needs a symbol field in countries.js.
- [x] (Done for Learn, Place it, Flags, Currencies and the pick modes.) Learn: a "practice my misses" button on the results card that replays only the places you skipped.
- [x] Learn and Pick the flag/currency: the first question's map glide can start before the page settles on the World page, so the first target sits near the edge; re-frame once fonts have loaded.
- [x] Daily: a small calendar on the home card showing the last 7 days (solved, missed, not played).
- Daily: a second daily puzzle type (for example a daily Borders country or a daily flag) on alternate days.
- Borders: regional versions (Europe, Africa, Asia, Americas), so players can practise one continent's borders.
- Borders: an "easy" round that shows the number of letters or the first letter of each missing neighbour.
- Borders: Brazil shows 9 neighbours because French Guiana (France) is left out on purpose; a small note on the results card could explain this when a player meets it.
- Size compare: an endless "keep going until you're wrong" version, with your longest run as the best score.
- Size compare: a third version by GDP or by coastline length (needs new data in countries.js).
- Size compare: the area and population figures were written from reference knowledge, not downloaded; a one-off check against the UN 2024 table would be worth doing.
- Accessibility: announce each new question in the pick and size modes (today only the result of an answer is read out).
- Accessibility: text-box and card borders are faint (about 1.3:1); a slightly stronger `--line` would help people with low vision.
- Offline: a "Save every quiz for offline" button on the home page (today a quiz works offline only after you've opened it once; all 56 pages are about 32 MB, so it should be opt-in and show progress).
- Offline: each site update clears the saved quizzes, because the whole cache is renamed. Keeping the quiz pages you've already opened and refreshing them in the background would be kinder to people on the go.
- Home page: a small "Install Courter" tip for iPhone users (Share → Add to Home Screen), shown once and dismissible, and hidden when already running as an installed app.
- Performance: the World pages carry about 1 MB of map data inline (about 300 KB compressed). Simplifying the shapes a little, or sharing one world map file between the World pages so it's downloaded once, would make the big pages open faster on slow connections and give Lighthouse more headroom.
- Installed app: the light theme keeps a dark status bar (`black` style); matching it to the theme would look neater.
- Map names: on phones at full view, long names (Democratic Republic of the Congo, Central African Republic) are now hidden until you zoom in, because they no longer fit. Wrapping long names onto two lines, or using a short display form on the map only, would keep more names visible.
- Map names: on the Europe page Russia's name point sits far east, outside the starting view, so Russia shows no name until you pan. Picking the label point inside the visible part of the map would fix this.
- Continue row: it only knows about quizzes you finished (or gave up). Saving `last` when a quiz starts would also catch quizzes you left halfway.
- [x] Continent chips: double-tap zoom and the + / − buttons don't update which chip is lit (only dragging, pinching and the mouse wheel do).
- [x] Learn and other typed modes: the empty status line under the buttons leaves a small gap above the map on phones; hiding it until it has text would give the map a few more pixels.
- [x] World quiz results card: a per-continent breakdown (for example "Africa 50/54") using the new chip counters.
- Learn and other typed modes: the status line now appears after the first answer, which nudges the map down once (about 28 px). Reserving that line inside the map's top edge (as an overlay) would remove the nudge entirely.
- Share text: the continent lines use squares of 10ths; on small continents (Oceania 14) a square per country would be more exact.
- Results card: tapping a continent row could close the card and glide the map to that continent, so you can see what you missed there.
- World map on tall phones: the Europe and Oceania buttons can't frame their continent tightly because the view is much taller than wide (Europe sits at the top with North Africa below). Letting the view scroll a little past the map's top edge, or a slightly wider zoom for those two, would centre them better.
- How to play: the panel could also list the accepted short forms for that page (USA, UK, Ivory Coast, ...), so players don't have to guess which aliases work.
- Hot and cold: a second hint after 20 guesses (for example the first letter of the mystery country).
- Daily: show "with hint" on the home card's Daily tile when today's puzzle was solved with the hint.
- Hot and cold: the arrow follows the flat map, so near the Pacific edge (Fiji, Samoa, Tonga) it can point the long way round. Wrapping across the date line when that is shorter would fix it.
- Hot and cold share text: add the arrow direction for each guess (plain characters such as ↗), so friends can see how you closed in.
- Hot and cold: on phones under 360 px the word "Guesses" is hidden (only the number shows); a small "guesses" label under the number would keep it clear.
- Flag on the map: an "easy" version that shows the continent under the flag, or zooms to the right continent first on the World page.
- Flag on the map: the label "Tap this flag's country" wraps onto three lines beside the flag on phones; a shorter label ("Where is this?") would keep it on one or two.
- Short phones: the compact one-row idea from Pick the flag could also help Pick the currency (two rows of two shorter buttons) and Size compare on iPhone SE.
- Look-alike flags: after a wrong pick, show the two flags side by side for a second with their names under them, so the difference sticks.
- Look-alike flags: a results-card line listing which pairs you mixed up most (for example "Chad ↔ Romania ×2").
- Pick the currency: the symbol can give some answers away (USh is clearly Uganda's shilling); an optional "hard" switch could hide symbols.
- [x] The "Which flag is Chad" prompt on Pick the flag and Look-alike flags has no question mark.
- Currencies: the code line (FJD, NZD) often gives the country away; a "hard" switch could hide it and only ask units that are unique by name.
- Practise misses: remember the last round's misses on the device, so the button can also appear on the home card ("3 to practise") the next day.
- Practise misses: Look-alike flags could offer it too, replaying the groups you mixed up.
- Daily strip: tapping a past day could open that day's puzzle (daily.html?date=...) so you can catch up on missed days (without counting towards the streak).
- First-question framing: the same late-font re-centre could help Hot and cold and the Daily, whose first guess list and header also grow when the font arrives.
