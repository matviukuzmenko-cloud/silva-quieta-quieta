/* Зимнее оформление: снегопад и снежные шапки, из которых можно катать комы. */
(() => {
  if (window.__snow) return; window.__snow = 1;
  const ANCHORS = '.mac-lid-front, .app-card, .install-card, .xcmp, .site-footer, body > footer';
  const STEP = 3, HEAD = 64, PAD = 30, RMAX = 24, G = 1700;
  const WAIT = 3, REGROW = 5; // секунд: пауза после следа и время полного зарастания
  const V = new URL('vendor/', document.currentScript.src).href;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const style = document.createElement('style');
  style.textContent = 'body{isolation:isolate}img.snow-cap,.snowfall,svg.drift,div.drift{display:none!important}.snow-c{pointer-events:none;left:0;top:0;filter:drop-shadow(0 3px 4px rgba(45,75,120,.3))}#snow-sky{position:fixed;inset:0;z-index:-1;pointer-events:none}';
  document.head.appendChild(style);
  const rand = (a, b) => a + Math.random() * (b - a);
  const dpr = Math.min(devicePixelRatio || 1, 2);
  function canvas(pos, z, w, h) {
    const c = document.createElement('canvas'); c.className = 'snow-c'; c.setAttribute('aria-hidden', 'true');
    Object.assign(c.style, { position: pos, zIndex: z, width: w + 'px', height: h + 'px' });
    c.width = w * dpr; c.height = h * dpr; document.body.appendChild(c);
    const x = c.getContext('2d'); x.scale(dpr, dpr); return x;
  }
  let W, H, fx, engine, acc = 0;
  const img = name => Object.assign(new Image(), { src: V + name });
  const strip = img('drift.webp'), ballImg = img('ball.webp'), flake = img('flake0.png');
  strip.onload = () => drifts.forEach(d => d.dirty = 1);
  function resize() {
    fx && fx.canvas.remove();
    W = document.documentElement.clientWidth; H = innerHeight;
    fx = canvas('fixed', 9, W, H);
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
      top[i] = edge < R ? R - Math.sqrt(R * R - (R - edge) ** 2) : 0; // снег огибает скруглённые углы
      const mound = 9 * Math.exp(-(((x - 40) / 46) ** 2)) + 7 * Math.exp(-(((w - x - 55) / 60) ** 2));
      const wave = 8 + 2.6 * Math.sin(x / 73 + s) + 1.5 * Math.sin(x / 29 + s * 3) + .6 * Math.sin(x / 9 + s * 5);
      base[i] = (wave + mound) * Math.min(1, Math.sqrt(edge / 16));
    }
    return { el, w, n, top, base, h: base.slice(), hit: new Float64Array(n), c: canvas('absolute', 8, w + PAD * 2, HEAD + 44), X: 0, Y: 0, dirty: 1, alpha: -1 };
  }
  const drop = d => { d.c.canvas.remove(); drifts.delete(d.el); balls = balls.filter(b => b.free || b.d !== d); };
  function scan() {
    for (const d of drifts.values()) if (!d.el.isConnected || Math.abs(d.el.offsetWidth - d.w) > 2) drop(d);
    for (const el of document.querySelectorAll(ANCHORS)) if (!drifts.has(el) && el.offsetWidth > 60) drifts.set(el, build(el));
  }
  // Положение в координатах документа: прокрутка ничего не меняет
  function place(d) {
    const r = d.el.getBoundingClientRect();
    const X = r.left + scrollX + (r.width - d.w) / 2, Y = r.top + scrollY;
    if (Math.abs(X - d.X) > .2 || Math.abs(Y - d.Y) > .2) { d.X = X; d.Y = Y; d.c.canvas.style.transform = `translate(${X - PAD}px,${Y - HEAD}px)`; }
    const a = +getComputedStyle(d.el.closest('.reveal') || d.el).opacity;
    if (a !== d.alpha) { d.alpha = a; d.c.canvas.style.opacity = a; }
  }

  let mx = -1e4, my = -1e4, sx, sy, stamp = 0;
  addEventListener('pointermove', e => {
    if (e.screenX === sx && e.screenY === sy) return; // событие от прокрутки, а не от мыши
    const speed = Math.hypot(e.pageX - mx, e.pageY - my) / Math.max(8, e.timeStamp - stamp) * 1000; stamp = e.timeStamp;
    if (speed > 900 && speed < 9000 && bits.length < 60 && !calm.matches && !e.target.closest('a,button')) spark(e.pageX, e.pageY, 1, 14);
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
      b.near = y < 45 && y > -90; if (b.near) b.tx = mx - b.d.X;
    }
  }, { passive: true });

  function release(b) {
    const { Engine, Bodies, Body, Composite } = Matter;
    engine = engine || Engine.create();
    b.free = true; b.d.dirty = 1; b.age = 0; b.hits = 0;
    b.body = Bodies.circle(b.d.X + b.x, b.d.Y - b.r - 1, b.r, { restitution: .55, friction: .05, frictionAir: .004, collisionFilter: { group: -1 } });
    Body.setVelocity(b.body, { x: Math.max(-9, Math.min(9, b.v / 60)) || (b.x < b.d.w / 2 ? -2 : 2), y: -2 });
    // свежие границы карточек и кнопок в координатах документа
    b.walls = [...document.querySelectorAll(ANCHORS + ',main a, main button')].filter(el => el !== b.d.el && el.offsetWidth > 20).map(el => {
      const q = el.getBoundingClientRect();
      return Bodies.rectangle(q.left + scrollX + q.width / 2, q.top + scrollY + q.height / 2, q.width, q.height, { isStatic: true });
    });
    b.world = Engine.create(); b.floor = scrollY + H;
    Composite.add(b.world.world, [b.body, ...b.walls]);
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
  function spark(x, y, n, size) {
    for (let i = 0; i < n; i++) bits.push({ x: x + rand(-4, 4), y: y + rand(-4, 4), vx: rand(-45, 45), vy: rand(-60, 10), s: rand(size * .5, size), a: rand(0, 6), life: 1.2 });
  }
  function fall(b, dt) {
    b.age += dt;
    for (b.acc = (b.acc || 0) + dt; b.acc >= 1 / 60; b.acc -= 1 / 60) Matter.Engine.update(b.world, 1000 / 60);
    const p = b.body.position, v = b.body.velocity, touch = Matter.Query.collides(b.body, b.walls).length > 0;
    if (touch && !b.was) b.hits++;
    b.was = touch; b.X = p.x; b.Y = p.y; b.rot = b.body.angle + v.x * .05;
    if (b.hits < 3 && b.age < 3.5 && p.y + b.r < b.floor) return true;
    for (let i = 0; i < 14; i++) spark(p.x, p.y, 1, b.r * .9);
    return false;
  }

  let dark;
  function sprite(c, im, x, y, size, rot) {
    if (!im.complete) return;
    c.save(); c.translate(x, y); c.rotate(rot); c.drawImage(im, -size / 2, -size / 2, size, size); c.restore();
  }
  const drawBall = (c, x, y, r, rot) => sprite(c, ballImg, x, y, r * 2.12, rot);
  function drawDrift(d) {
    const c = d.c; c.clearRect(0, 0, d.w + PAD * 2, HEAD + 44);
    const S = i => HEAD + d.top[i] + 2, pts = [];
    for (let i = 0; i < d.n; i += 4) pts.push([PAD + i * STEP, S(i) - d.h[i], S(i) + Math.min(3, d.h[i] * .3)]);
    const e = d.n - 1; pts.push([PAD + e * STEP, S(e), S(e)]);
    const curve = (list, k) => { for (let i = 1; i < list.length - 1; i++) c.quadraticCurveTo(list[i][0], list[i][k], (list[i][0] + list[i + 1][0]) / 2, (list[i][k] + list[i + 1][k]) / 2); const z = list[list.length - 1]; c.lineTo(z[0], z[k]); };
    const g = c.createLinearGradient(0, HEAD - 18, 0, HEAD + 7);
    g.addColorStop(0, '#fff'); g.addColorStop(.6, '#dce8f8'); g.addColorStop(1, 'rgba(188,208,234,.8)');
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); curve(pts, 1); curve([...pts].reverse(), 2); c.closePath();
    c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(120,150,195,.45)'; c.lineWidth = .8; c.stroke();
    c.save(); c.clip(); c.filter = 'blur(2px)'; c.strokeStyle = 'rgba(110,145,195,.4)'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(pts[0][0], pts[0][2]); curve(pts, 2); c.stroke(); c.restore();
    for (const b of balls) if (!b.free && b.d === d) {
      const i = Math.max(0, Math.min(d.n - 1, Math.round(b.x / STEP)));
      drawBall(c, PAD + b.x, S(i) - b.r, b.r, b.rot);
    }
  }

  let last = performance.now(), scanned = 0, theme;
  function frame(ms) {
    const now = ms / 1000, dt = Math.max(.001, Math.min(.033, (ms - last) / 1000)); last = ms;
    dark = document.documentElement.dataset.theme === 'dark';
        if (now - scanned > .5) { scan(); scanned = now; }
    balls = balls.filter(b => b.free ? fall(b, dt) : roll(b, dt, now));
    for (const d of drifts.values()) {
      place(d);
      for (let i = 0; i < d.n; i++) if (d.h[i] < d.base[i] && now - d.hit[i] > WAIT) { d.h[i] = Math.min(d.base[i], d.h[i] + Math.max(5, d.base[i]) * dt / REGROW); d.dirty = 1; }
      if (d.dirty || theme !== dark) { d.dirty = 0; drawDrift(d); }
    }
    theme = dark;

    fx.clearRect(0, 0, W, H);
    for (const b of balls) if (b.free) drawBall(fx, b.X - scrollX, b.Y - scrollY, b.r, b.rot);
    bits = bits.filter(p => {
      p.life -= dt; p.vx *= 1 - dt * 1.5; p.vy += 130 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life <= 0) return false;
      fx.globalAlpha = Math.min(1, p.life * 1.6);
      sprite(fx, flake, p.x - scrollX, p.y - scrollY, p.s, p.a + p.life * 2);
      fx.globalAlpha = 1; return true;
    });
    requestAnimationFrame(frame);
  }
  const load = f => new Promise((ok, no) => document.head.appendChild(Object.assign(document.createElement('script'), { src: V + f, onload: ok, onerror: no })));
  load('matter.min.js').then(() => requestAnimationFrame(frame));
  if (!calm.matches) load('tsparticles.min.js').then(async () => {
    if (window.loadSlim) await loadSlim(tsParticles);
    document.body.appendChild(Object.assign(document.createElement('div'), { id: 'snow-sky' }));
    await tsParticles.load({ id: 'snow-sky', options: {
      fullScreen: { enable: false }, detectRetina: true, fpsLimit: 60,
      particles: {
        number: { value: 70, density: { enable: true } },
        shape: { type: 'image', options: { image: [0, 1, 2].map(k => ({ src: V + `flake${k}.png`, width: 128, height: 128 })) } },
        size: { value: { min: 1.5, max: 7 } }, opacity: { value: { min: .15, max: .65 } },
        wobble: { enable: true, distance: 6, speed: 4 },
        move: { enable: true, direction: 'bottom', speed: { min: .4, max: 1.3 }, outModes: 'out' }
      }
    } });
  });

  // Гирлянда: провод, лампы-спрайты, свечение и маятник
  function garland() {
    const old = document.querySelector('.garland');
    const host = old ? old.parentNode : document.querySelector('.topbar, header') || document.body;
    if (old) old.remove();
    const css = document.createElement('style');
    css.textContent = '.g2{position:absolute;left:0;top:0;width:100%;height:56px;pointer-events:none;overflow:visible}.g2 svg{position:absolute;width:100%;height:20px}' +
      '.g2 u{position:absolute;width:13px;height:29px;margin-left:-6px;transform-origin:50% 0;text-decoration:none}.g2 img{position:relative;width:100%;display:block}' +
      '.g2 s{position:absolute;left:-17px;top:-4px;width:47px;height:47px;background:radial-gradient(closest-side,rgba(255,190,90,.55),rgba(255,160,50,.18) 55%,transparent);filter:blur(3px);opacity:.6;transition:opacity .35s}' +
      '[data-theme=dark] .g2 s{mix-blend-mode:screen;opacity:.85}.g2 u.on s{opacity:1}';
    document.head.appendChild(css);
    const box = Object.assign(document.createElement('div'), { className: 'g2' }); box.setAttribute('aria-hidden', 'true'); host.appendChild(box);
    let lamps = [];
    const build = () => {
      const w = box.clientWidth, n = Math.max(4, Math.round(w / 84)), span = w / n;
      let d = 'M0 2'; for (let i = 0; i < n; i++) d += `Q${(i + .5) * span} 15 ${(i + 1) * span} 2`;
      box.innerHTML = `<svg><path d="${d}" fill="none" stroke="#2b251f" stroke-opacity=".55" stroke-width="1"/></svg>`;
      lamps = Array.from({ length: n }, (_, i) => {
        const u = box.appendChild(document.createElement('u'));
        u.style.left = (i + .5) * span + 'px'; u.style.top = '7px';
        u.innerHTML = `<s></s><img alt="" src="${V}bulb.webp">`;
        return u;
      });
    };
    build(); addEventListener('resize', build);
    addEventListener('pointermove', e => {
      const top = box.getBoundingClientRect().top;
      for (const u of lamps) {
        const x = u.offsetLeft, on = Math.abs(e.clientX - x) < 16 && e.clientY - top < 44 && e.clientY >= top;
        u.classList.toggle('on', on);
        if (on && !u.busy && !calm.matches) {
          const a = e.movementX < 0 ? -16 : 16;
          u.busy = u.animate([0, a, -a * .65, a * .4, -a * .2, 0].map(r => ({ transform: `rotate(${r}deg)` })), { duration: 1900, easing: 'ease-in-out' });
          u.busy.onfinish = () => u.busy = null;
        }
      }
    }, { passive: true });
  }
  garland();
})();
