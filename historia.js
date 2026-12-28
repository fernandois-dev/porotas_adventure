'use strict';
// La historia: textos y dibujos del cuento del comienzo, el noticiero y lo que dicen al encontrar pistas.
// Para cambiarle el nombre a la amiga de Angela, basta con cambiar esta línea:
const AMIGA = 'Emma';

// ---------- cuento del comienzo ----------
const CUENTO = [
  { m: 'Angela dibujó una isla mágica en su cuaderno, con su lápiz favorito.', art: escenaIsla },
  { m: 'En el recreo, ' + AMIGA + ' le preguntó: «¿Me prestas tu lápiz?». «¡No! ¡Es mi favorito!», dijo Angela.', art: escenaRecreo },
  { m: 'Las dos se enojaron, y ninguna le preguntó a la otra qué le pasaba.', art: escenaPelea },
  { m: 'Esa noche, la isla del cuaderno empezó a quedar gris…', art: escenaGris },
  { m: '«¡Mamá, mi isla se está borrando!». El cuaderno brilló… ¡y se tragó a las tres!', art: escenaBrillo },
];

// ---------- noticiero ----------
const NEWS_START = () => [
  pick(['¡Interrumpimos la programación con una noticia urgente!', '¡Última hora! Y eso que recién es la primera.', '¡Extra, extra! Se me cayó el libreto, pero igual les cuento.']),
  'Alguien se está comiendo el bosque, ¡y hay rincones que se quedaron sin color!',
  { m: 'El sospechoso es Rescoldito, un tiranosaurio. ¿Le preguntamos si fue él? No. ¡Estamos muy ocupados culpándolo!', who: 'Rescoldito' },
  { m: 'Testigos escucharon un gruñido igualito al de una guagua.', growl: 1 },
  'Angela, Gabriela y la Fran van a investigar. ¡Mucha suerte!',
];
// detective = encontraron todas las pistas
const NEWS_END = detective => [
  { m: '¡Último minuto! Las huellas de Rescoldito llegan hasta la cueva. ¡Caso cerrado!', who: 'Rescoldito' },
  { who: 'Angela', m: detective ? '¡No calza! Donde él pasó hay mordiscos, y donde está gris no hay ninguno.' : 'Mmm… yo no estoy tan segura. Hay algo que no calza.' },
  { m: 'La Fran gruñó frente a la cueva… ¡y algo ENORME le contestó con el mismo gruñido!', growl: 1 },
  drawings.length ? { m: 'En cultura: el puente de la Porota ya es la obra más visitada del bosque.', art: drawings[0] } : null,
  { m: 'Un momento… me avisan que otro rincón acaba de quedar gris. ¡Pero si Rescoldito está en la cueva!' },
  { who: 'Angela', m: 'Entonces… ¿quién se está llevando los colores? Ojalá ' + AMIGA + ' estuviera aquí para ayudarme.' },
].filter(Boolean);

// ---------- pistas del bosque ----------
// q: 0 = Angela, 1 = Gabriela, 'loro' = el loro del noticiero
const PISTAS = {
  letrero: [[1, '¡Se comió hasta el letrero! Esto sí que es hambre.'], ['loro', '¡Fue Rescoldito! Caso cerrado.']],
  arbol: [[0, 'Un mordisco gigante… pero el árbol sigue verde.'], ['loro', '¡Otra prueba contra Rescoldito!']],
  gris1: [[0, '¡Yo pinté verde este rincón! ¿Quién se llevó el color?'], ['loro', '¡Rescoldito, obvio! ¿Quién más?']],
  gris2: [[1, 'Todo gris… y no hay ni un solo mordisco.'], ['loro', 'Señora, no me arruine la noticia.']],
};
const PISTAS_TODAS = [[0, 'Donde muerde hay color, y donde está gris no muerde. ¡No calza!']];

