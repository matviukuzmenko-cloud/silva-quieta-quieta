(function () {
  var KEY = 'silva-stats-v1';
  try {
    Object.keys(localStorage).forEach(function (k) {
      if (k.indexOf('silva-gh-') === 0) localStorage.removeItem(k);
    });
  } catch (e) {}
  function data() {
    try { var c = JSON.parse(localStorage.getItem(KEY)); return c && c.d; } catch (e) { return null; }
  }
  function apply() {
    var d = data();
    if (!d) return;
    [['[data-drum="total"], .js-dl-total', d.total], ['[data-app="quieta"]', d.quieta],
     ['[data-app="memo"]', d.memo], ['[data-app="arca"]', d.arca], ['.js-stars', d.stars]
    ].forEach(function (p) {
      if (p[1] == null) return;
      var s = String(p[1]);
      document.querySelectorAll(p[0]).forEach(function (el) {
        if (el.textContent !== s) el.textContent = s;
      });
    });
  }
  function init() {
    apply();
    new MutationObserver(apply).observe(document.documentElement, {
      subtree: true, childList: true, characterData: true,
      attributes: true, attributeFilter: ['lang', 'data-lang', 'class']
    });
    document.addEventListener('click', function () { setTimeout(apply, 50); setTimeout(apply, 400); });
    window.addEventListener('storage', apply);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
