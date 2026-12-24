'use strict';
// Personajes de la familia, dibujados con código (sin imágenes): drawPlayer, drawFran, persona (cuento y noticiero) y drawRescoldito.
// Usa de game.js y fx.js: ctx, T, time, S, me, PCOL, fx, fxArm, drawWand, drawMush.
// Unidades: 1 = una casilla. El (0,0) de cada figura es la posición de la jugadora.

const PJ = [
  { skin: '#deac82', sombra: '#c48d65', hair: '#1f1820', brillo: '#51465c', boca: '#8f4236', k: 0.95 }, // Angela
  { skin: '#eec09a', sombra: '#d69f78', hair: '#1c151b', brillo: '#54465a', boca: '#a03a45', k: 1.08 }, // Gabriela
  { skin: '#f2c9a4', sombra: '#d9a67c', hair: '#8f4522', brillo: '#c97a4c', boca: '#a04a3a', k: 0.95 }, // la amiga (solo en el cuento)
];
const PINCHE = '#6fd0ff'; // el mismo pinche para la Fran y para Rescoldito
const LAPICES = ['#e63946', '#ffb703', '#2a9d8f', '#4aa8ff', '#b96bff'];

// Ropa de Angela: 'uni' = uniforme, 'adv' = aventurera. En el bosque siempre va de aventurera;
// el cambio ocurre en el cuento. tj = segundos desde que empezó.
const TRAJE_DUR = 3;

// ---------- ayudas de dibujo ----------
const clamp01 = v => Math.max(0, Math.min(1, v));
const suave = v => { v = clamp01(v); return v * v * (3 - 2 * v); };
function enUnidades(x, y, k, f) { ctx.save(); ctx.translate(x, y); ctx.scale(T * k, T * k); f(); ctx.restore(); }
let boceto = false; // true: papel blanco con contorno de lápiz
function forma(col, path) {
  ctx.beginPath(); path(); ctx.fillStyle = boceto ? '#fffdf5' : col; ctx.fill();
  if (boceto) { ctx.strokeStyle = '#5a4fcf'; ctx.lineWidth = 0.014; ctx.stroke(); }
}
function poli(...p) { ctx.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); ctx.closePath(); }
function linea(col, w, ...p) {
  const tr = () => { ctx.beginPath(); ctx.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); ctx.stroke(); };
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (boceto) { ctx.strokeStyle = '#5a4fcf'; ctx.lineWidth = w + 0.022; tr(); ctx.strokeStyle = '#fffdf5'; } else ctx.strokeStyle = col;
  ctx.lineWidth = w; tr();
}
function punto(col, x, y, r) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
function estrella(col, x, y, r) {
  ctx.fillStyle = col; ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * 0.35 : r; ctx.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); }
  ctx.fill();
}
function pinche(x, y, r, ang) { // pinche de pelo, con su florcita
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, 0, r * 1.5, r * 0.62, 0, 0, 7); ctx.fill();
  ctx.fillStyle = PINCHE; ctx.beginPath(); ctx.ellipse(0, 0, r * 1.25, r * 0.4, 0, 0, 7); ctx.fill();
  for (let i = 0; i < 5; i++) punto(PINCHE, -r * 0.8 + Math.cos(i * 1.257) * r * 0.42, Math.sin(i * 1.257) * r * 0.42, r * 0.34);
  punto('#fff', -r * 0.8, 0, r * 0.28);
  ctx.restore();
}

