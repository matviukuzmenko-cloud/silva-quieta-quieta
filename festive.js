(() => {
  const root = document.documentElement;
  // Символ Apple () есть только в системных шрифтах Apple, поэтому показываем его только там.
  if (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) root.classList.add('is-apple');

  const NS = 'http://www.w3.org/2000/svg';
  const el = (name, attrs, parent) => {
    const node = document.createElementNS(NS, name);
    for (const key in attrs) node.setAttribute(key, attrs[key]);
    if (parent) parent.appendChild(node);
    return node;
  };

  /* Гирлянда по верхнему краю шапки */
  const header = document.querySelector('.topbar');
  if (header) {
    const box = document.createElement('div');
    box.className = 'garland';
    box.setAttribute('aria-hidden', 'true');
    header.appendChild(box);
    const colors = ['#f3dca6', '#ffb547', '#ff8f7d', '#7fdbe6'];
    let lastWidth = 0;
    const draw = () => {
      const width = box.clientWidth;
      if (!width || width === lastWidth) return;
      lastWidth = width;
      box.textContent = '';
      const svg = el('svg', { width, height: 22, viewBox: `0 0 ${width} 22` }, box);
      const spans = Math.max(2, Math.round(width / 130));
      const step = width / spans;
      let cord = 'M0 1';
      for (let i = 0; i < spans; i++) cord += ` Q${(i + 0.5) * step} 18 ${(i + 1) * step} 1`;
      el('path', { d: cord, fill: 'none', stroke: '#b08d57', 'stroke-width': 1 }, svg);
      let n = 0;
      for (let i = 0; i < spans; i++) {
        [0.22, 0.5, 0.78].forEach((t) => {
          const x = (i + t) * step;
          const y = 1 + 34 * t * (1 - t); // точка на дуге шнура
          const color = colors[n % colors.length];
          const bulb = el('g', { class: 'bulb' }, svg);
          bulb.style.setProperty('--d', `${2.6 + (n % 5) * 0.45}s`);
          bulb.style.setProperty('--delay', `${-((n * 0.73) % 4)}s`);
          el('circle', { class: 'glow', cx: x, cy: y + 5, r: 6, fill: color }, bulb);
          el('rect', { x: x - 1.5, y: y - 0.5, width: 3, height: 3, rx: 0.8, fill: '#8a6d42' }, bulb);
          el('ellipse', { cx: x, cy: y + 5.5, rx: 2.4, ry: 3.3, fill: color }, bulb);
          n++;
        });
      }
    };
    draw();
    window.addEventListener('resize', draw);
  }

  /* Снежные шапки на MacBook в hero и на блоке скачивания */
  const snowPath = 'M4 14 C2 6 24 3 62 5 C110 -3 170 10 230 4 C300 -3 350 9 420 3 C500 -2 560 10 640 3 C720 -3 790 9 850 3 C910 -1 950 6 978 5 C998 6 1001 13 994 18 ' +
    'C984 22 968 16 950 19 C940 21 942 29 934 29 C926 29 928 20 912 19 C860 15 820 22 770 18 C750 17 752 32 741 32 C730 32 733 19 712 18 ' +
    'C640 15 600 22 520 18 C500 17 502 25 493 25 C484 25 487 18 466 18 C400 15 350 22 290 18 C270 17 272 33 260 33 C248 33 252 19 230 18 ' +
    'C180 15 140 21 100 19 C86 19 88 28 80 28 C72 28 75 19 60 19 C36 18 8 23 4 14 Z';
  const addCap = (host, id) => {
    if (!host) return;
    const svg = el('svg', { class: 'snow-cap', viewBox: '0 0 1000 34', preserveAspectRatio: 'none', 'aria-hidden': 'true', focusable: 'false' });
    const fill = el('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }, el('defs', {}, svg));
    el('stop', { offset: '0', 'stop-color': '#ffffff' }, fill);
    el('stop', { offset: '.55', 'stop-color': '#f4f9ff' }, fill);
    el('stop', { offset: '1', 'stop-color': '#cfe2f4' }, fill);
    el('path', { d: snowPath, fill: `url(#${id})` }, svg);
    host.appendChild(svg);
  };
  addCap(document.querySelector('.hero-mac-stage .mac-lid'), 'snow-hero');
  addCap(document.querySelector('.install-card'), 'snow-install');

  /* Снегопад: 18 снежинок разной глубины */
  const sky = document.createElement('div');
  sky.className = 'snowfall';
  sky.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 18; i++) {
    const depth = i % 3; // 0 — дальний план, 2 — ближний
    const flake = document.createElement('i');
    const time = 34 - depth * 7 + Math.random() * 6;
    flake.style.setProperty('--x', `${(i + Math.random()) * (100 / 18)}%`);
    flake.style.setProperty('--s', `${2 + depth * 1.5 + Math.random()}px`);
    flake.style.setProperty('--o', (0.25 + depth * 0.15).toFixed(2));
    flake.style.setProperty('--b', depth === 0 ? '1px' : '0px');
    flake.style.setProperty('--t', `${time.toFixed(1)}s`);
    flake.style.setProperty('--delay', `${(-Math.random() * time).toFixed(1)}s`);
    flake.style.setProperty('--drift', `${Math.round(Math.random() * 60 - 30)}px`);
    sky.appendChild(flake);
  }
  document.body.appendChild(sky);
})();