function decirPista(e) {
  const lines = PISTAS[e.l].concat(e.n === e.tot ? PISTAS_TODAS : []);
  sayTalk(lines.map(([q, m], i) => ({ m: (i ? '' : '🔍 ' + e.n + '/' + e.tot + '  ') + (q === 'loro' ? '' : Sim.CHARS[q] + ': ') + m, t: 4, talk: 1, loro: q === 'loro' ? 3 : 0 })));
}

// ---------- pantalla del cuento ----------
const SW = 640, SH = 270;
let cuentoI = -1, cuentoT = 0; // -1 = la pantalla está cerrada
function paintCuento(i) {
  cuentoI = i; cuentoT = 0;
  $('storyText').textContent = CUENTO[i].m;
  show('sStory');
}
function closeCuento() { cuentoI = -1; }
function frameCuento(dt) {
  if (cuentoI < 0) return;
  cuentoT += dt;
  const c = $('storyArt'), w = c.clientWidth, k = Math.min(2, window.devicePixelRatio || 1) * w / SW;
  if (!w) return;
  if (c.width !== Math.round(SW * k)) { c.width = Math.round(SW * k); c.height = Math.round(SH * k); }
  withCtx(c, k, () => CUENTO[cuentoI].art(cuentoT));
}
// dibuja en otro lienzo con las mismas funciones del juego
function withCtx(c, k, f) {
  const old = ctx, oT = T;
  ctx = c.getContext('2d'); ctx.setTransform(k, 0, 0, k, 0, 0);
  try { f(); } finally { ctx = old; T = oT; }
}

// ---------- personas del cuento ----------
function circ(x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
function oval(x, y, a, b, c, rot = 0) { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, a, b, rot, 0, 7); ctx.fill(); }
function raya(c, w, pts) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); }
function retrato(quien, px, cara = 'feliz') { // para la tele del noticiero
  const c = document.createElement('canvas'); c.width = c.height = px * 2; c.style.cssText = 'width:' + px + 'px;height:' + px + 'px';
  withCtx(c, px * 2 / 100, () => {
    if (quien === 'rescoldito') { T = 53; drawRescoldito(54, 95); } else persona(quien, 50, 51, 23, { cara });
  });
  return c;
}

