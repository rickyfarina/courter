# Changelog

## 2026-12-02 (eighteenth run)

**What changed**
- **The Daily challenge card on the home page now shows your last 7 days.** Under "Today" and "Streak" there's a row of seven small circles, oldest on the left and today on the right (today has a coloured ring). A green circle with a tick means you solved that day's puzzle, a red circle with a cross means you gave up, a dashed circle means you started but didn't finish, and an empty circle means you didn't play. Screen readers read each day out, for example "Wednesday 25 March: solved in 4 guesses".
- **The first question now starts in the middle of the map.** On the World pages for Learn, Pick the flag, Pick the currency and Look-alike flags (and also Borders and Size compare), the map sometimes slid to the first country before the app's font had finished loading. The text at the top then changed size, the map moved, and the country ended up near the edge. Now the map re-centres on the first country once the page has settled. It stops doing this as soon as you touch the map, press a key or answer, so it never moves the map while you're using it.
- **The flag and currency questions now end with a question mark**, for example "Which flag is Chad?" and "Currency of Chad?".
- New automatic tests check the 7-day row (order, colours, spoken labels, fits a phone screen) and that the first country is centred even when the font arrives late. All 64 pages pass.

**What to try**
- Open the home page after playing a few Daily puzzles and look at the row of circles.
- Open World → Learn on your phone. The first outlined country should sit in the middle of the map.

**Known issues**
- The past days in the 7-day row can't be tapped yet.
- Hot and cold and the Daily don't get the late-font re-centre (they don't zoom to a country at the start, so it matters less).

## 2026-12-02 (seventeenth run)

**What changed**
- **Currencies now has an Oceania page, and every Currencies page asks many more.** Before, a currency was only asked if no other country on the map had a currency with the same name, so every "Dollar", "Franc" or "Peso" was left out. Now a currency is asked as long as no other country on the map uses that exact currency. When two different currencies share a name, the currency's three-letter code is shown in small grey letters under it (for example "Dollar" with "FJD" under it), so you know which one is meant. Shared currencies like the euro, the US dollar and the Australian dollar are still left out. New counts: World 135 (was 60), Western Hemisphere 26 (was 11), Africa 40 (was 18), Europe 17 (was 11), Asia 47 (was 22), and Oceania 7 (new). That's 64 pages in all.
- **"Practise misses" on the results card.** After a round of Learn, Place it, Flag on the map, Name the flag, Currencies, Pick the flag or Pick the currency, if you missed anything, the results card has a "Practise misses (3)" button. It starts a short round with only the places you missed. A practice round doesn't change your best score, and its results card says "(practice)". If you still miss some, you can practise those again. "Play again" or Reset goes back to the full quiz. On World pages the continent counters count only the practice places.
- New automatic tests check the code line on every currency question, and play a practice round on every page that has the button (including checking that your best score is untouched). All 64 pages pass.

**What to try**
- Home page → Currencies → Oceania. Then try World and look for the dollars and francs.
- Play Europe → Learn, skip three countries, tap Give up, then tap "Practise misses (3)".

**Known issues**
- The code under a shared name is a strong clue (FJD is clearly Fiji's).
- Practise misses isn't on Look-alike flags, Hot and cold, Borders or Size compare yet.

## 2026-12-02 (sixteenth run)

**What changed**
- **A new game: Look-alike flags.** Some flags are nearly twins: Chad and Romania, Indonesia and Monaco, Ireland and Côte d'Ivoire, the Netherlands and Luxembourg, and more (19 groups in all). This page names a country, outlines it on the World map, and shows its flag next to the flags it's most often confused with, so you have to spot the small difference. A round is 20 questions. Groups have 2, 3 or 4 flags, so you'll see 2 to 4 choices. A wrong pick tells you whose flag you tapped. The same group never comes up twice in a row. Find it on the home page under Flags → "Look-alike flags". That's 63 pages in all.
- **Pick the currency now shows the symbol too.** Each choice shows the currency's name with its symbol underneath in smaller grey text, for example "Forint / Ft" or "Dollar / NZ$". The message after you answer includes it as well ("Hungarian forint (Ft)"). Screen readers say "Forint, symbol Ft". Where the symbol is the same as the name (Zimbabwe's ZiG) it's only shown once.
- Every country now has a currency symbol in the data. Where the usual symbol is in a script many phones can't show, a common Latin form is used instead (for example "Tk" for the taka, "KHR" for the Cambodian riel).
- New automatic tests play Look-alike flags rounds to 20/20, check every question's flags come from one group, and check the symbols on Pick the currency. All 63 pages pass.

