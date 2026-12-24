/* Snow physics adapted from the Claude-style 1D drift/crumb model. */
(() => {
  if (window.__snow) return;
  window.__snow = 1;

  const ANCHORS = '[data-snow], .mac-lid-front, .app-card, .card, .install-card, .shot, .xcmp, .stats-grid, .steps, .ipf, .site-footer, body > footer';
  const STEP = 2;
  const R0 = 5;
  const RMAX = 13;
  const MAX_BALLS = 2;
  const G = 1250;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const style = document.createElement('style');
  style.textContent =
    'body{isolation:isolate}' +
    '.silva-snow-sky,.silva-snow-ground,.silva-drift-canvas{position:fixed;pointer-events:none}' +
    '.silva-snow-sky{inset:0;width:100%;height:100%;z-index:-1}' +
    '.silva-snow-ground{left:0;bottom:0;width:100%;height:72px;z-index:8}' +
    '.silva-drift-canvas{z-index:8}' +
    'html.silva-snow-grab,html.silva-snow-grab *{cursor:grabbing!important;user-select:none!important}' +
    'html.silva-snow-hover,html.silva-snow-hover *{cursor:grab!important}' +
    '.silva-snowball{position:absolute;z-index:1195;border-radius:50%;pointer-events:none;' +
    'background:radial-gradient(circle at 35% 30%,#fff 0 12%,#edf5ff 65%,#b4ceea 100%);' +
    'box-shadow:0 3px 5px rgba(50,95,145,.25),inset 1px 2px 3px rgba(255,255,255,.9)}' +
    '.silva-snowball::before{content:"";position:absolute;inset:18%;border-radius:50%;background:radial-gradient(circle at 30% 30%,rgba(255,255,255,.9) 0 8%,transparent 9%),radial-gradient(circle at 70% 65%,rgba(130,170,215,.30) 0 10%,transparent 11%)}';
  document.head.appendChild(style);

  function makeCanvas(className) {
    const c = document.createElement('canvas');
    c.className = className;
    c.setAttribute('aria-hidden', 'true');
    document.body.appendChild(c);
    return c;
  }

  const sky = makeCanvas('silva-snow-sky');
  const ground = makeCanvas('silva-snow-ground');
  const skyCtx = sky.getContext('2d');
  const groundCtx = ground.getContext('2d');
  let W = 0;
  let H = 0;
  let dpr = 1;
  let flakes = [];
  const balls = [];
  const crumbs = [];
  const held = new Map();
  let groundLayer;

  function resizeCanvas(c, width, height) {
    c.width = Math.round(width * dpr);
    c.height = Math.round(height * dpr);
    c.style.width = width + 'px';
    c.style.height = height + 'px';
  }

  function pseudoRandom(x, y) {
    let e = Math.imul(x, 374761393) + Math.imul(y * 1000, 668265263) | 0;
    e = Math.imul(e ^ e >>> 13, 0x4bf19f61);
    return ((e ^ e >>> 16) >>> 0) / 4294967296;
  }

  class SnowLayer {
    constructor(width, canvas = null) {
      this.width = width;
      this.canvas = canvas;
      this.depth = new Float64Array(width);
      this.fullDepth = new Float64Array(width);
      this.stage = new Float64Array(width);
      this.scale = new Float64Array(width);
      this.cutTo = new Float64Array(width);
      this.fallSpeed = new Float64Array(width);
      this.depthByStage = Array.from({ length: width }, (_, col) => {
        const stages = new Float64Array(33);
        for (let s = 1; s <= 32; s++) {
          const noise = pseudoRandom(col, s);
          stages[s] = Math.max(stages[s - 1] + 0.0002, noise * 0.012 * s);
        }
        return stages;
      });
      for (let i = 0; i < width; i++) {
        this.cutTo[i] = Infinity;
        this.scale[i] = 1;
        this.stage[i] = 4;
      }
    }

    seed(targetArray) {
      for (let i = 0; i < this.width; i++) {
        this.fullDepth[i] = targetArray[i] ?? 0;
        this.depth[i] = this.fullDepth[i];
      }
    }

    grow(dt) {
      const rate = 1 - Math.exp(-dt / 38);
      for (let i = 0; i < this.width; i++) {
        this.stage[i] += (32 - this.stage[i]) * rate;
        const target = Math.max(this.fullDepth[i], this.depth[i]);
        this.depth[i] += (target - this.depth[i]) * rate;
      }
    }

    roundDugSnow() {
      const n = new Float64Array(this.width);
      const factor = this.fullDepth.map((d, i) => 32 / Math.max(0.01, d * this.scale[i] * 24));
      for (let i = 2; i < n.length; i++) n[i] = 2 * n[i - 1] - n[i - 2] + factor[i - 1];
      for (let i = 1; i < this.width; i++) {
        const o = i - 1;
        for (let s = o + 1; s < i; s++) this.stage[s] = clamp(this.stage[s] + n[s] * 0.015, 0, 32);
      }
    }

    caveIn(dt, onMove) {
      const start = this.cutTo.findIndex(Number.isFinite);
      if (start < 0) return;
      let end = this.cutTo.length - 1;
      while (end >= start && !Number.isFinite(this.cutTo[end])) end--;

      for (let i = start; i <= end; i++) {
        const diff = this.depth[i] - this.cutTo[i];
        if (diff <= 0) {
          this.cutTo[i] = Infinity;
          continue;
        }
        this.fallSpeed[i] += 4200 * dt;
        const amount = Math.min(diff, (170 + this.fallSpeed[i]) * dt);
        if (amount > 0) {
          this.depth[i] -= amount;
          onMove(i, amount);
        }
        if (amount >= diff) {
          this.cutTo[i] = Infinity;
          this.fallSpeed[i] = 0;
        }
      }
      const limit = Math.min(this.width - 1, end + 50);
      for (let pass = 0; pass < 144; pass++) {
        for (let i = Math.max(1, start - 50); i < limit; i++) {
          this.depth[i] = Math.min(this.depth[i], (this.depth[i - 1] + this.depth[i + 1]) / 2 + 0.012);
        }
      }
    }

    dig(x, radius = 9, amount = 1.8) {
      const center = Math.round(x / STEP);
      const span = Math.ceil(radius / STEP);
      let removed = 0;
      for (let i = center - span; i <= center + span; i++) {
        if (i < 0 || i >= this.width) continue;
        const dx = (i - center) * STEP;
        const normalized = clamp(1 - dx * dx / (radius * radius), 0, 1);
        const bell = normalized * normalized * (3 - 2 * normalized);
        const cut = Math.min(this.depth[i], amount * bell);
        this.depth[i] -= cut;
        removed += cut;
        this.cutTo[i] = Math.min(this.cutTo[i], this.depth[i]);
      }
      this.caveIn(1 / 60, () => {});
      return removed;
    }

    add(x, amount) {
      const center = Math.round(x / STEP);
      const span = 5;
      for (let i = center - span; i <= center + span; i++) {
        if (i < 0 || i >= this.width) continue;
        const dx = (i - center) * STEP;
        this.depth[i] = clamp(this.depth[i] + amount * Math.exp(-(dx * dx) / 32), 0, 52);
        this.fullDepth[i] = Math.max(this.fullDepth[i], this.depth[i]);
      }
    }
  }

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = document.documentElement.clientWidth;
    H = innerHeight;
    resizeCanvas(sky, W, H);
    resizeCanvas(ground, W, 72);
    skyCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    groundCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    groundLayer = new SnowLayer(Math.max(1, Math.ceil(W / STEP)));
    for (let i = 0; i < groundLayer.width; i++) {
      const x = i * STEP;
      const edge = Math.min(x, W - x);
      groundLayer.fullDepth[i] = 7 * clamp(edge / 28, 0, 1);
      groundLayer.depth[i] = groundLayer.fullDepth[i];
    }

    flakes = Array.from({ length: calm.matches ? 0 : Math.min(180, Math.round(W * H / 10000)) }, () => ({
      x: rand(0, W),
      y: rand(0, H),
      r: rand(.8, 2.5),
      vy: rand(22, 48),
      vx: rand(-5, 5),
      alpha: rand(.32, .78),
      seed: rand(0, Math.PI * 2)
    }));
  }
  addEventListener('resize', resize);
  resize();

  const drifts = new Map();
  let idleTime = 0;

  function createDrift(el) {
    const canvas = makeCanvas('silva-drift-canvas');
    const ctx = canvas.getContext('2d');
    const d = { el, canvas, ctx, w: 0, rect: null, layer: null };
    rebuildDrift(d);
    drifts.set(el, d);
    return d;
  }

  function rebuildDrift(d) {
    d.w = d.el.offsetWidth;
    d.canvas.width = Math.round(d.w * dpr);
    d.canvas.height = Math.round(72 * dpr);
    d.canvas.style.width = d.w + 'px';
    d.canvas.style.height = '72px';
    d.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    d.layer = new SnowLayer(Math.max(1, Math.ceil(d.w / STEP)));
    for (let i = 0; i < d.layer.width; i++) {
      const x = i * STEP;
      const edge = Math.min(x, d.w - x);
      const fade = clamp(edge / 18, 0, 1);
      const broad =
        15 +
        3 * Math.exp(-Math.pow((x - d.w * .18) / (d.w * .13), 2)) +
        2.5 * Math.exp(-Math.pow((x - d.w * .61) / (d.w * .11), 2));
      d.layer.fullDepth[i] = broad * fade;
      d.layer.depth[i] = d.layer.fullDepth[i];
    }
  }

  function scanDrifts() {
    const found = new Set(document.querySelectorAll(ANCHORS));
    for (const [el, d] of drifts) {
      if (!found.has(el) || !el.isConnected) {
        d.canvas.remove();
        drifts.delete(el);
      }
    }
    for (const el of found) {
      if (el.offsetWidth < 60 || el.offsetHeight < 10) continue;
      let d = drifts.get(el);
      if (!d) d = createDrift(el);
      d.rect = el.getBoundingClientRect();
      d.canvas.style.left = d.rect.left + 'px';
      d.canvas.style.top = d.rect.top + 'px';
      if (Math.abs(d.w - el.offsetWidth) > 2) rebuildDrift(d);
    }
  }
  scanDrifts();
  setInterval(scanDrifts, 500);
  addEventListener('scroll', scanDrifts, { passive: true });

  function surfaceHeight(d, lx) {
    if (!d.layer) return d.rect.top;
    const i = clamp(Math.round(lx / STEP), 0, d.layer.width - 1);
    return d.rect.top - d.layer.depth[i];
  }

  function drawDrift(d) {
    const ctx = d.ctx;
    ctx.clearRect(0, 0, d.w, 72);
    if (!d.layer || d.layer.width < 2) return;

    ctx.save();
    ctx.globalAlpha = .86;
    ctx.shadowColor = 'rgba(50,95,145,.22)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 3;
    ctx.beginPath();
    ctx.moveTo(0, 72);
    ctx.lineTo(0, 18);
    for (let i = 0; i < d.layer.width; i++) {
      const x = i * STEP;
      const y = 18 - d.layer.depth[i] * .92;
      if (i === 0) ctx.lineTo(x, y);
      else {
        const px = (i - 1) * STEP;
        const py = 18 - d.layer.depth[i - 1] * .92;
        ctx.quadraticCurveTo(px, py, (px + x) * .5, (py + y) * .5);
      }
    }
    ctx.lineTo(d.w, 72);
    ctx.closePath();
    ctx.fillStyle = '#dce6f5';
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(0, 72);
    ctx.lineTo(0, 14);
    for (let i = 0; i < d.layer.width; i++) {
      const x = i * STEP;
      const y = 14 - d.layer.depth[i];
      if (i === 0) ctx.lineTo(x, y);
      else {
        const px = (i - 1) * STEP;
        const py = 14 - d.layer.depth[i - 1];
        ctx.quadraticCurveTo(px, py, (px + x) * .5, (py + y) * .5);
      }
    }
    ctx.lineTo(d.w, 72);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, 14 - 18, 0, 76);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(.55, '#eef6ff');
    grad.addColorStop(1, '#bdd5ee');
    ctx.fillStyle = grad;
    ctx.fill();
  }

  function drawGround() {
    groundCtx.clearRect(0, 0, W, 72);
    if (!groundLayer) return;
    groundCtx.beginPath();
    groundCtx.moveTo(0, 72);
    groundCtx.lineTo(0, 72);
    for (let i = 0; i < groundLayer.width; i++) {
      const x = i * STEP;
      const y = 72 - groundLayer.depth[i];
      if (i === 0) groundCtx.lineTo(x, y);
      else {
        const px = (i - 1) * STEP;
        const py = 72 - groundLayer.depth[i - 1];
        groundCtx.quadraticCurveTo(px, py, (px + x) * .5, (py + y) * .5);
      }
    }
    groundCtx.lineTo(W, 72);
    groundCtx.closePath();
    groundCtx.fillStyle = '#ffffff';
    groundCtx.fill();
  }

  function findBall(x, y) {
    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      if (Math.hypot(x - b.px, y - b.py) <= b.r + 10) return b;
    }
    return null;
  }

  function placeBall(b) {
    b.el.style.width = b.el.style.height = (b.r * 2) + 'px';
    b.el.style.transform = `translate(${b.px - b.r}px,${b.py - b.r}px)`;
  }

  function createBall(d, lx, vx = 0) {
    if (balls.length >= MAX_BALLS) return null;
    const close = balls.find(b => b.d === d && Math.hypot(b.lx - lx, b.py - d.rect.top) < 90);
    if (close) return null;
    const el = document.createElement('div');
    el.className = 'silva-snowball';
    el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);
    const b = {
      el,
      d,
      lx,
      r: R0,
      px: d.rect.left + lx,
      py: d.rect.top - d.layer.depth[Math.round(lx / STEP)] - R0,
      vx,
      vy: 0,
      held: false,
      mode: 'drift',
      trail: []
    };
    balls.push(b);
    placeBall(b);
    return b;
  }

  function removeBall(b) {
    b.el.remove();
    const i = balls.indexOf(b);
    if (i >= 0) balls.splice(i, 1);
  }

  let lastPointer = null;
  addEventListener('pointermove', (event) => {
    idleTime = 0;
    const dx = lastPointer ? event.clientX - lastPointer.x : 0;
    const dy = lastPointer ? event.clientY - lastPointer.y : 0;
    lastPointer = { x: event.clientX, y: event.clientY };
    const grabbed = held.get(event.pointerId);
    if (grabbed) {
      grabbed.px = event.clientX;
      grabbed.py = event.clientY;
      grabbed.trail.push([event.clientX, event.clientY, event.timeStamp]);
      while (grabbed.trail.length > 2 && event.timeStamp - grabbed.trail[0][2] > 100) grabbed.trail.shift();
      placeBall(grabbed);
      return;
    }

    document.documentElement.classList.toggle('silva-snow-hover', !!findBall(event.clientX, event.clientY));
    if (event.buttons) return;
    if (Math.hypot(dx, dy) < 2) return;

    for (const b of balls) {
      if (b.held) continue;
      if (Math.hypot(event.clientX - b.px, event.clientY - b.py) <= b.r + 18) {
        b.vx = clamp(b.vx + dx * 6, -420, 420);
        b.mode = 'roll';
      }
    }

    for (const d of drifts.values()) {
      if (!d.rect) continue;
      const lx = event.clientX - d.rect.left;
      const ly = event.clientY - d.rect.top;
      if (lx < 6 || lx > d.w - 6) continue;
      const top = 14 - d.layer.depth[Math.round(lx / STEP)];
      if (ly < top - 14 || ly > top + 24) continue;
      const removed = d.layer.dig(lx, 13, 2.2);
      if (removed > 0) {
        const close = balls.find(b => b.d === d && Math.abs(b.lx - lx) < 90);
        if (!close) createBall(d, lx, dx * 18);
        for (const b of balls) {
          if (b.d === d && Math.abs(b.lx - lx) < 18) {
            b.r = clamp(b.r + removed * .018, R0, RMAX);
          }
        }
      }
      break;
    }
  }, { passive: true });

  addEventListener('pointerdown', (event) => {
    idleTime = 0;
    if (event.button !== 0) return;
    const b = findBall(event.clientX, event.clientY);
    if (!b) return;
    event.preventDefault();
    event.stopPropagation();
    b.held = true;
    b.mode = 'held';
    b.px = event.clientX;
    b.py = event.clientY;
    b.trail = [[event.clientX, event.clientY, event.timeStamp]];
    held.set(event.pointerId, b);
    document.documentElement.classList.remove('silva-snow-hover');
    document.documentElement.classList.add('silva-snow-grab');
  }, true);

  function tugOn(pointerId) {
    const b = held.get(pointerId);
    if (!b) return;
    held.delete(pointerId);
    b.held = false;
    document.documentElement.classList.remove('silva-snow-grab');
    const trail = b.trail;
    let vx = 0;
    let vy = 0;
    if (trail.length >= 2) {
      const first = trail[0];
      const last = trail[trail.length - 1];
      const dt = clamp((last[2] - first[2]) / 1000, .02, .5);
      vx = clamp((last[0] - first[0]) / dt, -900, 900);
      vy = clamp((last[1] - first[1]) / dt, -900, 900);
    }
    b.mode = 'air';
    b.vx = vx;
    b.vy = vy;
  }
  addEventListener('pointerup', event => tugOn(event.pointerId), true);
  addEventListener('pointercancel', event => tugOn(event.pointerId), true);

  function resolveBallCollisions() {
    for (let i = 0; i < balls.length; i++) {
      for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i];
        const b = balls[j];
        if (a.held || b.held) continue;
        const dx = b.px - a.px;
        const dy = b.py - a.py;
        const dist = Math.hypot(dx, dy);
        const minDist = a.r + b.r;
        if (dist >= minDist) continue;
        const nx = dist > .001 ? dx / dist : 1;
        const ny = dist > .001 ? dy / dist : 0;
        const overlap = minDist - dist;
        a.px -= nx * overlap * .5;
        b.px += nx * overlap * .5;
        const ma = a.r * a.r;
        const mb = b.r * b.r;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel >= 0) continue;
        const impulse = rel * .8;
        a.vx += impulse * nx * (mb / (ma + mb));
        b.vx -= impulse * nx * (ma / (ma + mb));
      }
    }
  }

  function stepBall(b, dt) {
    if (b.held) { placeBall(b); return true; }
    if (b.mode === 'drift') {
      b.px = b.d.rect.left + b.lx;
      b.py = b.d.rect.top - b.d.layer.depth[Math.round(b.lx / STEP)] - b.r;
      placeBall(b);
      return true;
    }
    if (b.mode === 'roll') {
      b.lx += b.vx * dt;
      b.vx *= Math.exp(-1.25 * dt);
      if (b.lx <= 2 || b.lx >= b.d.w - 2) {
        b.mode = 'air';
        b.px = b.d.rect.left + clamp(b.lx, 0, b.d.w);
        b.py = b.d.rect.top - b.d.layer.depth[Math.round(clamp(b.lx, 0, b.d.w) / STEP)] - b.r;
        b.vy = -25;
      } else {
        b.d.layer.dig(b.lx, 10, 1.1 * dt);
        b.r = clamp(b.r + .08 * Math.abs(b.vx) * dt, R0, RMAX);
        b.px = b.d.rect.left + b.lx;
        b.py = b.d.rect.top - b.d.layer.depth[Math.round(b.lx / STEP)] - b.r;
        if (Math.abs(b.vx) < 3) b.mode = 'drift';
        placeBall(b);
        return true;
      }
    }
    b.vy += G * dt;
    b.px += b.vx * dt;
    b.py += b.vy * dt;
    b.vx *= Math.exp(-.12 * dt);

    let landed = null;
    let landingLX = 0;
    let landingY = H + 100;
    if (b.vy >= 0) {
      for (const d of drifts.values()) {
        if (!d.rect) continue;
        const lx = b.px - d.rect.left;
        if (lx < 4 || lx > d.w - 4) continue;
        const sy = d.rect.top - d.layer.depth[Math.round(lx / STEP)];
        if (b.py + b.r >= sy && b.py - b.r < sy + 16 && sy < landingY) {
          landed = d;
          landingLX = lx;
          landingY = sy;
        }
      }
    }
    if (landed) {
      b.d = landed;
      b.lx = landingLX;
      b.mode = 'roll';
      b.vx = clamp(b.vx * .55, -360, 360);
      b.vy = 0;
      placeBall(b);
      return true;
    }
    if (b.py >= H - b.r) {
      for (let i = 0; i < 12 + b.r; i++) {
        crumbs.push({ x: b.px, y: H - 4, vx: rand(-180, 180), vy: rand(-300, -70), r: rand(1, 3), life: rand(.5, 1) });
      }
      return false;
    }
    placeBall(b);
    return true;
  }

  let last = performance.now();
  function frame(now) {
    const dt = clamp((now - last) / 1000, .001, .033);
    last = now;
    idleTime += dt;

    skyCtx.clearRect(0, 0, W, H);
    if (!calm.matches) {
      for (const f of flakes) {
        f.x += (f.vx + Math.sin(now * .0007 + f.seed) * 4) * dt;
        f.y += f.vy * dt;
        if (f.x < -10) f.x = W + 10;
        if (f.x > W + 10) f.x = -10;
        let landed = false;
        for (const d of drifts.values()) {
          if (!d.rect) continue;
          const lx = f.x - d.rect.left;
          if (lx < 0 || lx > d.w) continue;
          const top = d.rect.top - d.layer.depth[Math.round(lx / STEP)];
          if (f.y >= top - 2) {
            d.layer.add(lx, .28);
            landed = true;
            break;
          }
        }
        if (!landed && f.y >= H - 12) {
          groundLayer.add(f.x, .24);
          landed = true;
        }
        if (landed || f.y > H + 12) {
          f.y = rand(-80, -5);
          f.x = rand(0, W);
        }
        skyCtx.globalAlpha = f.alpha;
        skyCtx.fillStyle = '#fff';
        skyCtx.beginPath();
        skyCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        skyCtx.fill();
      }
    }
    skyCtx.globalAlpha = 1;

    if (idleTime > 15) {
      groundLayer.grow(dt * .025);
      for (const d of drifts.values()) d.layer.grow(dt * .025);
    }
    for (const d of drifts.values()) {
      d.layer.caveIn(dt, () => {});
      d.layer.roundDugSnow();
      drawDrift(d);
    }
    drawGround();
    resolveBallCollisions();
    for (let i = balls.length - 1; i >= 0; i--) {
      if (!stepBall(balls[i], dt)) removeBall(balls[i]);
    }
    for (let i = crumbs.length - 1; i >= 0; i--) {
      const p = crumbs[i];
      p.life -= dt;
      if (p.life <= 0) { crumbs.splice(i, 1); continue; }
      p.vy += G * .45 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      skyCtx.globalAlpha = clamp(p.life * 2.5, 0, 1);
      skyCtx.fillStyle = '#edf5ff';
      skyCtx.beginPath();
      skyCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      skyCtx.fill();
    }
    skyCtx.globalAlpha = 1;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
