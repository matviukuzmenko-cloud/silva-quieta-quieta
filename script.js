const MAIN_DEMO_VIDEO_URL = "assets/silva-quieta-demo.mp4";
const MAIN_DEMO_POSTER = "assets/visual-poster.svg";
const DMG_DOWNLOAD_URL = "https://github.com/matviukuzmenko-cloud/silva-quieta/releases/download/3.0.0/Silva-Quieta-3.0.0.dmg";
const DOWNLOAD_COUNTER_WORKER_URL = "https://winter-truth-6043.ukrainman21012.workers.dev";
const LICENSE_API_URL = "https://silva-license-api.ukrainman21012.workers.dev";

(() => {
  const root = document.documentElement;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  const lang = () => (root.lang === 'en' ? 'en' : 'ru');
  if (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) root.classList.add('is-apple'); // символ Apple есть только в шрифтах Apple
  const featureTabs = $$('[data-feature-tab]');
  const featurePanels = $$('.feature-category');
  const activateFeatureTab = (name, moveFocus = false) => {
    const activeTab = featureTabs.find((tab) => tab.dataset.featureTab === name);
    if (!activeTab) return;
    featureTabs.forEach((tab) => {
      const active = tab === activeTab;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    });
    featurePanels.forEach((panel) => {
      const active = panel.id === name;
      if (!active) {
        panel.hidden = true;
        panel.classList.remove('is-active');
        return;
      }
      if (panel.hidden || !panel.classList.contains('is-active')) {
        panel.hidden = false;
        panel.classList.remove('is-active');
        void panel.offsetWidth;
        panel.classList.add('is-active');
      }
    });
    if (moveFocus) activeTab.focus();
  };
  featureTabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activateFeatureTab(tab.dataset.featureTab));
    tab.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const nextIndex = event.key === 'Home' ? 0
        : event.key === 'End' ? featureTabs.length - 1
          : (index + (event.key === 'ArrowRight' ? 1 : -1) + featureTabs.length) % featureTabs.length;
      activateFeatureTab(featureTabs[nextIndex].dataset.featureTab, true);
    });
  });
  const initialFeatureTab = featureTabs.find((tab) => tab.getAttribute('aria-selected') === 'true') || featureTabs[0];
  if (initialFeatureTab) activateFeatureTab(initialFeatureTab.dataset.featureTab);

  const demo = $('#main-demo-video');
  const demoPlaceholder = $('#visual-placeholder');
  if (demo) {
    demo.poster = MAIN_DEMO_POSTER;
    demo.muted = true;
    demo.loop = true;
    demo.playsInline = true;
    if (MAIN_DEMO_VIDEO_URL.trim()) {
      demo.src = MAIN_DEMO_VIDEO_URL;
      demo.load();
      demo.play().catch((error) => {
        console.warn('Silva Quieta demo autoplay was blocked:', error);
      });
      const startDemoPlayback = () => {
        if (document.hidden) return;
        demo.play().catch(() => {});
      };
      demo.addEventListener('canplay', startDemoPlayback, { once: true });
      document.addEventListener('visibilitychange', startDemoPlayback);
      if ('IntersectionObserver' in window) {
        const demoObserver = new IntersectionObserver((entries) => {
          if (entries.some((entry) => entry.isIntersecting)) startDemoPlayback();
          else demo.pause();
        }, { threshold: 0.25 });
        demoObserver.observe(demo);
      }
      demo.addEventListener('ended', () => {
        demo.currentTime = 0;
        demo.play().catch(() => {});
      });
      ['loadeddata', 'playing'].forEach((event) => demo.addEventListener(event, () => {
        demo.closest('.visual-frame')?.classList.add('has-video');
      }, { once: true }));
      demo.addEventListener('error', () => {
        demo.closest('.visual-frame')?.classList.remove('has-video');
        console.error('Silva Quieta demo video could not be loaded:', MAIN_DEMO_VIDEO_URL);
      });
    } else if (demoPlaceholder) {
      demoPlaceholder.hidden = false;
    }
  }

  $$('[data-download-link]').forEach((link) => { link.href = DMG_DOWNLOAD_URL; });
  document.addEventListener('click', (event) => {
    if (!event.target.closest('a[data-download-link]')) return;
    fetch(DOWNLOAD_COUNTER_WORKER_URL, { method: 'POST', mode: 'no-cors', keepalive: true })
      .catch((error) => console.warn('Download counter request failed:', error));
  }, true);

  const checkoutDialog = $('#silva-plus-modal');
  const openCheckout = () => {
    if (!checkoutDialog) return;
    if (typeof checkoutDialog.showModal === 'function') checkoutDialog.showModal();
    else checkoutDialog.setAttribute('open', '');
    setCheckoutTab('buy');
    restoreCheckoutResult();
  };
  $$('[data-open-silva-plus]').forEach((button) => button.addEventListener('click', openCheckout));
  $$('[data-close-checkout]').forEach((button) => button.addEventListener('click', () => checkoutDialog?.close()));
  checkoutDialog?.addEventListener('click', (event) => {
    if (event.target === checkoutDialog) checkoutDialog.close();
  });

  const setStatus = (element, text, state = '') => {
    if (!element) return;
    element.textContent = text;
    if (state) element.dataset.state = state;
    else delete element.dataset.state;
  };
  const checkoutTabs = $$('[data-checkout-tab]');
  const checkoutPanels = $$('[data-checkout-panel]');
  function setCheckoutTab(name) {
    checkoutTabs.forEach((tab) => {
      const active = tab.dataset.checkoutTab === name;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    });
    checkoutPanels.forEach((panel) => { panel.hidden = panel.dataset.checkoutPanel !== name; });
  }
  checkoutTabs.forEach((tab, index) => {
    tab.addEventListener('click', () => setCheckoutTab(tab.dataset.checkoutTab));
    tab.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const direction = event.key === 'ArrowRight' ? 1 : -1;
      const next = checkoutTabs[(index + direction + checkoutTabs.length) % checkoutTabs.length];
      setCheckoutTab(next.dataset.checkoutTab);
      next.focus();
    });
  });
  setCheckoutTab('buy');
  const localized = (ru, en) => lang() === 'en' ? en : ru;
  const checkoutStatus = $('#checkout-status');
  const licenseResult = $('#license-result');
  const issuedLicenseKey = $('#issued-license-key');
  const pendingCheckoutKey = 'silva-pending-checkout';
  const readPendingCheckout = () => {
    try { return JSON.parse(sessionStorage.getItem(pendingCheckoutKey) || 'null'); }
    catch (error) {
      console.error('Could not read the pending Silva+ checkout:', error);
      return null;
    }
  };
  const restoreCheckoutResult = () => {
    const pending = readPendingCheckout();
    if (pending?.state !== 'completed') return;
    if (pending.kind === 'silva_plus' && pending.licenseKey && issuedLicenseKey && licenseResult) {
      issuedLicenseKey.textContent = pending.licenseKey;
      licenseResult.hidden = false;
      setStatus(checkoutStatus, localized('Оплата прошла. Сохраните лицензионный ключ.', 'Payment complete. Save your license key.'), 'success');
    } else if (pending.kind === 'tip') {
      setStatus(checkoutStatus, localized('Спасибо за поддержку Silva Quieta!', 'Thank you for supporting Silva Quieta!'), 'success');
    }
  };
  const cleanPayPalReturnURL = () => {
    const url = new URL(window.location.href);
    ['paypal', 'token', 'PayerID'].forEach((key) => url.searchParams.delete(key));
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
  };
  const captureCheckout = async (orderID, checkoutToken, pending) => {
    openCheckout();
    setStatus(checkoutStatus, localized('Подтверждаем оплату и создаём лицензию…', 'Confirming payment and issuing your license…'));
    try {
      const response = await fetch(`${LICENSE_API_URL}/api/checkout/capture-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderID, checkoutToken })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || `Checkout service returned ${response.status}`);
      if (!result.completed || result.kind !== pending.kind) throw new Error('Checkout response was incomplete.');

      pending.state = 'completed';
      delete pending.checkoutToken;
      if (result.kind === 'silva_plus') {
        if (!/^SILVA-(?:[A-Z0-9]{4}-){2}[A-Z0-9]{4}$/.test(result.licenseKey || '')) {
          throw new Error('The checkout service returned an invalid license key.');
        }
        pending.licenseKey = result.licenseKey;
        if (issuedLicenseKey) issuedLicenseKey.textContent = result.licenseKey;
        if (licenseResult) licenseResult.hidden = false;
        setStatus(checkoutStatus, localized('Оплата прошла. Сохраните лицензионный ключ.', 'Payment complete. Save your license key.'), 'success');
      } else {
        setStatus(checkoutStatus, localized('Спасибо за поддержку Silva Quieta!', 'Thank you for supporting Silva Quieta!'), 'success');
      }
      try { sessionStorage.setItem(pendingCheckoutKey, JSON.stringify(pending)); }
      catch (error) { console.error('Could not store the completed Silva checkout:', error); }
    } catch (error) {
      console.error('Silva checkout capture failed:', error);
      setStatus(checkoutStatus, localized(
        `Не удалось подтвердить оплату: ${error.message}`,
        `Could not confirm payment: ${error.message}`
      ), 'error');
    }
  };
  const startCheckout = async (kind, amount, email = '', statusTarget = checkoutStatus) => {
    let storageAvailable = false;
    try {
      sessionStorage.setItem('silva-checkout-test', '1');
      sessionStorage.removeItem('silva-checkout-test');
      storageAvailable = true;
    } catch (error) {
      console.error('Session storage is unavailable for PayPal checkout:', error);
    }
    if (!storageAvailable) {
      setStatus(statusTarget, localized('Для завершения оплаты разрешите хранилище сессии в браузере.', 'Allow session storage in your browser to complete checkout.'), 'error');
      return;
    }
    setStatus(statusTarget, localized('Открываем безопасную оплату PayPal…', 'Opening secure PayPal checkout…'));
    try {
      const response = await fetch(`${LICENSE_API_URL}/api/checkout/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          amountCents: Math.round(amount * 100),
          email: email.trim()
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || `Checkout service returned ${response.status}`);
      const approvalUrl = new URL(result.approvalUrl);
      if (approvalUrl.protocol !== 'https:' || !/(^|\.)paypal\.com$/i.test(approvalUrl.hostname) ||
          typeof result.orderID !== 'string' || typeof result.checkoutToken !== 'string') {
        throw new Error('Checkout service returned an invalid PayPal approval link.');
      }
      const pending = {
        orderID: result.orderID,
        checkoutToken: result.checkoutToken,
        kind,
        state: 'awaiting'
      };
      sessionStorage.setItem(pendingCheckoutKey, JSON.stringify(pending));
      window.location.assign(approvalUrl.href);
    } catch (error) {
      console.error('Silva checkout creation failed:', error);
      setStatus(statusTarget, localized(
        `Не удалось начать оплату: ${error.message}`,
        `Could not start checkout: ${error.message}`
      ), 'error');
    }
  };
  $('#paypal-checkout')?.addEventListener('click', () => {
    const email = $('#buyer-email');
    if (!email?.reportValidity()) return;
    startCheckout('silva_plus', 5, email.value.trim());
  });
  $$('[data-tip-amount]').forEach((button) => button.addEventListener('click', () => {
    startCheckout('tip', Number(button.dataset.tipAmount), '', $('#tip-status'));
  }));

  const paypalParams = new URLSearchParams(window.location.search);
  const paypalReturn = paypalParams.get('paypal');
  const returnOrderID = paypalParams.get('token');
  const pendingCheckout = readPendingCheckout();
  if (paypalReturn === 'cancel') {
    cleanPayPalReturnURL();
    try { sessionStorage.removeItem(pendingCheckoutKey); }
    catch (error) { console.error('Could not clear the cancelled checkout:', error); }
    openCheckout();
    setStatus(checkoutStatus, localized('Оплата отменена. Списание не выполнено.', 'Payment was cancelled. No charge was made.'), 'error');
  } else if (paypalReturn === 'success' && returnOrderID) {
    cleanPayPalReturnURL();
    if (pendingCheckout?.orderID === returnOrderID && pendingCheckout.state === 'awaiting') {
      pendingCheckout.state = 'returning';
      try { sessionStorage.setItem(pendingCheckoutKey, JSON.stringify(pendingCheckout)); }
      catch (error) { console.error('Could not save the PayPal return state:', error); }
      void captureCheckout(returnOrderID, pendingCheckout.checkoutToken, pendingCheckout);
    } else {
      openCheckout();
      setStatus(checkoutStatus, localized('Не удалось найти сессию этой оплаты в текущей вкладке.', 'This checkout session is not available in the current tab.'), 'error');
    }
  } else if (!paypalReturn && pendingCheckout?.state === 'returning') {
    void captureCheckout(pendingCheckout.orderID, pendingCheckout.checkoutToken, pendingCheckout);
  }
  $('#copy-license-key')?.addEventListener('click', async () => {
    const key = issuedLicenseKey?.textContent || '';
    const copyButton = $('#copy-license-key');
    try {
      await navigator.clipboard.writeText(key);
      copyButton?.classList.add('is-copied');
      if (copyButton) copyButton.textContent = localized('Скопировано ✓', 'Copied ✓');
      setStatus(checkoutStatus, localized('Ключ скопирован.', 'License key copied.'), 'success');
      window.setTimeout(() => {
        copyButton?.classList.remove('is-copied');
        if (copyButton) copyButton.textContent = localized('Скопировать', 'Copy');
      }, 1800);
    } catch (error) {
      console.error('Could not copy the license key:', error);
      setStatus(checkoutStatus, localized('Не удалось скопировать ключ. Выделите его и скопируйте вручную.', 'Could not copy the key. Select and copy it manually.'), 'error');
    }
  });

  const licenseForm = $('#license-verify-form');
  licenseForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const keyInput = $('#license-key');
    const status = $('#license-status');
    const key = keyInput?.value.trim().toUpperCase() || '';
    if (!/^SILVA-(?:[A-Z0-9]{4}-){2}[A-Z0-9]{4}$/.test(key)) {
      setStatus(status, localized('Проверьте формат ключа: SILVA-XXXX-XXXX-XXXX.', 'Check the key format: SILVA-XXXX-XXXX-XXXX.'), 'error');
      return;
    }
    setStatus(status, localized('Проверяем ключ…', 'Checking key…'));
    try {
      const response = await fetch(`${LICENSE_API_URL}/api/license/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, product: 'silva-plus' })
      });
      if (!response.ok) throw new Error(`License API returned ${response.status}`);
      const result = await response.json();
      setStatus(status, result.valid && result.tier === 1
        ? localized('Ключ действителен. Активируйте Silva+ в приложении.', 'Key is valid. Activate Silva+ in the app.')
        : localized('Ключ не найден или недействителен.', 'Key was not found or is invalid.'),
      result.valid && result.tier === 1 ? 'success' : 'error');
    } catch (error) {
      console.error('Silva+ key verification failed:', error);
      setStatus(status, localized('Сервис проверки временно недоступен. Попробуйте позже.', 'License verification is temporarily unavailable. Please try again later.'), 'error');
    }
  });

  $('#license-key')?.addEventListener('input', (event) => {
    event.currentTarget.value = event.currentTarget.value.toUpperCase();
  });
  $('#license-recover-form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const email = $('#recovery-email');
    if (!email?.reportValidity()) return;
    const subject = encodeURIComponent('Silva+ license recovery');
    const body = encodeURIComponent(`Please help me recover my Silva+ key. Purchase email: ${email.value.trim()}`);
    window.location.href = `mailto:MATVIY.kuzmenko@icloud.com?subject=${subject}&body=${body}`;
    setStatus($('#recovery-status'), localized(
      'Открылось письмо в почтовом приложении. Отправьте его, чтобы запросить восстановление.',
      'An email draft was opened. Send it to request manual key recovery.'
    ));
  });

  const GH_REPO = 'matviukuzmenko-cloud/silva-quieta';
  const GH_API = 'https://api.github.com/repos/' + GH_REPO;
  const CACHE_KEY = 'silva-gh-stats-v2';
  let stats = null;
  const fmtNum = (n) => {
    const v = Number(n);
    if (!isFinite(v)) return '—';
    try { return v.toLocaleString(lang() === 'en' ? 'en-US' : 'ru-RU'); } catch (e) { return String(v); }
  };
  function renderStats() {
    if (!stats) return;
    $$('.js-dl-total').forEach((el) => { el.textContent = fmtNum(stats.total); });
    $$('.js-stars').forEach((el) => { el.textContent = fmtNum(stats.stars); });
    if (stats.assets) $$('[data-asset]').forEach((el) => {
      el.textContent = fmtNum(stats.assets[el.dataset.asset] || 0);
    });
    if (stats.apps) $$('[data-app]').forEach((el) => {
      el.textContent = fmtNum(stats.apps[el.dataset.app] || 0);
    });
    if (stats.dates) $$('[data-adate]').forEach((el) => {
      const d = stats.dates[el.dataset.adate];
      if (!d) return;
      el.setAttribute('datetime', d.slice(0, 10));
      try { el.textContent = new Date(d).toLocaleDateString(lang() === 'en' ? 'en-US' : 'ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) {}
    });
  }
  function readCache() {
    try {
      const d = JSON.parse(store.get(CACHE_KEY) || 'null');
      if (d && isFinite(d.total) && isFinite(d.stars)) return d;
    } catch (e) {}
    return null;
  }
  function loadStats() { return;
    if (!window.fetch || !$('.js-dl-total, .js-stars, [data-asset], [data-app], [data-adate]')) return;
    stats = readCache();
    renderStats();
    if (stats && stats.t && Date.now() - stats.t < 300000) return; // 5-min cache
    const get = (url) => fetch(url, {})
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));
    Promise.all([get(GH_API + '/releases?per_page=100'), get(GH_API).catch(() => null)])
      .then(([releases, repo]) => {
        if (!Array.isArray(releases)) return;
        const dmg = (rel) => (rel.assets || [])
          .filter((a) => /\.(dmg|zip)$/i.test(a.name || ''))
          .reduce((sum, a) => sum + (Number(a.download_count) || 0), 0);
        const total = releases.reduce((sum, rel) => sum + dmg(rel), 0);
        const latest = releases.length ? dmg(releases[0]) : 0;
        const assets = {};
        const dates = {};
        const apps = { quieta: 0, memo: 0, arca: 0 };
        releases.forEach((rel) => {
          (rel.assets || []).forEach((a) => {
            const n = Number(a.download_count) || 0;
            assets[a.name] = (assets[a.name] || 0) + n;
            if (a.created_at) dates[a.name] = a.created_at;
            if (/\.(dmg|zip)$/i.test(a.name)) apps[/memo/i.test(a.name) ? 'memo' : /arca/i.test(a.name) ? 'arca' : 'quieta'] += n;
          });
        });
        const saved = readCache();
        stats = {
          total: Math.max(total, saved ? saved.total : 0),
          latest,
          stars: repo ? (Number(repo.stargazers_count) || 0) : (saved ? saved.stars : 0),
          assets,
          apps,
          dates
        };
        stats.t = Date.now(); store.set(CACHE_KEY, JSON.stringify(stats));
        renderStats();
      })
      .catch(() => {});
  }

  const labels = {
    ru: { lang: 'Сменить язык', menu: 'Меню', close: 'Закрыть' },
    en: { lang: 'Switch language', menu: 'Menu', close: 'Close' }
  };
  function setLabel(sel, text) {
    const el = $(sel);
    if (el) el.setAttribute('aria-label', text);
  }
  function applyLang(l) {
    root.lang = l;
    const title = $('title');
    if (title && title.dataset[l]) document.title = title.dataset[l];
    const meta = $('meta[name="description"]');
    if (meta && meta.dataset[l]) meta.content = meta.dataset[l];
    const t = labels[l];
    setLabel('#lang-btn', t.lang);
    setLabel('#menu-btn', t.menu);
    setLabel('#lb-close', t.close);
    renderStats();
  }
  applyLang(lang());
  const langBtn = $('#lang-btn');
  if (langBtn) langBtn.addEventListener('click', () => {
    const next = lang() === 'ru' ? 'en' : 'ru';
    store.set('sq-lang', next);
    applyLang(next);
  });

  const menu = $('#menu');
  const burger = $('#menu-btn');
  const setMenu = (open) => {
    if (menu) menu.classList.toggle('open', open);
    if (burger) burger.setAttribute('aria-expanded', String(open));
  };
  if (burger) burger.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  if (menu) menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

  const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const samePage = (u) => {
    const clean = (p) => p.replace(/index\.html$/, '').replace(/\/+$/, '');
    return u.origin === location.origin && clean(u.pathname) === clean(location.pathname);
  };
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  let raf = 0;
  const stopScroll = () => {
    if (raf) { cancelAnimationFrame(raf); raf = 0; root.style.scrollBehavior = ''; }
  };
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach((ev) =>
    window.addEventListener(ev, stopScroll, { passive: true }));
  function glideTo(y) {
    stopScroll();
    const start = window.scrollY;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const to = Math.max(0, Math.min(y, max));
    const dist = to - start;
    if (!dist) return;
    const dur = Math.min(1600, Math.max(900, Math.abs(dist) * 0.55));
    const t0 = performance.now();
    root.style.scrollBehavior = 'auto';
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      window.scrollTo(0, start + dist * easeInOut(p));
      if (p < 1) raf = requestAnimationFrame(step);
      else { raf = 0; root.style.scrollBehavior = ''; }
    };
    raf = requestAnimationFrame(step);
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href*="#"]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    let u;
    try { u = new URL(a.getAttribute('href'), location.href); } catch (err) { return; }
    if (!samePage(u) || u.hash.length < 1) return;
    const id = decodeURIComponent(u.hash.slice(1));
    const target = id === 'top' ? null : document.getElementById(id);
    if (id !== 'top' && !target) return;
    e.preventDefault();
    if (reduced) {
      (target || document.body).scrollIntoView();
    } else if (!target) {
      glideTo(0);
    } else {
      const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 56;
      glideTo(target.getBoundingClientRect().top + window.scrollY - margin);
    }
    try { history.pushState(null, '', u.hash); } catch (err) {}
  });

  const heroTitle = $('.hero h1');
  if (heroTitle && !reduced) {
    $$('.ru, .en', heroTitle).forEach((span) => {
      let idx = 0;
      const frag = document.createDocumentFragment();
      Array.from(span.childNodes).forEach((n) => {
        if (n.nodeType !== 3) { frag.appendChild(n.cloneNode(true)); return; }
        n.nodeValue.split(/(\s+)/).forEach((tok) => {
          if (!tok) return;
          if (/^\s+$/.test(tok)) { frag.appendChild(document.createTextNode(' ')); return; }
          const w = document.createElement('span');
          const wi = document.createElement('span');
          w.className = 'w';
          wi.className = 'wi';
          wi.style.setProperty('--i', idx++);
          wi.textContent = tok;
          w.appendChild(wi);
          frag.appendChild(w);
        });
      });
      span.textContent = '';
      span.appendChild(frag);
    });
  }
  if (heroTitle) heroTitle.classList.add('split');

  const split = {
    '.steps': '.step',
    '.faq-list': 'details',
    '.feature-grid': '.feature-card',
    '.pricing-grid': '.price-card',
    '.facts': ':scope > div',
    '.two-col': ':scope > *',
    '.stats-grid': ':scope > div'
  };
  for (const box in split) {
    const kids = split[box];
    $$(box + '.reveal').forEach((el) => {
      el.classList.remove('reveal');
      $$(kids, el).forEach((k) => k.classList.add('reveal'));
    });
  }

  if (!$('.reveal')) $$('main.prose > *:not(.back)').forEach((el) => el.classList.add('reveal'));
  const reveals = $$('.reveal');
  const finish = (el, delay) => setTimeout(() => {
    el.classList.remove('reveal', 'in');
    el.style.transitionDelay = '';
  }, delay + 1300);
  let io = null;
  let firstBatch = true;
  const showAll = () => {
    reveals.forEach((el) => {
      if (!el.classList.contains('reveal') || el.classList.contains('in')) return;
      if (io) io.unobserve(el);
      el.classList.add('in');
      finish(el, 0);
    });
  };
  if ('IntersectionObserver' in window && !reduced) {
    io = new IntersectionObserver((entries) => {
      const base = firstBatch ? 300 : 0;
      const vis = entries
        .filter((en) => en.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left);
      if (vis.length) firstBatch = false;
      vis.forEach((en, i) => {
        const el = en.target;
        const delay = base + Math.min(i, 7) * 90;
        io.unobserve(el);
        el.style.transitionDelay = delay + 'ms';
        el.classList.add('in');
        finish(el, delay);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
    reveals.forEach((el) => io.observe(el));

    const edge = () => {
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) showAll();
    };
    window.addEventListener('scroll', edge, { passive: true });
    window.addEventListener('resize', edge);
    edge();
  } else {
    showAll();
  }

  const reel = $('#reel');
  const allVideos = $$('main video');
  if (reel) {
    const clips = $$('.clip', reel);
    const pick = (clip) => clips.forEach((c) => c.classList.toggle('on', c === clip));
    clips.forEach((c) => {
      c.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') pick(c); });
      c.addEventListener('click', () => pick(c));
      c.addEventListener('focus', () => pick(c));
    });
    reel.addEventListener('pointerleave', () => pick(clips[1]));
    if (!reduced) {
      const play = (v) => { const p = v.play(); if (p) p.catch(() => {}); };
      if ('IntersectionObserver' in window) {
        const vio = new IntersectionObserver((entries) => {
          entries.forEach((en) => {
            if (en.isIntersecting) play(en.target);
            else en.target.pause();
          });
        }, { threshold: 0.15 });
        allVideos.forEach((v) => vio.observe(v));
      } else {
        allVideos.forEach(play);
      }
    }
  }

  const topbar = $('.topbar');
  const fadeEls = reveals.concat(heroTitle ? [heroTitle] : []);
  const reelClips = reel ? $$('.clip', reel) : [];
  const focusRows = $$('.f-row');
  let focused = null;
  const parEls = $$('[data-par]').concat($$('.shot img'));
  let ticking = false;
  const frame = () => {
    ticking = false;
    const y = window.scrollY;
    if (topbar) topbar.classList.toggle('scrolled', y > 8);
    if (focusRows.length) {
      const vh = window.innerHeight;
      let best = null;
      let bestD = Infinity;
      focusRows.forEach((r) => {
        const b = r.getBoundingClientRect();
        const d = Math.abs(b.top + b.height / 2 - vh / 2);
        if (d < bestD) { bestD = d; best = r; }
      });
      if (bestD > vh * 0.75) best = null;
      if (best !== focused) {
        if (focused) focused.classList.remove('is-focus');
        if (best) best.classList.add('is-focus');
        focused = best;
      }
    }
    if (!reduced) {
      const vh = window.innerHeight;
      parEls.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.bottom < -60 || r.top > vh + 60) return;
        const p = Math.max(-1, Math.min(1, (r.top + r.height / 2 - vh / 2) / vh));
        el.style.translate = '0 ' + (p * -18).toFixed(1) + 'px';
      });
    }
    if (!reduced) {
      const rects = fadeEls.map((el) => el.getBoundingClientRect());
      fadeEls.forEach((el, i) => {
        if (el.classList.contains('reveal')) return;
        const e = Math.max(0, Math.min(1, 1 - (rects[i].bottom - 56) / 170));
        if (e > 0.002) {
          el.classList.add('fade-out');
          el.style.setProperty('--e', e.toFixed(3));
        } else if (el.classList.contains('fade-out')) {
          el.classList.remove('fade-out');
          el.style.removeProperty('--e');
        }
      });
      if (reelClips.length === 3 && window.innerWidth > 760) {
        const rr = reel.getBoundingClientRect();
        const q = Math.max(-1, Math.min(1, (rr.top + rr.height / 2 - window.innerHeight / 2) / window.innerHeight));
        const shift = '0 ' + (q * 18).toFixed(1) + 'px';
        reelClips[0].style.translate = shift;
        reelClips[2].style.translate = shift;
      }
    }
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  frame();

  $$('details').forEach((d) => {
    const sum = d.querySelector('summary');
    if (!sum || !d.animate) return;
    sum.addEventListener('click', (e) => {
      if (reduced) return;
      e.preventDefault();
      const from = d.getBoundingClientRect().height;
      if (d._anim) d._anim.cancel();
      const opening = !d.open || d._closing;
      d._closing = !opening;
      if (opening) d.open = true;
      const border = d.offsetHeight - d.clientHeight;
      const to = opening ? d.scrollHeight + border : sum.offsetHeight + border;
      d.style.overflow = 'hidden';
      const anim = d._anim = d.animate(
        { height: [from + 'px', to + 'px'] },
        { duration: opening ? 700 : 480, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
      anim.onfinish = () => {
        if (d._anim !== anim) return;
        d._anim = null;
        d._closing = false;
        d.style.overflow = '';
        if (!opening) d.open = false;
      };
    });
  });

  const countUp = (dt) => {
    Array.from(dt.childNodes).filter((n) => n.nodeType === 3 && /\d/.test(n.nodeValue)).forEach((node) => {
      const tpl = node.nodeValue;
      const nums = (tpl.match(/\d+/g) || []).map(Number);
      let t0 = performance.now();
      const tick = (now) => {
        const p = Math.min(1, (now - t0) / 1200);
        const k = 1 - Math.pow(1 - p, 4);
        let i = 0;
        node.nodeValue = tpl.replace(/\d+/g, () => Math.round(nums[i++] * k));
        if (p < 1) requestAnimationFrame(tick);
      };
      node.nodeValue = tpl.replace(/\d+/g, '0');
      setTimeout(() => requestAnimationFrame((n) => { t0 = n; tick(n); }), 350);
    });
  };
  if (!reduced && 'IntersectionObserver' in window) {
    const cio = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        cio.unobserve(en.target);
        countUp(en.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
    $$('.facts dt').forEach((dt) => cio.observe(dt));
  }

  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || reduced || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    const a = e.target.closest('a[href]');
    if (!a || a.target || a.hasAttribute('download')) return;
    let u;
    try { u = new URL(a.href, location.href); } catch (err) { return; }
    if (u.origin !== location.origin || /\.(dmg|zip|pdf|png|jpe?g|svg|json|xml|txt)$/i.test(u.pathname)) return;
    if (samePage(u)) {
      if (!u.hash) { e.preventDefault(); glideTo(0); }
      return;
    }
    e.preventDefault();
    root.classList.add('leaving');
    setTimeout(() => { location.href = u.href; }, 260);
  });

  window.addEventListener('pageshow', () => root.classList.remove('leaving'));

  const spyLinks = $$('.menu a[href^="#"]');
  if (spyLinks.length && 'IntersectionObserver' in window) {
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        spyLinks.forEach((a) => {
          a.classList.toggle('active', a.getAttribute('href') === '#' + en.target.id);
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    spyLinks.forEach((a) => {
      const sec = document.getElementById(a.getAttribute('href').slice(1));
      if (sec) spy.observe(sec);
    });
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-copy]');
    if (!btn) return;
    const code = document.getElementById(btn.dataset.copy);
    if (!code || !navigator.clipboard) return;
    navigator.clipboard.writeText(code.textContent.trim()).then(() => {
      const old = btn.innerHTML;
      btn.innerHTML = '<span class="ru">Скопировано</span><span class="en">Copied</span>';
      setTimeout(() => { btn.innerHTML = old; }, 1600);
    });
  });


  /* stats: shared/silva.js */
})();

/* Автообновление кэша: если на сервере изменились страница, CSS или JS,
   браузер сам обновляет закэшированные копии и один раз перезагружает страницу. */
(() => {
  if (!window.fetch || location.protocol === 'file:') return;
  try {
    const css = document.querySelector('link[rel="stylesheet"][href*="style.css"]');
    const js = document.querySelector('script[src*="script.js"]');
    const urls = [location.origin + location.pathname];
    if (css) urls.push(css.href);
    if (js) urls.push(js.src);
    const sigOf = (u) =>
      fetch(u, { method: 'HEAD', cache: 'no-store' }).then((r) =>
        r.ok ? r.headers.get('etag') || r.headers.get('last-modified') || '' : ''
      );
    Promise.all(urls.map(sigOf))
      .then((parts) => {
        if (parts.some((p) => !p)) return;
        const sig = parts.join('|');
        const key = 'sq-sig:' + location.pathname;
        const prev = localStorage.getItem(key);
        localStorage.setItem(key, sig);
        if (!prev || prev === sig) return;
        if (sessionStorage.getItem(key) === sig) return;
        sessionStorage.setItem(key, sig);
        return Promise.all(urls.map((u) => fetch(u, { cache: 'reload' }).catch(() => {}))).then(() => {
          location.reload();
        });
      })
      .catch(() => {});
  } catch (e) {}
})();
