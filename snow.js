/* Зимнее оформление: снегопад, снежные шапки, из которых можно катать комы, и гирлянда. */
(() => {
  if (window.__snow) return; window.__snow = 1;
  const BASE = new URL('.', document.currentScript.src).href;
  const ANCHORS = '.mac-lid-front, .app-card, .install-card, .shot, .xcmp, .stats-grid, .steps, .ipf, .site-footer, body > footer';
  const STEP = 3, HEAD = 64, PAD = 30, RMAX = 24, G = 1700;
  const WAIT = 3.5, REGROW = 8;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const style = document.createElement('style');
  style.textContent = 'body{isolation:isolate}img.snow-cap,.snowfall,svg.drift,div.drift{display:none!important}.snow-c{pointer-events:none;left:0;top:0}';
  document.head.appendChild(style);
  const rand = (a, b) => a + Math.random() * (b - a);
  const dpr = Math.min(devicePixelRatio || 1, 2);
  function canvas(pos, z, w, h) {
    const c = document.createElement('canvas'); c.className = 'snow-c'; c.setAttribute('aria-hidden', 'true');
    Object.assign(c.style, { position: pos, zIndex: z, width: w + 'px', height: h + 'px' });
    c.width = w * dpr; c.height = h * dpr; document.body.appendChild(c);
    const x = c.getContext('2d'); x.scale(dpr, dpr); return x;
  }
  let W, H, sky, fx, flakes;
  function resize() {
    sky && sky.canvas.remove(); fx && fx.canvas.remove();
    W = document.documentElement.clientWidth; H = innerHeight;
    sky = canvas('fixed', -1, W, H); fx = canvas('fixed', 9, W, H);
    flakes = Array.from({ length: Math.min(110, W * H / 14000 | 0) }, () => ({ x: rand(0, W), y: rand(0, H), r: rand(.8, 2.3), p: rand(0, 6.3), a: rand(.4, .85) }));
  }
  addEventListener('resize', resize); resize();

  const drifts = new Map();
  let balls = [], bits = [];
  function build(el) {
    const w = el.offsetWidth, R = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, 32);
    const n = Math.floor(w / STEP) + 1, s = rand(0, 9);
    const top = new Float32Array(n), base = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = i * STEP, edge = Math.min(x, w - x);
      top[i] = edge < R ? R - Math.sqrt(R * R - (R - edge) ** 2) : 0;
      const mound = 9 * Math.exp(-(((x - 40) / 46) ** 2)) + 7 * Math.exp(-(((w - x - 55) / 60) ** 2));
      const wave = 8 + 2.6 * Math.sin(x / 73 + s) + 1.5 * Math.sin(x / 29 + s * 3) + .6 * Math.sin(x / 9 + s * 5);
      base[i] = (wave + mound) * Math.min(1, Math.sqrt(edge / 16));
    }
    const grain = Array.from({ length: w / 5 | 0 }, () => [rand(4, w - 4), Math.random()]);
    return { el, w, n, top, base, h: base.slice(), hit: new Float64Array(n), grain, c: canvas('absolute', 8, w + PAD * 2, HEAD + 44), X: 0, Y: 0, dirty: 1, alpha: -1 };
  }
  const drop = d => { d.c.canvas.remove(); drifts.delete(d.el); balls = balls.filter(b => b.free || b.d !== d); };
  function scan() {
    for (const d of drifts.values()) if (!d.el.isConnected || Math.abs(d.el.offsetWidth - d.w) > 2) drop(d);
    for (const el of document.querySelectorAll(ANCHORS)) if (!drifts.has(el) && el.offsetWidth > 60) drifts.set(el, build(el));
  }
  function place(d) {
    const r = d.el.getBoundingClientRect();
    const X = r.left + scrollX + (r.width - d.w) / 2, Y = r.top + scrollY;
    if (Math.abs(X - d.X) > .2 || Math.abs(Y - d.Y) > .2) { d.X = X; d.Y = Y; d.c.canvas.style.transform = `translate(${X - PAD}px,${Y - HEAD}px)`; }
    const a = +getComputedStyle(d.el.closest('.reveal') || d.el).opacity;
    if (a !== d.alpha) { d.alpha = a; d.c.canvas.style.opacity = a; }
  }

  let mx = -1e4, my = -1e4, sx, sy;
  addEventListener('pointermove', e => {
    if (e.screenX === sx && e.screenY === sy) return;
    sx = e.screenX; sy = e.screenY; mx = e.pageX; my = e.pageY;
    for (const d of drifts.values()) {
      const x = mx - d.X, i = Math.round(x / STEP);
      if (d.alpha < .5 || x < 14 || x > d.w - 14) continue;
      const surf = d.Y + d.top[i];
      if (my > surf + 5 || my < surf - d.h[i] - 6 || d.h[i] < 4) continue;
      if (!balls.some(b => !b.free && b.d === d)) balls.push({ d, x, tx: x, r: 4, rot: 0, v: 0, idle: 0 });
    }
    for (const b of balls) if (!b.free) {
      const y = my - b.d.Y;
      if (y < 45 && y > -90) b.tx = mx - b.d.X;
    }
  }, { passive: true });

  function release(b) {
    b.free = true; b.X = b.d.X + b.x; b.Y = b.d.Y - b.r;
    b.vx = Math.max(-360, Math.min(360, b.v)) || (b.x < b.d.w / 2 ? -60 : 60); b.vy = -40;
    b.floor = Math.max(scrollY + H, b.Y + 300); b.d.dirty = 1;
  }
  function roll(b, dt, now) {
    const d = b.d, goal = Math.max(0, Math.min(d.w, b.tx));
    const dx = (goal - b.x) * (1 - Math.exp(-dt * 11)); b.x += dx; b.v = dx / dt; b.rot += dx / b.r;
    if (Math.abs(dx) > .12) {
      b.idle = 0;
      const half = Math.max(4, b.r * .7); let eaten = 0;
      for (let i = Math.max(0, Math.ceil((b.x - half) / STEP)); i <= Math.min(d.n - 1, (b.x + half) / STEP | 0); i++) {
        const k = 1 - ((i * STEP - b.x) / half) ** 2, floor = Math.min(d.base[i], 1.5);
        const next = Math.max(floor, d.h[i] - (d.h[i] - floor) * Math.min(1, k * dt * 30));
        eaten += (d.h[i] - next) * STEP; d.h[i] = next; d.hit[i] = now;
      }
      b.r = Math.min(RMAX, Math.sqrt(b.r * b.r + eaten * .45));
    } else b.idle += dt;
    d.dirty = 1;
    if (b.x < 6 || b.x > d.w - 6) release(b);
    else if (b.idle > 4) b.r -= dt * 8;
    return b.r > 3;
  }
  function burst(x, y, r) {
    for (let i = 0, n = 12 + (Math.random() * 4 | 0); i < n; i++)
      bits.push({ x, y, vx: rand(-150, 150), vy: rand(-260, -50), r: rand(1.4, 2 + r / 8), life: rand(.6, 1.1) });
  }
  function fall(b, dt) {
    const before = b.Y + b.r;
    b.vy += G * dt; b.X += b.vx * dt; b.Y += b.vy * dt; b.rot += b.vx * dt / b.r;
    const low = b.Y + b.r;
    let floor = low >= b.floor ? b.floor : 0;
    for (const d of drifts.values())
      if (d !== b.d && d.alpha > .5 && b.X > d.X && b.X < d.X + d.w && before <= d.Y && low >= d.Y) floor = d.Y;
    if (!floor) return true;
    burst(b.X, floor - 3, b.r); return false;
  }

  function disc(c, x, y, r, fill) { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill(); }
  let dark, snow, edge, speck;
  function solid(c) { c.shadowColor = dark ? 'rgba(0,0,0,.45)' : 'rgba(40,60,95,.28)'; c.shadowBlur = 7 * dpr; c.shadowOffsetY = 3 * dpr; c.fillStyle = snow; c.fill(); c.shadowColor = 'transparent'; c.strokeStyle = edge; c.lineWidth = .8; c.stroke(); }
  function drawBall(c, x, y, r, rot) {
    c.beginPath();
    for (let i = 0; i <= 28; i++) { const a = i / 28 * 6.2832, q = r * (1 + .035 * Math.sin(3 * (a - rot)) + .025 * Math.sin(7 * (a - rot))); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    solid(c);
    for (let i = 0; i < r * 1.2; i++) disc(c, x + Math.cos(rot + i * 2.4) * r * .85 * Math.sqrt((i % 11) / 11), y + Math.sin(rot + i * 2.4) * r * .85 * Math.sqrt((i % 11) / 11), .8, speck);
  }
  function drawDrift(d) {
    const c = d.c; c.clearRect(0, 0, d.w + PAD * 2, HEAD + 44);
    const X = i => PAD + i * STEP, S = i => HEAD + d.top[i] + 1.5;
    c.beginPath(); c.moveTo(X(0), S(0));
    for (let i = 0; i < d.n; i++) c.lineTo(X(i), S(i) - d.h[i] - 1.5);
    for (let i = d.n - 1; i >= 0; i--) c.lineTo(X(i), S(i) + Math.min(2.5, d.h[i] * .25));
    c.closePath(); solid(c);
    for (const [x, q] of d.grain) { const i = Math.min(d.n - 1, Math.round(x / STEP)); disc(c, PAD + x, S(i) - q * d.h[i] * .85, .7, speck); }
    for (const b of balls) if (!b.free && b.d === d) {
      const i = Math.max(0, Math.min(d.n - 1, Math.round(b.x / STEP)));
      drawBall(c, PAD + b.x, S(i) - b.r, b.r, b.rot);
    }
  }

  let last = performance.now(), scanned = 0, theme;
  function frame(ms) {
    const now = ms / 1000, dt = Math.max(.001, Math.min(.033, (ms - last) / 1000)); last = ms;
    dark = document.documentElement.dataset.theme === 'dark';
    snow = dark ? '#e9e8e4' : '#fff'; edge = dark ? 'rgba(255,255,255,.5)' : 'rgba(125,145,175,.4)'; speck = 'rgba(130,145,170,.28)';
    if (now - scanned > .5) { scan(); scanned = now; }
    balls = balls.filter(b => b.free ? fall(b, dt) : roll(b, dt, now));
    for (const d of drifts.values()) {
      place(d);
      for (let i = 0; i < d.n; i++) if (d.h[i] < d.base[i] && now - d.hit[i] > WAIT) { d.h[i] = Math.min(d.base[i], d.h[i] + Math.max(5, d.base[i]) * dt / REGROW); d.dirty = 1; }
      if (d.dirty || theme !== dark) { d.dirty = 0; drawDrift(d); }
    }
    theme = dark;
    sky.clearRect(0, 0, W, H);
    if (!calm.matches) for (const f of flakes) {
      f.y += (12 + f.r * 12) * dt; f.x += Math.sin(now * .6 + f.p) * 8 * dt;
      if (f.y > H + 4) { f.y = -4; f.x = rand(0, W); }
      sky.globalAlpha = f.a; disc(sky, f.x, f.y, f.r, dark ? '#e9e8e4' : '#aebfd6');
    }
    fx.clearRect(0, 0, W, H);
    for (const b of balls) if (b.free) drawBall(fx, b.X - scrollX, b.Y - scrollY, b.r, b.rot);
    bits = bits.filter(p => {
      p.life -= dt; p.vy += G * .6 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life <= 0) return false;
      fx.globalAlpha = Math.min(1, p.life * 2.5);
      fx.beginPath(); fx.arc(p.x - scrollX, p.y - scrollY, p.r, 0, 6.2832); solid(fx);
      fx.globalAlpha = 1; return true;
    });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Прежняя гирлянда из deco/: подключается там, где её стилей ещё нет
  let g = document.querySelector('.garland');
  if (!g) { g = document.createElement('div'); g.className = 'garland'; g.setAttribute('aria-hidden', 'true'); (document.querySelector('.topbar, header') || document.body).appendChild(g); }
  if (getComputedStyle(g).backgroundImage === 'none') {
    const u = f => `url(${BASE}deco/${f}.png)`;
    const bar = g.parentNode.querySelector('.bar'); if (bar) bar.style.marginTop = '34px';
    style.textContent += `.garland,.garland::before,.garland::after{position:absolute;top:0;left:0;right:0;height:60px;background:repeat-x 0 0/320px 60px;pointer-events:none}.garland{background-image:${u('garland')}}.garland::before,.garland::after{content:"";animation:breathe 4.8s ease-in-out infinite}.garland::before{background-image:${u('glow-a')}}.garland::after{background-image:${u('glow-b')};animation-delay:-2.4s}@keyframes breathe{0%,100%{opacity:.35}50%{opacity:1}}`;
  }
})();
