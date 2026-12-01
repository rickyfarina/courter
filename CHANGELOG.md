# Changelog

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
