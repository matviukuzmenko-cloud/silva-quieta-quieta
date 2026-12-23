(() => {
  const root = document.documentElement;
  // Символ Apple есть только в системных шрифтах Apple, поэтому показываем его только там.
  if (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) root.classList.add('is-apple');

  const NS = 'http://www.w3.org/2000/svg';
  const el = (name, attrs, parent) => {
    const node = document.createElementNS(NS, name);
    for (const key in attrs) node.setAttribute(key, attrs[key]);
    if (parent) parent.appendChild(node);
    return node;
  };
  const decor = (tag, cls, parent) => {
    const node = document.createElement(tag);
    node.className = cls;
    node.setAttribute('aria-hidden', 'true');
    parent.appendChild(node);
    return node;
  };
  const gradient = (defs, type, id, attrs, stops) => {
    const g = el(type, { id, ...attrs }, defs);
    stops.forEach(([offset, color, opacity = 1]) => el('stop', { offset, 'stop-color': color, 'stop-opacity': opacity }, g));
  };
  const onWidth = (node, draw) => {
    let last = 0;
    const run = () => {
      const width = Math.round(node.offsetWidth);
      if (width && width !== last) { last = width; draw(width); }
    };
    run();
    if ('ResizeObserver' in window) new ResizeObserver(run).observe(node);
    else window.addEventListener('resize', run);
  };

  /* Общие градиенты */
  const sprite = el('svg', { width: 0, height: 0, 'aria-hidden': 'true', style: 'position:absolute' }, document.body);
  const defs = el('defs', {}, sprite);
  const colors = ['#FFB84D', '#FFF0C2', '#FF5E6C', '#64D2FF'];
  colors.forEach((c, i) => gradient(defs, 'radialGradient', `glass-${i}`, { cx: '.5', cy: '.62', r: '.62' },
    [[0, '#ffffff'], [0.28, c], [0.8, c, 0.92], [1, c, 0.6]]));
  gradient(defs, 'linearGradient', 'brass', { x1: 0, y1: 0, x2: 1, y2: 0 },
    [[0, '#3d2c18'], [0.35, '#c9a36a'], [0.55, '#8b6a3d'], [1, '#2e2113']]);
  gradient(defs, 'linearGradient', 'snow', { x1: 0, y1: 0, x2: 0, y2: 1 },
    [[0, '#ffffff'], [0.45, '#f5faff'], [0.75, '#d9ecfb'], [1, '#b4d3ee']]);
  gradient(defs, 'linearGradient', 'drift-back', { x1: 0, y1: 0, x2: 0, y2: 1 }, [[0, '#cfe3f6', 0.55], [1, '#9fbfdd', 0.35]]);

  /* Стеклянная лампочка: цоколь, колба, нить накаливания, блик */
  const bulb = (parent, cls, color) => {
    const svg = el('svg', { class: cls, viewBox: '0 0 16 31' }, parent);
    el('path', { d: 'M8 9C11 9 11.6 11.5 13 14.2C14.6 17 15.5 19 15.5 22C15.5 26.8 12.2 30.5 8 30.5S.5 26.8.5 22C.5 19 1.4 17 3 14.2C4.4 11.5 5 9 8 9Z', fill: `url(#glass-${color})` }, svg);
    el('path', { d: 'M6.3 10V18M9.7 10V18M6.3 18l1 3.2.7-2.4.7 2.4 1-3.2', fill: 'none', stroke: cls === 'on' ? '#fffdf5' : '#7a5a36', 'stroke-width': 0.8, 'stroke-linejoin': 'round' }, svg);
    el('path', { d: 'M3.6 19C2.8 21.6 3 24.6 4.8 26.6', fill: 'none', stroke: '#fff', 'stroke-width': 1.3, 'stroke-linecap': 'round', opacity: 0.75 }, svg);
    el('rect', { x: 4, y: 2.5, width: 8, height: 7.5, rx: 1.4, fill: 'url(#brass)' }, svg);
    el('path', { d: 'M4 5h8M4 7.3h8', stroke: '#2b1e10', 'stroke-width': 0.7, opacity: 0.7 }, svg);
    el('rect', { x: 6.2, y: 0, width: 3.6, height: 3, rx: 0.8, fill: '#4a371f' }, svg);
  };

  /* Гирлянда */
  const header = document.querySelector('.topbar');
  if (header) {
    const box = decor('div', 'garland', header);
    onWidth(box, (width) => {
      box.textContent = '';
      const spans = Math.max(2, Math.round(width / (width < 640 ? 120 : 180)));
      const step = width / spans;
      const perSpan = width < 640 ? 2 : 3;
      const svg = el('svg', { width, height: 14, viewBox: `0 0 ${width} 14` }, box);
      let d = 'M0 0';
      for (let i = 0; i < spans; i++) d += ` Q${(i + 0.5) * step} 13 ${(i + 1) * step} 0`;
      const line = { d, fill: 'none', 'stroke-linecap': 'round' };
      el('path', { ...line, stroke: '#4a371f', 'stroke-width': 2.4 }, svg); // витой шнур: основа и две жилы
      el('path', { ...line, stroke: '#a9844f', 'stroke-width': 1.3, 'stroke-dasharray': '3 3.5' }, svg);
      el('path', { ...line, stroke: '#d9bd8a', 'stroke-width': 0.5, 'stroke-dasharray': '1 5.5', 'stroke-dashoffset': -3 }, svg);
      for (let n = 0; n < spans * perSpan; n++) {
        const i = Math.floor(n / perSpan);
        const t = ((n % perSpan) + 0.5) / perSpan;
        const color = n % colors.length;
        const lamp = decor('span', 'lamp', box);
        lamp.style.left = `${(i + t) * step}px`;
        lamp.style.top = `${26 * t * (1 - t) - 0.5}px`;
        lamp.style.setProperty('--c', colors[color]);
        lamp.style.setProperty('--tilt', `${((n * 37) % 17) - 8}deg`);
        lamp.style.setProperty('--delay', `${-((n * 0.42) % 5.6).toFixed(2)}s`); // бегущая «дышащая» волна
        decor('span', 'halo', lamp);
        bulb(lamp, 'off', color);
        bulb(lamp, 'on', color);
      }
    });
  }

  /* Снежная шапка на карточке с кнопками: рисуется под точную ширину */
  const card = document.querySelector('.hero-card');
  if (card) {
    const svg = el('svg', { class: 'snow-cap', height: 48, 'aria-hidden': 'true', focusable: 'false' }, card);
    onWidth(card, (cardWidth) => {
      const w = cardWidth + 20;
      const x = (k) => +(k * w).toFixed(1);
      const drip = (k, len, half) => {
        const c = x(k);
        return `L${c + half + 12} 22 C${c + half} 22 ${c + half * 0.7} 25 ${c + half * 0.55} ${22 + len * 0.6} ` +
          `C${c + half * 0.5} ${22 + len * 1.15} ${c - half * 0.5} ${22 + len * 1.15} ${c - half * 0.55} ${22 + len * 0.6} ` +
          `C${c - half * 0.7} 25 ${c - half} 22 ${c - half - 12} 22 `;
      };
      const top = `M4 21 C-2 15 8 9 26 9 C${x(0.1)} 9 ${x(0.1)} 3 ${x(0.22)} 4 S${x(0.34)} 10 ${x(0.45)} 7 S${x(0.6)} 2 ${x(0.7)} 6 ` +
        `S${x(0.82)} 10 ${x(0.9)} 7 C${w - 24} 5 ${w + 2} 12 ${w - 4} 20 C${w - 8} 25 ${w - 24} 22 ${w - 34} 22 `;
      svg.setAttribute('width', w);
      svg.setAttribute('viewBox', `0 0 ${w} 48`);
      svg.textContent = '';
      el('path', { d: top + drip(0.86, 11, 8) + drip(0.64, 7, 10) + drip(0.14, 17, 9) + 'C18 22 8 25 4 21Z', fill: 'url(#snow)' }, svg);
      el('path', { d: `M24 13 C${x(0.1)} 13 ${x(0.1)} 7 ${x(0.22)} 8 S${x(0.34)} 14 ${x(0.45)} 11 S${x(0.6)} 6 ${x(0.7)} 10 S${x(0.82)} 14 ${x(0.9)} 11`, fill: 'none', stroke: '#fff', 'stroke-width': 2, 'stroke-linecap': 'round' }, svg);
      [[0.22, 14], [0.47, 11], [0.77, 15]].forEach(([k, y]) => el('circle', { cx: x(k), cy: y, r: 0.9, fill: '#9fcdf2' }, svg));
    });
  }

  /* Иней и искры на двух карточках функций (первой и последней) */
  const devices = document.querySelectorAll('#features .feat-device');
  [[devices[0], 'l'], [devices[devices.length - 1], 'r']].forEach(([device, side]) => {
    const media = device && device.querySelector('.feat-media');
    if (!media) return;
    media.classList.add('frosted');
    const frost = decor('div', 'frost', media);
    ['l', 'r'].forEach((cls) => {
      const svg = el('svg', { class: cls, viewBox: '0 0 190 90' }, frost);
      el('path', { d: 'M0 3Q50 6 96 2M0 6Q30 22 72 30M0 10Q14 34 20 66M22 17l4 13M22 17l15-2M44 25l6 11M44 25l13-5M9 30l12 8M9 30l-6 14M15 48l9 8M40 5l9 9M68 4l8 8' }, svg);
    });
    const star = el('svg', { class: `glint ${side}`, viewBox: '-13 -13 26 26', 'aria-hidden': 'true' }, device);
    el('path', { d: 'M0-12Q1.2-1.2 12 0Q1.2 1.2 0 12Q-1.2 1.2-12 0Q-1.2-1.2 0-12Z', fill: '#fff' }, star);
    el('path', { d: 'M-5-5L5 5M5-5L-5 5', stroke: '#cdeaff', 'stroke-width': 0.9, 'stroke-linecap': 'round' }, star);
  });

  /* Футер: подпись с ёлкой Silva и мягкий сугроб */
  const footer = document.querySelector('.site-footer');
  if (footer) {
    const holiday = document.createElement('div');
    holiday.className = 'holiday';
    holiday.innerHTML = '<p class="holiday-sign"><svg width="12" height="18" viewBox="0 0 385 562.25" fill="currentColor" aria-hidden="true"><use href="#tree"/></svg>' +
      '<span class="ru">С наступающим Новым годом от Silva</span><span class="en">Happy New Year from Silva</span></p>';
    footer.appendChild(holiday);
    const drift = el('svg', { class: 'drift', viewBox: '0 0 1440 46', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, holiday);
    el('path', { d: 'M0 24C160 6 300 12 440 24S720 34 880 18S1200 6 1440 22V46H0Z', fill: 'url(#drift-back)' }, drift);
    el('path', { d: 'M0 34C180 20 330 38 540 32S860 18 1060 30S1320 36 1440 30V46H0Z', fill: 'url(#snow)' }, drift);
  }

  /* Редкий снегопад на фоне */
  const sky = decor('div', 'snowfall', document.body);
  for (let i = 0; i < 18; i++) {
    const depth = i % 3;
    const flake = document.createElement('i');
    const time = 34 - depth * 7 + Math.random() * 6;
    flake.style.setProperty('--x', `${(i + Math.random()) * (100 / 18)}%`);
    flake.style.setProperty('--s', `${3 + depth * 2 + Math.random()}px`);
    flake.style.setProperty('--o', (0.3 + depth * 0.17).toFixed(2));
    flake.style.setProperty('--t', `${time.toFixed(1)}s`);
    flake.style.setProperty('--delay', `${(-Math.random() * time).toFixed(1)}s`);
    flake.style.setProperty('--drift', `${Math.round(Math.random() * 60 - 30)}px`);
    sky.appendChild(flake);
  }
})();
