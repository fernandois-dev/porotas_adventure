'use strict';
// Efectos visuales: luces del atardecer, golpes, celebraciones y hechizos. Solo dibuja; no cambia las reglas del juego.
// Usa las variables de game.js (ctx, T, S, time, camX…), por eso se carga antes y se llama desde ahí.

const CALM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const RAINBOW = ['#e63946', '#ff8c42', '#ffd23f', '#5cb85c', '#4aa8ff', '#c45ad6'];
const MAX_BITS = 220;
let fx;
function fxReset() {
  fx = { freeze: 0, bits: [], rings: [], corpses: [], clouds: [], words: [], trail: [], fly: [], digs: [], loot: [], hudPop: 0, wilt: null, flowerOpen: null, cage: null, arms: [null, null], floor: [], slow: 0, lite: fx ? fx.lite : false };
}
fxReset();

const TAU = Math.PI * 2;
const pickOf = a => a[(Math.random() * a.length) | 0];
const aging = (list, dt, life) => { for (const q of list) q.t += dt; return list.filter(q => q.t < (q.d || life)); };

function fxBit(x, y, o) {
  if (fx.bits.length >= MAX_BITS) return;
  fx.bits.push(Object.assign({ x, y, vx: 0, vy: 0, g: 0, t: 0, d: 0.6, c: '#fff', r: 0.06, k: 'dot', a: Math.random() * TAU, w: (Math.random() - 0.5) * 14 }, o));
}
function fxSpray(x, y, cols, n, speed, o = {}) {
  if (fx.lite || CALM) n = Math.ceil(n / 2);
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + Math.random() * 0.5, v = speed * (0.45 + Math.random() * 0.8);
    fxBit(x, y, Object.assign({}, o, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, c: pickOf(cols), d: (o.d || 0.6) * (0.6 + Math.random() * 0.6), r: (o.r || 0.07) * (0.6 + Math.random() * 0.8) }));
  }
}
function fxRing(x, y, r, d, c) { fx.rings.push({ x, y, r, d, c, t: 0 }); }

