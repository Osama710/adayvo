// Runs before first paint so the saved theme never flashes. Kept as a file (not inline) for a strict CSP.
(function () {
  try {
    var t = localStorage.getItem('adayvo-theme');
    var dark = t === 'dark' || ((t === null || t === 'system') && window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (dark) document.documentElement.classList.add('dark');
  } catch (e) {}
})();
