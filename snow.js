/* Зимнее оформление: снегопад, сугробы и интерактивные снежки. */
(() => {
  if (window.__snow) return;
  window.__snow = 1;

  const ANCHORS = '.mac-lid-front, .app-card, .install-card, .xcmp, .site-footer, body > footer';
  const STEP = 3, PAD = 30, G = 1700;
  const WAIT = 3.5, REGROW = 8;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const style = document.createElement('style');
  style.textContent = 'body{isolation:isolate}img.snow-cap,.snowfall,svg.drift,div.drift{display:none!important}.snow-c{pointer-events:none;left:0;top:0}';
  document.head.appendChild(style);

  const rand = (a, b) => a + Math.random() * (b - a);
  const dpr = Math.min(devicePixelRatio || 1, 2);

  function canvas(pos, z, w, h, fixedBottom = false) {
    const c = document.createElement('canvas');
    c.className = 'snow-c';
    c.setAttribute('aria-hidden', 'true');
    Object.assign(c.style, {
      position: pos,
      zIndex: z,
      width: w + 'px',
      height: h + 'px',
      pointerEvents: 'none'
    });
    if (fixedBottom) Object.assign(c.style, { bottom: '0', left: '0', right: '0' });
    c.width = w * dpr;
    c.height = h * dpr;
    document.body.appendChild(c);
    const x = c.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    return x;
  }

  let W, H, sky, fx, flakes;
  let bottom = null;

  function resizeBottom() {
    if (!bottom) return;
    bottom.n = Math.floor(W / STEP) + 1;
    bottom.h = new Float32Array(bottom.n);
  }

  function resize() {
    sky && sky.canvas.remove();
    fx && fx.canvas.remove();
    bottom && bottom.c.canvas.remove();
    W = document.documentElement.clientWidth;
    H = innerHeight;
    sky = canvas('fixed', -1, W, H);
    fx = canvas('fixed', 20, W, H);

    const bn = Math.floor(W / STEP) + 1;
    bottom = { c: canvas('fixed', 20, W, 220, true), h: new Float32Array(bn), n: bn, dirty: 1 };
    for (let i = 0; i < bn; i++) {
      bottom.h[i] = 3 + 3 * Math.sin(i * STEP / 83);
    }

    flakes = Array.from({ length: Math.min(110, W * H / 14000 | 0) }, () => ({
      x: rand(0, W),
      y: rand(0, H),
      r: rand(.8, 2.3),
      p: rand(0, 6.3),
      a: rand(.4, .85)
    }));
  }

  addEventListener('resize', resize);
  resize();

  const drifts = new Map();
  let balls = [];

  function resizeContext(d, height) {
    if (d.c.canvas.height !== height * dpr) {
      d.c.canvas.height = height * dpr;
      d.c.canvas.style.height = height + 'px';
      d.c.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  function build(el) {
    const w = el.offsetWidth;
    const R = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, 32);
    const n = Math.floor(w / STEP) + 1;
    const s = rand(0, 9);
    const top = new Float32Array(n);
    const base = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = i * STEP;
      const edge = Math.min(x, w - x);
      top[i] = edge < R ? R - Math.sqrt(R * R - (R - edge) ** 2) : 0;
      const mound = 9 * Math.exp(-(((x - 40) / 46) ** 2)) + 7 * Math.exp(-(((w - x - 55) / 60) ** 2));
      const wave = 8 + 2.6 * Math.sin(x / 73 + s) + 1.5 * Math.sin(x / 29 + s * 3) + .6 * Math.sin(x / 9 + s * 5);
      base[i] = (wave + mound) * Math.min(1, Math.sqrt(edge / 16));
    }
    const grain = Array.from({ length: w / 5 | 0 }, () => [rand(4, w - 4), Math.random()]);
    return {
      el, w, n, top, base, h: base.slice(), hit: new Float64Array(n),
      grain, c: canvas('absolute', 20, w + PAD * 2, 220),
      X: 0, Y: 0, dirty: 1, alpha: -1
    };
  }

  const drop = d => {
    d.c.canvas.remove();
    drifts.delete(d.el);
    balls = balls.filter(b => b.free || b.d !== d);
  };

  function scan() {
    for (const d of drifts.values()) {
      if (!d.el.isConnected || Math.abs(d.el.offsetWidth - d.w) > 2) drop(d);
    }
    for (const el of document.querySelectorAll(ANCHORS)) {
      if (!drifts.has(el) && el.offsetWidth > 60) drifts.set(el, build(el));
    }
  }

  function place(d) {
    const r = d.el.getBoundingClientRect();
    const X = r.left + scrollX + (r.width - d.w) / 2;
    const Y = r.top + scrollY;
    let maxH = 0;
    for (let i = 0; i < d.n; i++) maxH = Math.max(maxH, d.h[i]);
    const height = 220 + maxH;
    resizeContext(d, height);
    if (Math.abs(X - d.X) > .2 || Math.abs(Y - d.Y) > .2) {
      d.X = X;
      d.Y = Y;
      d.c.canvas.style.transform = `translate(${X - PAD}px,${Y - 176}px)`;
    }
    const a = +getComputedStyle(d.el.closest('.reveal') || d.el).opacity;
    if (a !== d.alpha) {
      d.alpha = a;
      d.c.canvas.style.opacity = a;
    }
  }

  let mx = -1e4, my = -1e4, sx, sy, held = null;

  function ballViewportPosition(b) {
    if (b.free) return { x: b.X - scrollX, y: b.Y - scrollY };
    const d = b.d;
    const i = Math.max(0, Math.min(d.n - 1, Math.round(b.x / STEP)));
    return {
      x: d.X - scrollX + b.x,
      y: d.Y - scrollY + d.top[i] - b.r - d.h[i]
    };
  }

  function hitBall(e) {
    let found = null;
    let foundDist = 16 + 16;
    for (const b of balls) {
      if (b.sink) continue;
      const p = ballViewportPosition(b);
      const dist = Math.hypot(e.clientX - p.x, e.clientY - p.y);
      if (dist <= b.r + 16 && dist < foundDist) {
        found = b;
        foundDist = dist;
      }
    }
    return found;
  }

  addEventListener('pointermove', e => {
    if (e.screenX === sx && e.screenY === sy) return;
    sx = e.screenX;
    sy = e.screenY;
    mx = e.pageX;
    my = e.pageY;

    if (held) {
      const now = performance.now();
      const dt = Math.max(8, now - held.lastT) / 1000;
      held.vx = (e.pageX - held.lastX) / dt;
      held.vy = (e.pageY - held.lastY) / dt;
      held.lastX = e.pageX;
      held.lastY = e.pageY;
      held.lastT = now;
      held.b.X = e.pageX;
      held.b.Y = e.pageY;
      held.b.free = true;
      held.b.d = null;
      document.body.style.cursor = 'grabbing';
      return;
    }

    document.body.style.cursor = hitBall(e) ? 'grab' : '';

    for (const d of drifts.values()) {
      const x = mx - d.X;
      const i = Math.round(x / STEP);
      if (d.alpha < .5 || x < 14 || x > d.w - 14) continue;
      const surf = d.Y + d.top[i];
      if (my > surf + 5 || my < surf - d.h[i] - 6 || d.h[i] < 4) continue;
      if (!balls.some(b => !b.free && b.d === d)) {
        balls.push({ d, x, tx: x, r: 4, rot: 0, v: 0, idle: 0, free: false });
      }
    }
    for (const b of balls) {
      if (!b.free) {
        const y = my - b.d.Y;
        b.near = y < 45 && y > -90;
        if (b.near) b.tx = mx - b.d.X;
      }
    }
  }, { passive: true });

  addEventListener('pointerdown', e => {
    const b = hitBall(e);
    if (!b) return;
    e.preventDefault();
    if (!b.free) {
      b.free = true;
      b.X = b.d.X + b.x;
      b.Y = b.d.Y + b.d.top[Math.round(b.x / STEP)] - b.r - b.d.h[Math.round(b.x / STEP)];
      b.d = null;
    }
    held = { b, vx: 0, vy: 0, lastX: e.pageX, lastY: e.pageY, lastT: performance.now() };
    document.body.style.cursor = 'grabbing';
  }, { passive: false });

  addEventListener('pointerup', e => {
    if (!held) return;
    const b = held.b;
    b.free = true;
    b.vx = Math.max(-900, Math.min(900, held.vx));
    b.vy = Math.max(-900, Math.min(900, held.vy));
    if (Math.abs(b.vx) + Math.abs(b.vy) < 20) b.vy = -140;
    held = null;
    document.body.style.cursor = hitBall(e) ? 'grab' : '';
  });

  addEventListener('pointercancel', () => {
    held = null;
    document.body.style.cursor = '';
  });

  function release(b) {
    b.free = true;
    b.d = null;
    b.vx = b.x < b.w / 2 ? -60 : 60;
    b.vy = -40;
  }

  function roll(b, dt, now) {
    const d = b.d;
    const goal = Math.max(0, Math.min(d.w, b.tx));
    const dx = (goal - b.x) * (1 - Math.exp(-dt * 11));
    b.x += dx;
    b.v = dx / dt;
    b.rot += dx / b.r;
    if (Math.abs(dx) > .12) {
      b.idle = 0;
      const half = Math.max(4, b.r * .7);
      let eaten = 0;
      for (let i = Math.max(0, Math.ceil((b.x - half) / STEP)); i <= Math.min(d.n - 1, (b.x + half) / STEP | 0); i++) {
        const k = 1 - ((i * STEP - b.x) / half) ** 2;
        const next = Math.max(0, d.h[i] - k * dt * 30);
        eaten += (d.h[i] - next) * STEP;
        d.h[i] = next;
        d.hit[i] = now;
      }
      b.r = Math.sqrt(b.r * b.r + eaten * .45);
    } else {
      b.idle += dt;
    }
    d.dirty = 1;
    if (b.x < 6 || b.x > d.w - 6) {
      b.free = true;
      b.X = d.X + b.x;
      b.Y = d.Y + d.top[Math.round(b.x / STEP)] - b.r - d.h[Math.round(b.x / STEP)];
      b.vx = Math.max(-360, Math.min(360, b.v)) || (b.x < d.w / 2 ? -60 : 60);
      b.vy = -40;
      b.d = null;
    }
    return b.r > 3;
  }

  function addBottomMass(x, r) {
    const base = Math.round(Math.max(0, Math.min(W - 1, x)) / STEP);
    const spread = Math.max(16, r * 2.4);
    for (let i = 0; i < bottom.n; i++) {
      const px = i * STEP;
      const dx = (px - base * STEP) / spread;
      const influence = Math.exp(-(dx * dx));
      bottom.h[i] += r * r * .012 * influence;
    }
    bottom.dirty = 1;
  }

  function fall(b, dt) {
    b.vy += G * dt;
    b.X += b.vx * dt;
    b.Y += b.vy * dt;
    b.rot += b.vx * dt / Math.max(1, b.r);

    const floor = scrollY + H;
    if (b.Y + b.r >= floor) {
      b.Y = floor - b.r * .55;
      b.vx *= .82;
      b.vy *= .35;
      b.sink = (b.sink || .18) - dt;
      b.r *= Math.max(.985, 1 - dt * .12);
      if (b.sink <= 0) {
        addBottomMass(b.X - scrollX, Math.max(2, b.r));
        return false;
      }
    }
    return true;
  }

  function disc(c, x, y, r, fill) {
    c.fillStyle = fill;
    c.beginPath();
    c.arc(x, y, r, 0, 6.2832);
    c.fill();
  }

  let dark, snow, edge, speck;

  function solid(c) {
    c.shadowColor = dark ? 'rgba(0,0,0,.45)' : 'rgba(40,60,95,.28)';
    c.shadowBlur = 7 * dpr;
    c.shadowOffsetY = 3 * dpr;
    c.fillStyle = snow;
    c.fill();
    c.shadowColor = 'transparent';
    c.strokeStyle = edge;
    c.lineWidth = .8;
    c.stroke();
  }

  function drawBall(c, x, y, r, rot) {
    c.beginPath();
    for (let i = 0; i <= 28; i++) {
      const a = i / 28 * 6.2832;
      const q = r * (1 + .035 * Math.sin(3 * (a - rot)) + .025 * Math.sin(7 * (a - rot)));
      c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    solid(c);
    for (let i = 0; i < r * 1.2; i++) {
      disc(c, x + Math.cos(rot + i * 2.4) * r * .85 * Math.sqrt((i % 11) / 11),
        y + Math.sin(rot + i * 2.4) * r * .85 * Math.sqrt((i % 11) / 11), .8, speck);
    }
  }

  function drawDrift(d) {
    const c = d.c;
    let maxH = 0;
    for (let i = 0; i < d.n; i++) maxH = Math.max(maxH, d.h[i]);
    const height = 220 + maxH;
    resizeContext(d, height);
    c.clearRect(0, 0, d.w + PAD * 2, height);
    const X = i => PAD + i * STEP;
    const S = i => 176 + d.top[i] + 1.5;
    c.beginPath();
    c.moveTo(X(0), S(0));
    for (let i = 0; i < d.n; i++) c.lineTo(X(i), S(i) - d.h[i] - 1.5);
    for (let i = d.n - 1; i >= 0; i--) c.lineTo(X(i), S(i) + Math.min(2.5, d.h[i] * .25));
    c.closePath();
    solid(c);
    for (const [x, q] of d.grain) {
      const i = Math.min(d.n - 1, Math.round(x / STEP));
      disc(c, PAD + x, S(i) - q * d.h[i] * .85, .7, speck);
    }
    for (const b of balls) {
      if (!b.free && b.d === d) {
        const i = Math.max(0, Math.min(d.n - 1, Math.round(b.x / STEP)));
        drawBall(c, PAD + b.x, S(i) - b.r, b.r, b.rot);
      }
    }
  }

  function drawBottom() {
    const c = bottom.c;
    let maxH = 0;
    for (let i = 0; i < bottom.n; i++) maxH = Math.max(maxH, bottom.h[i]);
    const height = 220 + maxH;
    if (c.canvas.height !== height * dpr) {
      c.canvas.height = height * dpr;
      c.canvas.style.height = height + 'px';
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    c.clearRect(0, 0, W, height);
    c.beginPath();
    c.moveTo(0, height);
    c.lineTo(0, height - bottom.h[0]);
    for (let i = 1; i < bottom.n; i++) {
      c.lineTo(i * STEP, height - bottom.h[i]);
    }
    c.lineTo(W, height);
    c.closePath();
    solid(c);
  }

  let last = performance.now();
  let scanned = 0;
  let theme;

  function frame(ms) {
    const now = ms / 1000;
    const dt = Math.max(.001, Math.min(.033, (ms - last) / 1000));
    last = ms;
    dark = document.documentElement.dataset.theme === 'dark';
    snow = dark ? '#e9e8e4' : '#fff';
    edge = dark ? 'rgba(255,255,255,.5)' : 'rgba(125,145,175,.4)';
    speck = 'rgba(130,145,170,.28)';

    if (now - scanned > .5) {
      scan();
      scanned = now;
    }

    if (!held) {
      balls = balls.filter(b => b.free ? fall(b, dt) : roll(b, dt, now));
    }

    for (const d of drifts.values()) {
      place(d);
      for (let i = 0; i < d.n; i++) {
        if (d.h[i] < d.base[i] && now - d.hit[i] > WAIT) {
          d.h[i] = Math.min(d.base[i], d.h[i] + Math.max(5, d.base[i]) * dt / REGROW);
          d.dirty = 1;
        }
      }
      if (d.dirty || theme !== dark) {
        d.dirty = 0;
        drawDrift(d);
      }
    }

    sky.clearRect(0, 0, W, H);
    if (!calm.matches) {
      for (const f of flakes) {
        const before = f.y;
        f.y += (12 + f.r * 12) * dt;
        f.x += Math.sin(now * .6 + f.p) * 8 * dt;

        for (const d of drifts.values()) {
          if (d.alpha < .5) continue;
          const vx = f.x - (d.X - scrollX);
          if (vx < 0 || vx > d.w) continue;
          const i = Math.max(0, Math.min(d.n - 1, Math.round(vx / STEP)));
          const surface = d.Y - scrollY + d.top[i] - d.h[i];
          if (before < surface && f.y >= surface && Math.random() < .22) {
            d.h[i] = Math.min(Infinity, d.h[i] + f.r * .018);
            d.dirty = 1;
          }
        }

        if (before < H && f.y >= H) {
          const i = Math.max(0, Math.min(bottom.n - 1, Math.round(f.x / STEP)));
          bottom.h[i] += f.r * .035;
          bottom.dirty = 1;
        }
        if (f.y > H + 4) {
          f.y = -4;
          f.x = rand(0, W);
        }
        sky.globalAlpha = f.a;
        disc(sky, f.x, f.y, f.r, dark ? '#e9e8e4' : '#aebfd6');
      }
    }

    if (bottom.dirty) {
      bottom.dirty = 0;
      drawBottom();
    }

    fx.clearRect(0, 0, W, H);
    for (const b of balls) {
      if (b.free) drawBall(fx, b.X - scrollX, b.Y - scrollY, b.r, b.rot);
    }

    theme = dark;
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();
