'use strict';
// El claro del memorice: hojas, figuras, reloj y viento. Solo dibuja; las reglas están en sim.js.
// Usa las variables de game.js (ctx, T, S, me, time…) y las funciones de personajes.js y fx.js.

// las 16 figuras
const FIGS = [(x, y) => drawAlfajor(x, y, 0, T * .24), (x, y) => drawMush(x, y, false), (x, y) => drawPencil(x, y, T * .3), (x, y) => drawFran(x, y - T * .04, false), (x, y) => drawSquirrel(x - T * .03, y + T * .1, { i: 0, ea: true }), (x, y) => { const r = T * .27; ctx.fillStyle = '#7a4fd0'; ctx.beginPath(); ctx.arc(x, y, r * .85, .6, 5.1); ctx.quadraticCurveTo(x - r * .25, y, x + r * .7, y + r * .48); ctx.fill(); },
  (x, y) => { ctx.fillStyle = '#e63946'; ctx.beginPath(); ctx.moveTo(x, y + T * .25); ctx.bezierCurveTo(x - T * .5, y - T * .08, x - T * .2, y - T * .38, x, y - T * .12); ctx.bezierCurveTo(x + T * .2, y - T * .38, x + T * .5, y - T * .08, x, y + T * .25); ctx.fill(); },
  (x, y) => { ctx.fillStyle = '#4aa8ff'; for (let k = 0; k < 5; k++) { const a = k * 1.257 - 1.57; ctx.beginPath(); ctx.arc(x + Math.cos(a) * T * .17, y + Math.sin(a) * T * .17, T * .12, 0, 7); ctx.fill(); } ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(x, y, T * .1, 0, 7); ctx.fill(); },
  (x, y) => { ctx.strokeStyle = '#ff9d1e'; ctx.lineWidth = T * .06; ctx.lineCap = 'round'; for (let k = 0; k < 8; k++) { const a = k * .785; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * T * .22, y + Math.sin(a) * T * .22); ctx.lineTo(x + Math.cos(a) * T * .31, y + Math.sin(a) * T * .31); ctx.stroke(); } ctx.fillStyle = '#ffc21e'; ctx.beginPath(); ctx.arc(x, y, T * .17, 0, 7); ctx.fill(); },
  (x, y) => { ctx.fillStyle = '#3f9d57'; ctx.beginPath(); ctx.ellipse(x, y + T * .06, T * .13, T * .17, 0, 0, 7); ctx.arc(x, y - T * .16, T * .1, 0, 7); ctx.fill(); ctx.strokeStyle = '#3f9d57'; ctx.lineWidth = T * .06; ctx.lineCap = 'round'; for (const [a, b, c, d] of [[-.1, 0, -.26, -.1], [.1, 0, .26, -.1], [-.09, .16, -.23, .27], [.09, .16, .23, .27]]) { ctx.beginPath(); ctx.moveTo(x + a * T, y + b * T); ctx.lineTo(x + c * T, y + d * T); ctx.stroke(); } ctx.fillStyle = '#fff'; for (const k of [-1, 1]) { ctx.beginPath(); ctx.arc(x + k * T * .045, y - T * .18, T * .035, 0, 7); ctx.fill(); } },
  (x, y) => { ctx.strokeStyle = '#c98a12'; ctx.lineWidth = T * .075; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, y - T * .15, T * .11, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x, y - T * .03); ctx.lineTo(x, y + T * .27); ctx.moveTo(x, y + T * .25); ctx.lineTo(x + T * .13, y + T * .25); ctx.moveTo(x, y + T * .13); ctx.lineTo(x + T * .1, y + T * .13); ctx.stroke(); }, // llave
  (x, y) => { ctx.fillStyle = '#8a9bb5'; for (const [a, b, r] of [[-.17, .06, .13], [.17, .06, .13], [-.05, -.07, .16], [.09, -.03, .13], [0, .08, .13]]) { ctx.beginPath(); ctx.arc(x + a * T, y + b * T, r * T, 0, 7); ctx.fill(); } }, // nube
  (x, y) => { ctx.fillStyle = '#ff7a1a'; ctx.beginPath(); ctx.ellipse(x - T * .05, y, T * .22, T * .14, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(x + T * .11, y); ctx.lineTo(x + T * .31, y - T * .15); ctx.lineTo(x + T * .31, y + T * .15); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - T * .15, y - T * .03, T * .045, 0, 7); ctx.fill(); ctx.fillStyle = '#2b1d14'; ctx.beginPath(); ctx.arc(x - T * .16, y - T * .03, T * .022, 0, 7); ctx.fill(); }, // pez
  (x, y) => { ctx.fillStyle = '#7cb518'; ctx.beginPath(); ctx.arc(x - T * .09, y + T * .06, T * .17, 0, 7); ctx.arc(x + T * .09, y + T * .06, T * .17, 0, 7); ctx.fill(); ctx.strokeStyle = '#6b4023'; ctx.lineWidth = T * .05; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y - T * .08); ctx.quadraticCurveTo(x, y - T * .2, x + T * .07, y - T * .27); ctx.stroke(); }, // manzana
  (x, y) => { ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = T * .02; ctx.beginPath(); ctx.moveTo(x, y + T * .1); ctx.quadraticCurveTo(x + T * .08, y + T * .2, x, y + T * .32); ctx.stroke(); ctx.fillStyle = '#e557b8'; ctx.beginPath(); ctx.ellipse(x, y - T * .1, T * .17, T * .21, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.ellipse(x - T * .06, y - T * .18, T * .035, T * .06, .4, 0, 7); ctx.fill(); }, // globo
  (x, y) => { ctx.fillStyle = '#8e9aa3'; ctx.save(); ctx.translate(x, y); ctx.rotate(-.7); ctx.fillRect(-T * .19, -T * .05, T * .38, T * .1); for (const [a, b] of [[-.2, -.06], [-.2, .06], [.2, -.06], [.2, .06]]) { ctx.beginPath(); ctx.arc(a * T, b * T, T * .075, 0, 7); ctx.fill(); } ctx.restore(); }]; // hueso