// ---------- ropa: piernas, cuerpo y brazos ----------
function ropa(i, tipo, o) {
  const C = PJ[i], w = o.walk, back = o.back;
  boceto = tipo === 'boceto';
  const est = boceto ? 'adv' : tipo;
  const pie = [w * 0.03, -w * 0.03], px = [-0.075, 0.075];
  // piernas
  for (let q = 0; q < 2; q++) {
    const x = px[q], y = pie[q];
    if (est === 'uni') { linea(C.skin, 0.075, x, 0.13, x, 0.17 + y); linea('#26325c', 0.08, x, 0.19 + y, x, 0.24 + y); forma('#15121a', () => ctx.ellipse(x, 0.268 + y, 0.058, 0.036, 0, 0, 7)); }
    else if (est === 'adv') { linea(C.skin, 0.075, x, 0.14, x, 0.18 + y); forma('#7a4a26', () => ctx.rect(x - 0.05, 0.185 + y, 0.1, 0.085)); forma('#a86b38', () => ctx.rect(x - 0.056, 0.175 + y, 0.112, 0.028)); forma('#5b3418', () => ctx.ellipse(x, 0.272 + y, 0.06, 0.03, 0, 0, 7)); }
    else { linea('#3c4a78', 0.08, x, 0.12, x, 0.23 + y); forma('#fff3e4', () => ctx.ellipse(x, 0.262 + y, 0.058, 0.034, 0, 0, 7)); }
  }
  // brazos: van detrás del cuerpo cuando está de espaldas
  const manga = est === 'uni' ? '#2b3868' : est === 'adv' ? '#fff3d6' : '#c23d54';
  const brazos = () => {
    for (const d of [-1, 1]) {
      if (o.cast && d === 1) continue;
      const mano = o.manos && o.manos[d < 0 ? 0 : 1];
      const hx = mano ? mano[0] : d * (o.carry ? 0.17 : 0.215), hy = mano ? mano[1] : o.carry ? -0.36 : 0.055 - d * w * 0.04;
      const cx = d * 0.135, cy = -0.08;
      const s = est === 'uni' ? 0.8 : 0.45; // qué tanto cubre la manga
      if (!boceto) linea(C.skin, 0.068, cx, cy, hx, hy); else linea('#fff', 0.068, cx, cy, hx, hy);
      linea(manga, 0.08, cx, cy, cx + (hx - cx) * s, cy + (hy - cy) * s);
    }
  };
  if (back) brazos();
  if (est === 'uni') {
    const falda = () => poli(-0.13, 0.02, 0.13, 0.02, 0.215, 0.165, -0.215, 0.165);
    forma('#3b4468', falda);
    ctx.save(); ctx.beginPath(); falda(); ctx.clip(); // escocés
    for (const x of [-0.13, -0.045, 0.045, 0.13]) { linea('#1f2747', 0.03, x * 0.8, 0.02, x * 1.35, 0.17); linea('#c9566a', 0.011, x * 0.8 + 0.022, 0.02, x * 1.35 + 0.026, 0.17); }
    linea('#8e9ac6', 0.01, -0.22, 0.085, 0.22, 0.085); linea('#c9566a', 0.011, -0.22, 0.13, 0.22, 0.13);
    ctx.restore();
    forma('#26325c', () => poli(-0.12, -0.13, 0.12, -0.13, 0.165, 0.065, -0.165, 0.065)); // chaqueta sin insignia
    if (!back) {
      forma('#fff', () => poli(-0.07, -0.135, 0.07, -0.135, 0, 0.0));
      forma('#4f7fd0', () => poli(-0.018, -0.115, 0.018, -0.115, 0.014, -0.03, 0, -0.005, -0.014, -0.03));
      linea('#4a5a96', 0.013, -0.075, -0.13, 0, 0.005, 0.075, -0.13); linea('#4a5a96', 0.011, 0, 0.005, 0, 0.06);
      punto('#8e9ac6', 0.022, 0.032, 0.01);
    } else linea('#1a2344', 0.012, 0, 0.0, 0, 0.06);
  } else if (est === 'adv') {
    forma('#4f8a5b', () => poli(-0.13, 0.05, 0.13, 0.05, 0.165, 0.165, 0.015, 0.165, 0, 0.12, -0.015, 0.165, -0.165, 0.165)); // short
    forma('#f2b632', () => poli(-0.125, -0.13, 0.125, -0.13, 0.155, 0.075, -0.155, 0.075)); // chaleco amarillo
    if (!back) {
      forma('#fff3d6', () => poli(-0.05, -0.13, 0.05, -0.13, 0.03, 0.06, -0.03, 0.06));
      linea('#8a5426', 0.045, -0.115, -0.11, 0.125, 0.045); // correa con lápices
      if (!boceto) LAPICES.forEach((c, k) => { const x = -0.085 + k * 0.045, y = -0.09 + k * 0.029; linea(c, 0.022, x + 0.012, y - 0.022, x - 0.012, y + 0.022); });
      linea('#6b3e1c', 0.035, -0.145, 0.075, 0.145, 0.075); forma('#ffe27a', () => ctx.rect(-0.025, 0.055, 0.05, 0.04));
      forma('#e6455e', () => poli(-0.095, -0.14, 0.095, -0.14, 0.02, -0.075, 0, -0.045, -0.02, -0.075)); // pañoleta
    } else { linea('#8a5426', 0.045, 0.115, -0.11, -0.125, 0.045); linea('#6b3e1c', 0.035, -0.145, 0.075, 0.145, 0.075); }
  } else { // Gabriela
    forma('#d9485f', () => poli(-0.125, -0.13, 0.125, -0.13, 0.215, 0.165, -0.215, 0.165));
    if (!back) {
      forma('#fffaf0', () => poli(-0.075, -0.12, 0.075, -0.12, 0.085, -0.02, 0.15, 0.0, 0.17, 0.15, -0.17, 0.15, -0.15, 0.0, -0.085, -0.02));
      linea('#e9d9c2', 0.012, -0.13, 0.0, 0.13, 0.0);
      forma('#c88a4a', () => ctx.ellipse(0, 0.083, 0.052, 0.036, 0, 0, 7)); forma('#7a3e14', () => ctx.rect(-0.05, 0.073, 0.1, 0.018)); forma('#e0a868', () => ctx.ellipse(0, 0.066, 0.052, 0.026, 0, 0, 7)); // alfajor bordado
    } else { // lazo del delantal
      linea('#fffaf0', 0.026, -0.16, 0.01, 0.16, 0.01);
      linea('#fffaf0', 0.022, 0, 0.015, -0.03, 0.09); linea('#fffaf0', 0.022, 0, 0.015, 0.03, 0.09);
      ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.ellipse(-0.045, 0.01, 0.04, 0.026, 0.3, 0, 7); ctx.ellipse(0.045, 0.01, 0.04, 0.026, -0.3, 0, 7); ctx.stroke();
    }
  }
  if (!back) brazos();
  boceto = false;
}
function ropaCambio(o, t) { // de uniforme a aventurera
  if (t <= 0 || t >= TRAJE_DUR) return ropa(0, t <= 0 ? 'uni' : 'adv', o);
  // Primero el lápiz sube y borra la ropa vieja; después baja y pinta la nueva.
  const A = -0.2, B = 0.31, sube = suave((t - 0.35) / 0.85), baja = suave((t - 1.35) / 0.85);
  const y = baja > 0 ? A + (B - A) * baja : B + (A - B) * sube;
  const banda = (y0, y1, tipo) => { if (y1 <= y0) return; ctx.save(); ctx.beginPath(); ctx.rect(-0.6, y0, 1.2, y1 - y0); ctx.clip(); ropa(0, tipo, o); ctx.restore(); };
  if (baja > 0) { banda(-0.6, y, 'adv'); banda(y, 0.6, 'boceto'); } else { banda(-0.6, y, 'uni'); banda(y, 0.6, 'boceto'); }
}
function magiaTraje(t) { // lápiz que da vueltas, cinta de colores y estrellas
  const A = -0.2, B = 0.31, sube = suave((t - 0.35) / 0.85), baja = suave((t - 1.35) / 0.85);
  if (t > 0.3 && t < 2.25) {
    const y = baja > 0 ? A + (B - A) * baja : B + (A - B) * sube, a = t * 11;
    LAPICES.forEach((c, k) => { ctx.strokeStyle = c; ctx.lineWidth = 0.022; ctx.lineCap = 'round'; ctx.beginPath(); ctx.ellipse(0, y + (k - 2) * 0.022, 0.31, 0.085, 0, a - 1.9, a - 0.08); ctx.stroke(); });
    drawWand(0, Math.cos(a) * 0.31 + 0.07, y + Math.sin(a) * 0.085 - 0.11, 0.17, 3.6);
  }
  const f = clamp01((t - 2.15) / 0.85);
  if (f > 0) {
    ctx.globalAlpha = 1 - f * f;
    for (let i = 0; i < 12; i++) { const a = i * 0.5236 + 0.2, r = 0.25 + 0.5 * Math.sqrt(f) * (i % 2 ? 1 : 0.75); estrella(LAPICES[i % 5], Math.cos(a) * r, -0.1 + Math.sin(a) * r, 0.075); }
    ctx.globalAlpha = 1;
  }
}

