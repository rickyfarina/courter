# Changelog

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