let memoWas = 0; // para el tic tac de los últimos segundos
const memoOn = () => !!(S && S.mm && !S.mm.d && S.p[me].x > level.L.memo.x0);
const memoAt = n => { const m = level.L.memo; return [m.x + (n % m.cols) * m.dx, m.y + Math.floor(n / m.cols) * m.dy]; };

// La cámara deja de seguirla y muestra todas las hojas, para que se puedan memorizar.
function memoCam() {
  const m = level.L.memo;
  if (!memoOn() || S.p[me].x < m.x0 + 1) return null;
  const s = hudSize(), top = 10 + s * 5.6, h = (m.rows - 1) * m.dy + 1, x = S.p[me].x * T;
  const cx = (m.x + (m.cols - 1) * m.dx / 2) * T - (VW - 150) / 2;
  const cy = (m.y - 0.5) * T - top - Math.max(0, (VH - top - h * T) / 3);
  return [Math.max(Math.min(cx, x - T), x - VW + T * 1.5), cy];
}

function leafCard(cx, cy, k, found) {
  ctx.fillStyle = 'rgba(0,0,0,.28)'; roundRect(cx - T * 0.42, cy - T * 0.36, T * 0.84, T * 0.84, T * 0.16); ctx.fill();
  ctx.fillStyle = k >= 0 ? '#fff6df' : '#c9772f'; roundRect(cx - T * 0.42, cy - T * 0.42, T * 0.84, T * 0.84, T * 0.16); ctx.fill();
  if (k >= 0) {
    if (found) { ctx.strokeStyle = '#ffc93c'; ctx.lineWidth = T * 0.07; ctx.stroke(); }
    ctx.save(); FIGS[k](cx, cy); ctx.restore();
    return;
  }
  ctx.fillStyle = '#f0a550'; ctx.beginPath(); ctx.ellipse(cx, cy, T * 0.17, T * 0.29, 0.6, 0, 7); ctx.fill();
  ctx.strokeStyle = '#8d4a17'; ctx.lineWidth = T * 0.035; ctx.beginPath(); ctx.moveTo(cx - T * 0.18, cy + T * 0.27); ctx.lineTo(cx + T * 0.13, cy - T * 0.2); ctx.stroke();
}

// Las hojas tapadas y las parejas van en el suelo; las recién dadas vuelta se levantan para que nadie las tape.
function drawLeaves(list) {
  const m = S.mm;
  if (!m || camX + VW < level.L.memo.x0 * T) return;
  const windy = m.g && !m.d && m.l < Sim.MEMO.warn && !CALM;
  m.c.forEach((c, n) => {
    let [x, y] = memoAt(n);
    if (m.w > 0 && m.f) { // vuela desde su lugar anterior
      const u = 1 - m.w / Sim.MEMO.wind, e = u * u * (3 - 2 * u), [a, b] = memoAt(m.f[n]), h = Math.sin(u * Math.PI);
      x = a + (x - a) * e + h * Math.sin(n * 2.1) * 0.6; y = b + (y - b) * e - h * 0.7;
      list.push({ y: 90, f: () => { ctx.save(); ctx.translate(x * T, y * T); ctx.rotate(CALM ? 0 : (1 - e) * (n % 2 ? 6.283 : -6.283)); leafCard(0, 0, -1); ctx.restore(); } });
      return;
    }
    if (c > 0 && c < 100) {
      list.push({ y: 80, f: () => { ctx.save(); ctx.translate(x * T, (y - 0.12) * T); ctx.scale(1.18, 1.18); leafCard(0, 0, c - 1); ctx.restore(); } });
      return;
    }
    if (!c && windy) x += Math.sin(time * 26 + n) * 0.03 * (1.4 - m.l / Sim.MEMO.warn);
    leafCard(x * T, y * T, c > 100 ? c - 101 : -1, true);
  });
  const aim = m.u[me] ? -1 : m.a[me]; // la hoja que daría vuelta con el botón grande
  if (aim >= 0) {
    const [x, y] = memoAt(aim), r = T * (0.47 + 0.025 * Math.sin(time * 7));
    ctx.strokeStyle = me ? '#ff8fa6' : '#7fe3ff'; ctx.lineWidth = T * 0.09; roundRect(x * T - r, y * T - r, r * 2, r * 2, T * 0.2); ctx.stroke();
  }
}

