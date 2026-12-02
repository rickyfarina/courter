// Inline SVG icon set. One style for every icon: 24x24 grid, 2px round strokes, colour from the
// surrounding text (currentColor). Use them in src/template.html, src/index.html and
// src/theme-btn.html as __ICON_<name>__ (src/build.js swaps in the markup).
const open = '<svg class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">';
const make = body => open + body + '</svg>';

module.exports = {
  plus: make('<path d="M12 5v14M5 12h14"/>'),
  minus: make('<path d="M5 12h14"/>'),
  fit: make('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'),
  check: make('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  close: make('<path d="M6 6l12 12M18 6L6 18"/>'),
  arrowLeft: make('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
  play: make('<path d="M7 4.5v15l12-7.5z"/>'),
  arrowRight: make('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  arrowUp: make('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  share: make('<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M5 13v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6"/>'),
  refresh: make('<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>'),
  sun: make('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>'),
  moon: make('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
  globe: make('<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19"/><ellipse cx="12" cy="12" rx="4.2" ry="9.5"/>'),
  star: make('<path d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3 1.1-6.5L2.6 9.3l6.5-.9z"/>'),
  flag: make('<path d="M5 21V3"/><path d="M5 4h13l-2.5 4.5L18 13H5"/>'),
  tricolor: make('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M9 5v14M15 5v14"/>'),
  thermometer: make('<path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z"/><path d="M12 9v7"/>'),
  outline: make('<path d="M4 8l5-3.5 5 2 6 1.5-1 6.5-5.5 3.5-4-1.5L4 17z" stroke-dasharray="3 2.5"/>'),
  coin: make('<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="6"/><path d="M12 8.5v7M14.2 9.9c-.5-.9-1.3-1.2-2.2-1.2-1.2 0-2.1.6-2.1 1.5 0 2.2 4.4 1.1 4.4 3.4 0 .9-.9 1.5-2.3 1.5-1 0-1.9-.4-2.4-1.3"/>'),
  calendar: make('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="12" cy="15" r="1.6" fill="currentColor" stroke="none"/>'),
  borders: make('<path d="M4 7l6-2.5 2 3-1 4.5 1.5 4.5L7 20 4 16z"/><path d="M14 5l6 2.5V17l-5 3-2.5-4.5L14 11.5z"/>'),
  sizes: make('<rect x="3" y="10" width="11" height="11" rx="2"/><rect x="10" y="3" width="11" height="11" rx="2"/>'),
  help: make('<circle cx="12" cy="12" r="9.5"/><path d="M9.4 9.3a2.7 2.7 0 0 1 5.2.9c0 1.8-2.6 2.2-2.6 3.8"/><circle cx="12" cy="17.2" r=".9" fill="currentColor" stroke="none"/>'),
  target: make('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4"/>'),
};
