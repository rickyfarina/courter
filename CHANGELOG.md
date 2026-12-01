# Changelog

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
