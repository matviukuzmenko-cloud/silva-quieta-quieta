(function () {
  var REPO = 'matviukuzmenko-cloud/silva-quieta';
  var STATS_URL = 'https://silvaquieta.com/stats.json';
  var KEY = 'silva-stats-v1';
  var PREFIX = { quieta: 'Silva-Quieta-', memo: 'Silva-Memo-', arca: 'Silva-Arca-' };
  var current = null;

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  function valid(d) {
    return !!d && ['quieta', 'memo', 'arca', 'total'].every(function (k) {
      return isFinite(Number(d[k])) && d[k] !== null && d[k] !== '';
    });
  }

  function getJSON(url) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 7000) : null;
    return fetch(url, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) {
        if (timer) clearTimeout(timer);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      });
  }

  function fromStatsFile() {
    var bucket = Math.floor(Date.now() / 300000) * 300000;
    return getJSON(STATS_URL + '?t=' + bucket).then(function (d) {
      if (!valid(d)) throw new Error('bad stats.json');
      return d;
    });
  }

  function fromApi() {
    var base = 'https://api.github.com/repos/' + REPO;
    var rels = getJSON(base + '/releases?per_page=100').then(function (list) {
      var out = { quieta: 0, memo: 0, arca: 0 };
      list.forEach(function (rel) {
        (rel.assets || []).forEach(function (a) {
          var name = a.name || '';
          if (!/\.dmg$/i.test(name)) return;
          Object.keys(PREFIX).forEach(function (k) {
            if (name.indexOf(PREFIX[k]) === 0) out[k] += Number(a.download_count) || 0;
          });
        });
      });
      out.total = out.quieta + out.memo + out.arca;
      return out;
    });
    var stars = getJSON(base).then(function (r) { return r.stargazers_count; }).catch(function () { return null; });
    return Promise.all([rels, stars]).then(function (res) {
      var d = res[0];
      d.stars = res[1] != null ? res[1] : (current && current.stars);
      return d;
    });
  }

  function setText(nodes, value) {
    var s = String(value);
    Array.prototype.forEach.call(nodes, function (el) {
      if (el.textContent !== s) el.textContent = s;
    });
  }

  function render(d) {
    if (!valid(d)) return;
    setText(document.querySelectorAll('[data-drum="total"], .js-dl-total'), d.total);
    ['quieta', 'memo', 'arca'].forEach(function (k) {
      setText(document.querySelectorAll('[data-app="' + k + '"]'), d[k]);
    });
    if (d.stars != null && isFinite(Number(d.stars))) {
      setText(document.querySelectorAll('.js-stars'), d.stars);
    }
  }

  function save(d) {
    current = d;
    lsSet(KEY, JSON.stringify({ d: d, ts: Date.now() }));
    render(d);
  }

  function refresh() {
    return fromStatsFile().catch(fromApi).then(function (d) {
      if (valid(d)) save(d);
    }).catch(function () {
      if (current) render(current);
    });
  }

  function init() {
    try {
      var c = JSON.parse(lsGet(KEY) || 'null');
      if (c && valid(c.d)) { current = c.d; render(current); }
    } catch (e) {}
    refresh();
    [1500, 4000, 8000].forEach(function (ms) {
      setTimeout(function () { if (current) render(current); }, ms);
    });
    setInterval(refresh, 300000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