// ---------- escenas ----------
// quita el color en un círculo de lo que ya está dibujado
function sinColor(x, y, r, a = 1) {
  if (r <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, 'rgba(128,128,128,1)'); g.addColorStop(0.72, 'rgba(128,128,128,1)'); g.addColorStop(1, 'rgba(128,128,128,0)');
  ctx.save(); ctx.globalAlpha = a; ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.restore();
}
function cuaderno(x, y, w, h) {
  ctx.fillStyle = 'rgba(0,0,0,.25)'; roundRect(x + 5, y + 8, w, h, 10); ctx.fill();
  ctx.fillStyle = '#c9485b'; roundRect(x - 6, y - 5, w + 12, h + 10, 12); ctx.fill();
  ctx.fillStyle = '#fffaf0'; roundRect(x, y, w, h, 7); ctx.fill();
  ctx.fillStyle = '#8fc9ee'; roundRect(x + 12, y + 12, w - 24, h - 24, 14); ctx.fill();
  ctx.fillStyle = 'rgba(90,60,40,.18)'; ctx.fillRect(x + w / 2 - 3, y, 6, h);
  for (let k = 0; k < 6; k++) { ctx.strokeStyle = '#8b8f98'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h * (k + 0.7) / 6.4, 9, 4, 0, 0, 7); ctx.stroke(); }
}
// la isla que dibujó Angela; k = cuánto lleva dibujado (0 a 1)
function isla(cx, cy, z, k = 1) {
  const step = n => Math.max(0, Math.min(1, k * 7 - n));
  ctx.save(); ctx.translate(cx, cy); ctx.scale(z, z);
  const pop = (n, x, y, f) => { const s = step(n); if (s <= 0) return; ctx.save(); ctx.translate(x, y); ctx.scale(s, s); f(); ctx.restore(); };
  pop(0, 0, 0, () => { oval(0, 6, 120, 50, '#f3d98b'); oval(0, 0, 110, 43, '#6cbf57'); });
  pop(1, 52, -20, () => { ctx.fillStyle = '#9a8877'; ctx.beginPath(); ctx.moveTo(-30, 20); ctx.quadraticCurveTo(-18, -32, 4, -30); ctx.quadraticCurveTo(26, -24, 32, 20); ctx.fill(); ctx.fillStyle = '#3b2a20'; ctx.beginPath(); ctx.arc(1, 20, 12, Math.PI, 0); ctx.fill(); });
  pop(2, -14, 4, () => { raya('#4aa8ff', 11, [[8, -38], [-4, -14], [6, 8], [-4, 38]]); });
  [[-78, -8], [-52, -24], [-54, 10]].forEach(([x, y], i) => pop(3 + i * 0.5, x, y, () => { ctx.fillStyle = '#8a5a34'; ctx.fillRect(-4, 0, 8, 17); circ(0, -7, 16, '#2f9a55'); circ(-5, -11, 6, '#63c97d'); }));
  pop(5, 22, 20, () => { for (let a = 0; a < 6; a++) circ(Math.cos(a * 1.05) * 8, Math.sin(a * 1.05) * 8, 5.5, '#ff7fb6'); circ(0, 0, 5.5, '#ffd95e'); });
  pop(6, 86, 10, () => { circ(0, 0, 8, '#e2483d'); ctx.fillStyle = '#fff8ea'; ctx.fillRect(-4, 0, 8, 10); });
  ctx.restore();
}
function escenaIsla(t) {
  ctx.fillStyle = '#e2b074'; ctx.fillRect(0, 0, SW, SH);
  for (let k = 0; k < 6; k++) { ctx.fillStyle = 'rgba(150,95,45,.22)'; ctx.fillRect(0, k * 48, SW, 3); }
  cuaderno(195, 24, 410, 220);
  const k = Math.min(1, t / 3);
  isla(400, 140, 1.35, k);
  const a = t * 5;
  drawPencil(400 + Math.cos(a) * 110 * (k < 1 ? 1 : 0) + (k < 1 ? 45 : 175), 95 + Math.sin(a * 1.3) * 34 * (k < 1 ? 1 : 0), 52);
  persona('angela', 98, 92, 40, { ropa: 'colegio', look: 1, manos: [[-0.9, 2.7], [2, 2.3]] });
}
function patio() {
  ctx.fillStyle = '#a9def5'; ctx.fillRect(0, 0, SW, 180);
  ctx.fillStyle = '#f0c98f'; ctx.fillRect(60, 42, 520, 138);
  ctx.fillStyle = '#c9634a'; ctx.beginPath(); ctx.moveTo(40, 44); ctx.lineTo(90, 12); ctx.lineTo(550, 12); ctx.lineTo(600, 44); ctx.fill();
  for (let k = 0; k < 5; k++) { ctx.fillStyle = '#fff6e2'; ctx.fillRect(92 + k * 98, 66, 62, 56); ctx.fillStyle = '#7fc3e6'; ctx.fillRect(98 + k * 98, 72, 50, 44); }
  ctx.fillStyle = '#8fcf74'; ctx.fillRect(0, 172, SW, SH - 172);
}
function globo(x, y, w, m, dir) {
  ctx.fillStyle = '#fff'; roundRect(x - w / 2, y - 21, w, 42, 18); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + dir * 10, y + 16); ctx.lineTo(x + dir * 40, y + 40); ctx.lineTo(x + dir * 32, y + 14); ctx.fill();
  ctx.fillStyle = '#2b1d05'; ctx.font = 'bold 21px "Trebuchet MS",sans-serif'; ctx.textAlign = 'center'; ctx.fillText(m, x, y + 7);
}
function escenaRecreo(t) {
  patio();
  const no = t > 1.6;
  persona('amiga', 210, 122, 34, { ropa: 'colegio', look: 1, cara: no ? 'pena' : 'feliz', manos: [[-1, 2.6], [no ? 1.2 : 2.3, no ? 2.5 : 1.6]] });
  persona('angela', 430, 122, 34, { ropa: 'colegio', look: no ? 1 : -1, cara: no ? 'enojo' : 'feliz', manos: [[-0.1, 1.8], [0.4, 1.9]] });
  drawPencil(434, 176, 34);
  globo(150, 40, 200, '¿Me lo prestas?', 1);
  if (no) globo(500, 40, 90 + Math.max(0, 1.9 - t) * 60, '¡No!', -1);
}
function escenaPelea(t) {
  patio();
  ctx.fillStyle = 'rgba(40,40,80,.35)'; ctx.fillRect(0, 0, SW, SH);
  persona('amiga', 185, 132, 34, { ropa: 'colegio', look: -1, cara: 'enojo', manos: [[0.5, 1.9], [-0.4, 2.1]] });
  persona('angela', 455, 132, 34, { ropa: 'colegio', look: 1, cara: 'enojo', manos: [[0.5, 1.9], [-0.4, 2.1]] });
  drawPencil(490, 200, 30);
  for (const x of [185, 455]) { // enredo de enojo
    const pts = []; for (let i = 0; i <= 46; i++) { const a = i * 0.75 + t * 1.5; pts.push([x + Math.cos(a) * (12 + (i * 7) % 19), 46 + Math.sin(a * 1.13) * (7 + (i * 5) % 12)]); }
    raya('#3a2a55', 4, pts);
  }
  raya('#fff3c4', 6, [[326, 62], [306, 120], [334, 128], [312, 200]]);
}
function noche() {
  ctx.fillStyle = '#2b2c5e'; ctx.fillRect(0, 0, SW, SH);
  ctx.fillStyle = '#10143a'; roundRect(28, 20, 132, 128, 10); ctx.fill();
  circ(118, 58, 22, '#fff3c4'); circ(127, 52, 19, '#10143a');
  for (let k = 0; k < 8; k++) circ(42 + (k * 47) % 108, 34 + (k * 29) % 100, 1.8, '#fff');
  ctx.strokeStyle = '#6a5a9a'; ctx.lineWidth = 8; roundRect(28, 20, 132, 128, 10); ctx.stroke();
  ctx.fillStyle = '#6b4a5e'; ctx.fillRect(0, 196, SW, SH - 196);
}
function escenaGris(t) {
  noche();
  cuaderno(195, 26, 400, 216);
  isla(395, 138, 1.35);
  const r = Math.min(1, Math.max(0, t - 0.6) / 4.5);
  sinColor(290, 125, 118 * r); sinColor(520, 190, 74 * Math.max(0, r - 0.3)); sinColor(470, 70, 80 * Math.max(0, r - 0.45));
  // el color se va por el aire
  if (r > 0 && r < 1) for (let k = 0; k < 14; k++) { const q = (t * 0.6 + k / 14) % 1; ctx.globalAlpha = 1 - q; circ(290 + Math.sin(k * 5) * 80 + q * 60, 130 - q * 130, 5, RAINBOW[k % RAINBOW.length]); }
  ctx.globalAlpha = 1;
}
const CAMBIO = 0.9; // segundos hasta que Angela empieza a cambiarse de ropa
function escenaBrillo(t) {
  noche();
  const cx = 320, cy = 214;
  ctx.save(); ctx.translate(cx, cy);
  for (let k = 0; k < 14; k++) { const a = Math.PI + (k + 0.5) / 14 * Math.PI + Math.sin(t) * 0.06; ctx.fillStyle = k % 2 ? 'rgba(255,240,170,.92)' : 'rgba(255,205,80,.85)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a - 0.1) * 420, Math.sin(a - 0.1) * 420); ctx.lineTo(Math.cos(a + 0.1) * 420, Math.sin(a + 0.1) * 420); ctx.fill(); }
  ctx.restore();
  const b = Math.sin(t * 2.4) * 7;
  // al entrar a la isla, el lápiz mágico le dibuja a Angela la ropa de aventurera
  const cambio = t - CAMBIO;
  if (cambio > 0 && cambio < TRAJE_DUR) { const R = 105 * Math.sin(cambio / TRAJE_DUR * Math.PI); ctx.globalAlpha = 0.8; ctx.drawImage(glow('255,246,200', 0.95), 205 - R, 112 + b - R, R * 2, R * 2); ctx.globalAlpha = 1; }
  persona('angela', 205, 70 + b, 27, { look: cambio < 0 ? 1 : 0, cara: cambio < 0.3 ? 'susto' : 'feliz', manos: [[-1.9, 0.9], [1.9, 0.9]], cambio });
  persona('gabriela', 425, 72 - b, 30, { look: -1, cara: 'susto', manos: [[-1.9, 0.9], [2, 0.5]] });
  T = 165; drawFran(322, 66 + b * 0.6, false);
  if (cambio < 0.3 || cambio > 2.25) drawPencil(270, 118 + b, 26);
  ctx.save(); ctx.translate(cx, cy + 10); ctx.scale(1, 0.42); ctx.translate(-205, -110); cuaderno(0, 0, 410, 220); isla(205, 112, 1.35); sinColor(100, 100, 95); ctx.restore();
  for (let k = 0; k < 20; k++) { const q = (t * 0.5 + k / 20) % 1, a = k * 2.4 + q * 5; ctx.globalAlpha = q; ctx.fillStyle = RAINBOW[k % RAINBOW.length]; star(cx + Math.cos(a) * (1 - q) * 280, cy - (1 - q) * 190, 8, 3.5); }
  ctx.globalAlpha = 1;
}

// ---------- rastros de Rescoldito y rincones grises en el bosque ----------
function dibujarRastros(g, L) { // sobre el fondo fijo
  const old = ctx; ctx = g;
  try {
    for (const [x, y, a] of L.tracks) { ctx.save(); ctx.translate(x * T, y * T); ctx.rotate(a * Math.PI / 180); ctx.scale(1.35, 1.35); foot(0, 0, false); ctx.restore(); }
    for (const b of L.bites) b.k === 'letrero' ? letreroMordido((b.x + 0.5) * T, (b.y + 0.75) * T) : arbolMordido((b.x + 0.5) * T, (b.y + 0.5) * T, b.flip);
  } finally { ctx = old; }
}
// recorta un mordisco (tres dientes) en lo que dibuja f, y deja a la vista el interior claro
function conMordisco(w, h, f, x, y, r, inner) {
  const mk = () => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
  const c = mk(), old = ctx; ctx = c.getContext('2d');
  const bite = (g, k) => { g.beginPath(); for (const a of [-0.85, 0, 0.85]) { const px = x + Math.cos(a + Math.PI) * r * 0.55, py = y + Math.sin(a + Math.PI) * r * 0.8; g.moveTo(px + r * k, py); g.arc(px, py, r * k, 0, 7); } g.rect(x - r * 0.3, y - r, w, r * 2); g.fill(); };
  f();
  ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = inner; bite(ctx, 0.66);
  ctx.globalCompositeOperation = 'destination-out'; bite(ctx, 0.5);
  ctx = old;
  return c;
}
function arbolMordido(cx, cy, flip) {
  const w = T * 2.2, h = T * 2.2, m = w / 2;
  const c = conMordisco(w, h, () => {
    ctx.fillStyle = '#8a5a34'; ctx.fillRect(m - T * 0.16, m + T * 0.2, T * 0.32, T * 0.8);
    for (const [a, b, r, q] of [[-0.32, 0.12, 0.5, '#2f8f4e'], [0.32, 0.12, 0.5, '#2f8f4e'], [0, -0.3, 0.6, '#3fa85e'], [-0.2, -0.42, 0.24, '#7fd48b']]) circ(m + a * T, m + b * T, r * T, q);
    circ(m - T * 0.38, m + T * 0.12, T * 0.07, '#ff5d5d'); circ(m - T * 0.05, m + T * 0.2, T * 0.07, '#ff5d5d');
  }, m + T * 0.62, m - T * 0.12, T * 0.55, '#e9f2b0');
  ctx.save(); ctx.translate(cx, cy);
  oval(0, T * 0.75, T * 0.6, T * 0.16, 'rgba(0,0,0,.3)');
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(c, -m, -m * 0.95); ctx.restore();
}
function letreroMordido(cx, cy) {
  const w = T * 2.2, h = T * 1.7, m = w / 2;
  const c = conMordisco(w, h, () => {
    ctx.fillStyle = '#7a4a1e'; ctx.fillRect(m - T * 0.09, T * 0.6, T * 0.18, T);
    ctx.fillStyle = '#7a4a1e'; roundRect(m - T * 0.95, T * 0.08, T * 1.9, T * 0.84, T * 0.1); ctx.fill();
    ctx.fillStyle = '#e8bd7c'; roundRect(m - T * 0.89, T * 0.14, T * 1.78, T * 0.72, T * 0.07); ctx.fill();
    ctx.fillStyle = '#3b2208'; ctx.font = 'bold ' + T * 0.27 + 'px "Trebuchet MS",sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('NO COMER', m - T * 0.82, T * 0.45); ctx.fillText('LETREROS', m - T * 0.82, T * 0.75);
  }, m + T * 0.85, T * 0.3, T * 0.42, '#fbe7bd');
  oval(cx, cy + T * 0.42, T * 0.35, T * 0.1, 'rgba(0,0,0,.35)');
  ctx.drawImage(c, cx - m, cy - T * 1.15);
}
// mancha sin color, de borde irregular; se dibuja una vez
const manchas = [];
function mancha(i) {
  if (manchas[i]) return manchas[i];
  const s = document.createElement('canvas'); s.width = s.height = 160;
  const g = s.getContext('2d');
  for (let k = 0; k < 15; k++) {
    const a = k * 2.399, d = k ? 22 + hash(k, i) * 22 : 0, x = 80 + Math.cos(a) * d, y = 80 + Math.sin(a) * d, r = 26 + hash(i, k) * 12;
    const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(140,140,140,1)'); q.addColorStop(0.7, 'rgba(140,140,140,.95)'); q.addColorStop(1, 'rgba(140,140,140,0)');
    g.fillStyle = q; g.fillRect(0, 0, 160, 160);
  }
  return manchas[i] = s;
}
function dibujarGrises(dt) {
  (S.gr || []).forEach((r, i) => {
    if (r <= 0) return;
    const q = level.L.grays[i], R = r * 1.15 * T, x = q.x * T, y = q.y * T;
    if (x + R < camX || x - R > camX + VW || y + R < camY || y - R > camY + VH) return;
    ctx.save();
    if (!fx.lite) { ctx.globalCompositeOperation = 'saturation'; ctx.drawImage(mancha(i), x - R, y - R, R * 2, R * 2); } // esta mezcla es cara en teléfonos lentos
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = fx.lite ? 0.7 : 0.3; ctx.drawImage(mancha(i), x - R, y - R, R * 2, R * 2);
    ctx.restore();
    // los colores se van volando mientras crece
    if (r < q.max - 0.05 && Math.random() < dt * 22) { const a = Math.random() * TAU; fxBit(q.x + Math.cos(a) * r * 0.8, q.y + Math.sin(a) * r * 0.8, { vx: 0.8, vy: -2.6, g: -3, c: pickOf(RAINBOW), r: 0.13, d: 1.3 }); }
  });
}
function dibujarLupa(x, y) { // marca una pista sin revisar
  const b = Math.sin(time * 3 + x) * T * 0.06;
  ctx.save(); ctx.translate(x * T, y * T + b); lupa(T * 0.2); ctx.restore();
}
function lupa(r) {
  raya('#7a4a1e', r * 0.5, [[r * 0.75, r * 0.75], [r * 1.6, r * 1.6]]);
  circ(0, 0, r * 1.15, '#ffd65a'); circ(0, 0, r * 0.85, '#d8f3ff');
  raya('rgba(255,255,255,.95)', r * 0.2, [[-r * 0.45, -r * 0.05], [-r * 0.1, -r * 0.45]]);
}
