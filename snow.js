/* Двухслойный снег: полный canvas-фон, heightmap сугробов и аккуратные снежки. */
(() => {
  if (window.__snow) return;
  window.__snow = 1;

  const ANCHORS = '[data-snow], .mac-lid-front, .app-card, .card, .install-card, .shot, .site-footer';
  const STEP = 2;
  const MAX_HEIGHT = 52;
  const R0 = 5;
  const RMAX = 13;
  const MAX_BALLS = 2;
  const G = 1200;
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

  function resizeCanvas(c, width, height) {
    c.width = Math.round(width * dpr);
    c.height = Math.round(height * dpr);
    c.style.width = width + 'px';
    c.style.height = height + 'px';
  }

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = document.documentElement.clientWidth;
    H = innerHeight;
    resizeCanvas(sky, W, H);
    resizeCanvas(ground, W, 64);
    const sc = skyCtx;
    const gc = groundCtx;
    sc.setTransform(dpr, 0, 0, dpr, 0, 0);
    gc.setTransform(dpr, 0, 0, dpr, 0, 0);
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

  const drifts = new Map();
  const balls = [];
  const bits = [];
  const held = new Map();
  let groundHeights = [];
  let lastPointer = null;
  let lastMoveSpawn = 0;

  function createDrift(el) {
    const canvas = makeCanvas('silva-drift-canvas');
    const ctx = canvas.getContext('2d');
    const d = { el, canvas, ctx, w: 0, heights: [], rect: null };
    rebuildDrift(d);
    drifts.set(el, d);
    return d;
  }

  function rebuildDrift(d) {
    d.w = d.el.offsetWidth;
    d.canvas.style.left = d.rect ? d.rect.left + 'px' : '0';
    d.canvas.style.top = d.rect ? d.rect.top + 'px' : '0';
    d.canvas.width = Math.round(d.w * dpr);
    d.canvas.height = Math.round(64 * dpr);
    d.canvas.style.width = d.w + 'px';
    d.canvas.style.height = '64px';
    d.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.max(1, Math.ceil(d.w / STEP));
    const old = d.heights;
    d.heights = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const x = i * STEP;
      const edge = Math.min(x, d.w - x);
      const edgeFade = clamp(edge / 28, 0, 1);
      const hump =
        4.5 * Math.exp(-Math.pow((x - d.w * .27) / 42, 2)) +
        3.5 * Math.exp(-Math.pow((x - d.w * .70) / 48, 2));
      d.heights[i] = old && old.length ? old[Math.min(old.length - 1, i)] : (11 + hump) * edgeFade;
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
      if (Math.abs(d.w - el.offsetWidth) > 2) rebuildDrift(d);
      d.canvas.style.left = d.rect.left + 'px';
      d.canvas.style.top = d.rect.top + 'px';
    }
  }
  scanDrifts();
  setInterval(scanDrifts, 500);

  function gaussianDeposit(heights, x, amount, radius) {
    const center = Math.round(x / STEP);
    const span = Math.ceil(radius / STEP);
    for (let i = center - span; i <= center + span; i++) {
      if (i < 0 || i >= heights.length) continue;
      const dx = (i - center) * STEP;
      const bell = Math.exp(-(dx * dx) / (2 * radius * radius));
      heights[i] = clamp(heights[i] + amount * bell, 0, MAX_HEIGHT);
    }
  }

  function gaussianCarve(heights, x, amount, radius) {
    const center = Math.round(x / STEP);
    const span = Math.ceil(radius / STEP);
    let removed = 0;
    for (let i = center - span; i <= center + span; i++) {
      if (i < 0 || i >= heights.length) continue;
      const dx = (i - center) * STEP;
      const bell = Math.exp(-(dx * dx) / (2 * radius * radius));
      const cut = Math.min(heights[i], amount * bell);
      heights[i] -= cut;
      removed += cut;
    }
    return removed;
  }

  function relax(heights, dt) {
    const maxSlope = 7;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < heights.length - 1; i++) {
        const diff = heights[i] - heights[i + 1];
        if (diff > maxSlope) {
          const transfer = (diff - maxSlope) * .32 * dt * 60;
          heights[i] -= transfer;
          heights[i + 1] += transfer;
        } else if (diff < -maxSlope) {
          const transfer = (-diff - maxSlope) * .32 * dt * 60;
          heights[i + 1] -= transfer;
          heights[i] += transfer;
        }
        heights[i] = clamp(heights[i], 0, MAX_HEIGHT);
      }
      heights[heights.length - 1] = clamp(heights[heights.length - 1], 0, MAX_HEIGHT);
    }
  }

  function surfaceHeight(d, x) {
    const i = clamp(Math.round(x / STEP), 0, d.heights.length - 1);
    return d.heights[i];
  }

  function drawDrift(d) {
    const ctx = d.ctx;
    const c = d.canvas;
    ctx.clearRect(0, 0, d.w, 64);
    if (d.heights.length < 2) return;

    ctx.save();
    ctx.shadowColor = 'rgba(58,82,118,.18)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 4;
    ctx.beginPath();
    ctx.moveTo(0, 64);
    ctx.lineTo(0, 18);
    for (let i = 0; i < d.heights.length; i++) {
      const x = i * STEP;
      const y = 18 - d.heights[i];
      if (i === 0) ctx.lineTo(x, y);
      else {
        const px = (i - 1) * STEP;
        const py = 18 - d.heights[i - 1];
        ctx.quadraticCurveTo(px, py, (px + x) * .5, (py + y) * .5);
      }
    }
    ctx.lineTo(d.w, 18);
    ctx.lineTo(d.w, 64);
    ctx.closePath();
    ctx.fillStyle = '#dce6f5';
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 64);
    ctx.lineTo(0, 14);
    for (let i = 0; i < d.heights.length; i++) {
      const x = i * STEP;
      const y = 14 - d.heights[i];
      if (i === 0) ctx.lineTo(x, y);
      else {
        const px = (i - 1) * STEP;
        const py = 14 - d.heights[i - 1];
        ctx.quadraticCurveTo(px, py, (px + x) * .5, (py + y) * .5);
      }
    }
    ctx.lineTo(d.w, 14);
    ctx.lineTo(d.w, 64);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
  }

  function drawGround() {
    groundCtx.clearRect(0, 0, W, 64);
    if (!groundHeights.length) return;
    groundCtx.save();
    groundCtx.shadowColor = 'rgba(58,82,118,.18)';
    groundCtx.shadowBlur = 5;
    groundCtx.beginPath();
    groundCtx.moveTo(0, 64);
    groundCtx.lineTo(0, 64);
    for (let i = 0; i < groundHeights.length; i++) {
      const x = i * STEP;
      const y = 64 - groundHeights[i];
      if (i === 0) groundCtx.lineTo(x, y);
      else {
        const px = (i - 1) * STEP;
        const py = 64 - groundHeights[i - 1];
        groundCtx.quadraticCurveTo(px, py, (px + x) * .5, (py + y) * .5);
      }
    }
    groundCtx.lineTo(W, 64);
    groundCtx.closePath();
    groundCtx.fillStyle = '#dce6f5';
    groundCtx.fill();
    groundCtx.restore();

    groundCtx.beginPath();
    groundCtx.moveTo(0, 64);
    for (let i = 0; i < groundHeights.length; i++) {
      const x = i * STEP;
      const y = 64 - groundHeights[i];
      if (i === 0) groundCtx.lineTo(x, y);
      else {
        const px = (i - 1) * STEP;
        const py = 64 - groundHeights[i - 1];
        groundCtx.quadraticCurveTo(px, py, (px + x) * .5, (py + y) * .5);
      }
    }
    groundCtx.lineTo(W, 64);
    groundCtx.closePath();
    groundCtx.fillStyle = '#ffffff';
    groundCtx.fill();
  }

  function initGround() {
    const count = Math.ceil(W / STEP);
    groundHeights = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const edge = i * STEP;
      const hump = 3 * Math.exp(-Math.pow((edge - W * .72) / 180, 2));
      groundHeights[i] = 8 + hump;
    }
  }
  initGround();
  addEventListener('resize', initGround);

  function depositOnLanding(flake) {
    let target = null;
    let targetX = 0;
    let targetY = H;
    for (const d of drifts.values()) {
      if (!d.rect) continue;
      const lx = flake.x - d.rect.left;
      if (lx < 0 || lx > d.w) continue;
      const top = d.rect.top - surfaceHeight(d, lx);
      if (top < targetY && flake.y >= top - 4) {
        target = d;
        targetX = lx;
        targetY = top;
      }
    }
    if (target) {
      gaussianDeposit(target.heights, targetX, .24, 8);
      flake.dead = true;
      return;
    }
    if (flake.y >= H - 12) {
      gaussianDeposit(groundHeights, flake.x, .28, 7);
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

  function createBall(d, x, vx = 0) {
    if (balls.length >= MAX_BALLS) return null;
    const el = document.createElement('div');
    el.className = 'silva-snowball';
    el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);
    const b = {
      el,
      d,
      lx: clamp(x, 0, d.w),
      r: R0,
      px: d.rect.left + x,
      py: d.rect.top - surfaceHeight(d, x) - R0,
      vx,
      vy: 0,
      held: false,
      mode: Math.abs(vx) > 8 ? 'roll' : 'drift',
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

  function placeBall(b) {
    b.el.style.width = b.el.style.height = (b.r * 2) + 'px';
    b.el.style.transform = `translate(${b.px - b.r}px,${b.py - b.r}px)`;
  }

  function carveAtPointer(d, lx, vx = 0) {
    const removed = gaussianCarve(d.heights, lx, 2.2, 12);
    if (removed > .001) {
      if (balls.length < MAX_BALLS) {
        const existing = balls.find(b => b.d === d && b.mode === 'drift' && Math.abs(b.lx - lx) < 18);
        if (!existing) createBall(d, lx, vx);
      }
      const b = balls.find(ball => ball.d === d && ball.mode === 'drift');
      if (b) b.r = clamp(b.r + removed * .018, R0, RMAX);
    }
  }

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

    document.documentElement.classList.toggle('silva-snow-hover', !!findBall(event.clientX, event.clientY));
    for (const b of balls) {
      if (b.held) continue;
      const dist = Math.hypot(event.clientX - b.px, event.clientY - b.py);
      if (dist > b.r + 18) continue;
      const speed = Math.hypot(dx, dy);
      if (speed < 3) continue;
      b.vx = clamp(b.vx + dx * clamp(speed * 5, 18, 180), -420, 420);
      if (b.mode === 'drift') b.mode = 'roll';
    }
    if (event.buttons) return;
    if (Math.hypot(dx, dy) < 2) return;

    for (const d of drifts.values()) {
      const lx = event.clientX - d.rect.left;
      const ly = event.clientY - d.rect.top;
      if (lx < 6 || lx > d.w - 6) continue;
      const top = 14 - surfaceHeight(d, lx);
      if (ly < top - 14 || ly > top + 24) continue;
      carveAtPointer(d, lx, dx * 18);
      for (const b of balls) {
        if (b.d !== d) continue;
        if (Math.abs(b.lx - lx) < 20) {
          b.lx = lx;
          b.vx = clamp(dx * 18, -420, 420);
          b.mode = 'roll';
          b.px = d.rect.left + lx;
          b.py = d.rect.top - surfaceHeight(d, lx) - b.r;
          placeBall(b);
        }
      }
      lastMoveSpawn = performance.now();
      break;
    }
  }, { passive: true });

  addEventListener('pointerdown', (event) => {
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

  function releaseBall(pointerId) {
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
  addEventListener('pointerup', event => releaseBall(event.pointerId), true);
  addEventListener('pointercancel', event => releaseBall(event.pointerId), true);

  function burst(x, y, r) {
    for (let i = 0, n = 10 + Math.round(r); i < n; i++) {
      bits.push({ x, y, vx: rand(-180, 180), vy: rand(-300, -70), r: rand(1, 3), life: rand(.5, 1) });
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
        const va = a.vx * nx + a.vy * ny;
        const vb = b.vx * nx + b.vy * ny;
        if (va - vb <= 0) continue;
        const ma = a.r * a.r;
        const mb = b.r * b.r;
        const rel = (va - vb) * .8;
        a.vx -= rel * nx * (mb / (ma + mb));
        b.vx += rel * nx * (ma / (ma + mb));
        a.vy -= rel * ny * (mb / (ma + mb));
        b.vy += rel * ny * (ma / (ma + mb));
      }
    }
  }

  function stepBall(b, dt) {
    if (b.held) { placeBall(b); return true; }
    if (b.mode === 'roll') {
      b.lx += b.vx * dt;
      b.vx *= Math.exp(-1.35 * dt);
      if (b.lx <= 2 || b.lx >= b.d.w - 2) {
        b.mode = 'air';
        b.px = b.d.rect.left + clamp(b.lx, 0, b.d.w);
        b.py = b.d.rect.top - surfaceHeight(b.d, clamp(b.lx, 0, b.d.w)) - b.r;
        b.vy = -25;
      } else {
        gaussianCarve(b.d.heights, b.lx, 1.25 * dt, 9);
        b.r = clamp(b.r + .08 * Math.abs(b.vx) * dt, R0, RMAX);
        b.px = b.d.rect.left + b.lx;
        b.py = b.d.rect.top - surfaceHeight(b.d, b.lx) - b.r;
        if (Math.abs(b.vx) < 3) b.mode = 'drift';
        placeBall(b);
        return true;
      }
    }
    if (b.mode === 'drift') {
      const surface = b.d.rect.top - surfaceHeight(b.d, b.lx);
      b.px = b.d.rect.left + b.lx;
      b.py = surface - b.r;
      placeBall(b);
      return true;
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
      b.mode = 'drift';
      b.vx = b.vx * .6;
      b.vy = 0;
      placeBall(b);
      return true;
    }
    if (b.py >= H - b.r) {
      burst(b.px, H - 4, b.r);
      return false;
    }
    placeBall(b);
    return true;
  }

  let last = performance.now();
  function frame(now) {
    const dt = clamp((now - last) / 1000, .001, .033);
    last = now;

    skyCtx.clearRect(0, 0, W, H);
    if (!calm.matches) {
      for (const f of flakes) {
        f.vx += Math.sin(now * .0005 + f.seed) * 3 * dt;
        f.x += (f.vx + Math.sin(now * .0007 + f.seed) * 4) * dt;
        f.y += f.vy * dt;
        if (f.x < -10) f.x = W + 10;
        if (f.x > W + 10) f.x = -10;
        depositOnLanding(f);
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
      relax(d.heights, dt);
      drawDrift(d);
    }
    relax(groundHeights, dt);
    drawGround();

    resolveBallCollisions();
    for (let i = balls.length - 1; i >= 0; i--) {
      if (!stepBall(balls[i], dt)) removeBall(balls[i]);
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const p = bits[i];
      p.life -= dt;
      if (p.life <= 0) { bits.splice(i, 1); continue; }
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