// ---------- qué pasa con cada evento ----------
function fxHit(e) {
  fx.freeze = 0.09; shake = 0.2;
  fxRing(e.x, e.y, 1.3, 0.32, '255,244,190');
  fxSpray(e.x, e.y, ['#fff', '#ffe27a', '#ffb84d'], 12, 6, { k: 'star', r: 0.13, d: 0.55 });
}
// ---------- ataques ----------
function fxSplat(e) { // la pintura revienta; si no le dio a nadie, queda un rato en el suelo
  const c = RAINBOW[e.c];
  fxSpray(e.x, e.y, [c, c, '#fff'], e.e ? 14 : 8, e.e ? 4.5 : 3, { r: 0.1, d: 0.45 });
  if (e.e) fxRing(e.x, e.y, 0.9, 0.25, '255,255,255');
  else { fx.floor.push({ x: e.x, y: e.y, c, t: 0 }); if (fx.floor.length > 14) fx.floor.shift(); }
}
const FLOOR_T = 3;
function fxFloor(dt) {
  fx.floor = aging(fx.floor, dt, FLOOR_T);
  for (const q of fx.floor) {
    const z = Math.min(1, q.t / 0.1) * T; ctx.globalAlpha = Math.min(0.8, (FLOOR_T - q.t) * 0.8); ctx.fillStyle = q.c;
    for (const [a, b, r] of [[0, 0, 0.2], [-0.2, 0.06, 0.09], [0.2, -0.05, 0.1], [0.06, 0.16, 0.08]]) { ctx.beginPath(); ctx.ellipse(q.x * T + a * z, q.y * T + b * z, r * z, r * z * 0.7, 0, 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  fx.arms = fx.arms.map(a => a && (a.t += dt) < ARM_T ? a : null);
}
const ARM_T = 0.22;
function fxArm(i, cx, by, p, a) { // el lápiz apunta; la cuchara barre un arco grande
  const k = a.t / ARM_T, base = i ? Math.atan2(a.dy, a.dx) : Math.atan2(p.fy, p.fx), hy = by - T * 0.05;
  const ang = i ? base + (k * 2 - 1) * 1.25 : base, R = T * (i ? 0.55 : 0.3 + 0.12 * Math.sin(k * Math.PI));
  if (i) {
    ctx.strokeStyle = 'rgba(255,240,190,' + 0.75 * (1 - k) + ')'; ctx.lineWidth = T * 0.3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, hy, T * 0.86, base - 1.25, ang); ctx.stroke();
  }
  const hx = cx + Math.cos(ang) * R * 0.6, y = hy + Math.sin(ang) * R * 0.6;
  ctx.strokeStyle = PCOL[i].skin; ctx.lineWidth = T * 0.08; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, hy); ctx.lineTo(hx, y); ctx.stroke();
  drawWand(i, cx + Math.cos(ang) * R * 1.25, hy + Math.sin(ang) * R * 1.25, T * (i ? 0.42 : 0.28), ang + Math.PI / 2);
}
function fxToc(e) {
  fx.words.push({ x: e.x, y: e.y - 0.6, m: '¡TOC!', t: 0, z: 0.8 });
  fxRing(e.x, e.y, 1.1, 0.25, '200,240,255');
  fxSpray(e.x, e.y, ['#fff', '#bfe9ff'], 8, 5, { k: 'star', r: 0.1, d: 0.35 });
}
function fxCrack(e) {
  shake = 0.35;
  fxRing(e.x, e.y, 2.4, 0.5, '255,226,120');
  fxSpray(e.x, e.y, ['#35a39a', '#1d6b66', '#ffd98a'], 24, 7, { k: 'conf', r: 0.13, d: 1, g: 8 });
}
function fxCombo(e) {
  fx.words.push({ x: e.x, y: e.y - 1.6, m: '¡JUNTAS!', t: 0, d: 1.3 });
  fxSpray(e.x, e.y, RAINBOW, 18, 6, { k: 'star', r: 0.12, d: 0.8 });
}
function fxPoof(e) { fxSpray(e.x, e.y, ['#fff', '#ffd9d2', '#e2483d'], 12, 3.5, { r: 0.11, d: 0.5 }); }
function fxDefeat(e) {
  if (!e.b) fx.corpses.push({ x: e.x, y: e.y, dx: e.dx === undefined ? 1 : e.dx, dy: e.dy || 0, t: 0, s: e.s });
  fx.words.push({ x: e.x, y: e.y - 0.7, m: pickOf(['¡PLOP!', '¡PAF!', '¡BOING!']), t: 0 });
  fxSpray(e.x, e.y, ['#c79cff', '#8f5bd0', '#f0dcff'], e.b ? 40 : 14, e.b ? 6 : 4, { r: 0.09, d: 0.8 });
  if (e.b) shake = 0.45;
}
function fxSticker(e) {
  fx.freeze = 0.06;
  fxRing(e.x, e.y, 2.2, 0.6, '255,226,120');
  fx.fly.push({ x: e.x, y: e.y, n: e.n - 1, t: 0 });
  fxSpray(e.x, e.y, ['#ff6b8b', '#ffd23f', '#4aa8ff', '#7ee08a', '#fff'], 26, 6, { k: 'conf', r: 0.09, d: 1.2, g: 5 });
}
function fxStink(e) {
  shake = Math.max(shake, 0.12);
  fxRing(e.x, e.y, 2.4, 0.5, '170,235,90');
  const n = Math.min(fx.lite ? 8 : 14, 28 - fx.clouds.length);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, v = 1.2 + Math.random() * 2.2;
    fx.clouds.push({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.8, r: 0.35 + Math.random() * 0.35, d: 1.1 + Math.random() * 0.9, t: 0 });
  }
}

