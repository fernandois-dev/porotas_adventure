'use strict';
// Portada del juego: el bosque al atardecer, el título y las dos aventureras. Solo dibuja, en el lienzo del juego,
// mientras no se está jugando. Los lugares salen de los elementos del menú (index.html), así calza en cualquier pantalla.

const LETRA = '"Fredoka","Trebuchet MS",sans-serif';
const HSL = (h, s, l, a = 1) => 'hsla(' + h + ',' + s + '%,' + l + '%,' + a + ')';
let fondo = null, portadaT = 0, salto = [9, 9]; // salto: segundos desde que tocaron a cada una
const portadaOn = () => ['sMenu', 'sHost', 'sJoin'].some(id => $(id).classList.contains('on'));

// suelo del claro donde están paradas, y cerro de más atrás
const suelo = x => VH * (VW > VH ? 0.74 : 0.55) + Math.sin(x / VW * 3.1 + 0.5) * -VH * 0.03;
const cerro = x => suelo(x) - VH * (VW > VH ? 0.13 : 0.07) + Math.sin(x / VW * 7 + 2) * VH * 0.025;

function relleno(f, y1, color) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, y1);
  for (let x = 0; x <= VW + 8; x += 8) ctx.lineTo(x, f(x));
  ctx.lineTo(VW + 8, y1); ctx.fill();
}
function arbol(x, y, z, h, l) { // copa redonda en tres tonos, iluminada desde el sol
  ctx.fillStyle = HSL(18, 38, l * 0.5); roundRect(x - z * 0.1, y - z * 0.5, z * 0.2, z * 0.55, z * 0.06); ctx.fill();
  for (const [a, b, r, d] of [[0, -0.85, 0.52, 0], [-0.34, -0.62, 0.36, -4], [0.34, -0.62, 0.36, -3], [-0.08, -1.0, 0.34, 6], [0.12, -1.12, 0.17, 13]]) circ(x + a * z, y + b * z, r * z, HSL(h, 42, l + d));
}
function pintarFondo() {
  const c = document.createElement('canvas');
  c.width = Math.round(VW * DPR); c.height = Math.round(VH * DPR);
  withCtx(c, DPR, () => {
    const u = Math.min(VW, VH), sx = VW * (VW > VH ? 0.33 : 0.5), sy = cerro(sx) - u * 0.17;
    const g = ctx.createLinearGradient(0, 0, 0, suelo(0));
    [[0, '#3b2f7d'], [0.32, '#8a4a9e'], [0.62, '#f07f7c'], [0.85, '#ffc071'], [1, '#ffe3a0']].forEach(([p, q]) => g.addColorStop(p, q));
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    for (let k = 0; k < 46; k++) circ(hash(k, 3) * VW, hash(k, 8) * VH * 0.32, 0.6 + hash(k, 5) * 1.1, 'rgba(255,246,214,' + (0.3 + hash(k, 6) * 0.6) + ')');
    const s = ctx.createRadialGradient(sx, sy, 0, sx, sy, u * 0.8);
    s.addColorStop(0, 'rgba(255,240,180,.95)'); s.addColorStop(0.25, 'rgba(255,214,130,.55)'); s.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = s; ctx.fillRect(0, 0, VW, VH);
    circ(sx, sy, u * 0.2, '#fff3c4');
    // montañas lejanas y copas a contraluz
    relleno(x => cerro(x) - u * (0.1 + 0.09 * Math.abs(Math.sin(x / u * 2.3 + 1)) + 0.03 * Math.sin(x / u * 9)), VH, '#b0658f');
    relleno(x => cerro(x) - u * (0.05 + 0.035 * Math.abs(Math.sin(x / u * 11))), VH, '#6d4a86');
    relleno(cerro, VH, '#3f8a63');
    const n = Math.ceil(VW / (u * 0.17));
    for (let k = 0; k <= n; k++) { // bosque del cerro; al centro queda abierto para ver el sol
      const x = (k + hash(k, 2) * 0.5) / n * VW, z = u * (0.2 + hash(k, 4) * 0.1);
      if (Math.abs(x - sx) > u * 0.3) arbol(x, cerro(x) + u * 0.03, z, 158 + hash(k, 7) * 14, 24 + hash(k, 9) * 7);
    }
    const p = ctx.createLinearGradient(0, suelo(sx) - 10, 0, VH);
    p.addColorStop(0, '#8fcb5c'); p.addColorStop(0.35, '#4f9d4b'); p.addColorStop(1, '#1f5b43');
    relleno(suelo, VH, p);
    // sendero hacia el sol
    ctx.fillStyle = 'rgba(255,226,160,.5)'; ctx.beginPath(); ctx.moveTo(sx - u * 0.03, suelo(sx) + 1); ctx.quadraticCurveTo(sx - u * 0.02, VH * 0.86, sx - u * 0.36, VH); ctx.lineTo(sx + u * 0.3, VH); ctx.quadraticCurveTo(sx + u * 0.1, VH * 0.86, sx + u * 0.03, suelo(sx) + 1); ctx.fill();
    for (let k = 0; k < VW * VH / 5200; k++) { // pasto y flores
      const x = hash(k, 11) * VW, y = suelo(x) + 8 + hash(k, 12) * (VH - suelo(x)), z = u * 0.02 * (0.7 + (y - suelo(x)) / VH * 2);
      if (hash(k, 13) < 0.7) { ctx.strokeStyle = 'rgba(210,240,140,.35)'; ctx.lineWidth = z * 0.22; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - z * 0.4, y - z); ctx.lineTo(x, y); ctx.lineTo(x + z * 0.4, y - z * 0.9); ctx.stroke(); continue; }
      for (let a = 0; a < 5; a++) circ(x + Math.cos(a * 1.257) * z * 0.36, y + Math.sin(a * 1.257) * z * 0.36, z * 0.27, ['#ffd1ea', '#fff0a0', '#cfe6ff'][k % 3]);
      circ(x, y, z * 0.2, '#ffab3d');
    }
    // ramas oscuras que enmarcan la escena
    for (const [d, col] of [[0.05, '#1d5a52'], [0.015, '#174a48'], [-0.03, '#113a3d']]) for (const e of [0, 1]) for (let k = 0; k < 26; k++) {
      const y = VH * k / 25, o = u * (d + 0.035 * Math.sin(k * 1.3 + e * 2) + 0.05 * Math.abs(k / 25 - 0.55)), x = e ? VW - o : o, q = (e ? -1 : 1) * (0.3 + hash(k, 24 + e) * 0.9);
      oval(x, y, u * 0.062, u * 0.03, col, q); // hojas
      ctx.fillStyle = col; ctx.fillRect(e ? x : 0, y - VH / 40, e ? VW - x : x, VH / 20);
    }
  });
  fondo = { c, w: VW, h: VH, d: DPR };
}

