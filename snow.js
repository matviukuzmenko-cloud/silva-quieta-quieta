/* Зимнее оформление: легкий снегопад и интерактивные сугробы. */
(() => {
  if (window.__snow) return;
  window.__snow = 1;

  const ANCHORS = '[data-snow], .mac-lid-front, .app-card, .card, .install-card, .shot, .xcmp, .stats-grid, .steps, .ipf, .site-footer, body > footer';
  const STEP = 5;
  const REGEN_DELAY = 2500;
  const R0 = 7;
  const RMAX = 22;
  const MAX_BALLS = 5;
  const G = 1400;
  const NS = 'http://www.w3.org/2000/svg';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  const style = document.createElement('style');
  style.textContent =
    'body{isolation:isolate}' +
    '.silva-sky,.silva-snow-particles{position:fixed;inset:0;width:100%;height:100%;pointer-events:none}' +
    '.silva-sky{z-index:-1}.silva-snow-particles{z-index:1180}' +
    '.silva-drift-svg{position:absolute;left:0;top:0;pointer-events:none;z-index:1190;overflow:visible;filter:drop-shadow(0 5px 7px rgba(76,105,142,.16))}' +
    'html.silva-snow-grab,html.silva-snow-grab *{cursor:grabbing!important;user-select:none!important}' +
    'html.silva-snow-hover,html.silva-snow-hover *{cursor:grab!important}' +
    '.silva-snowball{position:absolute;z-index:1195;border-radius:50%;pointer-events:none;background:radial-gradient(circle at 32% 25%,#fff 0 9%,#f7fbff 34%,#dde7f3 68%,#b6c6dc 100%);box-shadow:inset -3px -4px 7px rgba(122,145,176,.24),inset 2px 2px 4px rgba(255,255,255,.95),0 4px 7px rgba(72,96,128,.22)}';
  document.head.appendChild(style);

  function canvas(name, z) {
    const el = document.createElement('canvas');
    el.className = name;
    el.setAttribute('aria-hidden', 'true');
    el.style.zIndex = z;
    document.body.appendChild(el);
    return el;
  }

  const sky = canvas('silva-sky', -1);
  const particles = canvas('silva-snow-particles', 1180);
  const skyCtx = sky.getContext('2d');
  const particleCtx = particles.getContext('2d');
  let W = 0;
  let H = 0;
  let flakes = [];
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = document.documentElement.clientWidth;
    H = innerHeight;
    for (const c of [sky, particles]) {
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
      c.style.width = W + 'px';
      c.style.height = H + 'px';
    }
    skyCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    particleCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    flakes = Array.from({ length: calm.matches ? 0 : Math.min(180, Math.round(W * H / 12000)) }, () => ({
      x: rand(0, W), y: rand(0, H), r: rand(.7, 2.4),
      speed: rand(13, 34), phase: rand(0, Math.PI * 2), alpha: rand(.38, .82)
    }));
  }
  addEventListener('resize', resize);
  resize();

  const drifts = new Map();
  const balls = [];
  const held = new Map();
  const bits = [];
  let lastPointer = null;
  let lastSpawnAt = 0;
  let spawnCooldown = 0;
  let idleTime = 0;

  function buildDrift(el) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'silva-drift-svg');
    svg.setAttribute('aria-hidden', 'true');
    const defs = document.createElementNS(NS, 'defs');
    defs.innerHTML =
      '<linearGradient id="silva-drift-fill" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#ffffff"/><stop offset=".62" stop-color="#eef5fd"/>' +
      '<stop offset="1" stop-color="#c8d7ea"/></linearGradient>';
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('fill', 'url(#silva-drift-fill)');
    path.setAttribute('stroke', 'rgba(130,150,178,.22)');
    path.setAttribute('stroke-width', '.8');
    svg.appendChild(defs);
    svg.appendChild(path);
    document.body.appendChild(svg);
    const d = { el, svg, path, w: 0, n: 0, targetH: [], curH: [], eatUntil: [], rect: null };
    rebuildDrift(d);
    drifts.set(el, d);
    return d;
  }

  function rebuildDrift(d) {
    d.w = d.el.offsetWidth;
    d.n = Math.max(12, Math.ceil(d.w / STEP));
    d.targetH = new Float64Array(d.n + 1);
    d.curH = new Float64Array(d.n + 1);
    d.eatUntil = new Float64Array(d.n + 1);
    for (let i = 0; i <= d.n; i++) {
      const x = i * d.w / d.n;
      const edge = Math.min(x, d.w - x);
      const edgeFade = clamp(edge / 22, 0, 1);
      const drops =
        7.5 * Math.exp(-Math.pow((x - d.w * .27) / 24, 2)) +
        5.8 * Math.exp(-Math.pow((x - d.w * .68) / 31, 2)) +
        3.2 * Math.exp(-Math.pow((x - d.w * .88) / 18, 2));
      d.targetH[i] = (12 + drops * .48) * edgeFade;
      d.curH[i] = d.targetH[i];
    }
  }

  function renderDrift(d) {
    const top = [];
    const bottom = [];
    for (let i = 0; i <= d.n; i++) {
      const x = i * d.w / d.n;
      top.push(`${x.toFixed(1)},${(14 - d.curH[i]).toFixed(1)}`);
      bottom.unshift(`${x.toFixed(1)},18`);
    }
    d.path.setAttribute('d', `M${top.join(' L')} L${bottom.join(' L')} Z`);
  }

  function scanDrifts() {
    const found = new Set(document.querySelectorAll(ANCHORS));
    for (const [el, d] of drifts) {
      if (!found.has(el) || !el.isConnected) {
        d.svg.remove();
        drifts.delete(el);
      }
    }
    for (const el of found) {
      if (el.offsetWidth < 60 || el.offsetHeight < 10) continue;
      let d = drifts.get(el);
      if (!d) d = buildDrift(el);
      if (Math.abs(d.w - el.offsetWidth) > 2) rebuildDrift(d);
      d.rect = el.getBoundingClientRect();
      d.svg.setAttribute('width', d.w);
      d.svg.setAttribute('height', 38);
      d.svg.style.transform = `translate(${d.rect.left + scrollX}px,${d.rect.top + scrollY - 14}px)`;
      d.svg.style.opacity = getComputedStyle(el).opacity || 1;
      renderDrift(d);
    }
  }
  scanDrifts();
  setInterval(scanDrifts, 400);
  addEventListener('resize', scanDrifts);

  function surface(d, lx) {
    const p = clamp(lx / d.w, 0, 1) * d.n;
    const i = clamp(Math.floor(p), 0, d.n - 1);
    const h = d.curH[i] + (d.curH[i + 1] - d.curH[i]) * (p - i);
    return d.rect.top - h;
  }

  function localPoint(d, clientX, clientY) {
    if (!d.rect) return null;
    const lx = clientX - d.rect.left;
    const ly = clientY - d.rect.top;
    if (lx < 8 || lx > d.w - 8) return null;
    const surfaceY = surface(d, lx) - d.rect.top;
    if (ly < surfaceY - 18 || ly > surfaceY + 20) return null;
    return lx;
  }

  function eat(d, lx, radius, now) {
    let eaten = 0;
    for (let i = 0; i <= d.n; i++) {
      const px = i * d.w / d.n;
      const dist = Math.abs(px - lx);
      if (dist > radius + 14) continue;
      const weight = Math.exp(-Math.pow(dist / Math.max(8, radius * .72), 2));
      const floor = 1.2;
      const reduction = Math.min(d.curH[i] - floor, 14 * .022 * weight);
      if (reduction > .02) {
        d.curH[i] -= reduction;
        d.eatUntil[i] = now + REGEN_DELAY;
        eaten += reduction;
      }
    }
    if (eaten > 0) renderDrift(d);
    return eaten;
  }

  function placeBall(b) {
    if (b.mode === 'drift' && b.d && b.d.rect) {
      b.px = b.d.rect.left + b.lx;
      b.py = surface(b.d, b.lx) - b.radius;
    }
    const size = b.radius * 2;
    b.el.style.width = size + 'px';
    b.el.style.height = size + 'px';
    b.el.style.transform = `translate(${b.px - b.radius}px,${b.py - b.radius}px)`;
  }

  function ballPosition(b) {
    if (b.mode === 'drift') return [b.d.rect.left + b.lx, surface(b.d, b.lx) - b.radius];
    return [b.px, b.py];
  }

  function findBall(clientX, clientY) {
    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      const [x, y] = ballPosition(b);
      if (Math.hypot(clientX - x, clientY - y) <= b.radius + 10) return b;
    }
    return null;
  }

  function createBall(d, lx, vx = 0) {
    if (balls.length >= MAX_BALLS) return null;
    const el = document.createElement('div');
    el.className = 'silva-snowball';
    el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);
    const b = {
      el, d, lx: clamp(lx, 4, d.w - 4), radius: R0,
      mode: 'drift', px: d.rect.left + lx, py: surface(d, lx) - R0,
      vx, vy: 0, trail: [], held: false
    };
    balls.push(b);
    const eaten = eat(d, b.lx, b.radius, performance.now());
    b.collected = eaten;
    b.radius = clamp(R0 + b.collected * .85, R0, RMAX);
    placeBall(b);
    return b;
  }

  function removeBall(b) {
    b.el.remove();
    const i = balls.indexOf(b);
    if (i >= 0) balls.splice(i, 1);
  }

  function pushBallsFromPointer(clientX, clientY, dx, dy) {
    for (const b of balls) {
      if (b.held) continue;
      const [bx, by] = ballPosition(b);
      const dist = Math.hypot(clientX - bx, clientY - by);
      if (dist > b.radius + 20) continue;
      const speed = Math.hypot(dx, dy);
      if (speed < 4) continue;
      const dirX = dx / Math.max(speed, 1);
      const dirY = dy / Math.max(speed, 1);
      b.vx = clamp(b.vx + dirX * clamp(speed * 7, 25, 360), -520, 520);
      b.vy = clamp(b.vy + dirY * 35, -220, 220);
      if (b.mode === 'drift') b.mode = 'roll';
    }
  }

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
      while (grabbed.trail.length > 2 && event.timeStamp - grabbed.trail[0][2] > 120) grabbed.trail.shift();
      placeBall(grabbed);
      return;
    }

    pushBallsFromPointer(event.clientX, event.clientY, dx, dy);
    document.documentElement.classList.toggle('silva-snow-hover', !!findBall(event.clientX, event.clientY));
    if (event.buttons) return;
    if (performance.now() - spawnCooldown < 110) return;

    for (const d of drifts.values()) {
      const lx = localPoint(d, event.clientX, event.clientY);
      if (lx === null) continue;
      if (balls.length >= MAX_BALLS) break;
      if (Math.hypot(dx, dy) < 3) break;
      if (performance.now() - lastSpawnAt < 320) break;
      const vx = Math.sign(dx || 1) * clamp(Math.hypot(dx, dy) * 18, 25, 130);
      createBall(d, lx, vx);
      lastSpawnAt = performance.now();
      spawnCooldown = performance.now();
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
      vx = clamp((last[0] - first[0]) / dt, -1000, 1000);
      vy = clamp((last[1] - first[1]) / dt, -1000, 1000);
    }
    b.mode = 'air';
    b.vx = vx;
    b.vy = vy;
  }

  addEventListener('pointerup', event => releaseBall(event.pointerId), true);
  addEventListener('pointercancel', event => releaseBall(event.pointerId), true);
  addEventListener('blur', () => { for (const id of [...held.keys()]) releaseBall(id); });

  function burst(x, y, radius) {
    for (let i = 0, n = 12 + Math.round(radius); i < n; i++) {
      bits.push({
        x, y, vx: rand(-220, 220), vy: rand(-380, -90),
        r: rand(1.4, 3.2), life: rand(.55, 1.15)
      });
    }
  }

  function resolveBallCollisions() {
    for (let i = 0; i < balls.length; i++) {
      for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i];
        const b = balls[j];
        if (a.held || b.held) continue;
        const [ax, ay] = ballPosition(a);
        const [bx, by] = ballPosition(b);
        let dx = bx - ax;
        let dy = by - ay;
        let dist = Math.hypot(dx, dy);
        const minDist = a.radius + b.radius;
        if (dist >= minDist) continue;
        if (dist < .001) { dx = 1; dy = 0; dist = 1; }
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = minDist - dist;
        const ma = a.radius * a.radius;
        const mb = b.radius * b.radius;
        const total = ma + mb;
        if (a.mode === 'drift' || a.mode === 'roll') {
          a.lx = clamp(a.lx - nx * overlap * (mb / total), 4, a.d.w - 4);
        }
        if (b.mode === 'drift' || b.mode === 'roll') {
          b.lx = clamp(b.lx + nx * overlap * (ma / total), 4, b.d.w - 4);
        }
        if (a.mode !== 'drift' && a.mode !== 'roll') a.px -= nx * overlap * (mb / total);
        if (b.mode !== 'drift' && b.mode !== 'roll') b.px += nx * overlap * (mb / total);
        if (a.mode === 'roll' || a.mode === 'air') a.vx -= nx * 35;
        if (b.mode === 'roll' || b.mode === 'air') b.vx += nx * 35;
        const va = a.vx * nx + a.vy * ny;
        const vb = b.vx * nx + b.vy * ny;
        if (va - vb <= 0) continue;
        const impulse = (2 * (va - vb)) / (1 + ma / mb);
        a.vx -= impulse * nx * (mb / total);
        b.vx += impulse * nx * (ma / total);
        a.vy -= impulse * ny * (mb / total);
        b.vy += impulse * ny * (ma / total);
      }
    }
  }

  function stepBall(b, dt) {
    if (b.held) {
      placeBall(b);
      return true;
    }
    if (b.mode === 'drift' || b.mode === 'roll') {
      const d = b.d;
      if (!d || !d.rect) return false;
      if (b.mode === 'roll') {
        b.lx += b.vx * dt;
        b.vx *= Math.exp(-1.25 * dt);
        if (b.lx <= 4 || b.lx >= d.w - 4) {
          b.mode = 'air';
          b.px = d.rect.left + b.lx;
          b.py = surface(d, b.lx) - b.radius;
          b.vy = -30;
          placeBall(b);
          return true;
        }
      }
      b.lx = clamp(b.lx, 4, d.w - 4);
      const eaten = eat(d, b.lx, b.radius, performance.now());
      b.collected = (b.collected || 0) + eaten;
      b.radius = clamp(R0 + b.collected * .85, R0, RMAX);
      placeBall(b);
      return true;
    }

    b.vy += G * dt;
    b.px += b.vx * dt;
    b.py += b.vy * dt;
    b.vx *= Math.exp(-.08 * dt);
    if (b.px < b.radius) { b.px = b.radius; b.vx = Math.abs(b.vx) * .45; }
    if (b.px > W - b.radius) { b.px = W - b.radius; b.vx = -Math.abs(b.vx) * .45; }

    if (b.vy >= 0) {
      let target = null;
      let targetLX = 0;
      let targetSY = H + 100;
      for (const d of drifts.values()) {
        if (!d.rect) continue;
        const lx = b.px - d.rect.left;
        if (lx < 4 || lx > d.w - 4) continue;
        const sy = surface(d, lx);
        if (b.py + b.radius >= sy && b.py - b.radius < sy + 18 && sy < targetSY) {
          target = d;
          targetLX = clamp(lx, 4, d.w - 4);
          targetSY = sy;
        }
      }
      if (target) {
        b.mode = 'roll';
        b.d = target;
        b.lx = targetLX;
        b.vx = clamp(b.vx * .55, -360, 360);
        b.vy = 0;
        placeBall(b);
        return true;
      }
    }
    if (b.py >= H - b.radius) {
      burst(b.px, H - 4, b.radius);
      return false;
    }
    placeBall(b);
    return true;
  }

  function regenerate(now, dt) {
    for (const d of drifts.values()) {
      let changed = false;
      for (let i = 0; i <= d.n; i++) {
        if (now < d.eatUntil[i]) continue;
        const k = 1 - Math.exp(-dt * 1.55);
        const target = idleTime > 15 ? d.targetH[i] * 1.12 : d.targetH[i];
        const next = d.curH[i] + (target - d.curH[i]) * k;
        if (Math.abs(next - d.curH[i]) > .01) {
          d.curH[i] = next;
          changed = true;
        }
      }
      if (changed) renderDrift(d);
    }
  }

  let last = performance.now();
  function frame(now) {
    const dt = clamp((now - last) / 1000, .001, .033);
    last = now;
    idleTime += dt;
    particleCtx.clearRect(0, 0, W, H);
    skyCtx.clearRect(0, 0, W, H);
    if (!calm.matches) {
      for (const f of flakes) {
        f.y += f.speed * dt;
        f.x += Math.sin(now / 1300 + f.phase) * 5 * dt;
        for (const d of drifts.values()) {
          if (!d.rect) continue;
          const lx = f.x - d.rect.left;
          if (lx < 0 || lx > d.w) continue;
          const top = surface(d, lx);
          if (f.y >= top - 2 && f.y <= top + 8) {
            const i = clamp(Math.round(lx / d.w * d.n), 0, d.n);
            d.curH[i] = clamp(d.curH[i] + f.r * .025, 0, d.targetH[i] * 1.12);
            d.eatUntil[i] = now + 250;
            f.y = -8;
            f.x = rand(0, W);
            break;
          }
        }
        if (f.y > H + 8) { f.y = -8; f.x = rand(0, W); }
        particleCtx.globalAlpha = f.alpha;
        particleCtx.fillStyle = '#fff';
        particleCtx.beginPath();
        particleCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        particleCtx.fill();
      }
    }
    particleCtx.globalAlpha = 1;
    regenerate(performance.now(), dt);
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
      particleCtx.globalAlpha = clamp(p.life * 2.5, 0, 1);
      particleCtx.fillStyle = '#edf5ff';
      particleCtx.beginPath();
      particleCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      particleCtx.fill();
    }
    particleCtx.globalAlpha = 1;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