// ---------- hechizo para remover tierra ----------
// altura a la que se muestra algo sobre un montículo: más arriba si hay una jugadora detrás, para no taparle la cara
const overMound = e => S.p.some(p => Math.abs(p.x - e.x) < 0.9 && p.y < e.y && p.y > e.y - 1.4) ? 2.45 : 1.35;
const DIRT = ['#5f3a1c', '#8a5a30', '#b98352'];
function fxSpell(e) {
  fxRing(e.x, e.y, 2.6, 0.7, '205,170,255');
  fxSpray(e.x, e.y, ['#c79cff', '#fff', '#ffe066', '#8f5bd0'], 30, 6, { k: 'star', r: 0.13, d: 1.1 });
}
function fxDig(e) {
  fx.digs.push({ x: e.x, y: e.y, p: e.p, t: 0 });
  fx.words.push({ x: e.x, y: e.y - overMound(e) + 0.2, m: '¡TIERRA, TIERRITA!', t: 0, z: 0.6 });
}
function fxTreasure(e) {
  shake = Math.max(shake, 0.18);
  fxRing(e.x, e.y, 2, 0.5, '255,226,120');
  fxSpray(e.x, e.y, DIRT, 22, 5, { r: 0.12, d: 0.7, g: 9 });
  fxSpray(e.x, e.y, ['#ffe066', '#fff', '#ffb84d'], 14, 5, { k: 'star', r: 0.12, d: 0.9 });
  if (e.l !== 'corazones') fx.loot.push({ x: e.x, y: e.y, l: e.l, up: overMound(e), t: 0 });
}
const LOOT_T = 2.4;
function fxLoot(dt) {
  fx.digs = aging(fx.digs, dt, 0.8);
  for (const d of fx.digs) { // chispas de la varita al montículo y terrones que saltan
    const p = S.p[d.p], q = Math.random();
    fxBit(p.x + 0.35 + (d.x - p.x - 0.35) * q, p.y - 0.6 + (d.y - p.y + 0.5) * q - Math.sin(q * Math.PI) * 0.5, { c: pickOf(RAINBOW), k: 'star', r: 0.1, d: 0.4 });
    if (Math.random() < 0.5) fxBit(d.x + (Math.random() - 0.5) * 0.6, d.y, { vx: (Math.random() - 0.5) * 4, vy: -3 - Math.random() * 2, g: 12, c: pickOf(DIRT), r: 0.09, d: 0.6 });
  }
  fx.loot = aging(fx.loot, dt, LOOT_T);
  for (const q of fx.loot) { // el tesoro sale de la tierra y se muestra con rayos de luz
    const a = Math.min(1, q.t / 0.4), pop = 1 - Math.pow(1 - a, 3), out = Math.max(0, (q.t - LOOT_T + 0.35) / 0.35), z = T * 0.5 * (0.3 + 0.7 * pop) * (1 - out);
    ctx.save(); ctx.translate(q.x * T, (q.y - q.up * pop) * T + Math.sin(q.t * 5) * T * 0.04);
    ctx.globalAlpha = 0.5 * a * (1 - out); ctx.fillStyle = '#ffe680';
    for (let i = 0; i < 10; i++) { const w = i / 10 * TAU + time, R = T * 0.95; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(w - 0.13) * R, Math.sin(w - 0.13) * R); ctx.lineTo(Math.cos(w + 0.13) * R, Math.sin(w + 0.13) * R); ctx.fill(); }
    ctx.globalAlpha = 1; drawLoot(q.l, 0, 0, z); ctx.restore();
  }
}

// ---------- puente que se pinta solo ----------
const PAINT = 0.9; // segundos que tarda el lápiz en pintar el puente
function bridgePainting(x, y) {
  return drawings.some(d => time - d.t0 < PAINT && d.cells.some(c => c[0] === x && c[1] === y));
}
function fxBridge(d) {
  const p = Math.min(1, (time - d.t0) / PAINT);
  if (p >= 1) {
    if (!d.done) { d.done = true; shake = Math.max(shake, 0.1); for (const [x, y] of d.cells) fxSpray(x + 0.5, y + 0.5, ['#fff', '#ffe066'], 6, 2.5, { k: 'star', r: 0.1 }); }
    drawDrawnBridge(d); return;
  }
  // se pinta desde el lado de Angela hacia la otra orilla
  const [dx, dy] = d.dir || [1, 0], x = Math.min(...d.cells.map(c => c[0])), y = Math.min(...d.cells.map(c => c[1])), n = d.cells.length;
  const len = n * p, off = dx + dy < 0 ? n - len : 0;
  ctx.save(); ctx.beginPath();
  if (dx) ctx.rect((x + off) * T, y * T, len * T, T); else ctx.rect(x * T, (y + off) * T, T, len * T);
  ctx.clip(); drawDrawnBridge(d); ctx.restore();
  const tip = dx + dy < 0 ? off : len, wob = Math.sin(time * 22) * 0.3;
  const px = dx ? x + tip : x + 0.5 + wob, py = dx ? y + 0.5 + wob : y + tip;
  for (let i = 0; i < 2; i++) fxBit(px, py, { vx: -dx * 2 + (Math.random() - 0.5) * 4, vy: -dy * 2 + (Math.random() - 0.5) * 4, c: pickOf(RAINBOW), k: Math.random() < 0.5 ? 'star' : 'dot', r: 0.1 });
  drawPencil(px * T + T * 0.1, py * T - T * 0.45, T * 0.5);
}

