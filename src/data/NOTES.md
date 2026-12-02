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

## Currencies

Every country has three fields, filled from two tables in `countries.js`
(`CURRENCY_CODE` by country `id`, then `CURRENCIES` by ISO 4217 code), so countries
that share a currency always share identical text:

- `currency`: full English name as commonly written ('Hungarian forint', 'Euro').
- `currencyUnit`: short unit name without the country adjective, Title Case,
  for quiz prompts ('Forint', 'Dollar', 'CFA franc'). Several codes share a unit
  (all the dollars), so a quiz must group or ask by `currencyCode`, not by unit.
- `currencyCode`: ISO 4217 code.

The rule is the official currency in everyday use as of 2026. 143 distinct codes
cover 197 countries. Tricky cases:

| Case | Decision |
|---|---|
| Eurozone, 21 members | Austria, Belgium, Bulgaria (joined 1 Jan 2026), Croatia, Cyprus, Estonia, Finland, France, Germany, Greece, Ireland, Italy, Latvia, Lithuania, Luxembourg, Malta, Netherlands, Portugal, Slovakia, Slovenia, Spain |
| Euro without membership | Andorra, Monaco, San Marino, Vatican City, Montenegro, Kosovo (27 countries in all) |
| Liechtenstein | Swiss franc (CHF), shared with Switzerland |
| US dollar users | Ecuador, El Salvador, Timor-Leste, Palau, Marshall Islands, Micronesia (plus the United States) |
| Australian dollar users | Kiribati, Nauru, Tuvalu (plus Australia) |
| Panama | Balboa (PAB), the official currency, though the US dollar circulates as banknotes |
| Zimbabwe | Zimbabwe Gold, unit 'ZiG', code ZWG |
| Sierra Leone | Leone, code SLE (the redenominated leone, not the old SLL) |
| Venezuela | Bolívar, code VES |
| Palestine | Israeli new shekel (ILS), shared with Israel |
| West African CFA franc (XOF) | Benin, Burkina Faso, Cote d'Ivoire, Guinea-Bissau, Mali, Niger, Senegal, Togo |
| Central African CFA franc (XAF) | Cameroon, Central African Republic, Chad, Republic of the Congo, Equatorial Guinea, Gabon |
| CFA units | Both CFA francs use unit 'CFA franc'; the two codes are not interchangeable |
| East Caribbean dollar (XCD) | Antigua and Barbuda, Dominica, Grenada, Saint Kitts and Nevis, Saint Lucia, Saint Vincent and the Grenadines |
| Own-name dollars | Brunei dollar (BND) and Singapore dollar (SGD) are separate, interchangeable-at-par currencies; Namibian dollar (NAD) is separate from the rand; Taiwan is New Taiwan dollar (TWD) |
| Lesotho, Eswatini | Loti (LSL) and Lilangeni (SZL), both pegged to the rand |
| Bhutan | Ngultrum (BTN) |
| Cuba | Cuban peso (CUP) |
| North Korea | North Korean won (KPW) |
| China | Chinese yuan, unit 'Yuan' (the official name is renminbi) |
| Peru | Sol (PEN), unit 'Sol' |
| Bosnia and Herzegovina | Convertible mark (BAM) |
| Mauritania | Ouguiya (MRU, the new ouguiya) |

Native letters are kept where English commonly uses them (Colón, Córdoba, Guaraní,
Bolívar, Króna, Złoty, Tögrög, Đồng, Tālā, Paʻanga).

## Area and population (`area`, `pop`; used by the Size compare quiz)

Both fields come from the `AREA_POP` table in `countries.js` (`id: [area, pop]`); the build fails if a country is missing
or if two countries share the same area or the same population (a pair with no right answer).

- **Area** is total area in km2 (land + inland water) as commonly listed by the UN Statistics Division and the CIA World
  Factbook, as whole numbers; Vatican City is 0.49 and Monaco 2.02. Where the two disagree by a few hundred km2 one common
  figure is used (the quiz only asks pairs whose areas differ by at least 15%, so such differences never decide a question).
  Finland uses the Factbook's 338,145; Germany 357,114; Spain 505,990 (mainland, Balearics, Canaries, Ceuta and Melilla);
  Japan 377,930; South Korea 100,210; South Africa 1,219,090; Italy 301,340.
- **Population** is the UN World Population Prospects 2024 estimate for mid-2024, rounded to an integer. These are
  estimates, not census counts; they are entered as published rounded figures and the small-country values (Nauru, Palau,
  Tuvalu, Micronesia, Marshall Islands, ...) are the least certain. The quiz compares pairs whose populations differ by at
  least 15%, so a few thousand people either way does not matter. India is ahead of China (about 1.451 billion vs
  1.419 billion), and the page shows them as "1.45 billion" and "1.42 billion". WPP 2024 does not publish Kosovo and
  Taiwan separately (Kosovo is inside Serbia, Taiwan inside China); their figures are national estimates (Kosovo about 1.76
  million, Taiwan about 23.4 million).

Judgement calls, matching what the map draws:

| Country | Figure used | Why |
|---|---|---|
| France | 643,801 km2 (Factbook total: metropolitan France plus the five overseas departments and regions) | The usual "France" total as the site counts it; overseas collectivities (Polynesia, New Caledonia, ...) are not included. Population 64.8 million is France with the overseas departments. |
| Denmark | 42,933 km2 | Without Greenland (2.17 million km2) and the Faroe Islands, as the map shows. Population 5.98 million, also without them. |
| Netherlands | 41,850 km2 | European Netherlands only, not Aruba, Curacao, Sint Maarten or the Caribbean Netherlands. |
| United Kingdom | 243,610 km2 | The UK itself, not Crown dependencies or overseas territories. |
| United States | 9,833,517 km2 | UN / Factbook total area including the Great Lakes and territorial waters of the 50 states and DC (9,147,593 km2 is land only); the territories are not included. China is 9,596,961 km2, so the US is slightly bigger, and the Factbook's older 9,826,675 gives the same order. |
| Morocco | 446,550 km2 | Without Western Sahara (about 266,000 km2), which is left gray on the map. Population is also Morocco proper. |
| Ukraine | 603,550 km2 | Includes Crimea, as internationally recognised (the map shows it as part of Ukraine). The population estimate is the UN figure for Ukraine in those borders. |
| Serbia | 77,474 km2 | Without Kosovo (Kosovo is its own country here: 10,887 km2). |
| Cyprus | 9,251 km2 | The whole island (Republic of Cyprus plus the north), the Factbook / UN figure; the quiz counts Cyprus as a single country. |
| Palestine | 6,020 km2 (West Bank 5,655 + Gaza Strip 365) | The State of Palestine as drawn on the map. Population is the UN estimate for the Palestinian territory. |
| Taiwan | 36,193 km2 | Main island plus Penghu, Kinmen and Matsu. |
| Georgia | 69,700 km2 | Including Abkhazia and South Ossetia, as the map draws them. |
| Azerbaijan | 86,600 km2 | Including Nakhchivan. |
| Russia | 17,098,246 km2 | Including Crimea in the UN figure, as in the Factbook. Russia is the biggest country by area and Vatican City the smallest (0.49 km2). |
| Sudan / South Sudan | 1,861,484 / 619,745 km2 | Post-2011 split. |
| Kazakhstan | 2,724,900 km2 | Factbook figure. |
| Tanzania | 945,087 km2 | Mainland plus Zanzibar. |
| Bahrain, Singapore, Maldives | 765 / 719 / 300 km2 | Commonly listed figures; Singapore's area grows slowly with land reclamation. |

Both numbers describe the whole country as the quiz counts it; dependent territories are never added to the owner.

## Empty slots for later

Nothing is reserved at the moment; add new facts as new fields in `countries.js`.
The quiz pages ignore fields they don't use.

## Borders (`borders.js`, used by the Borders quiz)

`src/data/borders.js` maps each country id to the sorted ids of its land neighbours. It is **generated** by
`node src/tools/make-borders.js` (run by hand, not part of `npm run build`) from world-atlas `countries-50m` using
topojson-client's `neighbors()`: two shapes that share an arc share a land border. Shapes that are not one of our 197
countries (Western Sahara, Northern Cyprus, Somaliland, ...) are ignored. Kosovo is mapped by name to `XKX`, as in the build.
To change an answer, edit the override lists in the script and re-run it; do not edit `borders.js` by hand.

**Rule:** a border counts if it is a border of the country's main (metropolitan) territory, or of an enclave that is an
integral part of the country (Ceuta and Melilla for Spain, Kaliningrad for Russia, Nakhchivan for Azerbaijan, Cabinda for
Angola, Alaska for the US). Overseas territories and dependencies never create a border. Borders that exist only
along a river or at a point still count.

**Overrides applied to the raw 50m result:**

| Change | Pair | Why |
|---|---|---|
| remove | France - Brazil | French Guiana is an overseas department, not metropolitan France. |
| remove | France - Suriname | Same (French Guiana). |
| remove | France - Netherlands | Saint-Martin / Sint Maarten (overseas). Not present in the 50m data; kept as a guard. |
| remove | United Kingdom - Spain | Gibraltar (overseas territory). Not present in the 50m data; kept as a guard. |
| remove | United Kingdom - Cyprus | Akrotiri and Dhekelia (sovereign base areas). Not present in the 50m data; kept as a guard. |
| add | Spain - Morocco | Ceuta and Melilla are integral parts of Spain; the 50m shapes do not share an arc. |
| add | Djibouti - Somalia | The data splits Somaliland from Somalia, so the border meets a shape that is not one of our countries. |
| add | Botswana - Zambia | A river border of about 150 m at the Kazungula quadripoint, too short for the 50m data, but listed by the CIA World Factbook. |

Consequences worth knowing: **Brazil has 9 neighbours here, not 10** (the usual count of 10 includes France via French
Guiana), and Suriname has 2 (Brazil, Guyana). Everything else follows the raw data, which matches common lists. Checked
against common knowledge: China 14, Russia 14 (including North Korea, Lithuania and Poland via Kaliningrad), Germany 9,
France 8, Lesotho 1 (South Africa), Vatican City 1 (Italy), San Marino 1 (Italy), Israel 5 (Egypt, Jordan, Lebanon, Palestine,
Syria), Palestine 3 (Egypt, Israel, Jordan), the United Kingdom 1 (Ireland), and 0 for island nations (Japan, Australia,
Iceland, Cyprus, Taiwan, ...). Western Sahara is not one of our countries, so Morocco and Mauritania do not border each
other here, and Algeria has 6 neighbours. Maritime and bridge links (Bahrain-Saudi Arabia, Denmark-Sweden) do not count.

The quiz only asks about countries with **at least 2** neighbours (a round is 10 of them, chosen at random).