// arcoíris que Angela dibuja sobre el cielo cuando se abre la portada
function arcoiris(x0, y0, x1, y1, k) {
  const u = Math.min(VW, VH), pt = q => [x0 + (x1 - x0) * q, y0 + (y1 - y0) * q - Math.sin(q * Math.PI) * u * 0.13];
  ctx.lineCap = 'round'; ctx.lineWidth = u * 0.013;
  RAINBOW.forEach((c, i) => {
    ctx.strokeStyle = c; ctx.globalAlpha = 0.85; ctx.beginPath();
    for (let q = 0; q <= k + 0.001; q += 0.02) { const [x, y] = pt(q); ctx.lineTo(x, y + i * u * 0.012 + Math.sin(q * 60 + i) * 0.8); }
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
  const [x, y] = pt(k);
  if (k < 1) for (let i = 0; i < 3; i++) star(x + Math.sin(time * 9 + i * 2) * u * 0.04, y + Math.cos(time * 11 + i * 2) * u * 0.04, u * 0.02, u * 0.008);
}

function titulo(r) { // cada letra de un color de lápiz, y "Adventure" en una tabla de madera
  const h = r.height, cx = r.left + r.width / 2;
  const linea = (m, size, y, col, sep) => {
    ctx.font = '700 ' + size + 'px ' + LETRA; ctx.textAlign = 'left'; ctx.lineJoin = 'round';
    const ls = [...m], ws = ls.map(q => ctx.measureText(q).width + sep), x0 = cx - ws.reduce((a, b) => a + b, 0) / 2;
    for (const capa of [0, 1, 2]) ls.forEach((q, i) => { // por capas, para que el borde de una letra no tape a la de al lado
      const e = Math.min(1, Math.max(0, portadaT * 2.6 - i * 0.12)), pop = CALM ? 1 : e < 1 ? 1 - Math.pow(1 - e, 3) * Math.cos(e * 9) : 1;
      const b = CALM ? 0 : Math.sin(time * 2 + i * 0.7) * size * 0.018, x = x0 + ws.slice(0, i).reduce((a, b) => a + b, 0), w = -ws[i] / 2 + sep / 2;
      ctx.save(); ctx.translate(x + ws[i] / 2, y + b); ctx.rotate(Math.sin(i * 2.4 + 1) * 0.06); ctx.scale(pop, pop);
      if (capa < 2) { ctx.strokeStyle = capa ? '#fffaf0' : '#33205e'; ctx.lineWidth = size * (capa ? 0.13 : 0.25); ctx.strokeText(q, w, capa ? 0 : size * 0.05); }
      else { ctx.fillStyle = col(i); ctx.fillText(q, w, 0); }
      ctx.restore();
    });
  };
  const s1 = Math.min(h * 0.62, r.width / 5.2), s2 = s1 * 0.5, y1 = r.top + (h - s1 * 1.6) / 2 + s1 * 0.86, y2 = y1 + s1 * 0.64;
  linea("Porota's", s1, y1, i => ['#f0384a', '#ff8a2b', '#f5b400', '#3fae4d', '#2f8ff0', '#a94fd0', '#f0384a', '#ff8a2b'][i], s1 * 0.075);
  ctx.font = '700 ' + s2 + 'px ' + LETRA;
  const w = ctx.measureText('Adventure').width + s2 * 1.5;
  ctx.save(); ctx.translate(cx, y2 - s2 * 0.34); ctx.rotate(-0.025);
  ctx.fillStyle = '#33205e'; roundRect(-w / 2 - 3, -s2 * 0.62 + 1, w + 6, s2 * 1.3, s2 * 0.3); ctx.fill();
  ctx.fillStyle = '#a8672f'; roundRect(-w / 2, -s2 * 0.62, w, s2 * 1.18, s2 * 0.26); ctx.fill();
  ctx.fillStyle = '#c98645'; roundRect(-w / 2 + 2, -s2 * 0.6, w - 4, s2 * 0.98, s2 * 0.24); ctx.fill();
  ctx.strokeStyle = 'rgba(110,60,20,.35)'; ctx.lineWidth = 1.5;
  for (const q of [-0.3, 0.02, 0.26]) { ctx.beginPath(); ctx.moveTo(-w * 0.44, s2 * q); ctx.quadraticCurveTo(0, s2 * (q + 0.1), w * 0.44, s2 * q); ctx.stroke(); }
  for (const e of [-1, 1]) circ(e * (w / 2 - s2 * 0.32), 0, s2 * 0.08, '#5b3517');
  ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#5b3517'; ctx.lineWidth = s2 * 0.16; ctx.strokeText('Adventure', 0, s2 * 0.32); ctx.fillStyle = '#fff3cf'; ctx.fillText('Adventure', 0, s2 * 0.32);
  ctx.restore();
}

function medidas(i, r) {
  const tag = Math.max(26, r.height * 0.16) + 12;
  return { cx: r.left + r.width / 2, fy: r.bottom - tag, z: Math.min((r.height - tag) / 4.9, r.width / (VW > VH ? 3.4 : 4.1)) * (myChar === i ? 1 : 0.86) };
}
function heroina(i, r) { // la elegida queda más grande, con luz y estrellas
  const on = myChar === i, { cx, fy, z } = medidas(i, r), t = salto[i];
  const sal = CALM || t > 0.5 ? 0 : Math.sin(t / 0.5 * Math.PI) * z * 0.7, res = CALM ? 0 : Math.sin(time * 2.4 + i * 2) * z * 0.04;
  if (on) {
    const g = ctx.createRadialGradient(cx, fy - z * 2, 0, cx, fy - z * 2, z * 3.6);
    g.addColorStop(0, 'rgba(255,248,200,.75)'); g.addColorStop(1, 'rgba(255,235,150,0)');
    ctx.fillStyle = g; ctx.fillRect(cx - z * 4, fy - z * 6, z * 8, z * 8);
    ctx.strokeStyle = 'rgba(255,238,150,.9)'; ctx.lineWidth = z * 0.12; ctx.beginPath(); ctx.ellipse(cx, fy, z * 1.75, z * 0.45, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = '#fff3a8';
    for (let k = 0; k < 4; k++) { const a = time * 0.9 + k * 1.57; star(cx + Math.cos(a) * z * 2, fy - z * 2 + Math.sin(a * 1.3) * z * 1.7, z * 0.17, z * 0.07); }
  }
  oval(cx, fy, z * 1.25 * (1 - sal / z * 0.3), z * 0.3, 'rgba(20,40,40,.4)');
  const y = fy - z * PIES - sal + res;
  if (i === 1) { T = z * 5.6 * 1.05; drawFran(cx - z * 1.45, y + z * 0.35, false); }
  persona(i ? 'gabriela' : 'angela', cx, y, z, { look: i ? -0.3 : 0.3, manos: i ? [[-1.3, 2.2], [1.7, 1.1]] : [[-1.1, 2.4], [1.9, 0.7]] });
  drawWand(i, cx + z * (i ? 1.85 : 2.05), y + z * (i ? 0.45 : 0.1), z * 1.5, 0.35);
}
const PIES = 2.95; // de la cabeza a los pies, en radios de cabeza

function framePortada(dt) {
  portadaT += dt; salto = salto.map(t => t + dt);
  if (!fondo || fondo.w !== VW || fondo.h !== VH || fondo.d !== DPR) pintarFondo();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(fondo.c, 0, 0);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const oT = T, u = Math.min(VW, VH), land = VW > VH, mv = CALM ? 0 : time;
  for (let k = 0; k < 4; k++) { // nubes
    const w = u * (0.2 + hash(k, 31) * 0.12), x = (hash(k, 32) * VW + mv * (4 + k * 2)) % (VW + w * 2) - w, y = VH * (0.07 + k * 0.075);
    ctx.globalAlpha = 0.35; for (const [a, b, r] of [[-0.4, 0, 0.2], [0, -0.08, 0.28], [0.4, 0, 0.2], [0.15, 0.04, 0.24]]) oval(x + a * w, y + b * w, r * w * 1.4, r * w * 0.62, '#ffd9d0');
  }
  ctx.globalAlpha = 1;
  for (let k = 0; k < 24; k++) { // luciérnagas
    const x = hash(k, 41) * VW + Math.sin(mv * 0.5 + k) * 22, y = VH * (0.42 + hash(k, 42) * 0.55) + Math.cos(mv * 0.4 + k * 2) * 14, a = 0.35 + 0.65 * Math.max(0, Math.sin(mv * 1.8 + k * 1.9)), r = u * 0.022;
    ctx.globalAlpha = a; ctx.drawImage(glow('240,255,150'), x - r, y - r, r * 2, r * 2); circ(x, y, 1.4, '#fffde0');
  }
  ctx.globalAlpha = 1;
  const menu = $('sMenu').classList.contains('on');
  if (menu) {
    const rt = $('mTitulo').getBoundingClientRect(), ra = $('chA').getBoundingClientRect(), rg = $('chG').getBoundingClientRect();
    // Rescoldito espía desde los arbustos
    const rx = land ? (rg.right + $('mBotones').getBoundingClientRect().left) / 2 : VW * 0.9, ry = suelo(rx) + u * 0.02, asoma = CALM ? 1 : Math.min(1, Math.max(0, Math.sin(time * 0.55) * 1.6 + 0.9));
    const m = medidas(0, ra); // sale de la punta de su lápiz
    arcoiris(m.cx + m.z * 2.55, m.fy - m.z * 4.35, rx, ry - u * 0.03, CALM ? 1 : Math.min(1, portadaT / 2.2));
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, VW, ry); ctx.clip(); T = u * 0.17; drawRescoldito(rx, ry + T * (1.5 - asoma * 1.1), { fx: -1 }); ctx.restore();
    for (const [a, b, r, c] of [[-0.12, 0.01, 0.075, '#2c7a50'], [0.12, 0.01, 0.075, '#2c7a50'], [0, 0, 0.085, '#358a58'], [-0.05, 0.025, 0.05, '#4aa065'], [0.08, 0.03, 0.045, '#4aa065']]) circ(rx + a * u, ry + b * u + u * 0.02, r * u, c);
    T = oT;
    titulo(rt);
    for (const [i, r] of [[1 - myChar, 1 - myChar ? rg : ra], [myChar, myChar ? rg : ra]]) heroina(i, r);
    T = oT;
  }
  ctx.globalAlpha = 1; T = oT;
}

// íconos de los botones, con los mismos dibujos del juego
function icono(id, f) {
  const c = document.createElement('canvas'), b = $(id); c.width = c.height = 96; c.className = 'ico';
  withCtx(c, 0.96, f); b.prepend(c);
}
icono('btnHost', () => { drawPencil(50, 54, 44); });
icono('btnJoin', () => { drawHeart(38, 50, 30, false); drawHeart(66, 56, 24, false); });
icono('btnSolo', () => { ctx.fillStyle = '#33205e'; roundRect(26, 6, 48, 88, 11); ctx.fill(); ctx.fillStyle = '#8fd8ff'; roundRect(32, 16, 36, 62, 4); ctx.fill(); circ(50, 86, 4, '#fff'); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(43, 35); ctx.lineTo(60, 47); ctx.lineTo(43, 59); ctx.fill(); });
icono('btnAlbum', () => { ctx.translate(50, 50); ctx.rotate(-0.12); ctx.fillStyle = '#fff'; roundRect(-42, -42, 84, 84, 14); ctx.fill(); ctx.fillStyle = '#ffb51f'; star(0, 2, 34, 15); });
if (document.fonts) document.fonts.load('700 40px Fredoka').catch(() => {});
