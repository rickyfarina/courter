(function () {
  var btn = document.getElementById('theme');
  var root = document.documentElement;
  var meta = document.querySelector('meta[name="theme-color"]');
  function sync() {
    var light = root.dataset.theme === 'light';
    btn.setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme');
    if (meta) meta.setAttribute('content', getComputedStyle(root).getPropertyValue('--bg').trim());
  }
  // Keep focus where it was (e.g. the answer box) so the phone keyboard stays open. Keyboard use is unaffected.
  btn.addEventListener('pointerdown', function (e) { e.preventDefault(); });
  btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
  btn.addEventListener('click', function () {
    var next = root.dataset.theme === 'light' ? 'dark' : 'light';
    root.dataset.theme = next;
    try { localStorage.setItem('courter-theme', next); } catch (e) {}
    sync();
  });
  sync();
})();
