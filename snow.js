/* Зимнее оформление: снегопад + сугробы, из которых можно катать комы. Чтобы убрать, удалите этот файл и его подключение. */
(() => {
  if (window.__snow) return; window.__snow = 1;
  const ANCHORS = '.mac-lid-front, .app-card, .install-card, .xcmp, .site-footer, body > footer';
  const STEP = 4, RMAX = 24, WAIT = 2.7, G = 1800;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const style = document.createElement('style');
  style.textContent = 'body{isolation:isolate}img.snow-cap,.snowfall,svg.drift,div.drift{display:none!important}' +
    '.snow-layer{position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none}';
  document.head.appendChild(style);

  const layer = z => { const c = document.createElement('canvas'); c.className = 'snow-layer'; c.setAttribute('aria-hidden', 'true'); c.style.zIndex = z; document.body.appendChild(c); return c.getContext('2d'); };
  const sky = layer(-1), ground = layer(40);
  let W, H, flakes = [];
  const rand = (a, b) => a + Math.random() * (b - a);
  function resize() {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = document.documentElement.clientWidth; H = innerHeight;
    for (const c of [sky, ground]) { c.canvas.width = W * d; c.canvas.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); }
    flakes = Array.from({ length: Math.min(130, W * H / 12000 | 0) }, () => ({ x: rand(0, W), y: rand(0, H), r: rand(1, 2.8), p: rand(0, 6.3), a: rand(.35, .8) }));
  }
  addEventListener('resize', resize); resize();

  const drifts = new Map();
  let balls = [], bits = [];
  function build(el, w) {
    const n = Math.max(2, Math.round((w - 12) / STEP) + 1), seed = rand(0, 9);
    const base = Float32Array.from({ length: n }, (_, i) => {
      const x = i * STEP, end = Math.sqrt(Math.min(1, Math.min(i, n - 1 - i) * STEP / 34));
      return end * (11 + 3.5 * Math.sin(x / 61 + seed) + 1.8 * Math.sin(x / 23 + seed * 2));
    });
    return { el, w, base, h: base.slice(), hit: new Float64Array(n), x: 0, y: 0, len: (n - 1) * STEP, alpha: 0 };
  }
  function scan() {
    const found = new Set(document.querySelectorAll(ANCHORS));
    for (const el of drifts.keys()) if (!found.has(el)) drifts.delete(el);
    for (const el of found) if (!drifts.has(el)) drifts.set(el, build(el, el.offsetWidth));
  }
  function measure() {
    for (const [el, d] of drifts) {
      const r = el.getBoundingClientRect();
      if (Math.abs(r.width - d.w) > 4) { drifts.set(el, build(el, r.width)); continue; }
      d.x = r.left + 6; d.y = r.top + 1;
      d.on = r.width > 60 && r.top > -30 && r.top < H + 30;
      d.alpha = d.on ? +getComputedStyle(el.closest('.reveal') || el).opacity : 0;
    }
  }

  let px = -1e4, py = -1e4;
  function move(e) {
    px = e.clientX; py = e.clientY;
    for (const d of drifts.values()) {
      if (d.alpha < .5) continue;
      const x = px - d.x, i = Math.round(x / STEP);
      if (x < 8 || x > d.len - 8 || py > d.y + 6 || py < d.y - d.h[i] - 8) continue;
      if (d.h[i] > 3 && !balls.some(b => b.d === d && !b.free)) balls.push({ d, x, r: 4, rot: 0, v: 0, idle: 0 });
    }
  }
  addEventListener('pointermove', move, { passive: true });
  addEventListener('pointerdown', move, { passive: true });

  function release(b) {
    b.free = true; b.X = b.d.x + b.x + scrollX; b.Y = b.d.y - b.r + scrollY;
    b.vx = Math.max(-420, Math.min(420, b.v)) || 60; b.vy = -60;
  }
  function burst(x, y, r) {
    for (let i = 0, n = 12 + (Math.random() * 4 | 0); i < n; i++)
      bits.push({ x, y, vx: rand(-190, 190), vy: rand(-320, -60), r: rand(1.5, 2 + r / 7), life: rand(.6, 1.1) });
  }
  function dig(b, now) {
    const d = b.d, half = Math.max(5, b.r * .65);
    let eaten = 0;
    for (let i = Math.max(0, Math.ceil((b.x - half) / STEP)); i <= Math.min(d.h.length - 1, (b.x + half) / STEP | 0); i++) {
      const floor = Math.min(d.base[i], 2);
      if (d.h[i] > floor) { eaten += (d.h[i] - floor) * STEP; d.h[i] = floor; }
      d.hit[i] = now;
    }
    b.r = Math.min(RMAX, Math.sqrt(b.r * b.r + eaten * .45));
  }
  function roll(b, dt, now) {
    const d = b.d;
    if (drifts.get(d.el) !== d) return false;
    const tx = px - d.x, near = py < d.y + 45 && py > d.y - 80;
    if (near) {
      const nx = b.x + (tx - b.x) * Math.min(1, dt * 14), dx = nx - b.x;
      b.v = dx / dt; b.x = nx; b.rot += dx / b.r;
      if (Math.abs(dx) > .15) { b.idle = 0; dig(b, now); } else b.idle += dt;
    } else { b.idle += dt; b.v = 0; }
    if (b.x <= 3 || b.x >= d.len - 3 || (!near && (tx < 0 || tx > d.len))) release(b);
    if (!b.free && b.idle > 3) b.r -= dt * 12;
    return b.r > 3;
  }
  function fall(b, dt) {
    const before = b.Y + b.r;
    b.vy += G * dt; b.X += b.vx * dt; b.Y += b.vy * dt; b.rot += b.vx * dt / b.r;
    const bottom = b.Y + b.r;
    let floor = bottom >= scrollY + H ? scrollY + H : null;
    for (const d of drifts.values()) {
      const top = d.y + scrollY, x = b.X - scrollX - d.x;
      if (d !== b.d && d.alpha > .5 && x > 0 && x < d.len && before <= top && bottom >= top) floor = top;
    }
    if (floor === null) return true;
    burst(b.X, floor - 3, b.r); return false;
  }

  function disc(c, x, y, r, fill) { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill(); }
  function drawDrift(d, dark) {
    const c = ground, n = d.h.length;
    const shape = off => {
      c.beginPath(); c.moveTo(d.x, d.y + off);
      for (let i = 0; i < n - 1; i++) c.quadraticCurveTo(d.x + i * STEP, d.y - d.h[i] + off, d.x + (i + .5) * STEP, d.y - (d.h[i] + d.h[i + 1]) / 2 + off);
      c.lineTo(d.x + d.len, d.y + off);
      for (let i = n - 1; i >= 0; i -= 3) c.lineTo(d.x + i * STEP, d.y + off + Math.min(4, d.h[i] * .4));
      c.closePath(); c.fill();
    };
    c.globalAlpha = d.alpha;
    c.fillStyle = dark ? 'rgba(0,8,20,.35)' : 'rgba(50,95,145,.22)'; shape(3);
    const g = c.createLinearGradient(0, d.y - 16, 0, d.y + 5);
    g.addColorStop(0, '#fff'); g.addColorStop(.55, '#eef6ff'); g.addColorStop(1, dark ? '#a9c6e6' : '#bdd5ee');
    c.fillStyle = g; shape(0);
    c.globalAlpha = 1;
  }
  function drawBall(b) {
    const c = ground, x = b.free ? b.X - scrollX : b.d.x + b.x, y = b.free ? b.Y - scrollY : b.d.y - b.r;
    disc(c, x + 1, y + 3, b.r, 'rgba(50,95,145,.25)');
    const g = c.createRadialGradient(x - b.r * .35, y - b.r * .4, b.r * .1, x, y, b.r);
    g.addColorStop(0, '#fff'); g.addColorStop(.65, '#edf5ff'); g.addColorStop(1, '#b4ceea');
    disc(c, x, y, b.r, g);
    for (let i = 0; i < 6; i++) { const a = b.rot + i * 2.4, q = b.r * (.25 + (i % 3) * .22); disc(c, x + Math.cos(a) * q, y + Math.sin(a) * q, b.r * .11, 'rgba(130,170,215,.3)'); }
  }

  let last = performance.now(), scanned = 0;
  function frame(ms) {
    const now = ms / 1000, dt = Math.max(.001, Math.min(.033, (ms - last) / 1000)); last = ms;
    const dark = document.documentElement.dataset.theme === 'dark';
    if (now - scanned > 1) { scan(); scanned = now; }
    measure();

    sky.clearRect(0, 0, W, H);
    if (!calm.matches) for (const f of flakes) {
      f.y += (14 + f.r * 13) * dt; f.x += Math.sin(now * .7 + f.p) * 9 * dt;
      if (f.y > H + 4) { f.y = -4; f.x = rand(0, W); }
      sky.globalAlpha = f.a;
      disc(sky, f.x + .8, f.y + 1.4, f.r, dark ? 'rgba(0,10,30,.4)' : 'rgba(60,100,150,.2)');
      disc(sky, f.x, f.y, f.r, dark ? '#eaf4ff' : '#a9c8ea');
    }

    ground.clearRect(0, 0, W, H);
    ground.save();
    const bar = document.querySelector('.topbar');
    const top = bar ? Math.max(0, bar.getBoundingClientRect().bottom) : 0;
    ground.beginPath(); ground.rect(0, top, W, H - top); ground.clip();
    const k = 1 - Math.exp(-dt);
    for (const d of drifts.values()) {
      for (let i = 0; i < d.h.length; i++) if (now - d.hit[i] > WAIT) d.h[i] += (d.base[i] - d.h[i]) * k;
      if (d.alpha > .01) drawDrift(d, dark);
    }
    balls = balls.filter(b => b.free ? fall(b, dt) : roll(b, dt, now));
    balls.forEach(drawBall);
    bits = bits.filter(p => {
      p.life -= dt; p.vy += G * .6 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life <= 0) return false;
      ground.globalAlpha = Math.min(1, p.life * 2.5);
      disc(ground, p.x - scrollX, p.y - scrollY, p.r, dark ? '#eef6ff' : '#bcd6f2');
      return true;
    });
    ground.restore();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
