// Shared US state data: the 50 states.
//
// Same idea as countries.js: every fact about a state lives here, and the
// quiz pages read from it. Add new fields here (flag, nickname, ...) without
// touching the quiz logic.
//
// Fields:
//   id             2-digit FIPS code, which is the id us-atlas uses for each state
//   name           the full name the states quiz expects
//   abbr           postal code. Stored for future use, NOT accepted as an answer
//                  (two-letter answers would make the quiz trivial and collide, e.g. "IN", "OK")
//   aliases        other names the states quiz accepts
//   capital        the state capital the capitals quiz expects
//   capitalAliases other capital spellings accepted
//   region         always 'us' for now
//   flag           TODO: emoji/image path for a future state-flags quiz (null = not filled yet)
//   currency       not meaningful for states; kept null so every data set has the same shape
//
// "St. Paul" vs "Saint Paul", "Hawaiʻi" vs "Hawaii", spacing and punctuation
// are already handled by the matching rules, so they are not listed as aliases.

const S = (id, abbr, name, aliases, capital, capitalAliases) =>
  ({ id, name, abbr, aliases: aliases || [], capital, capitalAliases: capitalAliases || [], region: 'us', flag: null, currency: null });

module.exports = [
  S('01', 'AL', 'Alabama', [], 'Montgomery'),
  S('02', 'AK', 'Alaska', [], 'Juneau'),
  S('04', 'AZ', 'Arizona', [], 'Phoenix'),
  S('05', 'AR', 'Arkansas', [], 'Little Rock'),
  S('06', 'CA', 'California', [], 'Sacramento'),
  S('08', 'CO', 'Colorado', [], 'Denver'),
  S('09', 'CT', 'Connecticut', [], 'Hartford'),
  S('10', 'DE', 'Delaware', [], 'Dover'),
  S('12', 'FL', 'Florida', [], 'Tallahassee'),
  S('13', 'GA', 'Georgia', [], 'Atlanta'),
  S('15', 'HI', 'Hawaii', [], 'Honolulu'),
  S('16', 'ID', 'Idaho', [], 'Boise'),
  S('17', 'IL', 'Illinois', [], 'Springfield'),
  S('18', 'IN', 'Indiana', [], 'Indianapolis'),
  S('19', 'IA', 'Iowa', [], 'Des Moines'),
  S('20', 'KS', 'Kansas', [], 'Topeka'),
  S('21', 'KY', 'Kentucky', [], 'Frankfort'),
  S('22', 'LA', 'Louisiana', [], 'Baton Rouge'),
  S('23', 'ME', 'Maine', [], 'Augusta'),
  S('24', 'MD', 'Maryland', [], 'Annapolis'),
  S('25', 'MA', 'Massachusetts', [], 'Boston'),
  S('26', 'MI', 'Michigan', [], 'Lansing'),
  S('27', 'MN', 'Minnesota', [], 'Saint Paul'),
  S('28', 'MS', 'Mississippi', [], 'Jackson'),
  S('29', 'MO', 'Missouri', [], 'Jefferson City'),
  S('30', 'MT', 'Montana', [], 'Helena'),
  S('31', 'NE', 'Nebraska', [], 'Lincoln'),
  S('32', 'NV', 'Nevada', [], 'Carson City'),
  S('33', 'NH', 'New Hampshire', [], 'Concord'),
  S('34', 'NJ', 'New Jersey', [], 'Trenton'),
  S('35', 'NM', 'New Mexico', [], 'Santa Fe'),
  S('36', 'NY', 'New York', ['new york state'], 'Albany'),
  S('37', 'NC', 'North Carolina', [], 'Raleigh'),
  S('38', 'ND', 'North Dakota', [], 'Bismarck'),
  S('39', 'OH', 'Ohio', [], 'Columbus'),
  S('40', 'OK', 'Oklahoma', [], 'Oklahoma City'),
  S('41', 'OR', 'Oregon', [], 'Salem'),
  S('42', 'PA', 'Pennsylvania', [], 'Harrisburg'),
  S('44', 'RI', 'Rhode Island', [], 'Providence'),
  S('45', 'SC', 'South Carolina', [], 'Columbia'),
  S('46', 'SD', 'South Dakota', [], 'Pierre'),
  S('47', 'TN', 'Tennessee', [], 'Nashville'),
  S('48', 'TX', 'Texas', [], 'Austin'),
  S('49', 'UT', 'Utah', [], 'Salt Lake City'),
  S('50', 'VT', 'Vermont', [], 'Montpelier'),
  S('51', 'VA', 'Virginia', [], 'Richmond'),
  S('53', 'WA', 'Washington', ['washington state'], 'Olympia'),
  S('54', 'WV', 'West Virginia', [], 'Charleston'),
  S('55', 'WI', 'Wisconsin', [], 'Madison'),
  S('56', 'WY', 'Wyoming', [], 'Cheyenne'),
];
