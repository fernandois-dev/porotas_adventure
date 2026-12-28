'use strict';
// Para que el teléfono que se une se sienta igual de rápido que el que creó la partida.
// El otro teléfono manda en las reglas; aquí solo se decide dónde dibujar mientras llega su respuesta:
// - mi jugadora se mueve al instante con las mismas reglas de caminar, y se corrige de a poco con lo que diga el otro teléfono;
// - lo demás se dibuja un poquito atrás en el tiempo, avanzando parejo entre una foto y la siguiente.
// Usa las variables de game.js (S, me, level, input, fx…).

const Fluido = (() => {
  const LISTAS = ['it', 'en', 'ba', 'di', 'tr']; // cosas que se mueven y tienen número propio (i)
  const SALTO = 2.5; // más lejos que esto (en casillas) no es caminar: es aparecer en otro lado
  let fotos, reloj, espera, yo, falta, pasos, enviados, n, ping, ataques;
  function reset() {
    fotos = []; reloj = null; espera = 0.1; // segundos de atraso con que se dibuja lo demás
    yo = null; falta = { x: 0, y: 0 };      // mi posición, y lo que queda por corregir
    pasos = []; enviados = []; n = 0; ping = 0; ataques = [];
  }
  reset();
  const ahora = () => performance.now() / 1000;
  const lejos = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) > SALTO;

  // cada envío de controles lleva un número; el otro teléfono dice cuál fue el último que recibió y hace cuánto
  function enviado() { enviados.push({ n: ++n, t: ahora() }); if (enviados.length > 200) enviados.shift(); return n; }

  function recibir(s) {
    const t = ahora(), ult = fotos[fotos.length - 1];
    if (ult && s.tm < ult.s.tm) reset(); // partida nueva
    else if (ult) espera = Math.min(0.35, Math.max(t - ult.t + 0.02, espera - 0.004, 0.07));
    fotos.push({ t, s }); if (fotos.length > 12) fotos.shift();
    const real = s.p[me];
    if (!yo || lejos(yo, real)) { yo = { x: real.x, y: real.y }; pasos = []; falta = { x: 0, y: 0 }; }
    else {
      // se compara con dónde estaba yo en ese momento, no con dónde estoy ahora
      let q = yo;
      const e = s.ak && enviados.find(k => k.n === s.ak[0]);
      if (e) {
        ping = ping ? ping * 0.9 + (t - e.t - s.ak[1]) * 0.1 : t - e.t - s.ak[1];
        q = pasos.find(k => k.t >= e.t + s.ak[1]) || yo;
      }
      falta = { x: real.x - q.x, y: real.y - q.y };
    }
    // copia: lo que se corrige al dibujar no debe tocar la foto original
    const c = Object.assign({}, s, { p: s.p.map(o => Object.assign({}, o)), bl: s.bl.map(o => Object.assign({}, o)) });
    for (const k of LISTAS) c[k] = (s[k] || []).map(o => Object.assign({}, o));
    if (s.mm) c.mm = Object.assign({}, s.mm);
    return c;
  }

  function caminar(dt) {
    const p = S.p[me], st = {
      W: level.W, H: level.H, L: level.L, open: {}, blocks: S.bl, fran: S.fr,
      tiles: level.tiles, puentes: S.br, enemies: S.en.map(e => ({ k: e.k === 3 ? 'shell' : '', alive: true, caught: e.c, x: e.x, y: e.y })),
    };
    for (const g of S.g) st.open[g] = true;
    const o = { x: yo.x, y: yo.y, fx: p.fx, fy: p.fy, carry: p.c ? 0 : -1, moving: false };
    if (!p.d && !p.dr) {
      Sim.walk(st, o, me, input, dt);
      p.fx = o.fx; p.fy = o.fy; p.m = o.moving ? 1 : 0;
    }
    const k = 1 - Math.exp(-dt * 8), cx = falta.x * k, cy = falta.y * k;
    falta.x -= cx; falta.y -= cy;
    for (const q of pasos) { q.x += cx; q.y += cy; }
    yo = { x: o.x + cx, y: o.y + cy };
    pasos.push({ t: ahora(), x: yo.x, y: yo.y }); if (pasos.length > 240) pasos.shift();
    p.x = yo.x; p.y = yo.y;
  }

  function cuadro(dt) { // antes de dibujar cada cuadro
    if (!fotos.length || !level) return;
    const u = fotos[fotos.length - 1], meta = u.s.tm + Math.min(0.5, ahora() - u.t) - espera;
    if (reloj === null || Math.abs(meta - reloj) > 0.6) reloj = meta;
    reloj += dt + (meta - reloj - dt) * Math.min(1, dt * 3);
    let i = fotos.length - 1; while (i > 0 && fotos[i - 1].s.tm >= reloj) i--;
    const b = fotos[i].s, a = i ? fotos[i - 1].s : b, k = b.tm > a.tm ? Math.max(0, Math.min(1, (reloj - a.tm) / (b.tm - a.tm))) : 1;
    const poner = (o, p, q) => {
      if (!q) return;
      if (!p || lejos(p, q)) p = q;
      o.x = p.x + (q.x - p.x) * k; o.y = p.y + (q.y - p.y) * k;
    };
    poner(S.p[1 - me], a.p[1 - me], b.p[1 - me]);
    for (const l of LISTAS) for (const o of S[l]) poner(o, (a[l] || []).find(q => q.i === o.i), (b[l] || []).find(q => q.i === o.i));
    for (const q of S.bl) for (const e of ['ax', 'ay']) q[e] -= Math.sign(q[e]) * Math.min(Math.abs(q[e]), dt * 6);
    if (S.mm && S.mm.w > 0) S.mm.w = Math.max(0.001, S.mm.w - dt);
    if (!paused) caminar(dt);
  }

  // Al tocar el botón de ataque, el brazo se mueve de inmediato; cuando llega el aviso del otro teléfono, no se repite.
  function atacar() {
    const p = S && S.p[me]; ataques = ataques.filter(t => ahora() - t < 1.5);
    if (!p || paused || p.li || p.c || p.d || p.dr || p.ca || p.ka > 0 || (ataques.length && ahora() - ataques[ataques.length - 1] < 0.5)) return;
    ataques.push(ahora());
    const k = me ? 'swing' : 'stroke'; SFX[k](); fx.arms[me] = { t: 0, dx: p.fx, dy: p.fy };
  }
  function repetido(e) {
    if ((e.k !== 'swing' && e.k !== 'stroke') || e.p !== me || !ataques.length) return false;
    ataques.shift(); return true;
  }
  return { reset, enviado, recibir, cuadro, atacar, repetido, get ping() { return ping; } };
})();

// ---------- calidad según el teléfono ----------
// Si el dibujo no alcanza a ir fluido, se baja un poco la nitidez. Si con eso no mejora, se deja como estaba.
const Calidad = (() => {
  const NIVELES = [2, 1.5, 1.15];
  let nivel = 0, anterior = 0, t = 0, n = 0, antes = 0, fijo = false;
  const base = () => window.devicePixelRatio || 1;
  function cuadro(dt) {
    if (fijo || dt >= 0.1) return; // un corte largo (cambiar de aplicación) no cuenta
    t += dt; n++;
    if (t < 2) return;
    const m = t / n; t = n = 0;
    if (antes) {
      const mejoro = m < antes * 0.88; antes = 0;
      if (!mejoro) { nivel = anterior; fijo = true; resize(); return; }
    }
    if (m < 0.024) return;
    let k = nivel + 1; while (k < NIVELES.length && NIVELES[k] >= Math.min(base(), NIVELES[nivel])) k++;
    if (k >= NIVELES.length) { fijo = true; return; }
    antes = m; anterior = nivel; nivel = k; resize();
  }
  return { cuadro, get max() { return NIVELES[nivel]; } };
})();