// ---------- pelo y cara ----------
const HY = -0.3; // centro de la cabeza
function peloAtras(i, o) { // melena que cae por detrás de los hombros
  const s = o.walk * 0.012, largo = [0.03, 0.09, -0.02][i], an = i === 1 ? 0.225 : 0.215;
  ctx.fillStyle = PJ[i].hair; ctx.beginPath();
  ctx.moveTo(-0.22, HY); ctx.bezierCurveTo(-an - 0.03, HY + 0.15, -an - 0.02 + s, largo - 0.08, -an + 0.02 + s, largo);
  ctx.quadraticCurveTo(s, largo + 0.03, an - 0.02 + s, largo); ctx.bezierCurveTo(an + 0.02 + s, largo - 0.08, an + 0.03, HY + 0.15, 0.22, HY); ctx.fill();
}
function mono(x, y, k) { // cinta blanca de Angela
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  for (const c of [['#a9b0cc', 0.016], ['#fff', 0]]) { ctx.fillStyle = c[0]; for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, c[1]); ctx.quadraticCurveTo(d * 0.06, -0.075 + c[1], d * 0.115, -0.045 + c[1]); ctx.quadraticCurveTo(d * 0.125, 0.02 + c[1], d * 0.1, 0.045 + c[1]); ctx.quadraticCurveTo(d * 0.05, 0.04 + c[1], 0, c[1]); ctx.fill(); } }
  punto('#e3e6f3', 0, 0.002, 0.026); ctx.restore();
}
function cabeza(i, o) {
  const C = PJ[i], fx = o.fx, s = o.walk * 0.012;
  if (!o.back && i === 0) mono(-0.06 - fx * 0.09, HY - 0.215, 0.95);
  punto(C.hair, 0, HY, 0.228);
  if (o.back) {
    peloAtras(i, o);
    ctx.strokeStyle = C.brillo; ctx.lineWidth = 0.016; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, HY, 0.165, -2.5, -1.75); ctx.stroke();
    for (const x of [-0.12, 0.12]) { ctx.beginPath(); ctx.moveTo(x, HY + 0.1); ctx.quadraticCurveTo(x * 1.15, HY + 0.2, x * 1.1 + s, i ? 0.03 : -0.03); ctx.stroke(); }
    if (i === 0) { // media cola
      ctx.fillStyle = '#2c2430'; ctx.beginPath(); ctx.moveTo(-0.04, HY - 0.02); ctx.quadraticCurveTo(-0.09 + s, HY + 0.13, s * 2, HY + 0.24); ctx.quadraticCurveTo(0.09 + s, HY + 0.13, 0.04, HY - 0.02); ctx.fill();
      mono(0, HY - 0.03, 1.15);
    }
    return;
  }
  const x = fx * 0.045;
  punto(C.skin, x, HY + 0.025, 0.182);
  // pelo de adelante
  ctx.fillStyle = C.hair; ctx.beginPath();
  if (i === 0) { // peinado hacia atrás, frente despejada
    ctx.moveTo(x - 0.19, HY + 0.05); ctx.quadraticCurveTo(x - 0.17, HY - 0.1, x - 0.01, HY - 0.125); ctx.quadraticCurveTo(x + 0.17, HY - 0.1, x + 0.19, HY + 0.05);
    ctx.lineTo(0.22, HY - 0.05); ctx.arc(0, HY, 0.228, -0.2, Math.PI + 0.2, true); ctx.closePath();
  } else if (i === 2) { // chasquilla
    ctx.moveTo(x - 0.19, HY + 0.07); ctx.quadraticCurveTo(x - 0.16, HY - 0.045, x, HY - 0.05); ctx.quadraticCurveTo(x + 0.16, HY - 0.045, x + 0.19, HY + 0.07);
    ctx.lineTo(0.22, HY - 0.05); ctx.arc(0, HY, 0.228, -0.2, Math.PI + 0.2, true); ctx.closePath();
  } else { // partidura al lado
    ctx.moveTo(x - 0.19, HY + 0.08); ctx.quadraticCurveTo(x - 0.17, HY - 0.07, x + 0.07, HY - 0.145); ctx.quadraticCurveTo(x + 0.17, HY - 0.07, x + 0.19, HY + 0.08);
    ctx.lineTo(0.22, HY - 0.05); ctx.arc(0, HY, 0.228, -0.2, Math.PI + 0.2, true); ctx.closePath();
  }
  ctx.fill();
  // mechones largos por delante de los hombros
  const fin = [-0.04, 0.05, -0.08][i];
  for (const d of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(d * 0.225, HY - 0.02); ctx.bezierCurveTo(d * 0.25, HY + 0.12, d * 0.235 + s, fin - 0.08, d * 0.19 + s, fin);
    ctx.bezierCurveTo(d * 0.13 + s, fin - 0.05, d * 0.165, HY + 0.15, x + d * 0.17, HY + 0.02); ctx.fill();
  }
  ctx.strokeStyle = C.brillo; ctx.lineWidth = 0.016; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, HY, 0.185, -2.45, -1.8); ctx.stroke();
  if (i === 2) { ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.ellipse(0.13, HY - 0.115, 0.055, 0.024, 0.6, 0, 7); ctx.fill(); }
  // cara
  const cara = o.cara || 'feliz', gafas = i === 1, enojo = cara === 'enojo';
  const ex = x + fx * 0.03, ey = HY + 0.035 + o.fy * 0.012;
  for (const d of [-1, 1]) punto(enojo ? 'rgba(235,50,50,.6)' : 'rgba(255,95,115,.38)', ex + d * 0.112, ey + 0.06, 0.034);
  if (gafas) { punto('rgba(255,255,255,.55)', ex - 0.078, ey, 0.062); punto('rgba(255,255,255,.55)', ex + 0.078, ey, 0.062); }
  const sep = gafas ? 0.078 : 0.07, ojo = cara === 'susto' ? 1.2 : 1;
  if (o.blink || o.duerme) { linea('#2b1d14', 0.018, ex - sep - 0.03, ey + 0.005, ex - sep + 0.03, ey + 0.005); linea('#2b1d14', 0.018, ex + sep - 0.03, ey + 0.005, ex + sep + 0.03, ey + 0.005); }
  else for (const d of [-1, 1]) { ctx.fillStyle = '#241519'; ctx.beginPath(); ctx.ellipse(ex + d * sep, ey, 0.03 * ojo, 0.036 * ojo, 0, 0, 7); ctx.fill(); punto('#fff', ex + d * sep + 0.01, ey - 0.013, 0.011); }
  if (!gafas) for (const d of [-1, 1]) { // cejas: [afuera, adentro]
    const [a, b] = { enojo: [0.085, 0.045], pena: [0.05, 0.08], susto: [0.075, 0.085], feliz: [0.064, 0.07] }[cara];
    linea(i === 2 ? '#6b3218' : C.hair, enojo ? 0.022 : 0.015, ex + d * 0.1, ey - a, ex + d * 0.04, ey - b);
  }
  else { // gafas grandes, un poco levantadas en las puntas
    ctx.strokeStyle = '#0f0c12'; ctx.lineWidth = 0.027; ctx.lineJoin = 'round';
    for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(ex + d * 0.016, ey - 0.04); ctx.lineTo(ex + d * 0.15, ey - 0.056); ctx.quadraticCurveTo(ex + d * 0.15, ey + 0.045, ex + d * 0.1, ey + 0.058); ctx.quadraticCurveTo(ex + d * 0.03, ey + 0.062, ex + d * 0.016, ey - 0.04); ctx.stroke(); }
    linea('#0f0c12', 0.024, ex - 0.018, ey - 0.026, ex + 0.018, ey - 0.026);
  }
  if (o.duerme) return;
  if (cara === 'susto') { ctx.fillStyle = '#7c2f2f'; ctx.beginPath(); ctx.ellipse(ex, ey + 0.1, 0.022, 0.03, 0, 0, 7); ctx.fill(); }
  else if (cara !== 'feliz') { ctx.strokeStyle = C.boca; ctx.lineWidth = 0.018; ctx.beginPath(); ctx.arc(ex, ey + 0.125, 0.04, Math.PI + 0.4, -0.4); ctx.stroke(); }
  else if (gafas) { ctx.fillStyle = '#fff'; ctx.strokeStyle = C.boca; ctx.lineWidth = 0.016; ctx.beginPath(); ctx.moveTo(ex - 0.058, ey + 0.085); ctx.quadraticCurveTo(ex, ey + 0.092, ex + 0.058, ey + 0.085); ctx.quadraticCurveTo(ex, ey + 0.15, ex - 0.058, ey + 0.085); ctx.fill(); ctx.stroke(); }
  else { ctx.strokeStyle = C.boca; ctx.lineWidth = 0.018; ctx.beginPath(); ctx.arc(ex, ey + 0.06, 0.042, 0.3, Math.PI - 0.3); ctx.stroke(); }
}

