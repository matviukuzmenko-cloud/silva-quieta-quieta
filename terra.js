/* Silva Quieta — Terra Mode demo: интерактивный рабочий стол macOS со сценой «Лагуна».
   Чистый Vanilla JS + <canvas>, без библиотек. Retina (devicePixelRatio), пауза вне экрана (IntersectionObserver). */
(() => {
  'use strict';

  const root = document.getElementById('terra-desk');
  if (!root) return;
  const canvas = root.querySelector('canvas');
  const ctx = canvas && canvas.getContext && canvas.getContext('2d');
  if (!ctx) return;

  /* ───────── утилиты ───────── */
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const smooth = (a, b, v) => ease((v - a) / (b - a));
  const rng = (seed) => { let s = (seed >>> 0) || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const rgb = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
  const mix = (a, b, t, al) => {
    const A = rgb(a), B = rgb(b);
    const r = Math.round(lerp(A[0], B[0], t)), g = Math.round(lerp(A[1], B[1], t)), bl = Math.round(lerp(A[2], B[2], t));
    return al == null ? `rgb(${r},${g},${bl})` : `rgba(${r},${g},${bl},${al})`;
  };
  const reducedMQ = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  let reduced = !!(reducedMQ && reducedMQ.matches);
  if (reducedMQ && reducedMQ.addEventListener) reducedMQ.addEventListener('change', (e) => { reduced = e.matches; needDraw = true; });

  const treeEl = document.querySelector('#tree path');
  const TREE = treeEl ? new Path2D(treeEl.getAttribute('d')) : null;

  /* ───────── состояние ───────── */
  let W = 0, H = 0, S = 1, dpr = 1;
  let R = 120;                                // базовый радиус острова (с мелководьем)
  let cs = 5, GW = 0, GH = 0, F = null, adj = null, seen = null, H0 = 0;
  let menuH = 28, dockZone = 84;
  let time = 0, clock = 0, dayT = 0, dayTarget = 0;      // 0 — день, 1 — вечер
  let dirty = true, needDraw = true;

  const islands = [];     // {x,y,p,target,owner,a1,a2,a3,decor}
  const icons = [];       // значки рабочего стола
  const groups = [];      // буйки (погружённые группы)
  const ripples = [];
  const kayaks = [], turtles = [], fish = [], gulls = [];
  const ptr = { x: -999, y: -999, in: false, lx: -999, ly: -999, lt: 0 };
  let drag = null;
  let order = 0;
  let paths = null, foamDots = [];
  const sparkles = [];

  /* ───────── значки ───────── */
  const ICONS = [
    { kind: 'folder', ru: 'Projects', en: 'Projects', label: 'Projects', home: [0.15, 0.30], homeP: [0.27, 0.15] },
    { kind: 'photos', ru: 'Photos', en: 'Photos', label: 'Photos', home: [0.40, 0.20], homeP: [0.74, 0.22] },
    { kind: 'memo', ru: 'Silva Memo', en: 'Silva Memo', label: 'Silva Memo', home: [0.28, 0.68], homeP: [0.28, 0.50] },
    { kind: 'zip', ru: 'Archive.zip', en: 'Archive.zip', label: 'Archive.zip', home: [0.60, 0.60], homeP: [0.72, 0.55] },
    { kind: 'note', ru: 'Notes.txt', en: 'Notes.txt', label: 'Notes.txt', home: [0.72, 0.38], homeP: [0.27, 0.84] },
    { kind: 'travel', ru: 'Travel', en: 'Travel', label: 'Travel', home: [0.88, 0.70], homeP: [0.73, 0.86] }
  ];

  const portrait = () => W / Math.max(H, 1) < 0.9;
  function homePos(def) {
    const h = portrait() ? def.homeP : def.home;
    const top = menuH + 8, bottom = H - dockZone;
    return [h[0] * W, top + h[1] * Math.max(bottom - top, 60)];
  }

  /* ───────── размеры / Retina ───────── */
  function measure() {
    const r = canvas.getBoundingClientRect();
    const nw = Math.max(1, Math.round(r.width)), nh = Math.max(1, Math.round(r.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const first = W === 0;
    const kx = first ? 1 : nw / W, ky = first ? 1 : nh / H;
    W = nw; H = nh;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    S = clamp(W / 900, 0.5, 1.1);
    R = 120 * S;
    cs = Math.max(4, Math.round(5 * S * 1.1));
    GW = Math.ceil(W / cs) + 3; GH = Math.ceil(H / cs) + 3;
    F = new Float32Array(GW * GH);
    H0 = GW * GH;
    adj = new Int32Array(4 * GW * GH);
    seen = new Uint8Array(2 * GW * GH);
    const bar = root.querySelector('.tdesk-bar'), dock = root.querySelector('.tdock');
    menuH = bar ? bar.offsetHeight : 28;
    dockZone = dock ? dock.offsetHeight + 18 : 84;
    if (!first) {
      const sc = (o) => { o.x *= kx; o.y *= ky; };
      icons.forEach(sc); islands.forEach(sc); groups.forEach(sc);
      kayaks.concat(turtles, fish, gulls).forEach(sc);
      ripples.length = 0;
    }
    dirty = true; needDraw = true;
  }

  /* ───────── острова: поле изопотенциалов ───────── */
  function addIsland(x, y, owner) {
    const r = rng((Math.random() * 1e9) | 0);
    const isl = { x, y, p: 0, target: 1, owner, a1: r() * TAU, a2: r() * TAU, a3: r() * TAU, seed: (r() * 1e6) | 0, decor: null };
    isl.decor = makeDecor(isl);
    islands.push(isl);
    dirty = true;
    return isl;
  }
  const amp = (isl) => ease(isl.p);
  const wob = (isl, th) => 1 + 0.10 * Math.sin(2 * th + isl.a1) + 0.07 * Math.sin(3 * th + isl.a2) + 0.05 * Math.sin(5 * th + isl.a3);
  const edgeR = (isl, th, u) => R * wob(isl, th) * u;

  function kern(isl, x, y) {
    const dx = x - isl.x, dy = y - isl.y, d2 = dx * dx + dy * dy;
    const lim = R * 1.25;
    if (d2 > lim * lim) return 0;
    const r = R * wob(isl, Math.atan2(dy, dx));
    const u2 = d2 / (r * r);
    if (u2 >= 1) return 0;
    const k = 1 - u2;
    return k * k;
  }
  function fieldAt(x, y) {
    let f = 0;
    for (let i = 0; i < islands.length; i++) {
      const a = amp(islands[i]);
      if (a > 0.003) f += a * kern(islands[i], x, y);
    }
    return f;
  }

  function computeField() {
    F.fill(0);
    for (const isl of islands) {
      const a = amp(isl);
      if (a <= 0.003) continue;
      const lim = R * 1.25;
      const i0 = Math.max(1, Math.floor((isl.x - lim + cs) / cs)), i1 = Math.min(GW - 2, Math.ceil((isl.x + lim + cs) / cs));
      const j0 = Math.max(1, Math.floor((isl.y - lim + cs) / cs)), j1 = Math.min(GH - 2, Math.ceil((isl.y + lim + cs) / cs));
      for (let j = j0; j <= j1; j++) {
        const y = (j - 1) * cs;
        for (let i = i0; i <= i1; i++) {
          const k = kern(isl, (i - 1) * cs, y);
          if (k > 0) F[j * GW + i] += a * k;
        }
      }
    }
  }

  const SEG = [[], [[3, 2]], [[2, 1]], [[3, 1]], [[0, 1]], null, [[0, 2]], [[0, 3]], [[0, 3]], [[0, 2]], null, [[0, 1]], [[3, 1]], [[2, 1]], [[3, 2]], []];
  const touched = [];

  /* marching squares → замкнутые гладкие контуры уровня T */
  function contour(T, wantLoops) {
    adj.fill(-1);
    touched.length = 0;
    const link = (a, b) => {
      if (adj[2 * a] === -1) { adj[2 * a] = b; touched.push(a); } else adj[2 * a + 1] = b;
      if (adj[2 * b] === -1) { adj[2 * b] = a; touched.push(b); } else adj[2 * b + 1] = a;
    };
    for (let j = 0; j < GH - 1; j++) {
      for (let i = 0; i < GW - 1; i++) {
        const k = j * GW + i;
        const a = F[k] >= T, b = F[k + 1] >= T, c = F[k + GW + 1] >= T, d = F[k + GW] >= T;
        const idx = (a ? 8 : 0) | (b ? 4 : 0) | (c ? 2 : 0) | (d ? 1 : 0);
        if (idx === 0 || idx === 15) continue;
        let segs = SEG[idx];
        if (!segs) {
          const mid = (F[k] + F[k + 1] + F[k + GW] + F[k + GW + 1]) * 0.25 >= T;
          segs = idx === 5 ? (mid ? [[0, 3], [2, 1]] : [[0, 1], [3, 2]]) : (mid ? [[0, 1], [3, 2]] : [[0, 3], [2, 1]]);
        }
        const e = [j * GW + i, H0 + j * GW + i + 1, (j + 1) * GW + i, H0 + j * GW + i]; // T,R,B,L
        for (let s = 0; s < segs.length; s++) link(e[segs[s][0]], e[segs[s][1]]);
      }
    }
    const path = new Path2D();
    const loops = wantLoops ? [] : null;
    seen.fill(0);
    const ptX = (id) => {
      if (id < H0) { const j = (id / GW) | 0, i = id - j * GW, k = id; const t = (T - F[k]) / (F[k + 1] - F[k]); return [((i + t) - 1) * cs, (j - 1) * cs]; }
      const q = id - H0, j = (q / GW) | 0, i = q - j * GW, k = q; const t = (T - F[k]) / (F[k + GW] - F[k]);
      return [(i - 1) * cs, ((j + t) - 1) * cs];
    };
    for (let n = 0; n < touched.length; n++) {
      let cur = touched[n];
      if (seen[cur]) continue;
      const pts = [];
      while (cur !== -1 && !seen[cur]) {
        seen[cur] = 1;
        pts.push(ptX(cur));
        const n0 = adj[2 * cur], n1 = adj[2 * cur + 1];
        cur = n0 !== -1 && !seen[n0] ? n0 : (n1 !== -1 && !seen[n1] ? n1 : -1);
      }
      const m = pts.length;
      if (m < 4) continue;
      if (loops) loops.push(pts);
      const mx = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      const s0 = mx(pts[m - 1], pts[0]);
      path.moveTo(s0[0], s0[1]);
      for (let i = 0; i < m; i++) {
        const c = pts[i], e = mx(c, pts[(i + 1) % m]);
        path.quadraticCurveTo(c[0], c[1], e[0], e[1]);
      }
      path.closePath();
    }
    return { path, loops };
  }

  const LV = { sh1: 0.09, sh2: 0.22, land: 0.44, grass: 0.68, core: 0.88 };
  function rebuild() {
    computeField();
    paths = {
      sh1: contour(LV.sh1).path,
      sh2: contour(LV.sh2).path,
      land: null, grass: contour(LV.grass).path, core: contour(LV.core).path
    };
    const land = contour(LV.land, true);
    paths.land = land.path;
    foamDots = [];
    for (const lp of land.loops) {
      for (let i = 0; i < lp.length; i += 3) {
        const p = lp[i], q = lp[(i + 1) % lp.length], nx = q[1] - p[1], ny = p[0] - q[0], l = Math.hypot(nx, ny) || 1;
        foamDots.push([p[0] + (nx / l) * 2.2, p[1] + (ny / l) * 2.2, i]);
        if (foamDots.length > 700) break;
      }
    }
    dirty = false;
  }

  /* ───────── декор: пальмы, фонарики, камни, кусты ───────── */
  function makeDecor(isl) {
    const r = rng(isl.seed);
    const out = [];
    const pick = (minGap, count, avoidDown) => {
      const res = [];
      let guard = 0;
      while (res.length < count && guard++ < 60) {
        const th = r() * TAU;
        if (avoidDown && Math.abs(Math.atan2(Math.sin(th - Math.PI / 2), Math.cos(th - Math.PI / 2))) < 0.62) continue;
        if (res.some((q) => Math.abs(Math.atan2(Math.sin(th - q), Math.cos(th - q))) < minGap)) continue;
        res.push(th);
      }
      return res;
    };
    const palmA = pick(0.9, 3 + (r() < 0.5 ? 1 : 0), true);
    palmA.forEach((th) => out.push({ t: 'palm', th, u: 0.45 + r() * 0.05, s: 0.85 + r() * 0.4, rot: r() * TAU, ph: r() * TAU }));
    pick(0.7, 3, false).forEach((th) => out.push({ t: 'lamp', th: th + 0.3, u: 0.52 + r() * 0.03, ph: r() * TAU }));
    pick(1.2, 1, true).forEach((th) => out.push({ t: 'rock', th, u: 0.53, s: 0.8 + r() * 0.5, rot: r() * TAU }));
    if (r() < 0.6) pick(1.2, 1, true).forEach((th) => out.push({ t: 'bush', th, u: 0.38, s: 0.8 + r() * 0.4 }));
    return out;
  }

  /* ───────── палитра День / Вечер ───────── */
  function palette(n) {
    return {
      top: mix(0x186B8C, 0x0F4663, n), bot: mix(0x2589A8, 0x196182, n),
      sh1: mix(0x58C4CD, 0x3A9AAE, n, 0.24), sh2: mix(0x82DDD8, 0x56B2BE, n, 0.30),
      foam: mix(0xFFFFFF, 0xCFE4EE, n), sand: mix(0xE3C474, 0xAE9658, n), sandHi: mix(0xF2DC9C, 0xC7B073, n),
      feather: mix(0xB4B873, 0x80915B, n), grass: mix(0x86A86A, 0x5C7C5A, n), core: mix(0x748F5A, 0x4A684A, n),
      shadow: mix(0x06283D, 0x03141F, n)
    };
  }

  /* ───────── рябь ───────── */
  function addRipple(x, y, maxR, life, a, delay) {
    if (ripples.length > 46) ripples.shift();
    ripples.push({ x, y, t: -(delay || 0), maxR: maxR * S, life, a });
    needDraw = true;
  }

  /* ───────── живность ───────── */
  const rand = (a, b) => a + Math.random() * (b - a);
  function seedCritters() {
    kayaks.length = turtles.length = fish.length = gulls.length = 0;
    const cols = [0xC9674A, 0x3F8F94];
    for (let i = 0; i < 2; i++) kayaks.push({ x: rand(0.1, 0.9) * W, y: rand(0.25, 0.8) * H, ang: rand(0, TAU), sp: rand(15, 20), col: cols[i], ph: rand(0, TAU), wander: rand(0, TAU) });
    for (let i = 0; i < 2; i++) turtles.push({ x: rand(0.1, 0.9) * W, y: rand(0.2, 0.8) * H, ang: rand(0, TAU), sp: rand(8, 11), ph: rand(0, TAU), wander: rand(0, TAU), boost: 0 });
    for (let i = 0; i < 7; i++) fish.push({ x: rand(0.1, 0.9) * W, y: rand(0.2, 0.8) * H, ang: rand(0, TAU), sp: rand(18, 26), ph: rand(0, TAU), wander: rand(0, TAU), boost: 0 });
    for (let i = 0; i < 3; i++) gulls.push({ x: rand(0.1, 0.9) * W, y: rand(0.15, 0.7) * H, ang: rand(-0.4, 0.4) + (i % 2 ? Math.PI : 0), sp: rand(34, 46), ph: rand(0, TAU), curve: rand(-0.12, 0.12) });
  }
  const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

  function steerAway(c, fleeR, turn, dt, kind) {
    if (!ptr.in) { c.boost = Math.max(0, (c.boost || 0) - dt * 1.5); return; }
    const dx = c.x - ptr.x, dy = c.y - ptr.y, d = Math.hypot(dx, dy);
    if (d < fleeR * S) {
      const want = Math.atan2(dy, dx);
      c.ang += clamp(angDiff(c.ang, want), -1, 1) * turn * dt;
      c.boost = Math.min(1, (c.boost || 0) + dt * 5);
    } else c.boost = Math.max(0, (c.boost || 0) - dt * 1.2);
  }
  function wrap(c, m) {
    if (c.x < -m) c.x = W + m; else if (c.x > W + m) c.x = -m;
    if (c.y < -m) c.y = H + m; else if (c.y > H + m) c.y = -m;
  }
  function updateCritters(dt) {
    for (const k of kayaks) {
      k.wander += dt * rand(0.2, 0.6);
      k.ang += Math.sin(k.wander + k.ph) * 0.22 * dt;
      const look = 70 * S, side = 0.7;
      const fF = fieldAt(k.x + Math.cos(k.ang) * look, k.y + Math.sin(k.ang) * look);
      if (fF > 0.06 || fieldAt(k.x, k.y) > 0.05) {
        const fl = fieldAt(k.x + Math.cos(k.ang - side) * look, k.y + Math.sin(k.ang - side) * look);
        const fr = fieldAt(k.x + Math.cos(k.ang + side) * look, k.y + Math.sin(k.ang + side) * look);
        k.ang += (fl < fr ? -1 : 1) * 2.2 * dt;
      }
      const v = k.sp * S;
      k.x += Math.cos(k.ang) * v * dt; k.y += Math.sin(k.ang) * v * dt;
      k.ph += dt * 3.2;
      wrap(k, 70 * S);
    }
    for (const t of turtles) {
      t.wander += dt * 0.4; t.ang += Math.sin(t.wander + t.ph) * 0.3 * dt;
      steerAway(t, 130, 2.4, dt);
      const v = t.sp * S * (1 + t.boost * 1.6);
      t.x += Math.cos(t.ang) * v * dt; t.y += Math.sin(t.ang) * v * dt; t.ph += dt * (2 + t.boost * 3);
      wrap(t, 40 * S);
    }
    for (const f of fish) {
      f.wander += dt * 1.1; f.ang += Math.sin(f.wander + f.ph) * 0.9 * dt;
      steerAway(f, 120, 4.5, dt);
      const v = f.sp * S * (1 + f.boost * 2.2);
      f.x += Math.cos(f.ang) * v * dt; f.y += Math.sin(f.ang) * v * dt; f.ph += dt * (7 + f.boost * 10);
      wrap(f, 30 * S);
    }
    for (const g of gulls) {
      g.ang += g.curve * dt; g.ph += dt * 5.5;
      g.x += Math.cos(g.ang) * g.sp * S * dt; g.y += Math.sin(g.ang) * g.sp * S * dt;
      wrap(g, 60 * S);
    }
  }

  /* ───────── значки: рисование ───────── */
  function rr(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function grad(x0, y0, x1, y1, a, b) { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
  function sheet(fill1, fill2) {
    ctx.fillStyle = grad(0, -46, 0, 46, fill1, fill2);
    ctx.beginPath(); ctx.moveTo(-32, -46); ctx.lineTo(14, -46); ctx.lineTo(34, -26); ctx.lineTo(34, 40);
    ctx.arcTo(34, 46, 28, 46, 6); ctx.lineTo(-28, 46); ctx.arcTo(-34, 46, -34, 40, 6); ctx.lineTo(-34, -40); ctx.arcTo(-34, -46, -28, -46, 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.beginPath(); ctx.moveTo(14, -46); ctx.lineTo(14, -30); ctx.arcTo(14, -26, 18, -26, 4); ctx.lineTo(34, -26); ctx.closePath(); ctx.fill();
  }
  function drawIconShape(kind) {
    ctx.save();
    if (kind === 'folder' || kind === 'travel') {
      ctx.fillStyle = grad(0, -40, 0, 30, '#52A9EC', '#3B8FDB');
      ctx.beginPath(); ctx.moveTo(-46, -26); ctx.arcTo(-46, -38, -34, -38, 9); ctx.lineTo(-14, -38); ctx.quadraticCurveTo(-6, -38, 0, -30); ctx.lineTo(36, -30); ctx.arcTo(46, -30, 46, -20, 9); ctx.lineTo(46, 30); ctx.arcTo(46, 40, 36, 40, 9); ctx.lineTo(-36, 40); ctx.arcTo(-46, 40, -46, 30, 9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = grad(0, -22, 0, 40, '#86D2FA', '#46A7EC'); rr(ctx, -46, -22, 92, 62, 9); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.35)'; rr(ctx, -44, -21, 88, 3, 1.5); ctx.fill();
      if (kind === 'travel') {
        ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.translate(0, 9); ctx.rotate(-0.5);
        ctx.beginPath(); ctx.moveTo(-18, 2); ctx.lineTo(18, -6); ctx.lineTo(4, 14); ctx.lineTo(1, 5); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(40,110,180,.5)'; ctx.beginPath(); ctx.moveTo(1, 5); ctx.lineTo(18, -6); ctx.lineTo(-2, 2); ctx.closePath(); ctx.fill();
      }
    } else if (kind === 'photos') {
      ctx.fillStyle = grad(0, -46, 0, 46, '#ffffff', '#e9eaee'); rr(ctx, -46, -46, 92, 92, 21); ctx.fill();
      ctx.save(); rr(ctx, -35, -35, 70, 70, 13); ctx.clip();
      ctx.fillStyle = grad(0, -35, 0, 35, '#79C4F7', '#FFD9AC'); ctx.fillRect(-36, -36, 72, 72);
      ctx.fillStyle = '#FFE48F'; ctx.beginPath(); ctx.arc(14, -12, 9, 0, TAU); ctx.fill();
      ctx.fillStyle = '#5DB06C'; ctx.beginPath(); ctx.moveTo(-36, 22); ctx.quadraticCurveTo(-14, -6, 4, 14); ctx.quadraticCurveTo(18, 2, 36, 18); ctx.lineTo(36, 36); ctx.lineTo(-36, 36); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3E8F55'; ctx.beginPath(); ctx.moveTo(-36, 30); ctx.quadraticCurveTo(-8, 12, 12, 28); ctx.quadraticCurveTo(24, 22, 36, 30); ctx.lineTo(36, 36); ctx.lineTo(-36, 36); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else if (kind === 'memo') {
      ctx.fillStyle = grad(0, -46, 0, 46, '#2a2b2e', '#050506'); rr(ctx, -46, -46, 92, 92, 21); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 1.5; rr(ctx, -45.2, -45.2, 90.4, 90.4, 20.5); ctx.stroke();
      if (TREE) { const s = 66 / 562.25; ctx.translate(-385 * s / 2, -33); ctx.scale(s, s); ctx.fillStyle = '#f5f5f7'; ctx.fill(TREE, 'evenodd'); }
    } else if (kind === 'zip') {
      sheet('#ffffff', '#dfe2e7');
      ctx.fillStyle = '#9aa1ab';
      for (let y = -44; y < 6; y += 8) { ctx.fillRect(-6, y, 5, 4); ctx.fillRect(1, y + 4, 5, 4); }
      ctx.fillStyle = '#E8A23A'; rr(ctx, -8, 8, 16, 20, 4); ctx.fill();
      ctx.fillStyle = '#fff'; rr(ctx, -4, 14, 8, 8, 2.5); ctx.fill();
    } else {
      sheet('#FFEE9A', '#F7D45E');
      ctx.fillStyle = 'rgba(120,85,10,.42)';
      for (let i = 0; i < 5; i++) rr(ctx, -24, -12 + i * 12, i === 4 ? 26 : 48, 3.4, 1.7), ctx.fill();
    }
    ctx.restore();
  }

  function drawIcon(ic, t) {
    const size = 60 * S * (1 + ic.lift * 0.1) * (0.8 + 0.2 * ease(ic.vis));
    const u = size / 100;
    const bob = ic.lift * Math.sin(t * 6) * 0.6 * S;
    const a = ease(ic.vis);
    if (a <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = a;
    if (!ic.island || ic.lift > 0.01) {          // тень над водой, пока значок «в руке»
      ctx.fillStyle = `rgba(3,28,44,${0.28 * Math.max(ic.lift, ic.island ? 0 : 1)})`;
      ctx.beginPath(); ctx.ellipse(ic.x + 6 * S, ic.y + 34 * S * (1 + ic.lift * 0.3), size * 0.46, size * 0.17, 0, 0, TAU); ctx.fill();
    }
    ctx.translate(ic.x, ic.y - ic.lift * 6 * S + bob);
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    ctx.beginPath(); ctx.ellipse(0, size * 0.46, size * 0.4, size * 0.09, 0, 0, TAU); ctx.fill();
    ctx.scale(u, u);
    drawIconShape(ic.kind);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = a;
    const fs = Math.max(10, Math.round(12 * S * 1.05));
    ctx.font = `600 ${fs}px -apple-system, BlinkMacSystemFont, "SF Pro Text", Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    const ty = ic.y - ic.lift * 6 * S + bob + size * 0.58;
    ctx.fillStyle = 'rgba(0,15,30,.55)'; ctx.fillText(ic.label, ic.x + 0.5, ty + 1.2);
    ctx.fillStyle = 'rgba(0,15,30,.35)'; ctx.fillText(ic.label, ic.x, ty + 2.2);
    ctx.fillStyle = '#fff'; ctx.fillText(ic.label, ic.x, ty);
    ctx.restore();
  }

  /* ───────── рисование: вода ───────── */
  function drawOcean(P, t) {
    ctx.fillStyle = grad(0, 0, 0, H, P.top, P.bot);
    ctx.fillRect(0, 0, W, H);
    const day = 1 - dayT;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // мягкие солнечные переливы
    for (let i = 0; i < 9; i++) {
      const ph = i * 1.9;
      const x = (0.5 + 0.46 * Math.sin(t * 0.07 + ph)) * W, y = (0.5 + 0.44 * Math.cos(t * 0.05 + ph * 1.3)) * H;
      const r = (150 + 90 * ((i * 37) % 5) / 5) * S;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const al = (0.05 * day + 0.022 * (1 - day)) * (0.6 + 0.4 * Math.sin(t * 0.4 + ph));
      g.addColorStop(0, `rgba(150,235,230,${al})`); g.addColorStop(1, 'rgba(150,235,230,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // тонкие линии света, плывущие по воде
    ctx.lineWidth = 11 * S; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const baseY = (i + 0.5) / 6 * H, off = t * (10 + i * 2) * S;
      ctx.strokeStyle = `rgba(170,240,235,${(0.028 * day + 0.012) * (0.6 + 0.4 * Math.sin(t * 0.5 + i))})`;
      ctx.beginPath();
      for (let x = -20; x <= W + 20; x += 24) {
        const y = baseY + Math.sin((x + off) * 0.012 + i * 1.7) * 14 * S + Math.sin((x - off * 0.6) * 0.03 + i) * 4 * S;
        x === -20 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // блики
    for (const s of sparkles) {
      const a = Math.pow(Math.max(0, Math.sin(t * s.f + s.p)), 6) * (0.65 * day + 0.2);
      if (a < 0.02) continue;
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r * S, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function drawUnderwater(P) {
    const fade = `rgba(2,36,56,${0.17 + dayT * 0.07})`;
    ctx.fillStyle = fade;
    for (const t of turtles) {
      ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(t.ang); ctx.scale(S, S);
      const fl = Math.sin(t.ph) * 0.35;
      ctx.beginPath(); ctx.ellipse(0, 0, 13, 9.5, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(13, 0, 4.2, 3.4, 0, 0, TAU); ctx.fill();
      for (const s of [-1, 1]) {
        ctx.save(); ctx.translate(7, s * 7); ctx.rotate(s * (0.9 + fl)); ctx.beginPath(); ctx.ellipse(0, 0, 8, 2.8, 0, 0, TAU); ctx.fill(); ctx.restore();
        ctx.save(); ctx.translate(-8, s * 6); ctx.rotate(-s * (0.7 - fl * 0.5)); ctx.beginPath(); ctx.ellipse(0, 0, 5, 2.2, 0, 0, TAU); ctx.fill(); ctx.restore();
      }
      ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(-19, 1); ctx.lineTo(-12, 2); ctx.fill();
      ctx.restore();
    }
    for (const f of fish) {
      ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.ang); ctx.scale(S, S);
      ctx.beginPath(); ctx.ellipse(0, 0, 6.5, 2.4, 0, 0, TAU); ctx.fill();
      const w = Math.sin(f.ph) * 2.2;
      ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(-10.5, -3 + w); ctx.lineTo(-10.5, 3 + w); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  function drawRipples(dt) {
    ctx.save();
    ctx.lineWidth = 1.4 * S;
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.t += dt;
      if (r.t >= r.life) { ripples.splice(i, 1); continue; }
      if (r.t < 0) continue;
      const k = r.t / r.life, e = 1 - Math.pow(1 - k, 2.2);
      const a = (1 - k) * r.a;
      for (let n = 0; n < 3; n++) {
        const rad = r.maxR * e * (1 - n * 0.2);
        if (rad < 1) continue;
        ctx.strokeStyle = `rgba(235,252,255,${a * (1 - n * 0.28)})`;
        ctx.beginPath(); ctx.arc(r.x, r.y, rad, 0, TAU); ctx.stroke();
      }
    }
    ctx.restore();
  }

  /* ───────── рисование: острова ───────── */
  function drawIslands(P, t) {
    if (!paths) return;
    ctx.save();
    // тень в воде
    ctx.translate(5 * S, 8 * S);
    ctx.fillStyle = mix(0x06283D, 0x03141F, dayT, 0.18); ctx.fill(paths.sh2);
    ctx.translate(-5 * S, -8 * S);
    ctx.restore();
    ctx.fillStyle = P.sh1; ctx.fill(paths.sh1);
    ctx.fillStyle = P.sh2; ctx.fill(paths.sh2);
    // тонкая светлая кромка мелководья
    ctx.strokeStyle = 'rgba(210,250,250,.10)'; ctx.lineWidth = 1.2; ctx.stroke(paths.sh2);
    // «дышащая» пенная кромка
    const br = 0.5 + 0.5 * Math.sin(t * 1.3);
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = P.foam; ctx.globalAlpha = 0.16 + 0.12 * br; ctx.lineWidth = (13 + 5 * br) * S; ctx.stroke(paths.land);
    ctx.globalAlpha = 0.28 + 0.2 * br; ctx.lineWidth = (7 + 3 * br) * S; ctx.stroke(paths.land);
    ctx.globalAlpha = 0.55 + 0.25 * br; ctx.lineWidth = 3.2 * S; ctx.stroke(paths.land);
    ctx.restore();
    // песок
    ctx.fillStyle = P.sand; ctx.fill(paths.land);
    ctx.save(); ctx.clip(paths.land); ctx.strokeStyle = P.sandHi; ctx.globalAlpha = 0.5; ctx.lineWidth = 5 * S; ctx.stroke(paths.land); ctx.restore();
    // плавный переход песок → трава без жёсткой обводки
    ctx.save(); ctx.lineJoin = 'round';
    ctx.strokeStyle = P.feather; ctx.globalAlpha = 0.55; ctx.lineWidth = 11 * S; ctx.stroke(paths.grass);
    ctx.globalAlpha = 0.5; ctx.strokeStyle = mix(0xA9B36F, 0x7B8C5C, dayT); ctx.lineWidth = 6 * S; ctx.stroke(paths.grass);
    ctx.restore();
    ctx.fillStyle = P.grass; ctx.fill(paths.grass);
    ctx.fillStyle = P.core; ctx.globalAlpha = 0.55; ctx.fill(paths.core); ctx.globalAlpha = 1;
    // брызги пены по берегу
    ctx.fillStyle = P.foam;
    for (const d of foamDots) {
      ctx.globalAlpha = 0.25 + 0.45 * Math.max(0, Math.sin(t * 1.7 + d[2] * 0.9));
      ctx.fillRect(d[0] - 0.8, d[1] - 0.8, 1.7, 1.7);
    }
    ctx.globalAlpha = 1;
  }

  function palm(x, y, s, rot, a, night) {
    const L = 21 * S * s;
    const leaf = (ang, len, w, c1, c2) => {
      ctx.save(); ctx.rotate(ang);
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.bezierCurveTo(len * 0.25, -w, len * 0.7, -w * 0.9, len, 2 * S * s);
      ctx.bezierCurveTo(len * 0.7, w * 0.1, len * 0.3, w * 0.5, 0, 0);
      ctx.fillStyle = grad(0, 0, len, 0, c1, c2); ctx.fill();
      ctx.restore();
    };
    ctx.save(); ctx.globalAlpha = a;
    ctx.translate(x + 2.5 * S * s, y + 3.5 * S * s);
    ctx.fillStyle = 'rgba(6,40,30,.30)';
    for (let k = 0; k < 7; k++) { ctx.save(); ctx.rotate(rot + k * TAU / 7); ctx.beginPath(); ctx.ellipse(L * 0.5, 0, L * 0.5, 3.2 * S * s, 0, 0, TAU); ctx.fill(); ctx.restore(); }
    ctx.restore();
    ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y);
    const c1 = mix(0x2A6B3C, 0x1B4A33, night), c2 = mix(0x4FA064, 0x2E7348, night);
    for (let k = 0; k < 7; k++) {
      const ang = rot + k * TAU / 7 + Math.sin(k * 2.7) * 0.12;
      leaf(ang, L * (0.9 + 0.12 * Math.sin(k * 1.9)), 5.2 * S * s, c1, c2);
    }
    ctx.fillStyle = mix(0x5DB06C, 0x3C7E55, night); ctx.beginPath(); ctx.arc(0, 0, 2.6 * S * s, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawDecor(P, t) {
    const night = dayT;
    const lamps = [];
    for (const isl of islands) {
      const A = amp(isl);
      if (A < 0.5) continue;
      for (const d of isl.decor) {
        const rad = edgeR(isl, d.th, d.u);
        const x = isl.x + Math.cos(d.th) * rad, y = isl.y + Math.sin(d.th) * rad;
        const f = fieldAt(x, y);
        const a = smooth(0.52, 0.72, f) * smooth(0.55, 0.95, A);
        if (a < 0.02) continue;
        if (d.t === 'palm') palm(x, y, d.s * (0.6 + 0.4 * a), d.rot + Math.sin(t * 0.8 + d.ph) * 0.05, a, night);
        else if (d.t === 'lamp') lamps.push([x, y, a, d.ph]);
        else if (d.t === 'rock') {
          ctx.save(); ctx.translate(x, y); ctx.rotate(d.rot); ctx.globalAlpha = a;
          ctx.fillStyle = 'rgba(6,40,30,.3)'; ctx.beginPath(); ctx.ellipse(2 * S, 2.5 * S, 7 * S * d.s, 5 * S * d.s, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = mix(0x8F8C86, 0x66645F, night); ctx.beginPath(); ctx.ellipse(0, 0, 6.5 * S * d.s, 4.8 * S * d.s, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.ellipse(-1.5 * S, -1.5 * S, 3 * S * d.s, 1.8 * S * d.s, 0, 0, TAU); ctx.fill();
          ctx.restore();
        } else if (d.t === 'bush') {
          ctx.save(); ctx.translate(x, y); ctx.globalAlpha = a;
          ctx.fillStyle = 'rgba(6,40,30,.28)'; ctx.beginPath(); ctx.arc(1.5 * S, 2 * S, 6.5 * S * d.s, 0, TAU); ctx.fill();
          ctx.fillStyle = mix(0x4FA064, 0x2E7348, night); ctx.beginPath(); ctx.arc(0, 0, 6 * S * d.s, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,.7)';
          for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(Math.cos(k * 1.7) * 3 * S * d.s, Math.sin(k * 1.7) * 3 * S * d.s, 0.9 * S, 0, TAU); ctx.fill(); }
          ctx.restore();
        }
      }
    }
    // золотистые фонарики — ярче вечером
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const [x, y, a, ph] of lamps) {
      const fl = 0.85 + 0.15 * Math.sin(t * 3 + ph * 3);
      const r = (5 + 9 * night) * S * fl;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,196,96,${(0.5 + 0.3 * night) * a})`); g.addColorStop(1, 'rgba(255,170,60,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.restore();
    for (const [x, y, a, ph] of lamps) {
      ctx.globalAlpha = a; ctx.fillStyle = mix(0xFFD27A, 0xFFE2A0, night); ctx.beginPath(); ctx.arc(x, y, 1.9 * S, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* ───────── каяки, чайки, буйки ───────── */
  function drawKayaks(P, t) {
    for (const k of kayaks) {
      const L = 50 * S, Wd = 11.5 * S;
      const cx = Math.cos(k.ang), cy = Math.sin(k.ang);
      // V-образный след
      for (const s of [-1, 1]) {
        const a = k.ang + Math.PI + s * 0.30, len = 140 * S;
        const sx = k.x - cx * L * 0.5, sy = k.y - cy * L * 0.5;
        const ex = sx + Math.cos(a) * len, ey = sy + Math.sin(a) * len;
        const g = ctx.createLinearGradient(sx, sy, ex, ey);
        g.addColorStop(0, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = g; ctx.lineWidth = 1.6 * S; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
      }
      ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.ang);
      ctx.fillStyle = 'rgba(2,34,52,.22)'; ctx.beginPath(); ctx.ellipse(3 * S, 4 * S, L * 0.52, Wd * 0.55, 0, 0, TAU); ctx.fill();
      const hull = mix(k.col, 0x000000, 0, 1);
      ctx.beginPath(); ctx.moveTo(L / 2, 0); ctx.quadraticCurveTo(L * 0.1, -Wd * 0.62, -L / 2, -Wd * 0.18); ctx.lineTo(-L / 2, Wd * 0.18); ctx.quadraticCurveTo(L * 0.1, Wd * 0.62, L / 2, 0); ctx.closePath();
      ctx.fillStyle = hull; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.ellipse(-1 * S, 0, L * 0.3, Wd * 0.16, 0, 0, TAU); ctx.fill();
      // гребец и вёсла
      const sw = Math.sin(k.ph);
      ctx.strokeStyle = '#EADFC8'; ctx.lineWidth = 1.2 * S; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(1 * S + sw * 2 * S, -Wd * 1.05); ctx.lineTo(-1 * S - sw * 2 * S, Wd * 1.05); ctx.stroke();
      ctx.fillStyle = '#EADFC8';
      ctx.beginPath(); ctx.ellipse(1 * S + sw * 2 * S, -Wd * 1.05, 2.6 * S, 1.2 * S, 0.3, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-1 * S - sw * 2 * S, Wd * 1.05, 2.6 * S, 1.2 * S, 0.3, 0, TAU); ctx.fill();
      ctx.fillStyle = '#F1F0EA'; ctx.beginPath(); ctx.ellipse(-1 * S, 0, 2.6 * S, 4.2 * S, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1D2F38'; ctx.beginPath(); ctx.arc(1 * S, 0, 2.3 * S, 0, TAU); ctx.fill();
      ctx.fillStyle = '#F2D3B0'; ctx.beginPath(); ctx.arc(1.6 * S, 0, 1.2 * S, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }

  function gullShape(x, y, ang, sc, flap, shadow) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(sc, sc);
    const fl = 0.8 + 0.2 * flap;
    ctx.fillStyle = shadow ? 'rgba(2,34,52,.17)' : '#F7F8F4';
    for (const s of [-1, 1]) {
      const Lw = 17 * fl;
      ctx.beginPath(); ctx.moveTo(3, 0);
      ctx.quadraticCurveTo(2, s * Lw * 0.55, -5, s * Lw);
      ctx.quadraticCurveTo(-4.5, s * Lw * 0.42, -4, s * 1);
      ctx.closePath(); ctx.fill();
      if (!shadow) { ctx.fillStyle = 'rgba(95,105,115,.55)'; ctx.beginPath(); ctx.moveTo(-3, s * Lw * 0.82); ctx.lineTo(-5, s * Lw); ctx.lineTo(-4.4, s * Lw * 0.55); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#F7F8F4'; }
    }
    ctx.beginPath(); ctx.ellipse(0, 0, 6.5, 2.3, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(-11, -2.2); ctx.lineTo(-11, 2.2); ctx.closePath(); ctx.fill();
    if (!shadow) { ctx.fillStyle = '#F0B060'; ctx.beginPath(); ctx.moveTo(6.4, -0.8); ctx.lineTo(9.2, 0); ctx.lineTo(6.4, 0.8); ctx.fill(); }
    ctx.restore();
  }
  function drawGulls() {
    for (const g of gulls) gullShape(g.x + 14 * S, g.y + 40 * S, g.ang, S * 1.15, Math.sin(g.ph), true);
    for (const g of gulls) gullShape(g.x, g.y, g.ang, S * 0.95, Math.sin(g.ph), false);
  }

  function drawBuoys(t) {
    for (const g of groups) {
      const a = ease(g.vis); if (a <= 0.01) continue;
      const bob = Math.sin(t * 1.7 + g.ph) * 1.8 * S, r = 15 * S * (0.7 + 0.3 * a);
      const pulse = (t * 0.7 + g.ph) % 1;
      ctx.save(); ctx.globalAlpha = a;
      ctx.strokeStyle = `rgba(235,252,255,${0.4 * (1 - pulse)})`; ctx.lineWidth = 1.3 * S;
      ctx.beginPath(); ctx.arc(g.x, g.y + 3 * S, r * (1.1 + pulse * 1.6), 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(2,34,52,.26)'; ctx.beginPath(); ctx.ellipse(g.x + 3 * S, g.y + 7 * S, r * 0.95, r * 0.5, 0, 0, TAU); ctx.fill();
      ctx.translate(g.x, g.y + bob);
      ctx.fillStyle = '#E9E4D6'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
      ctx.fillStyle = '#D6533F'; ctx.beginPath(); ctx.arc(0, 0, r * 0.76, 0, TAU); ctx.fill();
      ctx.fillStyle = '#E9E4D6'; ctx.beginPath(); ctx.arc(0, 0, r * 0.5, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.38)'; ctx.beginPath(); ctx.ellipse(-r * 0.32, -r * 0.4, r * 0.28, r * 0.16, -0.6, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1b2a33'; ctx.font = `700 ${Math.round(r * 0.78)}px -apple-system, BlinkMacSystemFont, "SF Pro Text", Inter, system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(g.icons.length), 0, 0.5);
      ctx.restore();
    }
  }

  /* ───────── кадр ───────── */
  function update(dt) {
    clock += dt;
    if (!reduced) { time += dt; updateCritters(dt); }
    const dk = 1 - Math.exp(-dt * 2.6);
    dayT += (dayTarget - dayT) * dk; if (Math.abs(dayTarget - dayT) < 0.002) dayT = dayTarget;
    for (let i = islands.length - 1; i >= 0; i--) {
      const isl = islands[i];
      const prev = isl.p;
      if (isl.target > isl.p) isl.p = Math.min(1, isl.p + dt / 1.35);
      else if (isl.target < isl.p) isl.p = Math.max(0, isl.p - dt / 0.85);
      if (isl.p !== prev) dirty = true;
      if (isl.p <= 0 && isl.target === 0) { islands.splice(i, 1); dirty = true; }
    }
    for (const ic of icons) {
      ic.vis += (ic.visT - ic.vis) * (1 - Math.exp(-dt * 7)); if (Math.abs(ic.visT - ic.vis) < 0.004) ic.vis = ic.visT;
      ic.lift += ((ic.dragging ? 1 : 0) - ic.lift) * (1 - Math.exp(-dt * 12));
      if (ic.pending && clock >= ic.pending.at) {
        ic.x = ic.pending.x; ic.y = ic.pending.y; ic.pending = null; ic.visT = 1;
        ic.island = addIsland(ic.x, ic.y, ic);
        addRipple(ic.x, ic.y, 100, 1.5, 0.45, 0.35);
      }
    }
    for (const g of groups) g.vis += ((clock - g.t0 > 0.55 ? 1 : 0) - g.vis) * (1 - Math.exp(-dt * 6));
  }
  const active = () => dirty || drag || ripples.length || dayT !== dayTarget || islands.some((i) => i.p !== i.target) || icons.some((i) => i.pending || i.vis !== i.visT || i.lift > 0.01) || groups.some((g) => g.vis < 0.99);

  function draw(dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const P = palette(dayT);
    if (dirty || !paths) rebuild();
    drawOcean(P, time);
    drawUnderwater(P);
    drawRipples(dt);
    drawIslands(P, time);
    drawKayaks(P, time);
    drawDecor(P, time);
    const sorted = icons.slice().sort((a, b) => a.z - b.z);
    for (const ic of sorted) drawIcon(ic, time);
    drawBuoys(time);
    drawGulls();
    // лёгкая виньетка
    const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, 'rgba(0,20,35,0)'); vg.addColorStop(1, `rgba(0,20,35,${0.22 + dayT * 0.16})`);
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  }

  /* ───────── цикл + пауза вне экрана ───────── */
  let raf = 0, running = false, last = 0, inView = false;
  function frame(ts) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (ts - last) / 1000) || 0.016);
    last = ts;
    if (reduced && !active() && !needDraw) return;
    update(dt);
    draw(dt);
    needDraw = false;
  }
  function start() { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
  function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
  function sync() { (inView && !document.hidden) ? start() : stop(); }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => { inView = es[es.length - 1].isIntersecting; sync(); }, { rootMargin: '80px 0px', threshold: 0 }).observe(root);
  } else inView = true;
  document.addEventListener('visibilitychange', sync);

  /* ───────── взаимодействие ───────── */
  const pos = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const live = (ic) => !ic.sunk && !ic.pending && ic.vis > 0.5;
  function hitIcon(p) {
    const half = 34 * S;
    const list = icons.filter(live).sort((a, b) => b.z - a.z);
    for (const ic of list) if (Math.abs(p.x - ic.x) < half && p.y > ic.y - half && p.y < ic.y + half + 22 * S) return ic;
    return null;
  }
  function hitBuoy(p) {
    for (const g of groups) if (g.vis > 0.6 && Math.hypot(p.x - g.x, p.y - g.y) < 22 * S) return g;
    return null;
  }
  function ghost(isl) { if (!isl) return; isl.owner = null; isl.target = 0; }
  function setCursor(p) {
    canvas.style.cursor = drag && drag.moved ? 'grabbing' : (hitBuoy(p) ? 'pointer' : hitIcon(p) ? 'grab' : 'default');
  }

  function onDown(e) {
    if (e.button > 0) return;
    const p = pos(e); ptr.x = p.x; ptr.y = p.y; ptr.in = true;
    const b = hitBuoy(p);
    if (b) { raise(b); return; }
    const ic = hitIcon(p);
    if (ic) {
      ic.z = ++order;
      drag = { ic, dx: ic.x - p.x, dy: ic.y - p.y, sx: p.x, sy: p.y, moved: false, id: e.pointerId, t: performance.now() };
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      needDraw = true;
      return;
    }
    if (fieldAt(p.x, p.y) < LV.land) { addRipple(p.x, p.y, 92, 1.6, 0.55); addRipple(p.x, p.y, 60, 1.2, 0.4, 0.18); }
  }
  function onMove(e) {
    const p = pos(e); ptr.x = p.x; ptr.y = p.y; ptr.in = true;
    const nowT = performance.now();
    if (drag && e.pointerId === drag.id) {
      const ic = drag.ic;
      if (!drag.moved && Math.hypot(p.x - drag.sx, p.y - drag.sy) > 6) {
        drag.moved = true; ic.dragging = true;
        if (ic.island) { addRipple(ic.island.x, ic.island.y, 120, 1.7, 0.6); addRipple(ic.island.x, ic.island.y, 80, 1.3, 0.4, 0.2); ghost(ic.island); ic.island = null; }
      }
      if (drag.moved) {
        ic.x = clamp(p.x + drag.dx, 24 * S, W - 24 * S);
        ic.y = clamp(p.y + drag.dy, menuH + 30 * S, H - dockZone + 20 * S);
        if (Math.hypot(ic.x - ptr.lx, ic.y - ptr.ly) > 30 * S && nowT - ptr.lt > 110) { addRipple(ic.x, ic.y + 20 * S, 40, 0.9, 0.22); ptr.lx = ic.x; ptr.ly = ic.y; ptr.lt = nowT; }
      }
      needDraw = true;
    } else if (Math.hypot(p.x - ptr.lx, p.y - ptr.ly) > 36 * S && nowT - ptr.lt > 120 && fieldAt(p.x, p.y) < LV.sh2) {
      addRipple(p.x, p.y, 36, 1.0, 0.2); ptr.lx = p.x; ptr.ly = p.y; ptr.lt = nowT;
    }
    setCursor(p);
  }
  let lastTap = null;
  function onUp(e) {
    if (!drag || e.pointerId !== drag.id) { if (e.pointerType === 'touch') ptr.in = false; return; }
    const ic = drag.ic, moved = drag.moved;
    try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
    drag = null;
    if (moved) {
      ic.dragging = false;
      ic.island = addIsland(ic.x, ic.y, ic);
      addRipple(ic.x, ic.y, 110, 1.6, 0.5, 0.45);
    } else if (e.pointerType === 'touch') {                 // двойное касание = dblclick на сенсорных экранах
      const p = pos(e), n = performance.now();
      if (lastTap && n - lastTap.t < 380 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 26) { lastTap = null; trySink(p); }
      else lastTap = { t: n, x: p.x, y: p.y };
    }
    if (e.pointerType === 'touch') ptr.in = false;
    setCursor(pos(e));
  }
  function onUpWater(e) {                                    // тап по воде/острову (touch): для двойного касания
    if (e.pointerType !== 'touch' || drag) return;
    const p = pos(e), n = performance.now();
    if (lastTap && n - lastTap.t < 380 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 26) { lastTap = null; trySink(p); }
    else lastTap = { t: n, x: p.x, y: p.y };
    ptr.in = false;
  }
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', (e) => { if (drag) onUp(e); else onUpWater(e); });
  canvas.addEventListener('pointercancel', (e) => { if (drag) { const ic = drag.ic; ic.dragging = false; if (drag.moved) ic.island = addIsland(ic.x, ic.y, ic); drag = null; } ptr.in = false; });
  canvas.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch' && !drag) ptr.in = false; });
  canvas.addEventListener('dblclick', (e) => { trySink(pos(e)); });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  // на сенсорных экранах отключаем прокрутку страницы только когда палец лёг на значок
  canvas.addEventListener('touchstart', (e) => {
    if (!e.touches.length) return;
    const r = canvas.getBoundingClientRect(), t = e.touches[0];
    const p = { x: t.clientX - r.left, y: t.clientY - r.top };
    if (hitIcon(p) || hitBuoy(p)) e.preventDefault();
  }, { passive: false });

  /* ───────── погружение / всплытие ───────── */
  function connected(a, b) {
    if (!a.island || !b.island) return false;
    for (let i = 1; i < 12; i++) {
      const t = i / 12;
      if (fieldAt(lerp(a.island.x, b.island.x, t), lerp(a.island.y, b.island.y, t)) < LV.land) return false;
    }
    return true;
  }
  function clusterOf(start, pool) {
    const out = [start], q = [start];
    while (q.length) {
      const c = q.pop();
      for (const o of pool) if (!out.includes(o) && connected(c, o)) { out.push(o); q.push(o); }
    }
    return out;
  }
  function sinkIcons(list) {
    const g = { x: 0, y: 0, icons: list, vis: 0, t0: clock, ph: Math.random() * TAU };
    list.forEach((ic) => { g.x += ic.island.x; g.y += ic.island.y; });
    g.x /= list.length; g.y /= list.length;
    list.forEach((ic) => { ghost(ic.island); ic.island = null; ic.sunk = true; ic.visT = 0; });
    groups.push(g);
    addRipple(g.x, g.y, 140, 1.8, 0.6); addRipple(g.x, g.y, 90, 1.4, 0.45, 0.25);
    needDraw = true;
  }
  function trySink(p) {
    if (hitIcon(p) || hitBuoy(p)) return;
    const f = fieldAt(p.x, p.y);
    if (f < 0.16 || f > 0.80) return;                        // только край острова
    let best = null, bk = 0;
    for (const ic of icons) {
      if (!live(ic) || !ic.island || amp(ic.island) < 0.6) continue;
      const k = kern(ic.island, p.x, p.y);
      if (k > bk) { bk = k; best = ic; }
    }
    if (!best) return;
    sinkIcons(clusterOf(best, icons.filter((ic) => live(ic) && ic.island && amp(ic.island) > 0.6)));
  }
  function sinkAll() {
    const pool = icons.filter((ic) => live(ic) && ic.island && !ic.dragging);
    const done = new Set();
    pool.forEach((ic) => {
      if (done.has(ic)) return;
      const cl = clusterOf(ic, pool); cl.forEach((c) => done.add(c)); sinkIcons(cl);
    });
  }
  function raise(g) {
    const i = groups.indexOf(g); if (i < 0) return;
    groups.splice(i, 1);
    g.icons.forEach((ic) => { ic.sunk = false; ic.visT = 1; ic.island = addIsland(ic.x, ic.y, ic); });
    addRipple(g.x, g.y, 130, 1.6, 0.55); addRipple(g.x, g.y, 80, 1.2, 0.4, 0.2);
    needDraw = true;
  }
  function resetAll() {
    groups.length = 0;
    drag = null;
    icons.forEach((ic, i) => {
      ic.sunk = false; ic.dragging = false;
      if (ic.island) { addRipple(ic.island.x, ic.island.y, 100, 1.3, 0.4); ghost(ic.island); ic.island = null; }
      islands.forEach((is) => { if (is.owner === ic) ghost(is); });
      const h = homePos(ICONS[i]);
      ic.visT = 0; ic.pending = { x: h[0], y: h[1], at: clock + 0.5 + i * 0.07 };
    });
    needDraw = true;
  }

  /* ───────── меню-бар и язык ───────── */
  const $$ = (s) => Array.from(root.querySelectorAll(s));
  function setMode(night) {
    dayTarget = night ? 1 : 0;
    $$('[data-terra-mode]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.terraMode === 'night') === night)));
    root.classList.toggle('is-night', night);
    needDraw = true;
  }
  $$('[data-terra-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.terraMode === 'night')));
  $$('[data-terra-act="reset"]').forEach((b) => b.addEventListener('click', resetAll));
  $$('[data-terra-act="sink"]').forEach((b) => b.addEventListener('click', sinkAll));
  $$('.tdock button').forEach((b) => b.addEventListener('click', () => {
    b.classList.remove('bounce'); void b.offsetWidth; b.classList.add('bounce');
  }));

  const hint = document.getElementById('terra-hint');
  const applyHint = () => {
    if (!hint) return;
    const l = document.documentElement.lang === 'en' ? 'en' : 'ru';
    if (hint.dataset[l]) hint.textContent = hint.dataset[l];
  };
  applyHint();
  if (hint && window.MutationObserver) new MutationObserver(applyHint).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  /* ───────── инициализация ───────── */
  for (let i = 0; i < 46; i++) sparkles.push({ x: Math.random(), y: Math.random(), r: rand(0.8, 1.9), f: rand(0.5, 1.6), p: rand(0, TAU) });
  measure();
  ICONS.forEach((d, i) => {
    const h = homePos(d);
    const ic = { kind: d.kind, label: d.label, x: h[0], y: h[1], vis: 1, visT: 1, lift: 0, sunk: false, dragging: false, island: null, pending: null, z: ++order };
    ic.island = addIsland(h[0], h[1], ic);
    ic.island.p = 1;
    icons.push(ic);
  });
  seedCritters();
  if ('ResizeObserver' in window) new ResizeObserver(() => { const r = canvas.getBoundingClientRect(); if (Math.round(r.width) !== W || Math.round(r.height) !== H) measure(); }).observe(canvas);
  else window.addEventListener('resize', measure);
  root._terra = { icons, islands, groups, ripples, get running() { return running; } };
  if (!('IntersectionObserver' in window)) start();
})();