**What to try**
- Home page → Flags → Look-alike flags → World. Look closely at Chad, Romania, Andorra and Moldova.
- Open Pick the currency for Africa and see whether the symbols help.

**Known issues**
- Some symbols (₡, ₲, ₼, ₾, ₸ and similar) come from your phone's own fonts rather than the app's font, so they may look slightly different from the text around them.
- The symbol sometimes gives the answer away (USh can only be Uganda's shilling).
- With 19 groups and 20 questions, one group always comes up twice in a round (never back to back).

## 2026-12-02 (fifteenth run)

**What changed**
- **A new game: Flag on the map.** It works like Place it, but instead of naming a country, the top of the screen shows a flag, and you tap that flag's country on the map. A wrong tap still tells you how far off you were, which way to go, and whether you're getting warmer or colder. After 3 wrong taps the answer is shown in red. The country's name only appears after you've answered. It's there for the World and the five regions, under "Tap the flag's country" in the Flags card on the home page. That's 6 new pages, 62 in all.
- **Pick the flag gives the map more room on shorter screens.** When the screen is less than about 700 points tall (iPhone SE, and also an iPhone 14 Pro in Safari once the address bar is counted), the four flag choices now sit in one row instead of a 2×2 grid, and the map grows to fill the space. On an iPhone SE the map went from about 250 to about 325 points tall and now fits on screen without scrolling. Taller screens and computers look the same as before. Pick the currency and Size compare are unchanged.
- New automatic tests play every Flag on the map page from start to finish, check that the flag never gives away the name, and check the one-row flag layout on a small screen. All 62 pages pass.

**What to try**
- Home page → Flags → "Tap the flag's country" → Europe. Try tapping a wrong country first to see the hints.
- Open Pick the flag on your phone: the four flags should be in one row, with a bigger map below.

**Known issues**
- On Flag on the map, the words "Tap this flag's country" wrap onto three short lines next to the flag on phones. They're readable but a bit cramped.
- On phones the flags in Pick the flag are now a little smaller (about 40 points tall) because they share one row.

## 2026-12-02 (fourteenth run)

**What changed**
- **Hot and cold and the Daily challenge have a shorter header on phones.** The "Mystery country" box used to take a whole line of its own. It now sits on the same line as the guess count and the timer, and the colour bar that shows how close you are is a thin strip just under that line. That gives the map about one more line of room. On phones the box just says "Mystery", and once you use the hint, the hint ("Hint: it's in Africa") takes its place.
- **Every guess now has an arrow pointing towards the mystery country.** It shows beside the distance in the list and after the message under the text box, for example "Cold — 9,340 km away →". This helps most when the mystery country is an island, which never gets "Borders it". Screen readers say the direction in words ("…, to the south-west"), and tapping a guess shows it too ("Costa Rica — 9,340 km east").
- The "How to play" card for both games mentions the arrow.
- New automatic tests check the new header (no sideways scrolling, the box sits in the stats line) and that every arrow points the right way, including after reopening the Daily.

**What to try**
- Open Hot and cold on your phone, make a few guesses and follow the arrows. After 10 guesses, tap Hint and see it replace "Mystery" in the box.

**Known issues**
- The arrow follows the flat map. Near the edge of the map in the Pacific (Fiji, Samoa, Tonga) it can point the long way round.
- On very narrow phones (under 360 px wide) the word "Guesses" is hidden and only the number shows.

## 2026-12-02 (thirteenth run)

**What changed**
- **A "How to play" button on every quiz.** The help text used to sit under the map, where on phones nobody scrolled to it. Now there's a round question-mark button next to the light/dark button at the top. Tap it and a small card with the rules slides over the top of the map (the map doesn't move). Close it with the ✕, by tapping the button again, by tapping anywhere else, or with Escape. The first time you open a quiz, the button has a small pulsing dot so you notice it; the dot goes away once you've opened it.
- **Hot and cold and the Daily challenge: an optional hint.** After 10 guesses a "Hint" button appears beside "Mystery country". Tap it to see which continent the mystery country is in, for example "Hint: it's in Africa". Using it doesn't change your score, but the results card says "Hint used" and the shared text says "(with hint)". On the Daily, the hint is remembered for the rest of the day.
- **Continent buttons on the World map frame each continent better.** Each continent now has its own hand-set frame instead of one worked out from country centres.
- Long quiz titles now shorten with "…" instead of pushing the buttons off the top row.
- New automatic tests check the How to play card (opens, closes every way, doesn't move the map, the dot goes away) and the hint (appears at 10 guesses, names the right continent, Reset hides it, "(with hint)" in the share text, remembered on the Daily).

**What to try**
- Open any quiz on your phone and tap the question-mark button at the top right.
- Play Hot and cold, make 10 guesses, then tap Hint.
- On World → Countries, tap Europe, then Oceania.

**Known issues**
- On a tall phone the Europe frame also shows North Africa below Europe, and the Oceania frame shows South-East Asia above Australia, because the map view is much taller than it is wide.
- Samoa, Tonga and Kiribati sit at the far edge of the World map, so the Oceania button doesn't show them (as before).

## 2026-12-02 (twelfth run)

**What changed**
- **Score by continent on the results card.** When you finish or give up on a World page, the results card now shows a small row for each continent, for example "Europe 20/45", with a thin bar. A continent you completed turns green. It shows on the same World pages as the continent counters (countries, capitals, Place it, Learn, flags and currencies).
- **The Share button includes it too.** On those pages, the copied text now has one line per continent with ten squares, filled green for how much you got, for example "Europe 🟩🟩🟩🟩⬜⬜⬜⬜⬜⬜ 20/45".
- **Continent buttons now follow every kind of zoom.** Double-tapping the map and the + / − buttons now light up the continent you end up looking at (or "All" when you zoom right out). Before, only dragging, pinching and scrolling did.
- **A little more map on phones.** On Learn, Place it, the flag and currency pages, the empty line under the buttons no longer takes space before your first answer.
- New automatic tests check the continent rows, the share lines, and the buttons following + / − and double-tap. All 56 pages pass.

**What to try**
- Open World → Countries, type a handful of countries from different continents, then tap Give up. Look at the rows under "Best", then tap Share and paste it into a note.
- On the World map, tap Europe, then press − a few times: "All" should light up. Double-tap on Africa: the Africa button should light up.

**Known issues**
- On Learn and similar pages, the map moves down once (by about one line of text) when the first message appears under the buttons. After that it stays put.

## 2026-12-02 (eleventh run)

**What changed**
- **Continent buttons now keep score.** On the World pages, each continent button above the map shows how many you've found there, for example "Europe 12/45". When you finish a continent, its number turns green. This works on every World page with a found list: countries, capitals, Place it, Learn, the flag and currency quizzes. It doesn't show on Hot and cold, the Daily challenge or Borders, where it wouldn't mean anything.
- **The continent buttons follow the map.** If you drag, pinch or scroll the map by hand, the button for the continent you're looking at lights up once you stop. If you zoom all the way out, "All" lights up. Over open sea, none does.
- **More room to type on phones.** In Learn, Name the flag, Name the country (currencies) and Borders, the text box now has a full line to itself. Skip, Give up and Reset sit in a row underneath as three equal buttons. Computers keep the single row.
- Fixed a home-page test that sometimes failed for no real reason (the Play again row).
- New automatic tests check the continent counters, the buttons following the map, and the new phone layout. All 56 pages pass.

**What to try**
- Open the World countries quiz, type a few European countries and watch "Europe 0/45" count up. Then drag the map over to Africa and let go: the Africa button should light up.
- Open Learn → Europe on your phone: the text box should run the full width, with the three buttons below.

**Known issues**
- Double-tapping the map or using the + / − buttons doesn't change which continent button is lit. Only dragging, pinching and scrolling do.
- On Learn pages there's still a small empty gap between the buttons and the map on phones.

## 2026-12-02 (tenth run)

**What changed**
- **Zooming feels better (brought over from the overnight build).**
  - Country names now sit right in the middle of their country at every zoom level. They used to drift down as you zoomed in.
  - Each name is placed in the roomiest spot inside the country, not at the shape's centre. The centre could land outside the country: the United States' name used to land in Canada, and Chile's in Argentina.
  - Pinching follows your fingers: the spot between them stays under them, even if you slide while you pinch.
  - The invisible tap circles around tiny countries no longer grow when you zoom in far. They used to cover the neighbours (Slovenia's covered part of Austria). They disappear once the country is big enough to tap directly.
  - Names stay the same size on screen on every page. On phones, a name is shown only when it fits across its country, so long names like "Democratic Republic of the Congo" appear once you zoom in.
- **Results card:** when you beat your best, it now shows what you beat, for example "New best! Was 1:40" or "New best! Was 31 / 45". On a perfect run, the score tile gives a short pulse.
- **Home page:** a new "Play again" row at the top takes you straight back to the quiz you played last, with when you played it (today, yesterday, 3 days ago). It's hidden until you've finished a quiz.
- The automatic tests now also check names stay centred while zooming, pinch and double-tap zoom, the tap circles, the "Was …" line, the pulse and the Play again row. All 56 pages pass.

**What to try**
- Open Europe on your phone, type a few countries, then pinch in on them while sliding your fingers. The map should stay under your fingers and the names in the middle.
- Finish any quiz, then go back to the home page: the Play again row should point to it.
- Play a small quiz (Oceania) twice to 100%, faster the second time, and watch for "New best! Was …".

**Known issues**
- On phones at full view, a few big countries now show no name until you zoom in a little (for example Mauritania and South Africa on the Africa page), because the name doesn't fit inside them.
- On the Europe page Russia's name only shows after you pan east.
- The Play again row only remembers quizzes you finished or gave up, not ones you left halfway.

## 2026-12-01 (ninth run)

**What changed**
- **Courter can now be installed on your phone like an app.** It has its own icon: a purple globe with an amber dot on a dark tile. Once installed, it opens full screen, without the browser bars.
- **It works offline.** The home page is saved the first time you visit. Every quiz you open is saved too. After that, those pages open and play with no signal at all, for example on a plane or the Underground.
- When the site is updated, your phone picks up the new version the next time you open it with a connection.
- **The font is now part of the site.** Courter no longer downloads its font from Google, so nothing at all is loaded from any other website. The look is unchanged.
- Each page now has a short description, which search engines and link previews show.
- **Speed and quality check:** Google's Lighthouse test now runs with `npm run lighthouse`. In its phone test, every category on every page checked scores 90 or more.
  - The home page and Europe score 100 across the board.
  - The big World pages and the Daily challenge score 91 to 96 on speed.
- The automatic tests now also check:
  - the app icons;
  - the install details;
  - that nothing is fetched from another website;
  - that the home page and a quiz still work with the internet switched off.
- All 56 pages pass.

**What to try**
- On iPhone: open the site in Safari, tap Share, then Add to Home Screen. Open Courter from the new icon.
- Open a quiz or two, then switch on Airplane mode. The home page and those quizzes should still open and play.

**Known issues**
- A quiz you have never opened isn't available offline yet. Open it once while you have a connection.
- Each time the site is updated, the saved quizzes are cleared and saved again as you open them.
- The World pages and Daily challenge carry a lot of map data. On a slow connection they take a few seconds to open the first time, and their Lighthouse speed score sometimes dips just under 90 on a single run.
- In the installed app, the top status bar stays dark even in the light theme.

## 2026-12-01 (eighth run)

**What changed**
- New game: **Size compare**, in two versions, with its own card on the home page after Borders.
  - **By area:** two countries are shown, each outlined on the map in its own colour (purple and amber) that matches the little square on its button. Tap the bigger one.
  - **By population:** the same, but tap the one with more people.
  - After you answer, both numbers appear (for example "17,098,246 km²" or "1.45 billion"), with a line such as "Russia is 1.7× bigger". The right one turns green, and a wrong pick turns red. The next pair comes up after about a second and a half.
  - A round is 15 pairs. The bigger one is never more than 8 times the smaller one and never less than 1.15 times, so it's never a coin toss. About half the pairs come from the same continent. Keys 1 and 2 also work on a computer. It has Skip, Give up, Reset, a timer, a results card, a share button and a best score.
- Every country now has its area and population stored with the site. The populations are the UN's 2024 estimates. The judgement calls (for example France includes its overseas departments, and Denmark leaves out Greenland) are written in src/data/NOTES.md.
- **Accessibility:**
  - Screen readers now hear each answer as you find it (for example "France. 12 of 45."), plus your Hot and cold guesses and a summary when you finish.
  - Every button shows a clear purple outline when you move around with the Tab key.
  - The pick games and Size compare can be played with only a keyboard.
  - If your phone is set to reduce motion, the map jumps instead of gliding.
  - In the light theme, the green and red text is a little darker so it's easier to read. The map colours are unchanged.
- The automatic tests now run an accessibility checker on 10 page states in both themes, plus keyboard-only tests. A colour check (`npm run contrast`) confirms every important text colour is readable. All 56 pages pass.
- Fixed a test that sometimes failed for no good reason: it flagged the Bolivian "Boliviano" as giving away the answer.

**What to try**
- Open Size compare → By population from the home page. Some pairs are surprising, such as Nigeria vs Russia.
- On a computer, open Europe and press Tab a few times. Every button should get a purple outline.
- Switch to the light theme and check that the "Best" lines on the home page are easy to read.

**Known issues**
- The area and population numbers were written in from reference knowledge rather than downloaded. The big countries were checked by hand, but a few small island nations could be slightly off.
- When a new question appears in the pick games, screen readers aren't told. They do hear the result of each answer.
- The text box now shows its purple focus outline as soon as a quiz opens, because it's ready for typing.

## 2026-12-01 (seventh run)

**What changed**
- New game: **Daily challenge**. It has its own card at the top of the home page. Each day there's one mystery country, and everyone gets the same one. You play it like Hot and cold: type countries, and each guess is coloured by how close it is. No country comes up twice within 197 days.
  - Once you find it or give up, today's puzzle is locked. Come back later and you'll see your finished map and guesses. If you leave halfway, your guesses are still there when you come back.
  - Solve it on days in a row to build a **streak**. Giving up or missing a day resets the streak to 0. Your best streak is kept.
  - The results card shows your streak and how long until the next puzzle. Share copies "Courter Daily #N" with your coloured squares and streak. The home card shows today's result ("solved in 4 guesses", "missed" or "not played") and your streak.
  - Daily #1 is 1 December 2026. The day changes at midnight on your phone's clock.
- New game: **Borders**. Its card is on the home page, after Hot and cold. A country is outlined on the map. Type the names of all the countries it shares a land border with, with no need to press Enter. A round is 10 countries. Each neighbour you find lights up green. When you've named them all, the next country comes up. **Skip** shows the ones you missed in red, then moves on. **Give up** ends the round, and the results card lists the missed neighbours by country.
- The list of land borders is stored with the site. It counts only the main part of each country, plus places such as Ceuta (Spain, bordering Morocco) and Kaliningrad (Russia, bordering Poland and Lithuania). Overseas territories don't count, so **Brazil has 9 neighbours, not 10**: France (French Guiana) is left out. Every judgement call is written in src/data/NOTES.md.
- The automatic tests now cover both new games, including streaks over several days and a full Borders round. That makes 54 pages in all, and every one passes.

**What to try**
- Play today's Daily challenge, then go back to the home page and check the card shows your result. Come back tomorrow for a new one, and check your streak goes up to 2.
- Open Borders and try a big one like China (14 neighbours) if it comes up.
- In Borders, type a country that isn't a neighbour on purpose: nothing happens. Press Enter and it says "Not a neighbour".

**Known issues**
- The Daily challenge uses the date on your phone, so friends in other time zones switch puzzles at different times.
- Daily streaks are saved only on one device. Playing on a different phone or browser starts a new streak.
- In Borders, the text box shares its row with three buttons, so it's a bit narrow on a phone, as in Learn.
- One automatic test of the Daily home card could read empty saved data when run alongside all the others, even though the page itself was fine. The test now re-opens the page once in that case. If it ever fails again, it's worth a closer look.
- The Borders best score is just how many neighbours you found, and rounds have different totals. So a round with more neighbours makes a new best easier.

## 2026-12-01 (sixth run)

**What changed**
- New game: **Learn**. One country is outlined on the map and the map moves to show it. Type its name, with no need to press Enter. It works for the World, each of the five regions, and the US states. Only the outlined place counts. **Skip** shows the answer in red and moves on. **Give up** ends the quiz. It has the usual timer, results card and best score.
- New game: **Currencies**, in two versions. The home page has a new Currencies card with both.
  - **Name the country:** a currency appears at the top, for example "Forint". Type the country that uses it. Only currencies used by just one country on that map are asked, so there is always exactly one right answer. The euro, the US dollar and the CFA franc are left out, and so is "Dollar" on the World page, since many countries use a dollar. That leaves 60 on the World page, 11 to 22 on the regional pages. Oceania has no page for this version, because only 4 of its currencies are unique there.
  - **Pick the currency:** a country is named and outlined on the map. Pick its currency from four choices. The four are always different, and on the World page the wrong ones come from the same continent. After you pick, the full name appears, for example "Hungary: Hungarian forint". On a computer, keys 1 to 4 also pick.
- Every country now has its currency stored with the site: the full name, a short name and the three-letter code. The judgement calls are written down in src/data/NOTES.md. For example, Bulgaria uses the euro from January 2026, and Zimbabwe uses the ZiG.
- The automatic tests now play every new page to 100%. That makes 52 pages in all.

**What to try**
- Open Learn → Europe and name the outlined countries. Try typing a neighbour's name on purpose: nothing happens.
- Open Currencies → Asia and see how many you know. Skip one to see its answer and the full currency name.
- Open Pick the currency → World. The wrong choices come from the same continent, so it's harder than it looks.

**Known issues**
- On the World page of Learn and Pick the currency, the first outlined country can sit near the edge of the map until you answer the first question.
- In Name the country, some answers are harder than others. "Pound" on the Europe page means the UK, but on the World page "Pound" isn't asked, because Egypt, Lebanon and others use pounds too.
- Currency names follow the usual English names. A few have local spellings with accents (Złoty, Tālā), but you never have to type them.

## 2026-12-01 (fifth run)

**What changed**
- New game: **Flags**, in two versions, for the World and each of the five regions. The home page has a new Flags card with both.
  - **Name the flag:** a flag appears at the top. Type its country, with no need to press Enter, and the country lights up green on the map, which glides there. Only the country of the flag on screen counts. **Skip** shows the answer in red and moves on. **Give up** ends the quiz.
  - **Pick the flag:** the app names a country and outlines it on the map. Pick its flag from four choices. A wrong pick turns red, the right flag turns green, and the country counts as missed. On the World page the wrong choices come from the same continent, so it's harder. Look-alike flags (for example Chad and Romania) are never offered together. On a computer, keys 1 to 4 also pick.
- All 197 flags are stored with the site (from the free flag-icons collection, MIT licence), so the quizzes work offline and show the same flags on every phone and computer.
- Both flag games have the usual results card, best scores on the home page, Reset and a timer.
- The automatic tests now also check every page for errors, play all the new flag pages to 100%, and check that all 197 flag pictures load.

**What to try**
- Open Flags → Europe from the home page and name a few flags. Try typing a different country's name on purpose: nothing happens until you type the right one.
- Try "Niger" when the flag is Niger's. It waits a moment in case you meant Nigeria, just like the other quizzes.
- Open Pick the flag → World and pick a wrong flag on purpose to see the red and green answer.

**Known issues**
- In Pick the flag, the top of the page (question, buttons and four flags) is quite tall. It fits on an iPhone 14 Pro, but the map would be squeezed on a smaller phone such as an iPhone SE.
- In Name the flag, the text box shares its row with three buttons, so it's a bit narrow on a phone.
- The flag pictures were checked to match the right countries by name, but not every one was looked at by eye.

## 2026-12-01 (fourth run)

**What changed**
- New game: **Hot and cold**. The app hides a mystery country. Type any country to guess. Each guess lights up on the map in a colour that shows how close it is: dark red if it shares a border with the mystery country, then orange, yellow, blue, and pale icy blue if it's on the other side of the world. Under the map, your guesses are listed closest first with the distance in km. Tap a row to jump to that country on the map. Guess the mystery country and it turns green.
- Hot and cold has its own card on the home page, which shows your best result (fewest guesses). The results card shows how many guesses you made, your time and your closest miss. Share copies a row of coloured squares, one per guess.
- New icons. The map's +, − and "fit" buttons, the theme button, the home-page cards and the "place it" hints now all use one matching set of simple line icons instead of text symbols.
- The map's zoom buttons are bigger (44 px), so they're easier to hit with a thumb.
- Tapping the sun/moon theme button while typing no longer closes the phone keyboard.

**What to try**
- Open Hot and cold from the home page. Start with a big country (Russia, Brazil) and follow the colours towards red.
- Tap a row in the guess list to see that country on the map.
- Win a round, then check the home page shows "Best N guesses".
- Start typing a country, tap the theme button, and check the keyboard stays open.

**Known issues**
- Distances are measured between the nearest borders, so an island country never "borders" anything. Its neighbours across the sea show as orange instead (for example Cyprus and Turkey are 100 km apart).
- On a phone, the top of the Hot and cold page is a little tall, because "Mystery country" sits on its own row. The map is a bit shorter on this page so that a few guesses fit below it.
- The theme-button keyboard fix was tested in a desktop browser that pretends to be a phone, not on a real iPhone yet.

## 2026-12-01 (third run)

**What changed**
- The map is much taller on a phone held upright: about half the screen instead of a thin strip. The map is no longer squashed or stretched. It starts zoomed in just enough to fill that space, so you see the middle of the map first. Drag to see the rest.
- The world quizzes (countries, capitals and place it) have a row of continent buttons above the map: All, Americas, Europe, Africa, Asia and Oceania. Tap one and the map glides to that continent. The keyboard stays open while you do this, so you can keep typing.
- Country borders and the dotted rings around tiny countries now stay thin when you zoom in, on every page. Before, only the world map did this.
- Finding a place now looks better. The country fills with green quickly and a ring ripples out from it. When you get every answer, a wave sweeps across the map from left to right before the results card appears.
- With "Reduce Motion" turned on, there's no ripple or wave, and the results card appears straight away.

**What to try**
- Open the World countries quiz on your phone and tap through the continent buttons.
- Type a few countries and watch for the ripple. Zoom right in and check the borders stay thin.
- Finish a small quiz (Oceania has 14) to see the wave.

**Known issues**
- The "All" view on a phone held upright shows the middle of the world, not the whole thing. Pinch out or tap − to see it all.
- The Oceania view leaves out a few far-east islands (Samoa, Tonga), because the map wraps around there.
- The text under the map now sits lower on the page. Scroll down to read it.

## 2026-12-01 (second run)

**What changed**
- New home page. Each kind of game (Countries, World capitals, United States, Place it) now has its own card with an icon, a one-line description and a button for each region. The World quiz is the big coloured button at the top of each card.
- Your best scores now show on the home page. A finished quiz shows a green tick and your best time. A quiz you didn't finish shows your best score, for example "Best 47/54". A small badge at the top counts how many quizzes you've finished.
- New results screen. When you finish, give up, or reach the end of a "place it" quiz, a card slides up showing your score, time and percentage, whether you beat your best, and a list of what you missed.
- The results card has three buttons. **Play again** starts over. **Share** copies a short summary of your result so you can paste it into a message. **Close** hides the card so you can study the red countries on the map; the "Give up" button then turns into **Results** and brings the card back.
- Best scores are saved only on your phone. Nothing is sent anywhere.

**What to try**
- Finish or give up on a quiz, then go back to the home page and look for your score on that quiz's button.
- Tap Share on the results card, then paste into Messages or Notes.
- Play the same quiz again and beat your time, and check that it says "New best!".

**Known issues**
- In the light theme the green "best time" text is a little faint. It's on the ideas list to fix.
- "Western Hemisphere" wraps onto two lines on the home page buttons. That's on purpose so the name isn't cut off.

## 2026-12-01

**What changed**
- All the work from the first overnight build is now on the `courter/continuous` branch: 21 quizzes (countries, world capitals, US states, US capitals, and "place it on the map"), a home page, and a test that plays every page to 100%.
- New look. Every page now shares one style file (`docs/courter.css`), so colours, spacing, corner rounding and text sizes are the same everywhere. The font is Outfit (a free Google Font), and buttons and highlights use one bold violet colour.
- Dark theme is the default. A sun/moon button in the top-right corner of every page switches to the light theme. Your choice is remembered on your device. If you've never chosen, the app follows your phone's light/dark setting.
- If your phone has "Reduce Motion" turned on, the animations are switched off.

**What to try**
- Open any quiz and tap the sun/moon button. Reload the page and check it remembers.
- Play a quiz in both themes and check that found (green), missed (red) and untouched countries are easy to tell apart.

**Known issues**
- If you're offline, the font falls back to your phone's normal font. Everything else works.
- Tapping the theme button while typing closes the keyboard. Tap the text box again to carry on.
- The map's + / − buttons are still a bit small (36 px). That's listed as an idea in the backlog.