// ---------- la jugadora completa ----------
function drawPlayer(p, i) {
  const C = PJ[i], cx = p.x * T, cy = p.y * T, hasFran = S.fr === i;
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(cx, cy + T * 0.3, T * 0.25 * C.k, T * 0.08, 0, 0, 7); ctx.fill();
  if (p.d) { // cansada, durmiendo en el suelo
    ctx.save(); ctx.translate(cx - T * 0.02, cy + T * 0.12); ctx.rotate(1.45);
    const o = { fx: 0, fy: 0, walk: 0, back: false, duerme: true };
    enUnidades(0, 0, C.k, () => { peloAtras(i, o); ropa(i, i ? 'mama' : 'adv', o); cabeza(i, o); });
    ctx.restore();
    ctx.fillStyle = '#fff'; ctx.font = 'bold ' + Math.round(T * 0.3) + 'px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('z', cx + T * 0.3 + Math.sin(time * 2) * 3, cy - T * 0.3 - (time * 10 % 10));
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = T * 0.07; ctx.beginPath(); ctx.arc(cx, cy, T * 0.55, 0, 7); ctx.stroke();
    if (p.rv > 0) { ctx.strokeStyle = '#8affb5'; ctx.beginPath(); ctx.arc(cx, cy, T * 0.55, -Math.PI / 2, -Math.PI / 2 + p.rv * Math.PI * 2); ctx.stroke(); }
    else { ctx.fillStyle = '#fff'; ctx.font = Math.round(T * 0.28) + 'px sans-serif'; ctx.fillText('¡Ayuda!', cx, cy - T * 0.75 + Math.sin(time * 4) * 3); }
    return;
  }
  if (p.iv && Math.floor(time * 14) % 2) ctx.globalAlpha = 0.4;
  const arm = p.ca ? null : fx.arms[i]; // atacando: el brazo lo dibuja fxArm
  const walk = p.m ? Math.sin(time * 14 + i) : 0;
  const by = cy - Math.abs(walk) * 0.04 * T;
  const back = p.fy < -0.5; // de espaldas
  const o = { fx: p.fx, fy: p.fy, walk, back, carry: p.c, cast: (p.ca || arm) && !p.c, blink: (Math.floor(time * 10) + i * 17) % 37 === 0 };
  if (arm && back) fxArm(i, cx, by, p, arm); // de espaldas, el brazo queda detrás
  // La escala se afirma en los pies para que ninguna flote
  enUnidades(cx, by + T * 0.28 * (1 - C.k), C.k, () => {
    if (!back) peloAtras(i, o);
    if (hasFran && !back) guagua(p.fx > 0.3 ? -0.27 : p.fx < -0.3 ? 0.27 : -0.27, HY + 0.07, false);
    ropa(i, i ? 'mama' : 'adv', o);
    if (!p.c && !p.ca && !arm) drawWand(i, 0.24, 0.02 - walk * 0.04, 0.2, 0.35);
    cabeza(i, o);
    if (hasFran && back) guagua(0, -0.1, true);
    if (p.ca) { // hechizo: varita en alto, dando vueltas
      const a = time * 9, wx = 0.34 + Math.cos(a) * 0.07, wy = -0.32 + Math.sin(a) * 0.07;
      linea(C.skin, 0.068, 0.135, -0.08, wx, wy + 0.08); drawWand(i, wx, wy, 0.34, 0.3);
    }
  });
  if (p.c) drawMush(cx, by - T * (i ? 0.78 : 0.68), true);
  if (arm && !back) fxArm(i, cx, by, p, arm);
  ctx.globalAlpha = 1;
  const ny = by - T * (i ? 0.7 : 0.62) - (p.c ? T * 0.3 : 0);
  ctx.font = 'bold ' + Math.max(12, Math.round(T * 0.24)) + 'px sans-serif'; ctx.textAlign = 'center';
  if (p.dr) { ctx.font = Math.round(T * 0.4) + 'px sans-serif'; ctx.fillText('✏️', cx + T * 0.4, ny + T * 0.1 + Math.sin(time * 9) * T * 0.06); ctx.font = 'bold ' + Math.max(12, Math.round(T * 0.24)) + 'px sans-serif'; }
  if (p.n) { ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillText(p.n, cx + 1, ny + 1); ctx.fillStyle = PCOL[i].name; ctx.fillText(p.n, cx, ny); }
  if (S.so && i === me) { ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.moveTo(cx - T * 0.08, ny - T * 0.3); ctx.lineTo(cx + T * 0.08, ny - T * 0.3); ctx.lineTo(cx, ny - T * 0.2); ctx.fill(); }
}

