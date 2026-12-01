# Data notes: decisions behind the answers

This file explains judgement calls in `countries.js` and `us-states.js`. If you
change an answer there, update this file too.

## How matching works (applies to every quiz)

An answer counts only if it is the same as the stored name or one of its aliases
after these clean-ups (the code is in `src/match.js`):

- Case and accents are ignored: `bogota` = `Bogotá`, `chisinau` = `Chișinău`.
- Punctuation and spaces are ignored: `Port au Prince` = `Port-au-Prince`,
  `Sanaa` = `Sana'a`, `Washington DC` = `Washington, D.C.`, `Ndjamena` = `N'Djamena`.
- `&` = `and`, a separate word `St` = `Saint` (`St. Paul` = `Saint Paul`,
  `St. Kitts and Nevis` = `Saint Kitts and Nevis`), and a leading `The` is dropped.

There is no partial or fuzzy matching. `St Kitts`, `Congo`, `Korea`, `Guatemala`
(for Guatemala City) and `Salt Lake` (for Salt Lake City) do not count.

Ignoring spaces is new compared with the original handoff. It was added so that
capitals with apostrophes and hyphens (`Sana'a`, `Nuku'alofa`, `N'Djamena`,
`Port-au-Prince`) can be typed either way. It does not let shorter names through.

## World capitals: one primary capital per country

The **primary** capital is what the quiz shows after you get it or give up. The
**also accepted** names count as correct too. A country lights up once, whichever
of its names you type.

| Country | Primary | Also accepted | Why |
|---|---|---|---|
| Bolivia | Sucre | La Paz | Sucre is the constitutional capital; La Paz is the seat of government. |
| South Africa | Pretoria | Cape Town, Bloemfontein | Three capitals: executive (Pretoria), legislative (Cape Town), judicial (Bloemfontein). Pretoria is the one most lists use. |
| Eswatini | Mbabane | Lobamba | Mbabane is the administrative capital; Lobamba is the royal and legislative capital. |
| Benin | Porto-Novo | Cotonou | Porto-Novo is the official capital; Cotonou is the seat of government. |
| Côte d'Ivoire | Yamoussoukro | Abidjan | Yamoussoukro is the official capital; most government offices are in Abidjan. |
| Burundi | Gitega | Bujumbura | Gitega became the political capital in 2019; Bujumbura is the former capital and economic capital. |
| Tanzania | Dodoma | Dar es Salaam | Dodoma is the official capital; Dar es Salaam was the capital until 1996 and still hosts many offices. |
| Netherlands | Amsterdam | The Hague | Amsterdam is the constitutional capital; The Hague is the seat of government. |
| Malaysia | Kuala Lumpur | Putrajaya | Kuala Lumpur is the official capital; Putrajaya is the administrative centre. |
| Sri Lanka | Sri Jayawardenepura Kotte | Kotte, Colombo | Kotte is the legislative capital; Colombo is the executive and commercial capital. "Kotte" is the common short form. |
| Palestine | Ramallah | East Jerusalem | Ramallah is the administrative seat of the Palestinian Authority; East Jerusalem is the declared capital. Ramallah is primary because it is what most quizzes ask for. |
| Israel | Jerusalem | (none) | Israel's designated capital and seat of government. Tel Aviv is not accepted, because it is not a capital, even though many embassies are there. |
| Equatorial Guinea | Malabo | Ciudad de la Paz | The government has been moving to the new planned city of Ciudad de la Paz; Malabo is still what nearly every source lists. |
| Indonesia | Jakarta | Nusantara | A law makes Nusantara the future capital, but the move is not complete. |
| Kazakhstan | Astana | Nur-Sultan | The city was called Nur-Sultan from 2019 to 2022. |
| Myanmar | Naypyidaw | Nay Pyi Taw, Naypyitaw | Common alternative spellings. Yangon (the former capital) is not accepted. |
| Mongolia | Ulaanbaatar | Ulan Bator | Older English spelling. |
| Ukraine | Kyiv | Kiev | Older English spelling. |
| Kosovo | Pristina | Prishtina | Albanian spelling. |
| Albania | Tirana | Tirane | Albanian spelling. |
| Switzerland | Bern | Berne | French/older English spelling. Switzerland has no official capital by law; Bern is the "federal city". |
| Kiribati | South Tarawa | Tarawa | Tarawa is the atoll; South Tarawa is the capital area on it. |
| Nauru | Yaren | (none) | Nauru has no official capital; Yaren is the de facto seat of government. |
| United States | Washington, D.C. | Washington | Plain "Washington" is common usage. |
| Luxembourg, Djibouti, San Marino | same as the country | "Luxembourg City", "Djibouti City", "City of San Marino" | The capital shares the country's name. |
| Monaco, Singapore, Vatican City | same as the country | (none) | City-states. |

Deliberately **not** accepted: wartime or temporary seats of government
(Port Sudan for Sudan, Aden for Yemen), former capitals (Yangon, Rio de Janeiro,
Almaty, Lagos), and shortened names (`Guatemala`, `Panama`, `Mexico`, `Kuwait`,
`Delhi`) where the capital's full name is "X City" or "New X".

## Country names

The country-name aliases are unchanged from the original handoff (USA/US/America,
UK/Great Britain, Ivory Coast, Cabo Verde, Swaziland, DRC/Congo-Kinshasa/DR Congo,
Congo-Brazzaville, Czech Republic, Burma, East Timor, Turkiye, UAE, Holy See,
Federated States of Micronesia).

## US states

- Accepted aliases: `Washington State` and `New York State` (common ways of saying
  you mean the state, not the city). `Hawaiʻi` (with the okina) already matches.
- Two-letter postal codes (`NY`, `CA`) are **not** accepted. They would make the
  quiz trivial, and many are also ordinary words ("IN", "OK", "OR", "ME").
  They are stored in the `abbr` field for a possible future quiz.
- Washington, D.C. is not a state; it is drawn gray. Territories (Puerto Rico,
  Guam, etc.) are not on the map, because the Albers USA projection has no
  space for them.

## US state capitals

All 50 are the current official capitals, with full names required:
`Salt Lake City`, `Jefferson City`, `Oklahoma City`, `Carson City`, `Little Rock`,
`Baton Rouge`, `Des Moines`, `Santa Fe`. `St. Paul` and `Saint Paul` both work
through the normal `St` = `Saint` rule.

## Flags

Each country has an `iso2` code (lowercase ISO 3166-1 alpha-2, set by a lookup
table in `countries.js`) and `flag: 'flags/<iso2>.svg'`. Kosovo is `xk`, which is
not an official ISO code but is the one flag-icons uses. The images come from the
[flag-icons](https://github.com/lipis/flag-icons) npm package (MIT licence, 4x3
SVGs). The build checks that every code has a file, then copies exactly those 197
files and the package's LICENSE into `docs/flags/`. US states have `flag: null`.

## Empty slots for later

Every entry has `currency: null`. Fill it in the data file when building a
currency quiz; the quiz pages ignore fields they don't use.