// ---------- jaula: la puerta cae de golpe y rebota; sube despacio cuando va a entrar otra ----------
const CAGE_FALL = 0.2, CAGE_RISE = 0.35;
function fxCage(dt, b) { // 0 = abierta, 1 = cerrada
  const n = S.en.filter(e => e.c).length, shut = !!S.cg;
  if (!fx.cage) fx.cage = { shut, t: 9, n, from: 0 };
  const c = fx.cage;
  if (shut !== c.shut) { c.from = c.drop; c.shut = shut; c.t = 0; if (!shut) SFX.creak(); }
  const was = c.t; c.t += dt;
  if (shut && was < CAGE_FALL && c.t >= CAGE_FALL) {
    SFX.clank(); shake = Math.max(shake, 0.18);
    const y = b.y + b.h, x = b.x + b.w / 2;
    for (let i = 0; i < 12; i++) fxBit(b.x + b.w * i / 11, y, { vx: (i / 11 - 0.5) * 5, vy: -0.5 - Math.random() * 1.5, c: pickOf(['#e8d3a0', '#fff3d0', '#c9a96a']), r: 0.11, d: 0.6 });
    if (n > c.n) {
      fxSpray(x, b.y - 0.1, ['#fff', '#ffe066', '#ffb84d'], 14, 4, { k: 'star', r: 0.12, d: 0.8 });
      fx.words.push({ x, y: b.y + 0.35, m: n > 1 ? '¡OTRA MÁS!' : '¡ATRAPADA!', t: 0, d: 1.8 });
    }
    c.n = n;
  }
  if (!shut) c.drop = c.from * Math.max(0, 1 - c.t / CAGE_RISE);
  else if (c.t < CAGE_FALL) c.drop = c.from + (1 - c.from) * (c.t / CAGE_FALL) ** 2;
  else c.drop = c.t < CAGE_FALL + 0.16 ? 1 - Math.sin((c.t - CAGE_FALL) / 0.16 * Math.PI) * 0.09 : 1;
  return c.drop;
}

// orilla de arena y espuma
function fxShore(px, py, x, y) {
  const water = (a, b) => level.tiles[b] && level.tiles[b][a] === '~';
  const l = !water(x - 1, y), r = !water(x + 1, y), u = !water(x, y - 1), d = !water(x, y + 1);
  if (!l && !r && !u && !d) return;
  const e = T * 0.13, f = e + T * (0.03 + 0.025 * Math.sin(time * 2)), h = T * 0.045;
  ctx.fillStyle = 'rgba(235,250,255,.75)';
  const x0 = px + (l ? f : 0), x1 = px + T + 1 - (r ? f : 0), y0 = py + (u ? f : 0), y1 = py + T + 1 - (d ? f : 0);
  if (l) ctx.fillRect(x0, y0, h, y1 - y0); if (r) ctx.fillRect(x1 - h, y0, h, y1 - y0);
  if (u) ctx.fillRect(x0, y0, x1 - x0, h); if (d) ctx.fillRect(x0, y1 - h, x1 - x0, h);
  ctx.fillStyle = '#d9c48a';
  if (l) ctx.fillRect(px, py, e, T + 1); if (r) ctx.fillRect(px + T + 1 - e, py, e, T + 1);
  if (u) ctx.fillRect(px, py, T + 1, e); if (d) ctx.fillRect(px, py + T + 1 - e, T + 1, e);
}

// hongo en el aire: gira y deja estela
function fxFlyingMush(x, y) {
  fx.trail.push({ x, y, t: 0 });
  ctx.save(); ctx.translate(x * T, y * T); ctx.rotate(time * 16); drawMush(0, 0, true); ctx.restore();
}