// ---------- personas del cuento y del noticiero ----------
// (x, y) = centro de la cabeza; z = su radio, en píxeles. look: -1 izquierda, 1 derecha. cara: feliz | enojo | pena | susto.
// manos: [izq, der], en radios desde la cabeza. ropa: 'colegio' (uniforme sin insignia) o 'aventura'.
// cambio: segundos desde que Angela empezó a cambiarse de ropa
function persona(quien, x, y, z, { look = 0, cara = 'feliz', manos, ropa: r = 'aventura', cambio = null } = {}) {
  const i = { angela: 0, gabriela: 1, amiga: 2 }[quien], k = z * 5.6;
  const o = { fx: look, fy: 0, walk: 0, back: false, cara, manos: manos && manos.map(([a, b]) => [a * 0.18, HY + b * 0.145]) };
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.translate(0, -HY);
  peloAtras(i, o);
  if (cambio !== null) ropaCambio(o, cambio); else ropa(i, i === 1 ? 'mama' : r === 'colegio' ? 'uni' : 'adv', o);
  cabeza(i, o);
  if (cambio > 0 && cambio < TRAJE_DUR) magiaTraje(cambio);
  ctx.restore();
}

// ---------- la Fran ----------
// En unidades; (x, y) = centro de la cabeza. Cachetona, seria y con su pinche.
function guagua(x, y, onBack) {
  const g = Math.sin(time * 3) * 0.008;
  ctx.save(); ctx.translate(x, y);
  forma('#f3a9c4', () => ctx.ellipse(0, 0.17, 0.135, 0.12, 0, 0, 7)); // portabebé
  forma('#bfdcf5', () => ctx.ellipse(0, 0.125, 0.115, 0.075, 0, 0, 7)); // pilucho celeste
  ctx.translate(g, 0); ctx.scale(1.2, 1.2);
  if (onBack) punto('#6a5260', 0, -0.012, 0.138); // borde claro, para que no se pierda sobre el pelo de quien la lleva
  punto('#33222a', 0, -0.012, 0.128); // pelo corto
  ctx.strokeStyle = '#33222a'; ctx.lineWidth = 0.02; ctx.lineCap = 'round';
  for (const a of [-0.35, 0, 0.35]) { ctx.beginPath(); ctx.moveTo(a * 0.12, -0.12); ctx.quadraticCurveTo(a * 0.16, -0.15, a * 0.26 + 0.02, -0.163); ctx.stroke(); }
  if (onBack) { ctx.strokeStyle = '#6a5260'; ctx.lineWidth = 0.012; ctx.beginPath(); ctx.arc(0, -0.01, 0.09, -2.4, -1.5); ctx.stroke(); pinche(-0.075, -0.07, 0.034, -0.6); ctx.restore(); return; }
  forma('#f6cdae', () => { ctx.ellipse(0, 0.022, 0.108, 0.098, 0, 0, 7); });
  forma('#f6cdae', () => { ctx.ellipse(-0.052, 0.052, 0.07, 0.06, 0, 0, 7); ctx.ellipse(0.052, 0.052, 0.07, 0.06, 0, 0, 7); }); // cachetes
  punto('rgba(255,110,130,.4)', -0.075, 0.056, 0.03); punto('rgba(255,110,130,.4)', 0.075, 0.056, 0.03);
  ctx.fillStyle = '#33222a'; ctx.beginPath(); ctx.moveTo(-0.112, 0.0); ctx.quadraticCurveTo(-0.08, -0.06, 0.03, -0.062); ctx.quadraticCurveTo(0.09, -0.055, 0.112, 0.0); ctx.quadraticCurveTo(0.12, -0.13, 0, -0.135); ctx.quadraticCurveTo(-0.12, -0.13, -0.112, 0); ctx.fill();
  for (const d of [-1, 1]) { punto('#20141a', d * 0.047, 0.012, 0.022); punto('#fff', d * 0.047 + 0.008, 0.004, 0.008); linea('#4a3038', 0.012, d * 0.07, -0.031, d * 0.03, -0.031); } // ceño serio
  ctx.strokeStyle = '#a8524e'; ctx.lineWidth = 0.014; ctx.beginPath(); ctx.arc(0, 0.108, 0.036, Math.PI + 0.95, -0.95); ctx.stroke(); // trompita
  pinche(-0.078, -0.078, 0.036, -0.6);
  ctx.restore();
}
// En píxeles; la usan también el sticker "Fran despierta" y el cuento
function drawFran(x, y, onBack) { enUnidades(x, y, 1, () => guagua(0, 0, onBack)); }