function drawGust() { // rayas de viento sobre el claro
  const m = S.mm;
  if (!m || m.d || CALM || !(m.w > 0 || (m.g && m.l < Sim.MEMO.warn)) || !memoOn()) return;
  ctx.strokeStyle = 'rgba(255,255,255,' + (m.w > 0 ? 0.55 : 0.2) + ')'; ctx.lineWidth = T * 0.05; ctx.lineCap = 'round';
  for (let j = 0; j < 14; j++) {
    const x = level.L.memo.x0 + (hash(j, 5) * 15 + time * (m.w > 0 ? 16 : 6)) % 15, y = 1.4 + hash(j, 9) * 10;
    ctx.beginPath(); ctx.moveTo((x - 1.4) * T, y * T); ctx.quadraticCurveTo((x - 0.7) * T, (y - 0.18) * T, x * T, y * T); ctx.stroke();
  }
}

// Reloj, bajo los stickers. Devuelve cuánto baja los avisos.
function drawMemoClock(s, top) {
  const m = S.mm;
  if (!memoOn()) { memoWas = 0; return 0; }
  const low = m.g && m.l < Sim.MEMO.warn && !(m.w > 0), sec = Math.ceil(m.l);
  if (low && !paused && sec !== memoWas) tone(sec <= 5 ? 880 : 620, 0.08, 'triangle', 0.12);
  memoWas = sec;
  const w = Math.min(VW * 0.4, 300), h = s * 1.15, x = VW / 2 - w / 2, y = top + s * 2.3, k = m.w > 0 ? 0 : m.l / m.t;
  ctx.fillStyle = 'rgba(12,38,37,.85)'; roundRect(x, y, w, h, h / 2); ctx.fill();
  if (k > 0.02) { ctx.fillStyle = low ? (Math.sin(time * 12) > 0 ? '#ff5a4d' : '#ff8a6b') : '#e0a21f'; roundRect(x + 2, y + 2, Math.max(h - 4, (w - 4) * k), h - 4, h / 2 - 2); ctx.fill(); }
  const found = m.c.filter(c => c > 100).length / 2, t = m.w > 0 ? '¡Viento!' : sec + ' s   ·   ' + found + ' de ' + m.c.length / 2;
  ctx.font = 'bold ' + Math.round(s * 0.85) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  ctx.strokeStyle = '#12302f'; ctx.lineWidth = 4; ctx.strokeText(t, VW / 2, y + h * 0.76); ctx.fillStyle = '#fff'; ctx.fillText(t, VW / 2, y + h * 0.76);
  return s * 1.5;
}

function memoPair(e) {
  for (const q of [e.a, e.b]) { fxRing(q.x, q.y, 1.1, 0.4, '255,226,120'); fxSpray(q.x, q.y, ['#fff', '#ffe066', '#ffb84d'], 9, 4, { k: 'star', r: 0.11, d: 0.7 }); }
}
function memoGale() {
  shake = 0.3;
  const m = level.L.memo, w = (m.cols - 1) * m.dx, h = (m.rows - 1) * m.dy;
  for (let i = 0; i < 40; i++) fxBit(m.x + Math.random() * w, m.y + Math.random() * h, { vx: 4 + Math.random() * 6, vy: -2 + Math.random() * 3, c: pickOf(['#f0a550', '#c9772f', '#ffd98a']), r: 0.1, d: 1.4 });
}
function gale(d, v) { // ruido suave que sube y baja, como una ráfaga
  if (!AC || !soundOn) return;
  const n = (AC.sampleRate * d) | 0, b = AC.createBuffer(1, n, AC.sampleRate), a = b.getChannelData(0);
  for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1;
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(), t = AC.currentTime;
  s.buffer = b; f.type = 'bandpass'; f.Q.value = 1.2;
  f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(1100, t + d * 0.5); f.frequency.linearRampToValueAtTime(250, t + d);
  g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(v, t + d * 0.4); g.gain.linearRampToValueAtTime(0.001, t + d);
  s.connect(f); f.connect(g); g.connect(master); s.start();
}
