/* Canvas snow: 1D depth stages, soft rolling dunes, and snowball physics. */
(() => {
  if (window.__snow) return;
  window.__snow = 1;

  const ANCHORS = '[data-snow], .mac-lid-front, .app-card, .card, .install-card, .shot, .site-footer';
  const STEP = 2;
  const R0 = 5;
  const RMAX = 13;
  const MAX_BALLS = 2;
  const G = 1250;
  const MAX_HEIGHT = 18;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const style = document.createElement('style');
  style.textContent =
    'body{isolation:isolate}' +
    '.silva-snow-sky,.silva-snow-ground,.silva-drift-canvas{position:fixed;pointer-events:none}' +
    '.silva-snow-sky{inset:0;width:100%;height:100%;z-index:-1}' +
    '.silva-snow-ground{left:0;bottom:0;width:100%;height:64px;z-index:8}' +
    '.silva-drift-canvas{z-index:8}' +
    'html.silva-snow-grab,html.silva-snow-grab *{cursor:grabbing!important;user-select:none!important}' +
    'html.silva-snow-hover,html.silva-snow-hover *{cursor:grab!important}' +
    '.silva-snowball{position:absolute;z-index:1195;border-radius:50%;pointer-events:none;' +
    'background:radial-gradient(circle at 32% 25%,#fff 0 10%,#f7fbff 34%,#dde7f3 70%,#b6c6dc 100%);' +
    'box-shadow:inset -2px -3px 5px rgba(122,145,176,.22),inset 2px 2px 3px rgba(255,255,255,.95),0 3px 5px rgba(72,96,128,.20)}';
  document.head.appendChild(style);

  function makeCanvas(className) {
    const canvas = document.createElement('canvas');
    canvas.className = className;
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    return canvas;
  }

  const sky = makeCanvas('silva-snow-sky');
  const ground = makeCanvas('silva-snow-ground');
  const skyCtx = sky.getContext('2d');
  const groundCtx = ground.getContext('2d');
  let W = 0;
  let H = 0;
  let dpr = 1;
  let idleTime = 0;
  let flakes = [];
  const drifts = new Map();
  const balls = [];
  const snowPlops = [];
  const held = new Map();
  let groundDepth = [];
  let groundFullDepth = [];

  function resizeCanvas(canvas, width, height) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
  }

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = document.documentElement.clientWidth;
    H = innerHeight;
    resizeCanvas(sky, W, H);
    resizeCanvas(ground, W, 64);
    skyCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    groundCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.max(1, Math.ceil(W / STEP));
    groundDepth = new Float32Array(count);
    groundFullDepth = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const x = i * STEP;
      const edge = Math.min(x, W - x);
      const fade = clamp(edge / 28, 0, 1);
      const wave = 5 * Math.exp(-Math.pow((x - W * .72) / 180, 2));
      groundFullDepth[i] = (8 + wave) * fade;
      groundDepth[i] = groundFullDepth[i];
    }
    flakes = Array.from({ length: calm.matches ? 0 : Math.min(90, Math.round(W * H / 18000)) }, () => ({
      x: rand(0, W),
      y: rand(0, H),
      r: rand(.8, 2.5),
      vy: rand(18, 48),
      vx: rand(-5, 5),
      alpha: rand(.28, .72),
      seed: rand(0, Math.PI * 2)
    }));
  }
  addEventListener('resize', resize);
  resize();

  function createDrift(el) {
    const canvas = makeCanvas('silva-drift-canvas');
    const ctx = canvas.getContext('2d');
    const d = {
      el,
      canvas,
      ctx,
      w: 0,
      rect: null,
      fullDepth: [],
      depth: [],
      depthByStage: [1],
      scale: 1,
      scaleTarget: 1,
      dugAt: 0
    };
    rebuildDrift(d);
    drifts.set(el, d);
    return d;
  }

  function rebuildDrift(d) {
    d.w = d.el.offsetWidth;
    d.canvas.width = Math.round(d.w * dpr);
    d.canvas.height = Math.round(64 * dpr);
    d.canvas.style.width = d.w + 'px';
    d.canvas.style.height = '64px';
    d.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.max(1, Math.ceil(d.w / STEP));
    d.fullDepth = new Float32Array(count);
    d.depth = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const x = i * STEP;
      const edge = Math.min(x, d.w - x);
      const fade = clamp(edge / 28, 0, 1);
      const wave =
        7 * Math.exp(-Math.pow((x - d.w * .27) / 42, 2)) +
        5 * Math.exp(-Math.pow((x - d.w * .70) / 48, 2));
      d.fullDepth[i] = (10 + wave * .28) * fade;
      d.depth[i] = d.fullDepth[i];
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

  function roundDugSnow(depth, x, radius, amount) {
    const center = Math.round(x / STEP);
    const span = Math.ceil(radius / STEP);
    let removed = 0;
    for (let i = center - span; i <= center + span; i++) {
      if (i < 0 || i >= depth.length) continue;
      const dx = (i - center) * STEP;
      const normalized = clamp(1 - (dx * dx) / (radius * radius), 0, 1);
      const bell = normalized * normalized * (3 - 2 * normalized);
      const cut = Math.min(depth[i], amount * bell);
      depth[i] -= cut;
      removed += cut;
    }
    return removed;
  }

  function scaleTo(depth, fullDepth, scaleTarget, dt) {
    for (let i = 0; i < depth.length; i++) {
      const wanted = clamp(fullDepth[i] * scaleTarget, 0, MAX_HEIGHT);
      depth[i] += (wanted - depth[i]) * (1 - Math.exp(-dt * 1.08));
    }
  }

  function grow(d, dt) {
    d.scaleTarget = 1.12;
    d.scale += (d.scaleTarget - d.scale) * (1 - Math.exp(-dt * .18));
    for (let stage = 0; stage < d.depthByStage.length; stage++) {
      d.depthByStage[stage] += (1 - d.depthByStage[stage]) * (1 - Math.exp(-dt * .12));
    }
    for (let i = 0; i < d.depth.length; i++) {
      const x = i * STEP;
      const edgeWave = 1 + .14 * Math.sin(x / 19) * (1 - d.scale / 1.12);
      d.fullDepth[i] = clamp(d.fullDepth[i] * (1 + dt * .004 * edgeWave), 0, MAX_HEIGHT);
    }
  }

  function relax(depth, dt) {
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < depth.length - 1; i++) {
        const diff = depth[i] - depth[i + 1];
        if (Math.abs(diff) <= 3) continue;
        const transfer = (diff - Math.sign(diff) * 3) * .22 * dt * 60;
        depth[i] -= transfer;
        depth[i + 1] += transfer;
        depth[i] = clamp(depth[i], 0, MAX_HEIGHT);
        depth[i + 1] = clamp(depth[i + 1], 0, MAX_HEIGHT);
      }
    }
  }

  function surfaceHeight(d, x) {
    const i = clamp(Math.round(x / STEP), 0, d.depth.length - 1);
    const stage = clamp(Math.floor(i / Math.max(1, d.depth.length / d.depthByStage.length)), 0, d.depthByStage.length - 1);
    return d.depth[i] * d.scale * d.depthByStage[stage];
  }

  function drawDrift(d) {
    const ctx = d.ctx;
    ctx.clearRect(0, 0, d.w, 64);
    if (d.depth.length < 2) return;

    ctx.save();
    ctx.shadowColor = 'rgba(58,82,118,.12)';
    ctx.shadowBlur = 3;
    ctx.shadowOffsetY = 3;
    ctx.beginPath();
    ctx.moveTo(0, 64);
    ctx.lineTo(0, 18);
    for (let i = 0; i < d.depth.length; i++) {
      const x = i * STEP;
      const stage = clamp(Math.floor(i / Math.max(1, d.depth.length / d.depthByStage.length)), 0, d.depthByStage.length - 1);
      const y = 18 - d.depth[i] * d.scale * d.depthByStage[stage];
      if (i === 0) ctx.lineTo(x, y);
      else {
        const px = (i - 1) * STEP;
        const pstage = clamp(Math.floor((i - 1) / Math.max(1, d.depth.length / d.depthByStage.length)), 0, d.depthByStage.length - 1);
        const py = 18 - d.depth[i - 1] * d.scale * d.depthByStage[pstage];
        ctx.quadraticCurveTo(px, py, (px + x) * .5, (py + y) * .5);
      }
    }
    ctx.lineTo(d.w, 64);
    ctx.closePath();
    ctx.fillStyle = '#dce6f5';
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(0, 64);
    ctx.lineTo(0, 14);
    for (let i = 0; i < d.depth.length; i++) {
      const x = i * STEP;
      const stage = clamp(Math.floor(i / Math.max(1, d.depth.length / d.depthByStage.length)), 0, d.depthByStage.length - 1);
      const y = 14 - d.depth[i] * d.scale * d.depthByStage[stage];
      if (i === 0) ctx.lineTo(x, y);
      else {
        const px = (i - 1) * STEP;
        const pstage = clamp(Math.floor((i - 1) / Math.max(1, d.depth.length / d.depthByStage.length)), 0, d.depthByStage.length - 1);
        const py = 14 - d.depth[i - 1] * d.scale * d.depthByStage[pstage];
        ctx.quadraticCurveTo(px, py, (px + x) * .5, (py + y) * .5);
      }
    }
    ctx.lineTo(d.w, 64);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  function drawGround() {
    groundCtx.clearRect(0, 0, W, 64);
    if (groundDepth.length < 2) return;
    groundCtx.beginPath();
    groundCtx.moveTo(0, 64);
    groundCtx.lineTo(0, 64);
    for (let i = 0; i < groundDepth.length; i++) {
      const x = i * STEP;
      const y = 64 - groundDepth[i];
      if (i === 0) groundCtx.lineTo(x, y);
      else {
        const px = (i - 1) * STEP;
        const py = 64 - groundDepth[i - 1];
        groundCtx.quadraticCurveTo(px, py, (x + px) * .5, (y + py) * .5);
      }
    }
    groundCtx.lineTo(W, 64);
    groundCtx.closePath();
    groundCtx.fillStyle = '#eef5fd';
    groundCtx.fill();
  }

  function deposit(depth, fullDepth, x, amount, radius) {
    const center = Math.round(x / STEP);
    const span = Math.ceil(radius / STEP);
    for (let i = center - span; i <= center + span; i++) {
      if (i < 0 || i >= depth.length) continue;
      const dx = (i - center) * STEP;
      const bell = Math.exp(-(dx * dx) / (2 * radius * radius));
      depth[i] = clamp(depth[i] + amount * bell, 0, fullDepth[i] * 1.18);
    }
  }

  function depositLanding(flake) {
    let landing = null;
    let lx = 0;
    let sy = H;
    for (const d of drifts.values()) {
      if (!d.rect) continue;
      const x = flake.x - d.rect.left;
      if (x < 0 || x > d.w) continue;
      const top = d.rect.top - surfaceHeight(d, x);
      if (top < sy && flake.y >= top - 4) {
        landing = d;
        lx = x;
        sy = top;
      }
    }
    if (landing) {
      deposit(landing.depth, landing.fullDepth, lx, .22, 8);
      flake.dead = true;
      return;
    }
    if (flake.y >= H - 12) {
      const center = Math.round(flake.x / STEP);
      const span = 4;
      for (let i = center - span; i <= center + span; i++) {
        if (i < 0 || i >= groundDepth.length) continue;
        const dx = (i - center) * STEP;
        groundDepth[i] = clamp(groundDepth[i] + .25 * Math.exp(-(dx * dx) / 32), 0, MAX_HEIGHT);
      }
      flake.dead = true;
    }
  }

  function findBall(x, y) {
    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      if (Math.hypot(x - b.px, y - b.py) <= b.r + 10) return b;
    }
    return null;
  }

  function createBall(d, lx, vx = 0) {
    if (balls.length >= MAX_BALLS) return null;
    const el = document.createElement('div');
    el.className = 'silva-snowball';
    el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);
    const r = R0;
    const b = {
      el,
      d,
      lx,
      r,
      px: d.rect.left + lx,
      py: d.rect.top - surfaceHeight(d, lx) - r,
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

  function placeBall(b) {
    b.el.style.width = b.el.style.height = (b.r * 2) + 'px';
    b.el.style.transform = `translate(${b.px - b.r}px,${b.py - b.r}px)`;
  }

  function removeBall(b) {
    b.el.remove();
    const i = balls.indexOf(b);
    if (i >= 0) balls.splice(i, 1);
  }

  let lastPointer = null;
  let lastMoveSpawn = 0;
  addEventListener('pointermove', (event) => {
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
    idleTime = 0;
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
      const top = 14 - surfaceHeight(d, lx);
      if (ly < top - 14 || ly > top + 24) continue;
      if (performance.now() - lastMoveSpawn < 35) break;
      lastMoveSpawn = performance.now();
      roundDugSnow(d.depth, lx, 13, 2.2);
      d.dugAt = performance.now();
      for (const b of balls) {
        if (b.d === d && b.mode === 'drift' && Math.abs(b.lx - lx) < 18) {
          b.lx = lx;
          b.vx = clamp(dx * 18, -420, 420);
          b.mode = 'roll';
        }
      }
      if (balls.length < MAX_BALLS) {
        const close = balls.find(b => b.d === d && Math.hypot(b.lx - lx, b.py - event.clientY) < 90);
        if (!close) createBall(d, lx, dx * 18);
      }
      break;
    }
  }, { passive: true });

  addEventListener('pointerdown', (event) => {
    idleTime = 0;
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

  function plops(x, y, r) {
    for (let i = 0, n = 10 + Math.round(r); i < n; i++) {
      snowPlops.push({
        x,
        y,
        vx: rand(-180, 180),
        vy: rand(-300, -70),
        r: rand(1, 3),
        life: rand(.5, 1)
      });
    }
  }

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
      b.py = b.d.rect.top - surfaceHeight(b.d, b.lx) - b.r;
      placeBall(b);
      return true;
    }
    if (b.mode === 'roll') {
      b.lx += b.vx * dt;
      b.vx *= Math.exp(-1.25 * dt);
      if (b.lx <= 2 || b.lx >= b.d.w - 2) {
        b.mode = 'air';
        b.px = b.d.rect.left + clamp(b.lx, 0, b.d.w);
        b.py = b.d.rect.top - surfaceHeight(b.d, clamp(b.lx, 0, b.d.w)) - b.r;
        b.vy = -25;
      } else {
        roundDugSnow(b.d.depth, b.lx, 10, 1.1 * dt);
        b.r = clamp(b.r + .08 * Math.abs(b.vx) * dt, R0, RMAX);
        b.px = b.d.rect.left + b.lx;
        b.py = b.d.rect.top - surfaceHeight(b.d, b.lx) - b.r;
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
        const sy = d.rect.top - surfaceHeight(d, lx);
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
      plops(b.px, H - 4, b.r);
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
        depositLanding(f);
        if (f.dead || f.y > H + 12) {
          f.dead = false;
          f.x = rand(0, W);
          f.y = rand(-80, -5);
        }
        skyCtx.globalAlpha = f.alpha;
        skyCtx.fillStyle = '#fff';
        skyCtx.beginPath();
        skyCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        skyCtx.fill();
      }
    }
    skyCtx.globalAlpha = 1;

    for (const d of drifts.values()) {
      relax(d.depth, dt);
      if (idleTime > 15) grow(d, dt);
      if (performance.now() - d.dugAt > 2500) scaleTo(d.depth, d.fullDepth, d.scale, dt);
      drawDrift(d);
    }
    scaleTo(groundDepth, groundFullDepth, idleTime > 15 ? 1.12 : 1, dt);
    relax(groundDepth, dt);
    drawGround();

    resolveBallCollisions();
    for (let i = balls.length - 1; i >= 0; i--) {
      if (!stepBall(balls[i], dt)) removeBall(balls[i]);
    }
    for (let i = snowPlops.length - 1; i >= 0; i--) {
      const p = snowPlops[i];
      p.life -= dt;
      if (p.life <= 0) { snowPlops.splice(i, 1); continue; }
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