// ---------- Rescoldito ----------
// (cx, cy) = entre los pies, en píxeles. e.fx: hacia dónde mira (-1 o 1); e.m: camina;
// e.a: 'hambre' (sospechoso, le suena la guata) | 'feliz' | 'ruge'
function drawRescoldito(cx, cy, e = {}) {
  const N = '#ee7440', N2 = '#d2562c', N3 = '#a83a22', P = '#ffe2b0', w = e.m ? Math.sin(time * 8) : 0, r = Math.sin(time * 2.2), a = e.a || 'hambre';
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(cx, cy, T * 0.72, T * 0.15, 0, 0, 7); ctx.fill();
  const tiembla = a === 'ruge' ? Math.sin(time * 45) * 0.012 : 0;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(T * (e.fx < 0 ? -1 : 1), T); ctx.translate(tiembla, 0);
  // cola
  ctx.fillStyle = N2; ctx.beginPath(); ctx.moveTo(-0.2, -0.62); ctx.quadraticCurveTo(-0.72, -0.42, -1.0, -0.62 + r * 0.06); ctx.quadraticCurveTo(-0.85, -0.08, -0.15, -0.12); ctx.fill();
  for (let i = 0; i < 3; i++) forma(N3, () => { const x = -0.44 - i * 0.18, y = -0.51 + i * 0.012 + r * 0.02 * i; poli(x - 0.06, y + 0.03, x - 0.02, y - 0.09, x + 0.07, y + 0.01); });
  // patas
  for (const d of [-1, 1]) { const y = Math.max(0, d * w) * -0.08; forma(N2, () => ctx.ellipse(d * 0.24, -0.16 + y, 0.18, 0.2, 0, 0, 7)); forma(N, () => ctx.ellipse(d * 0.24 + 0.05, -0.05 + y, 0.2, 0.085, 0, 0, 7)); for (const k of [0.05, 0.13, 0.2]) punto('#fff3dc', d * 0.24 + k, -0.03 + y, 0.028); }
  // cuerpo y guata
  const res = 1 + r * 0.015;
  forma(N, () => ctx.ellipse(0, -0.45, 0.42 * res, 0.4, 0, 0, 7));
  forma(P, () => ctx.ellipse(0.08, -0.4, 0.28 * res, 0.29, 0, 0, 7));
  for (const y of [-0.5, -0.4, -0.3]) linea('#edc587', 0.016, -0.08, y, 0.24, y);
  // cabeza
  ctx.save(); ctx.translate(0.08, -0.98 + r * 0.012 - Math.abs(w) * 0.02); if (a === 'ruge') ctx.rotate(-0.12);
  for (let i = 0; i < 3; i++) forma(N3, () => { const q = 2.75 + i * 0.4; poli(Math.cos(q) * 0.4, Math.sin(-q) * 0.33, Math.cos(q + 0.16) * 0.54, Math.sin(-q - 0.16) * 0.45, Math.cos(q + 0.32) * 0.4, Math.sin(-q - 0.32) * 0.33); });
  if (a === 'ruge') { forma(N2, () => ctx.ellipse(0.12, 0.3, 0.31, 0.12, 0.08, 0, 7)); forma('#7c1f2c', () => ctx.ellipse(0.13, 0.19, 0.31, 0.14, 0.05, 0, 7)); forma('#ff8d92', () => ctx.ellipse(0.14, 0.26, 0.17, 0.055, 0.05, 0, 7)); }
  forma(N, () => ctx.ellipse(0, -0.05, 0.42, 0.34, 0, 0, 7));
  forma(N, () => ctx.ellipse(0.13, 0.08, 0.39, 0.2, 0, 0, 7)); // hocico
  punto(N3, 0.32, -0.02, 0.022); punto(N3, 0.2, -0.035, 0.022);
  punto('rgba(255,70,80,.35)', -0.2, 0.1, 0.07); punto('rgba(255,70,80,.35)', 0.4, 0.09, 0.055);
  // boca y dientes
  if (a !== 'ruge') { ctx.strokeStyle = '#7c2a1c'; ctx.lineWidth = 0.022; ctx.lineCap = 'round'; ctx.beginPath(); if (a === 'feliz') { ctx.moveTo(-0.12, 0.12); ctx.quadraticCurveTo(0.14, 0.29, 0.43, 0.11); } else { ctx.moveTo(-0.12, 0.2); ctx.quadraticCurveTo(0.14, 0.12, 0.42, 0.18); } ctx.stroke(); }
  const dy = a === 'feliz' ? 0.185 : a === 'ruge' ? 0.225 : 0.16;
  for (const x of a === 'ruge' ? [-0.06, 0.06, 0.18, 0.3] : [0.02, 0.27]) forma('#fff', () => poli(x - 0.032, dy, x + 0.032, dy, x, dy + 0.08));
  if (a === 'hambre') { const g = (time * 0.5) % 1; ctx.fillStyle = '#9adcff'; ctx.beginPath(); ctx.ellipse(0.38, 0.23 + g * 0.1, 0.022, 0.03 + g * 0.025, 0, 0, 7); ctx.fill(); }
  // ojos
  const bl = Math.floor(time * 10) % 43 === 0;
  for (const x of [-0.08, 0.2]) {
    if (bl || a === 'feliz') { ctx.strokeStyle = '#3a1512'; ctx.lineWidth = 0.028; ctx.beginPath(); ctx.arc(x, -0.13, 0.06, Math.PI + 0.25, -0.25); ctx.stroke(); }
    else { punto('#fff', x, -0.15, 0.092); punto('#2a1216', x + 0.02, -0.135, 0.054); punto('#fff', x + 0.038, -0.158, 0.019); }
  }
  if (a !== 'feliz') { const v = a === 'ruge' ? 1 : -1; linea(N3, 0.034, -0.17, -0.265 - v * 0.018, 0, -0.265 + v * 0.018); linea(N3, 0.034, 0.12, -0.265 + v * 0.018, 0.29, -0.265 - v * 0.018); }
  // mechón y pinche, como los de la Fran
  ctx.strokeStyle = '#33222a'; ctx.lineWidth = 0.042;
  for (const d of [-0.09, -0.02, 0.05]) { ctx.beginPath(); ctx.moveTo(0.02 + d * 0.6, -0.365); ctx.quadraticCurveTo(0.02 + d, -0.47, 0.06 + d * 1.9, -0.5 + Math.abs(d) * 0.3); ctx.stroke(); }
  pinche(-0.1, -0.36, 0.075, -0.35);
  ctx.restore();
  // bracitos
  const br = a === 'feliz' ? -0.16 + Math.sin(time * 9) * 0.03 : 0.07;
  linea(N2, 0.085, 0.24, -0.56, 0.38, -0.56 + br); linea(N2, 0.085, -0.17, -0.56, -0.05, -0.54 + br);
  punto('#fff3dc', 0.41, -0.56 + br, 0.02); punto('#fff3dc', -0.02, -0.54 + br, 0.02);
  if (a === 'hambre') { ctx.strokeStyle = 'rgba(150,80,40,' + (0.45 + r * 0.35) + ')'; ctx.lineWidth = 0.022; ctx.beginPath(); for (let k = 0; k <= 12; k++) ctx.lineTo(-0.04 + k * 0.02, -0.25 + Math.sin(k * 1.6 + time * 6) * 0.025); ctx.stroke(); } // guata que suena
  ctx.restore();
}