// ---------- lo que va dentro del mundo, bajo la luz ----------
function fxWorld(dt) {
  fx.slow = fx.slow * 0.98 + (dt > 0.028 ? 0.02 : 0); // si el teléfono va lento por un rato, menos efectos
  if (fx.slow > 0.6) fx.lite = true;

  fx.trail = aging(fx.trail, dt, 0.24);
  ctx.fillStyle = '#fff0c0';
  for (const q of fx.trail) { const k = 1 - q.t / 0.24; ctx.globalAlpha = 0.45 * k; ctx.beginPath(); ctx.arc(q.x * T, q.y * T, T * (0.08 + 0.12 * k), 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;

  const FLY = 0.55;
  for (const c of fx.corpses) {
    c.t += dt; const k = Math.min(1, c.t / FLY), white = c.t < 0.08;
    c.ex = c.x + c.dx * k * 2.4; c.ey = c.y + c.dy * k * 2.4;
    ctx.save(); ctx.translate(c.ex * T, (c.ey - Math.sin(k * Math.PI) * 1.1) * T); ctx.rotate(c.t * 18);
    const s = white ? 1.35 : 1.1 - k * 0.6; ctx.scale(s, s); if (c.s) drawShellless(); else drawSpike(0, 0, { i: 0, h: white, s: 0 }); ctx.restore();
    if (k >= 1) fxSpray(c.ex, c.ey, ['#fff', '#e6d3ff'], 10, 2.5, { r: 0.12, d: 0.5 });
  }
  fx.corpses = fx.corpses.filter(c => c.t < FLY);

  const open = S.g.includes('D');
  if (open && fx.flowerOpen === false) fx.wilt = { t: 0 };
  fx.flowerOpen = open;
  if (fx.wilt) {
    const w = fx.wilt; w.t += dt;
    const k = Math.min(1, w.t / 1.1), fall = Math.max(0, (k - 0.35) / 0.65), [cx, cy] = flowerCenter();
    ctx.save(); ctx.globalAlpha = 1 - Math.max(0, (k - 0.8) / 0.2);
    ctx.translate(cx + (w.t < 0.4 ? Math.sin(w.t * 70) * T * 0.06 : 0), cy + fall * T * 0.7); ctx.scale(1 + fall * 0.25, 1 - fall * 0.7); ctx.translate(-cx, -cy);
    drawFlower(); ctx.restore();
    if (k >= 1) fx.wilt = null;
  }

  const drag = Math.pow(0.05, dt);
  fx.clouds = aging(fx.clouds, dt);
  for (const c of fx.clouds) {
    c.x += c.vx * dt; c.y += c.vy * dt; c.vx *= drag; c.vy *= drag;
    const k = c.t / c.d, r = c.r * (0.5 + k) * 1.3 * T;
    ctx.globalAlpha = 0.6 * (1 - k); ctx.drawImage(glow('170,220,95', 0.85), c.x * T - r, c.y * T - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;
  fx.rings = aging(fx.rings, dt);
  for (const r of fx.rings) {
    const k = r.t / r.d, e = 1 - Math.pow(1 - k, 3);
    ctx.strokeStyle = 'rgba(' + r.c + ',' + (1 - k) * 0.9 + ')'; ctx.lineWidth = T * 0.22 * (1 - k) + 1;
    ctx.beginPath(); ctx.arc(r.x * T, r.y * T, r.r * e * T, 0, 7); ctx.stroke();
  }
}
function flowerCenter() {
  const ts = [];
  level.tiles.forEach((row, y) => row.forEach((t, x) => { if (t === 'D') ts.push([x, y]); }));
  return [(ts[0][0] + 0.5) * T, (ts[0][1] + ts.length / 2) * T];
}

// ---------- luz del atardecer ----------
const glows = {};
function glow(c, mid = 0.45) { // mancha de luz ya dibujada: es mucho más barata que un degradado nuevo por cuadro
  const key = c + mid;
  if (glows[key]) return glows[key];
  const s = document.createElement('canvas'); s.width = s.height = 128;
  const g = s.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  q.addColorStop(0, 'rgba(' + c + ',1)'); q.addColorStop(0.5, 'rgba(' + c + ',' + mid + ')'); q.addColorStop(1, 'rgba(' + c + ',0)');
  g.fillStyle = q; g.fillRect(0, 0, 128, 128);
  return glows[key] = s;
}
const LQ = 4; // el mapa de luz se calcula a un cuarto de tamaño
let lightCv = null;
function flyPos(f) { return [S.rm * Sim.ROOM.step + f.x + Math.sin(time * 0.3 + f.p) * 1.5, f.y + Math.cos(time * 0.23 + f.p * 2) * 1.2, 0.3 + 0.7 * Math.max(0, Math.sin(time * 2 + f.p * 3))]; }
function fxLight(P, sx, sy) {
  const w = Math.ceil(VW / LQ), h = Math.ceil(VH / LQ);
  if (!lightCv || lightCv.width !== w || lightCv.height !== h) { lightCv = document.createElement('canvas'); lightCv.width = w; lightCv.height = h; }
  const ox = Math.round(-camX + sx), oy = Math.round(-camY + sy), sc = S.tot ? S.sc / S.tot : 0;
  const big = [], ls = [], L = (x, y, r, c, a, to = ls) => { if (Sim.roomOf(x) !== S.rm) return; const X = x * T + ox, Y = y * T + oy, R = r * T; if (X > -R && Y > -R && X < VW + R && Y < VH + R) to.push([X, Y, R, c, a]); };
  P.forEach(p => L(p.x, p.y - 0.2, 3.6 + Math.sin(time * 3) * 0.08, '255,214,150', 0.65, big));
  for (const e of S.en) L(e.x, e.y, 1.1, '225,200,255', 0.4, big); // que los enemigos siempre se distingan
  for (const s of S.sd) L(s.x, s.y, 2.3 + Math.sin(time * 3) * 0.2, '255,225,130', 0.68);
  for (const n of S.ne || []) L(n.x + 0.5, n.y + 0.4, 1.8, '255,225,130', 0.6);
  for (const q of S.pg) L(q.x, q.y, 2.2 + Math.sin(time * 3) * 0.2, '215,185,255', 0.7);
  for (const m of S.mo || []) if (m.s < 2) L(m.x, m.y, 1.3, '255,220,150', P.some(p => p.pg.includes('tierra')) ? 0.55 : 0.35);
  level.L.pistas.forEach((q, i) => { if (S.pi && !S.pi[i]) L(q.x, q.y, 2.1, '255,240,205', 0.5); });
  for (const i of S.it) L(i.x, i.y, 0.95, '255,150,130', 0.34);
  for (const q of S.hr) L(q.x, q.y, 1.1, '255,130,160', 0.45);
  const cg = cageBox(); if (cg) L(cg.x + cg.w / 2, cg.y + cg.h / 2, 2.4, '255,214,140', 0.5, big);
  for (const r of fx.rings) L(r.x, r.y, r.r * 2.2, r.c, 0.75 * (1 - r.t / r.d));
  for (const d of drawings) for (const c of d.cells) L(c[0] + 0.5, c[1] + 0.5, 1.5, '255,240,200', 0.38);
  if (S.mm) for (const x of [2, 5.3, 8.7, 12]) for (const y of [3.6, 7.4]) L(level.L.memo.x0 + 0.5 + x, y, 2.9, '255,226,170', 0.45, big); // el claro del memorice
  if (S.sc >= S.tot) for (let y = 0; y < level.H; y++) { const x = level.tiles[y].indexOf('X'); if (x >= 0) L(x + 0.5, y + 0.5, 3, '255,220,130', 0.7); }
  const n = 12 + Math.round(sc * 28), fl = [];
  for (let i = 0; i < n; i++) { const [x, y, a] = flyPos(flies[i]); fl.push([x, y, a]); L(x, y, 0.8, '220,255,140', a * 0.45); }

  const g = lightCv.getContext('2d'), m = Math.round(sc * 28); // cada sticker aclara un poco el bosque
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.fillStyle = 'rgb(' + (148 + m) + ',' + (158 + m) + ',' + (206 + (m >> 1)) + ')'; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'lighter';
  for (const [x, y, r, c, a] of big.concat(ls)) { g.globalAlpha = a; g.drawImage(glow(c), (x - r) / LQ, (y - r) / LQ, r * 2 / LQ, r * 2 / LQ); }

  ctx.save();
  ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(lightCv, 0, 0, w * LQ, h * LQ);
  ctx.globalCompositeOperation = 'lighter';
  if (!fx.lite) for (const [x, y, r, c, a] of ls) { ctx.globalAlpha = a * 0.27; ctx.drawImage(glow(c), x - r, y - r, r * 2, r * 2); }
  ctx.fillStyle = '#ebffaa';
  for (const [x, y, a] of fl) { ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(x * T + ox, y * T + oy, T * 0.045, 0, 7); ctx.fill(); }
  ctx.restore();
}

// ---------- chispas, confeti y palabras: van sobre la luz para que brillen ----------
function fxSparks(dt, sx, sy) {
  const drag = Math.pow(0.0128, dt); // igual en pantallas de 60, 90 o 120 Hz
  fx.bits = aging(fx.bits, dt);
  ctx.save(); ctx.translate(Math.round(-camX + sx), Math.round(-camY + sy));
  for (const b of fx.bits) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= drag; b.vy = b.vy * drag + b.g * dt; b.a += b.w * dt;
    const k = 1 - b.t / b.d, r = b.r * T * (b.k === 'conf' ? 1 : 0.3 + k * 0.7);
    ctx.fillStyle = b.c; ctx.globalAlpha = Math.min(1, k * 2);
    ctx.save(); ctx.translate(b.x * T, b.y * T); ctx.rotate(b.a);
    if (b.k === 'star') star(0, 0, r * 1.3, r * 0.5);
    else if (b.k === 'conf') { const q = r * Math.abs(Math.cos(b.a * 2)) + 1; ctx.fillRect(-r, -q / 2, r * 2, q); }
    else { ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); }
    ctx.restore();
  }
  fxLoot(dt);
  fx.words = aging(fx.words, dt, 0.88);
  for (const w of fx.words) {
    const s = w.t < 0.12 ? w.t / 0.12 * 1.25 : w.t < 0.2 ? 1.25 - (w.t - 0.12) * 3 : 1;
    ctx.save(); ctx.translate(w.x * T, (w.y - (w.d ? 0 : w.t * 0.5)) * T); ctx.rotate(-0.12); ctx.scale(s * (w.z || 1), s * (w.z || 1));
    ctx.globalAlpha = Math.max(0, Math.min(1, ((w.d || 0.88) + 0.02 - w.t) * 4));
    ctx.font = '900 ' + Math.round(T * 0.62) + 'px "Trebuchet MS",sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    ctx.lineWidth = T * 0.16; ctx.strokeStyle = '#4a1d6b'; ctx.strokeText(w.m, 0, 0); ctx.fillStyle = '#ffe066'; ctx.fillText(w.m, 0, 0);
    ctx.restore();
  }
  ctx.restore(); ctx.globalAlpha = 1;
}

// ---------- el sticker crece y vuela al marcador ----------
const fxShown = () => Math.max(0, S.sc - fx.fly.length); // el marcador espera a que llegue
function stickerSquare(z) {
  ctx.fillStyle = '#fff'; roundRect(-z / 2, -z / 2, z, z, z * 0.16); ctx.fill();
  ctx.fillStyle = '#ffc93c'; star(0, 0, z * 0.39, z * 0.17);
}
function fxHud(dt, s) {
  const slot = n => stickerX(n, s), ye = stickerY(s);
  for (const f of fx.fly) {
    f.t += dt;
    const a = Math.min(1, f.t / 0.35), b = Math.max(0, Math.min(1, (f.t - 1) / 0.45)), e = b * b * (3 - 2 * b), pop = 1 - Math.pow(1 - a, 3);
    const xe = slot(f.n), x0 = f.x * T - camX, y0 = f.y * T - camY - T * 1.7 * pop;
    const x = x0 + (xe - x0) * e, y = y0 + (ye - y0) * e, z = T * (0.4 + 1.3 * pop) * (1 - e) + s * 1.4 * e;
    if (b >= 1) {
      f.end = true; fx.hudPop = 0.35; fx.hudN = f.n;
      for (let i = 0; i < 12; i++) fxBit((xe + camX) / T, (ye + camY) / T, { vx: Math.cos(i / 12 * TAU) * 4, vy: Math.sin(i / 12 * TAU) * 4, c: '#ffe066', k: 'star', r: 0.1, d: 0.5 });
      continue;
    }
    ctx.save(); ctx.translate(x, y);
    ctx.globalAlpha = (1 - e) * 0.5 * a; ctx.fillStyle = '#ffe680';
    for (let i = 0; i < 10; i++) { const q = i / 10 * TAU + time * 1.2, R = z * 1.35; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(q - 0.13) * R, Math.sin(q - 0.13) * R); ctx.lineTo(Math.cos(q + 0.13) * R, Math.sin(q + 0.13) * R); ctx.fill(); }
    ctx.globalAlpha = 1; ctx.rotate(Math.sin(f.t * 9) * 0.12 * (1 - e) + e * TAU); stickerSquare(z); ctx.restore();
  }
  fx.fly = fx.fly.filter(f => !f.end);
  if (fx.hudPop > 0) {
    fx.hudPop -= dt;
    ctx.save(); ctx.translate(slot(fx.hudN), ye); stickerSquare(s * 1.4 * (1 + Math.max(0, fx.hudPop) / 0.35 * 0.8)); ctx.restore();
  }
}
