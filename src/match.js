// The answer-matching rule, shared by the build (to catch duplicate answers)
// and by every quiz page (the build pastes this function into the page).
//
// Two answers match only if they are identical after these clean-ups:
//   - upper/lower case, accents (é -> e), and the okina in Hawaiʻi are ignored
//   - "&" counts as "and"
//   - punctuation (. , ' - ( ) /) and spaces are ignored, so "Port-au-Prince",
//     "Port au Prince" and "Portauprince" are the same, as are "Sana'a" and "Sanaa"
//   - a separate word "St" counts as "Saint"
//   - a leading "The" is dropped ("The Gambia" = "Gambia")
// Nothing else: there is no fuzzy or partial matching, so "St Kitts" does NOT
// match "Saint Kitts and Nevis" and "Congo" matches neither Congo.
function norm(s) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ').replace(/[.'’‘ʻ`,\-()\/]/g, ' ')
    .replace(/\bst\b/g, 'saint').replace(/\s+/g, ' ').trim()
    .replace(/^the /, '').replace(/ /g, '');
}

module.exports = { norm };
