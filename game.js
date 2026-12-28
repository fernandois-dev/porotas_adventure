'use strict';
// Cliente: dibujo, controles, sonido y conexión entre teléfonos.

const $ = id => document.getElementById(id);
const cv = $('c');
let ctx = cv.getContext('2d', { alpha: false }); // let: los stickers del álbum se dibujan con las mismas funciones
let DPR = 1, VW = 0, VH = 0, T = 48;

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, Calidad.max);
  VW = window.innerWidth; VH = window.innerHeight;
  cv.width = Math.round(VW * DPR); cv.height = Math.round(VH * DPR);
  layout();
}
// Cada pantalla del juego cabe entera, a la izquierda de los botones: nada queda escondido ni tapado.
// Arriba se recorta un poco la fila de árboles (ahí van los stickers) y abajo queda lugar para los avisos.
const CROP = { top: 0.1, bottom: 0.2 };
let view = { x: 0, y: 0 }; // esquina de la pantalla del juego, en píxeles
function layout() {
  const R = Sim.ROOM, b = $('bB').getBoundingClientRect(), mR = b.width ? VW - b.left + 4 : 212, mL = 8;
  const w = VW - mL - mR, rows = R.h - CROP.top - CROP.bottom, t = Math.max(16, Math.min(VH / rows, w / R.w));
  view = { x: Math.round(mL + (w - t * R.w) / 2), y: Math.round((VH - t * rows) / 2 - CROP.top * t) };
  T = t; staticFor = '';
}
window.addEventListener('resize', resize);

// ---------- estado general ----------
let mode = 'menu';     // menu | host | guest | solo
let running = false;
let sim = null;        // simulación (anfitrión / solo)
let S = null;          // última foto del juego que se dibuja
let me = 0;            // qué jugadora soy
let peer = null, conn = null;
let guestInput = { x: 0, y: 0, a: 0, b: 0, f: 0, s: 0 };
let guestAt = 0; // cuándo llegó guestInput
let netEvents = [];
let directo = null; // búsqueda del camino directo cuando se entró por el segundo
let rapido = null, rapidoOk = false, lastFull = 0; // canal rápido (red.js), y si el otro teléfono también lo tiene
let lastSend = 0;
let paused = false;
let soundOn = localStorage.getItem('bosque-sound') !== '0';

const PCOL = [
  { dress: '#f2b632', dark: '#c98a12', hair: '#2a1a10', skin: '#deac82', name: '#ffe39a' }, // Angela
  { dress: '#d9485f', dark: '#a12f44', hair: '#3a2416', skin: '#eec09a', name: '#ffc4cf' }, // Gabriela
];

function show(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('on', s.id === id);
}
function hideScreens() { for (const s of document.querySelectorAll('.screen')) s.classList.remove('on'); }

// ---------- sonido ----------
let AC = null, master = null;
function audioInit() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = soundOn ? 0.5 : 0; master.connect(AC.destination);
  } catch (e) { AC = null; }
}
function tone(f, dur, type = 'triangle', vol = 0.25, when = 0, slide = 0) {
  if (!AC || !soundOn) return;
  const t0 = AC.currentTime + when;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.05);
}
function noise(dur, vol = 0.2, freq = 1200) {
  if (!AC || !soundOn) return;
  const len = Math.floor(AC.sampleRate * dur), buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol;
  src.buffer = buf; src.connect(f); f.connect(g); g.connect(master); src.start();
}
const SFX = {
  lift: () => tone(420, 0.12, 'square', 0.12, 0, 1.6),
  throw: () => { noise(0.18, 0.25, 900); tone(600, 0.15, 'triangle', 0.1, 0, 0.5); },
  stroke: () => { noise(0.12, 0.14, 2600); tone(880, 0.12, 'sine', 0.1, 0, 1.5); },
  splat: () => { noise(0.1, 0.25, 420); tone(260, 0.1, 'sine', 0.12, 0, 0.5); },
  swing: () => { noise(0.14, 0.28, 600); tone(240, 0.12, 'triangle', 0.1, 0, 0.6); },
  toc: () => { tone(900, 0.07, 'square', 0.14, 0, 0.8); tone(620, 0.09, 'square', 0.12, 0.07, 0.8); },
  crack: () => { noise(0.25, 0.45, 1100); tone(170, 0.2, 'square', 0.16, 0, 0.5); },
  combo: () => [659, 880, 1318].forEach((f, i) => tone(f, 0.16, 'triangle', 0.18, 0.08 + i * 0.07)),
  poof: () => noise(0.25, 0.35, 500),
  land: () => noise(0.1, 0.2, 300),
  hit: () => { tone(220, 0.15, 'square', 0.18, 0, 0.5); noise(0.1, 0.3, 1500); },
  defeat: () => { [660, 880, 1100].forEach((f, i) => tone(f, 0.12, 'triangle', 0.18, i * 0.06)); },
  hurt: () => tone(300, 0.3, 'sawtooth', 0.15, 0, 0.4),
  down: () => [440, 370, 300, 220].forEach((f, i) => tone(f, 0.2, 'triangle', 0.18, i * 0.12)),
  revive: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'triangle', 0.2, i * 0.08)),
  seed: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.3, 'sine', 0.2, i * 0.07)),
  heart: () => [660, 990].forEach((f, i) => tone(f, 0.15, 'sine', 0.2, i * 0.08)),
  gate: () => { [392, 523, 659].forEach((f, i) => tone(f, 0.5, 'sine', 0.15, i * 0.05)); noise(0.4, 0.15, 400); },
  puerta: () => { noise(0.25, 0.15, 900); [392, 523].forEach((f, i) => tone(f, 0.18, 'sine', 0.12, i * 0.09)); },
  gateclose: () => tone(200, 0.2, 'triangle', 0.12, 0, 0.7),
  push: () => noise(0.2, 0.25, 180),
  splash: () => noise(0.3, 0.3, 2000),
  sprout: () => tone(500, 0.15, 'sine', 0.08, 0, 1.5),
  wind: () => tone(140, 0.6, 'sawtooth', 0.1, 0, 1.8),
  bonk: () => { noise(0.2, 0.35, 250); tone(110, 0.2, 'square', 0.15, 0, 0.6); },
  bridge: () => { [523, 587, 659, 784, 880].forEach((f, i) => tone(f, 0.12, 'triangle', 0.13, i * 0.05)); noise(0.3, 0.12, 3000); },
  bait: () => tone(700, 0.12, 'sine', 0.15, 0, 0.7),
  diaper: () => { noise(0.15, 0.2, 700); tone(300, 0.2, 'square', 0.08, 0, 1.5); },
  stink: () => { tone(90, 0.35, 'sawtooth', 0.12, 0, 0.6); noise(0.3, 0.2, 200); },
  munch: () => [0, 0.12, 0.24].forEach(t => noise(0.06, 0.25, 1800 + Math.random() * 600)),
  caught: () => [784, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'square', 0.1, 0.25 + i * 0.1)),
  creak: () => { tone(180, 0.3, 'sawtooth', 0.05, 0, 1.9); noise(0.25, 0.12, 700); },
  clank: () => { noise(0.18, 0.4, 260); tone(150, 0.16, 'square', 0.16, 0, 0.6); },
  pass: () => { tone(220, 0.25, 'sawtooth', 0.12, 0, 0.6); tone(180, 0.3, 'sawtooth', 0.1, 0.15, 0.5); },
  growl: () => { tone(120, 0.7, 'sawtooth', 0.2, 0, 0.45); tone(95, 0.8, 'square', 0.1, 0.05, 0.5); noise(0.6, 0.2, 180); },
  nest: () => { noise(0.15, 0.3, 900); [880, 660].forEach((f, i) => tone(f, 0.12, 'square', 0.08, i * 0.08)); },
  spell: () => [523, 659, 784, 988, 1175, 1568, 2093].forEach((f, i) => tone(f, 0.4, 'sine', 0.16, i * 0.08)),
  swap: () => [784, 1175].forEach((f, i) => tone(f, 0.16, 'sine', 0.16, i * 0.09)),
  dig: () => { [880, 1175, 1480].forEach((f, i) => tone(f, 0.16, 'sine', 0.12, i * 0.07)); [0.25, 0.42, 0.6].forEach(t => setTimeout(() => noise(0.14, 0.3, 240), t * 1000)); },
  treasure: () => { noise(0.2, 0.35, 350); [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, 'triangle', 0.18, i * 0.09)); },
  fade: () => [880, 740, 622, 523, 415].forEach((f, i) => tone(f, 0.45, 'sine', 0.09, i * 0.14, 0.8)),
  pista: () => [659, 784, 1175].forEach((f, i) => tone(f, 0.16, 'triangle', 0.16, i * 0.09)),
  hoja: () => { noise(0.08, 0.2, 2200); tone(520, 0.09, 'triangle', 0.12, 0, 1.4); },
  tapa: () => noise(0.12, 0.14, 700),
  par: () => [659, 880, 1175].forEach((f, i) => tone(f, 0.2, 'triangle', 0.18, 0.05 + i * 0.08)),
  brisa: () => gale(1, 0.18),
  viento: () => gale(1.7, 0.9),
  win: () => [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.35, 'triangle', 0.2, i * 0.13)),
};
// música suave del bosque
let musicT = 0, musicStep = 0;
const SCALE = [262, 294, 330, 392, 440, 523, 587, 659];
const CHORDS = [[0, 2, 4], [3, 5, 7], [4, 6, 1], [2, 4, 6]];
function music(dt) {
  if (!AC || !soundOn || !running || paused) return;
  musicT -= dt;
  if (musicT > 0) return;
  musicT = 0.42;
  const ch = CHORDS[Math.floor(musicStep / 8) % CHORDS.length];
  if (musicStep % 8 === 0) tone(SCALE[ch[0]] / 2, 3.2, 'sine', 0.06);
  if (Math.random() < 0.7) {
    const n = ch[(Math.random() * 3) | 0] + (Math.random() < 0.5 ? 0 : 0);
    tone(SCALE[n % 8] * (Math.random() < 0.3 ? 2 : 1), 0.7, 'triangle', 0.045);
  }
  musicStep++;
}

// ---------- partículas, avisos ----------
let parts = [];
let toasts = [];
let shake = 0;
// Un aviso nuevo nunca espera a los viejos: el que está en pantalla se acorta y los pendientes se descartan.
// loro: 1 = pista (se guarda aunque llegue otro aviso), 2 = chiste (solo si no hay nada más que decir)
function say(m, t, loro) {
  if (loro === 2 && toasts.length > 1) return;
  const n = { m, t, loro };
  const cur = toasts[0];
  if (!cur) { toasts = [n]; return; }
  if (loro && toasts.some(q => q.talk)) { if (loro === 1) toasts.push(n); return; } // la pista del loro espera a que terminen de conversar
  if (loro === 2) { toasts.push(n); return; }
  cur.t = Math.min(cur.t, 1.2);
  toasts = [cur, n].concat(toasts.slice(1).filter(q => q.talk || (!loro && q.loro === 1)));
}
// conversación de la historia: varias frases seguidas que no se pierden si llega otro aviso
function sayTalk(lines) {
  if (toasts[0]) toasts[0].t = Math.min(toasts[0].t, toasts[0].talk ? 2 : 0.6);
  toasts = toasts.slice(0, 1).concat(toasts.slice(1).filter(q => q.talk), lines, toasts.slice(1).filter(q => q.loro === 1));
}
function sayNow(m, t) { say(m, t); if (toasts.length > 1) toasts[0].t = Math.min(toasts[0].t, 0.15); } // para lo que acompaña a una animación
let joked = {};
const JOKES = {
  nest: ['El nido pide que se lo devuelvan peinado.', 'Llovieron hongos. El pronóstico no dijo nada.'],
  bridge: ['¡Qué obra de arte! Mañana cobran entrada.', 'Ese puente lo quiero en mi living.'],
  down: ['Se quedó dormida. A mí me pasa en vivo.', '¡Una siesta en plena noticia! Despiértenla.'],
  pass: ['¡Cambio de guagua! La Fran gruñó de felicidad.', 'La Fran cambió de chofer.'],
  stink: ['¡Puaj! Mi cámara se está derritiendo.', 'Ese pañal merece su propio noticiero.'],
  munch: ['Come con la boca abierta. Ardilla mala.', 'La ardilla le pone 5 estrellas al alfajor.'],
};
const SCROLL_MSG = { // [quien lo recibe, la otra]
  tierra: ['¡Tienes el pergamino de la tierra! Busca montículos y toca 🪄', 'tiene el pergamino de la tierra'],
};
const LOOT_MSG = {
  lapiz: '¡El lápiz arcoíris! Angela ya puede dibujar con él',
  diente: '¡Un diente GIGANTE! ¿A quién se le habrá caído?',
  corazones: '¡Corazones! Alguien los guardó para el invierno',
  calcetin: '¡Puaj! Un calcetín hediondo. ¡Marea hasta a los bichos!',
  alfajor: '¡Un alfajor prehistórico! Mejor no morderlo',
};
function pick(a) { return a[(Math.random() * a.length) | 0]; }
function burst(x, y, col, n = 12, sp = 3, life = 0.6, size = 0.08) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = sp * (0.4 + Math.random() * 0.8);
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, col, size: size * (0.6 + Math.random() * 0.8) });
  }
}
function handleEvent(e) {
  if (SFX[e.k]) SFX[e.k]();
  if (JOKES[e.k] && !joked[e.k]) { joked[e.k] = 1; say(pick(JOKES[e.k]), 3.2, 2); }
  switch (e.k) {
    case 'poof': fxPoof(e); break;
    case 'puerta': cruce = { t: 0, out: false }; break;
    case 'stroke': case 'swing': fx.arms[e.p] = { t: 0, dx: e.dx, dy: e.dy }; break;
    case 'splat': fxSplat(e); break;
    case 'toc': fxToc(e); break;
    case 'par': memoPair(e); break;
    case 'viento': memoGale(); break;
    case 'crack': fxCrack(e); break;
    case 'combo': fxCombo(e); break;
    case 'hit': fxHit(e); break;
    case 'defeat': fxDefeat(e); break;
    case 'hurt': burst(e.x, e.y, '#ff6b6b', 10, 3); shake = 0.2; break;
    case 'seed': fxSticker(e); say('¡Sticker ' + e.n + ' encontrado! ⭐', 2); break;
    case 'heart': burst(e.x, e.y, '#ff8fab', 12, 2.5); break;
    case 'revive': burst(e.x, e.y, '#b3ffcf', 24, 3, 0.9); break;
    case 'splash': burst(e.x, e.y, '#9fd8ff', 16, 3); break;
    case 'land': burst(e.x, e.y, '#c8b78a', 6, 1.5); break;
    case 'sprout': burst(e.x, e.y, '#9be37a', 8, 1.5); break;
    case 'bonk': shake = 0.3; burst(e.x, e.y, '#d9c7a0', 12, 3); break;
    case 'bridge': addDrawing(e); break;
    case 'stink': fxStink(e); break;
    case 'munch': burst(e.x, e.y, '#c58b4a', 6, 1.5, 0.5); break;
    case 'pass': burst(e.x, e.y, '#ffc2d6', 10, 2); break;
    case 'toast': if (e.to !== undefined && e.to !== me) break; say(e.m, e.d ? 2.2 : 3); break;
    case 'stage': toasts = toasts.filter(q => q.loro !== 1); break;
    case 'clue': say(e.m, 5.5, 1); break;
    case 'scroll': {
      fxSpell(e);
      SFX[e.found ? 'spell' : 'swap']();
      const mine = e.p === me ? e.l : e.back; // en un cambio, cada una recibe uno
      sayNow(mine ? SCROLL_MSG[mine][0] : Sim.CHARS[e.p] + ' ' + SCROLL_MSG[e.l][1], mine ? 4.5 : 2.5);
      break;
    }
    case 'dig': fxDig(e); break;
    case 'treasure':
      fxTreasure(e);
      sayNow(LOOT_MSG[e.l] + ' (' + e.n + ' de ' + e.tot + ')', 4.5);
      if (e.l === 'lapiz') { rainbow = true; nextCol = RAINBOW_CRAYON; }
      break;
    case 'pista': fxRing(e.x, e.y, 1.6, 0.6, '255,226,120'); decirPista(e); break;
    case 'nest': burst(e.x, e.y, '#c9a26a', 16, 3); break;
    case 'drawstart': if (me === 0) openDraw(e.n); break;
    case 'win': { const ids = [0, 1, 2].concat(e.retos || []); setTimeout(() => { if (running) endNews(e.m, ids); }, 1200); }; break;
  }
}

// ---------- controles ----------
const input = { x: 0, y: 0, a: 0, b: 0, f: 0, s: 0 };
const keys = {};
let joy = null; // {id, ox, oy, x, y}
window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (['Space', 'KeyJ', 'Enter'].includes(e.code) && !e.repeat) { input.a++; audioInit(); }
  if (e.code === 'KeyK' && !e.repeat) input.b++;
  if (e.code === 'KeyL' && !e.repeat) input.f++;
  if (e.code === 'KeyI' && !e.repeat) input.s++;
  if (e.code === 'KeyQ' && !e.repeat) swapChar();
  if (e.code === 'Escape' && running) togglePause();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

function readInput() {
  let x = 0, y = 0;
  if (keys.ArrowLeft || keys.KeyA) x -= 1;
  if (keys.ArrowRight || keys.KeyD) x += 1;
  if (keys.ArrowUp || keys.KeyW) y -= 1;
  if (keys.ArrowDown || keys.KeyS) y += 1;
  if (joy) {
    const R = 55, dx = joy.x - joy.ox, dy = joy.y - joy.oy, d = Math.hypot(dx, dy);
    if (d > 8) { const m = Math.min(1, d / R); x = dx / d * m; y = dy / d * m; }
  }
  input.x = x; input.y = y;
}

cv.addEventListener('touchstart', e => {
  audioInit();
  for (const t of e.changedTouches) {
    if (!joy && t.clientX < VW * 0.55) joy = { id: t.identifier, ox: t.clientX, oy: t.clientY, x: t.clientX, y: t.clientY };
  }
  e.preventDefault();
}, { passive: false });
cv.addEventListener('touchmove', e => {
  for (const t of e.changedTouches) if (joy && t.identifier === joy.id) {
    joy.x = t.clientX; joy.y = t.clientY;
    const dx = joy.x - joy.ox, dy = joy.y - joy.oy, d = Math.hypot(dx, dy), R = 70;
    if (d > R) { joy.ox = joy.x - dx / d * R; joy.oy = joy.y - dy / d * R; } // el centro sigue al dedo
  }
  e.preventDefault();
}, { passive: false });
const endTouch = e => { for (const t of e.changedTouches) if (joy && t.identifier === joy.id) joy = null; };
cv.addEventListener('touchend', endTouch);
cv.addEventListener('touchcancel', endTouch);
// ratón (para probar en computador)
cv.addEventListener('mousedown', e => { audioInit(); if (e.clientX < VW * 0.55) joy = { id: 'm', ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY }; else input.a++; });
window.addEventListener('mousemove', e => { if (joy && joy.id === 'm') { joy.x = e.clientX; joy.y = e.clientY; } });
window.addEventListener('mouseup', () => { if (joy && joy.id === 'm') joy = null; });

function bindBtn(el, fn) {
  el.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); el.classList.add('pressed'); audioInit(); fn(); }, { passive: false });
  el.addEventListener('touchend', e => { e.preventDefault(); el.classList.remove('pressed'); });
  el.addEventListener('mousedown', e => { e.stopPropagation(); audioInit(); fn(); });
}
bindBtn($('bA'), () => { input.a++; if (navigator.vibrate) navigator.vibrate(15); });
bindBtn($('bB'), () => { input.b++; if (navigator.vibrate) navigator.vibrate(15); });
bindBtn($('bF'), () => { input.f++; if (navigator.vibrate) navigator.vibrate(15); });
bindBtn($('bS'), () => { input.s++; if (navigator.vibrate) navigator.vibrate(15); });
bindBtn($('bSwap'), () => swapChar());
bindBtn($('bMenu'), () => togglePause());

function swapChar() {
  if (mode !== 'solo' || !sim || paused || sim.players[0].drawing) return;
  sim.active = 1 - sim.active; me = sim.active;
  const p = sim.players[me];
  p.lastA = input.a; p.lastB = input.b; p.lastF = input.f; p.lastS = input.s;
  say('Ahora juegas con ' + p.name, 1.6);
  updateButtons();
}
// íconos de los botones según el personaje y si lleva a la Fran
let lastBtnKey = '';
function updateButtons() {
  if (!S) return;
  const myP = S.p[me];
  const key = me + ':' + S.fr + ':' + (myP ? (myP.cb > 0) + ':' + (myP.cf > 0) + ':' + myP.nm + ':' + myP.li + ':' + (myP.ka > 0) + ':' + myP.pg.length : '');
  if (key === lastBtnKey) return;
  lastBtnKey = key;
  const magic = !!(myP && myP.nm);
  $('bB').textContent = magic ? '🪄' : me === 0 ? '✏️' : '🍪';
  $('bA').textContent = myP && myP.li ? '✋' : me === 0 ? '🎨' : '🥄';
  $('bA').classList.toggle('cool', !!(myP && !myP.li && myP.ka > 0));
  $('bB').classList.toggle('magic', magic);
  $('bB').classList.toggle('cool', !!(myP && myP.cb > 0));
  $('bS').style.display = myP && myP.pg.length ? 'flex' : 'none';
  $('bF').style.display = S.fr === me ? 'flex' : 'none';
  $('bF').classList.toggle('cool', !!(myP && myP.cf > 0));
}

// ---------- pantalla completa y pantalla encendida ----------
let wakeLock = null;
async function goFull() {
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape').catch(() => {});
  } catch (e) {}
  stayAwake();
}
async function stayAwake() { try { if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen'); } catch (e) {} }
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (running) goFull(); else if ($('sHost').classList.contains('on')) stayAwake();
});

// ---------- flujo del juego ----------
// ¿quién soy en este teléfono? 0 = Angela, 1 = Gabriela
let myChar = +(localStorage.getItem('porota-char') || 0);
function paintChar() {
  $('chA').classList.toggle('sel', myChar === 0);
  $('chG').classList.toggle('sel', myChar === 1);
}
function chooseChar(i) {
  audioInit(); myChar = i; salto[i] = 0; SFX.swap();
  localStorage.setItem('porota-char', String(i)); paintChar();
}
$('chA').onclick = () => chooseChar(0);
$('chG').onclick = () => chooseChar(1);
paintChar();

function startPlaying() {
  closeCuento();
  running = true; paused = false; hideScreens();
  $('controls').classList.add('on');
  $('bSwap').style.display = mode === 'solo' ? 'flex' : 'none';
  document.body.classList.add('playing');
  layout(); cruce = null; lastRoom = -1; lastBtnKey = ''; joked = {}; drawings = []; fxReset(); closeDraw();
}
function stopPlaying() {
  running = false; closeDraw(); $('controls').classList.remove('on'); document.body.classList.remove('playing');
}

function startSim() {
  parts = []; toasts = [];
  sim = Sim.newGame(0, mode === 'solo');
  if (mode === 'solo') sim.active = me;
  S = Sim.snapshot(sim);
  flushSimEvents();
}
function flushSimEvents() {
  for (const e of sim.events) { handleEvent(e); if (mode === 'host') netEvents.push(e); }
  sim.events.length = 0;
}

// Noticiero de títeres, antes y después de jugar (los textos están en historia.js)
let news = [], newsI = 0, newsDone = null;
function paintNews() {
  const n = typeof news[newsI] === 'string' ? { m: news[newsI] } : news[newsI];
  if (newsDone && newsDone.start) share({ news: n });
  $('newsTitle').textContent = n.who === 'Rescoldito' ? 'Se busca: Rescoldito' : n.who || 'Noticias del Bosque';
  const last = newsI >= news.length - 1;
  $('newsText').textContent = n.m;
  $('newsFace').textContent = n.art || n.who ? '' : n.face || '🦜';
  if (n.art) $('newsFace').appendChild(drawingCanvas(n.art, 146));
  if (n.who) $('newsFace').appendChild(retrato(n.who.toLowerCase(), 104, 'pena'));
  if (n.growl) SFX.growl();
  $('btnNewsNext').style.display = last ? 'none' : '';
  if (newsDone && !newsDone.start) $('btnNewsGo').style.display = last ? '' : 'none';
}
function openNews(list, done) { news = list; newsI = 0; newsDone = done; $('btnNewsGo').textContent = done.label; $('newsWho').textContent = ''; paintNews(); show('sNews'); }
// El comienzo (cuento y noticiero) se ve igual en los dos teléfonos: el que creó la partida pasa las páginas.
function share(p) { if (mode === 'host' && conn && conn.open) conn.send(Object.assign({ t: 'page' }, p)); }
function setCuento(i) {
  if (i >= CUENTO.length) { closeCuento(); showNews(); return; }
  paintCuento(i); share({ cuento: i });
}
function showIntro() {
  $('storyBtns').style.display = ''; $('storyWait').textContent = '';
  setCuento(0);
}
$('btnStoryNext').onclick = () => { if (cuentoI >= 0) { SFX.lift(); setCuento(cuentoI + 1); } };
$('btnStorySkip').onclick = () => { if (cuentoI >= 0) setCuento(CUENTO.length); };
function showNews() {
  openNews(NEWS_START(), { start: 1, label: '¡Vamos!', go: beginGame });
  $('btnNewsGo').style.display = '';
  $('newsWait').style.display = 'none';
}
// en el teléfono que se unió
function guestPage(d) {
  if (running) return;
  if (d.cuento !== undefined) {
    if (!CUENTO[d.cuento]) return;
    $('storyBtns').style.display = 'none'; $('storyWait').textContent = 'Tú eres ' + Sim.CHARS[me] + '. Tu compañera pasa las páginas.';
    paintCuento(d.cuento);
  } else if (d.news) {
    closeCuento();
    openNews([d.news], { start: 1, label: '¡Vamos!', go: () => {} });
    $('newsWho').textContent = 'Tú eres ' + Sim.CHARS[me];
    $('btnNewsGo').style.display = 'none'; $('newsWait').style.display = '';
  }
}
function endNews(m, ids) {
  closeDraw();
  drawings.forEach(saveDrawing);
  $('newsWait').style.display = 'none';
  openNews(NEWS_END(ids.includes(17)), { label: 'Ver los stickers ⭐', go: () => showWin(m, ids) });
}
$('btnNewsNext').onclick = () => { if (newsI < news.length - 1) { newsI++; SFX.lift(); paintNews(); } };
$('btnNewsGo').onclick = () => newsDone.go();
function beginGame() {
  goFull();
  if (mode === 'host' && conn) conn.send({ t: 'start', lv: 0, you: 1 - me });
  startPlaying(); startSim();
}

$('btnSolo').onclick = () => {
  audioInit(); goFull();
  mode = 'solo'; me = myChar;
  showIntro();
};

function randCode() {
  const L = 'ABCDEFGHJKLMNPRSTUVWXYZ';
  let s = ''; for (let i = 0; i < 4; i++) s += L[(Math.random() * L.length) | 0];
  return s;
}
const PEER_PREFIX = 'porota-adventure-v1-';
// Servidor de conexión: el gratuito de PeerJS, salvo que se indique otro (?peer=host:puerto) para pruebas.
const PEER_OPTS = (() => {
  const q = new URLSearchParams(location.search).get('peer');
  if (!q) return { debug: 0 };
  const [host, port] = q.split(':');
  return { debug: 0, host, port: +port || 9000, path: '/', secure: false };
})();

$('btnHost').onclick = () => {
  audioInit();
  mode = 'host'; me = myChar;
  show('sHost'); $('hostCode').textContent = '····'; $('hostStatus').textContent = 'Preparando…';
  $('hostWho').textContent = 'Tú eres ' + Sim.CHARS[me] + '. La otra persona será ' + Sim.CHARS[1 - me] + '.';
  stayAwake(); openHost(0);
};
let relay = null; // segundo camino, en red.js
function closeNet() { // la conexión vieja deja de avisar antes de cerrarse
  const c = conn, p = peer, q = relay; conn = peer = relay = rapido = directo = null; rapidoOk = false;
  try { if (c) c.close(); } catch (e) {}
  try { if (p) p.destroy(); } catch (e) {}
  if (q) q.cerrar();
}
function openHost(tries) {
  closeNet();
  const code = randCode(), p = peer = new Peer(PEER_PREFIX + code, PEER_OPTS);
  const ready = () => { if (peer === p && !conn) { $('hostCode').textContent = code; $('hostStatus').textContent = 'Esperando a tu compañera…'; } };
  const accept = c => { // por cualquiera de los dos caminos
    if (peer !== p || (conn && conn.open)) { c.close(); return false; }
    conn = c; guestInput = { x: 0, y: 0, a: 0, b: 0, f: 0, s: 0 };
    rapido = c.relevo ? null : canalRapido(c, d => { if (c === conn) onHostData(d); });
    c.on('data', d => { if (c === conn) onHostData(d); });
    c.on('close', () => { if (c === conn) lostConnection(); });
    c.on('error', () => { if (c === conn) lostConnection(); });
    if (!c.relevo && relay) relay.cerrar();
    return true;
  };
  p.on('open', ready);
  p.on('error', err => {
    if (peer !== p || conn) return;
    if (err.type === 'unavailable-id' && tries < 5) return openHost(tries + 1);
    if (!(relay && relay.listo)) $('hostStatus').textContent = 'No pude conectarme a internet (' + err.type + '). Revisa el wifi e intenta de nuevo.';
  });
  p.on('disconnected', () => setTimeout(() => { if (peer === p && !conn && !p.destroyed && p.disconnected) p.reconnect(); }, 2500)); // por ejemplo, si salió a mandar el código
  p.on('connection', c => { c.on('open', () => accept(c)); });
  relay = Relevo.esperar(code, ready, (c, m) => { if (accept(c)) onHostData(m); });
}
const porInternet = () => !!conn && !!conn.relevo && !conn.directo;
function buscarWifi(inicia, f) { // solo si el otro teléfono también sabe hacerlo
  if (!conn.relevo || !rapidoOk || !window.RTCPeerConnection) return;
  const c = conn; directo = buscarDirecto(c, inicia, d => { if (c === conn) f(d); }); rapido = directo.rapido;
}
function onHostData(d) {
  if (d.t === 'rtc') { if (directo) directo.recibir(d); return; }
  if (d.t === 'hello') {
    rapidoOk = !!d.r; buscarWifi(false, onHostData); conn.send({ t: 'news', you: 1 - me, r: 1 });
    showIntro();
  } else if (d.t === 'in') {
    if (d.n < guestInput.n) return; // llegó atrasado
    guestInput = d; guestAt = performance.now();
  } else if (d.t === 'pause') {
    setPause(!!d.v, 1 - me);
  } else if (d.t === 'draw') {
    if (sim && me === 1) Sim.finishDraw(sim, d.s ? cleanStrokes(d.s) : null);
  } else if (d.t === 'again') {
    restartLevel();
  }
}

$('btnJoin').onclick = () => { audioInit(); show('sJoin'); $('joinMsg').textContent = ''; setTimeout(() => $('joinCode').focus(), 50); };
$('btnJoinGo').onclick = () => {
  const code = $('joinCode').value.trim().toUpperCase();
  if (code.length !== 4) { $('joinMsg').textContent = 'El código tiene 4 letras'; return; }
  audioInit();
  mode = 'guest';
  joinGame(code);
};
// Se prueba el camino directo y, a la vez, se pregunta por el segundo. Si el directo no resulta pronto, se usa el otro.
const DIRECT_WAIT = 6000, JOIN_LIMIT = 25000;
let joining = ''; // código que se está intentando: tocar Entrar dos veces no empieza de nuevo
function joinGame(code) {
  if (peer && joining === code) return;
  closeNet(); joining = code;
  const p = peer = new Peer(PEER_OPTS), t0 = Date.now(), msg = m => { $('joinMsg').textContent = m; };
  let found = null, missing = false, failed = false, done = false;
  const alive = () => peer === p && !done;
  const use = c => {
    done = true; clearInterval(timer); conn = c;
    rapido = c.relevo ? null : canalRapido(c, d => { if (c === conn) onGuestData(d); });
    c.on('data', d => { if (c === conn) onGuestData(d); });
    c.on('close', () => { if (c === conn) lostConnection(); });
    c.on('error', () => { if (c === conn) lostConnection(); });
    msg('¡Conectadas!'); c.send({ t: 'hello', r: 1 });
    if (c.relevo) p.destroy(); else relay.cerrar(); // el otro camino ya no hace falta
  };
  const stop = m => { done = true; clearInterval(timer); closeNet(); mode = 'menu'; msg(m); };
  msg('Buscando la partida…');
  p.on('open', () => {
    if (!alive()) return;
    const c = p.connect(PEER_PREFIX + code, { reliable: true });
    c.on('open', () => { if (alive()) use(c); else if (c !== conn) c.close(); });
  });
  p.on('error', err => { if (err.type === 'peer-unavailable') missing = true; else failed = true; });
  relay = Relevo.buscar(code, c => { if (alive()) { found = c; msg('¡La encontré! Conectando…'); } });
  const timer = setInterval(() => {
    if (peer !== p) { clearInterval(timer); return; }
    const t = Date.now() - t0;
    if (found && (missing || failed || t > DIRECT_WAIT)) use(found);
    else if (missing && t > 7000) stop('No encontré esa partida. Revisa el código.');
    else if (t > JOIN_LIMIT) stop('No logré conectar los teléfonos. Pónganlos en el mismo wifi, o que uno comparta su internet con el otro, y prueben de nuevo.');
  }, 250);
}
$('joinCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('btnJoinGo').onclick(); });

function onGuestData(d) {
  if (d.t === 'rtc') { if (directo) directo.recibir(d); return; }
  if (d.t === 'news') { me = d.you; rapidoOk = !!d.r; buscarWifi(true, onGuestData); }
  else if (d.t === 'page') guestPage(d);
  else if (d.t === 'start') { me = d.you; goFull(); S = null; parts = []; toasts = []; Fluido.reset(); startPlaying(); }
  else if (d.t === 'pause') { if (running) paintPause(!!d.v, d.by); }
  else if (d.t === 's') {
    if (d.ev) for (const e of d.ev) if (!Fluido.repetido(e)) handleEvent(e);
    if (running) S = Fluido.recibir(d.s) || S;
  }
}

function lostConnection() {
  if (mode !== 'host' && mode !== 'guest') return;
  stopPlaying(); closeCuento();
  $('lostMsg').textContent = 'Se perdió la conexión con el otro teléfono';
  show('sLost');
  closeNet(); mode = 'menu';
}

function restartLevel() {
  if (mode === 'guest') { if (conn) conn.send({ t: 'again' }); hideScreens(); paused = false; return; }
  if (mode === 'host' && conn) conn.send({ t: 'start', lv: 0, you: 1 - me });
  startPlaying(); startSim();
}

// La pausa es compartida: manda el teléfono anfitrión y se detienen los dos.
function togglePause() { if (running) setPause(!paused, me); }
function setPause(v, by) {
  if (!running) return;
  if (mode === 'guest') { if (conn && conn.open) conn.send({ t: 'pause', v }); return; }
  if (sim && sim.won) return;
  paintPause(v, by);
  if (mode === 'host' && conn && conn.open) conn.send({ t: 'pause', v, by });
}
function paintPause(v, by) {
  paused = v;
  $('pauseWho').textContent = v && mode !== 'solo' && by !== me ? Sim.CHARS[by] + ' puso pausa' : '';
  $('pauseNet').textContent = mode === 'solo' || !conn ? '' : 'Conexión: ' + (porInternet() ? 'por internet' + (directo ? directo.detalle : '') : 'directa') + (mode === 'guest' && Fluido.ping ? ' · ' + Math.round(Fluido.ping * 1000) + ' ms' : '');
  if (paused) show('sPause'); else hideScreens();
}
$('btnResume').onclick = () => togglePause();
$('btnRestart').onclick = () => { paused = false; restartLevel(); };
function updSoundBtn() { $('btnSound').textContent = soundOn ? '🔊 Sonido: sí' : '🔈 Sonido: no'; }
updSoundBtn();
$('btnSound').onclick = () => { soundOn = !soundOn; localStorage.setItem('bosque-sound', soundOn ? '1' : '0'); if (master) master.gain.value = soundOn ? 0.5 : 0; updSoundBtn(); };
function quitToMenu() {
  stopPlaying(); paused = false;
  closeNet(); sim = null; S = null; mode = 'menu';
  show('sMenu');
}
$('btnQuit').onclick = quitToMenu;
$('btnWinQuit').onclick = quitToMenu;
$('btnLostBack').onclick = quitToMenu;
$('btnHostBack').onclick = quitToMenu;
$('btnJoinBack').onclick = quitToMenu;
$('btnAgain').onclick = () => restartLevel();

// ---------- álbum de stickers ----------
const STICKERS = [
  { n: 'Alfajor feliz', art: () => drawAlfajor(50, 48, 0, 36) },
  { n: 'Lápiz mágico', art: () => drawPencil(50, 50, 34) },
  { n: 'Huella misteriosa', art: () => { T = 170; foot(50, 62, true); } },
  { e: '🪲', n: 'Bicho gigante', soon: 1 },
  { e: '👶', n: 'La Fran gruñona', soon: 1 },
  { e: '💨', n: 'Pedo turbo', soon: 1 },
  { e: '🧁', n: 'Bandeja de alfajores', soon: 1 },
  { e: '🌳', n: 'El bosque feliz', soon: 1 },
  { e: '📺', n: 'Noticias del Bosque', soon: 1 },
  { n: 'Fran despierta', reto: 'Terminen sin que nadie se duerma', art: () => { T = 230; drawFran(50, 42, false); } },
  { n: 'Lluvia de hongos', reto: 'Venzan 3 enemigos con hongos', art: () => { T = 170; drawMush(50, 50, true); } },
  { n: 'Pañalazo doble', reto: 'Venzan 2 enemigos con pañales', art: () => { T = 190; drawDiaper(50, 105, 0.2); } },
  { n: 'Lápiz arcoíris', reto: 'Desentierren el lápiz arcoíris', art: () => drawLoot('lapiz', 50, 50, 38) },
  { n: 'Diente gigante', reto: 'Desentierren algo gigante', art: () => drawLoot('diente', 50, 50, 38) },
  { n: 'Calcetín hediondo', reto: 'Desentierren algo muy hediondo', art: () => drawLoot('calcetin', 50, 50, 38) },
  { n: 'Alfajor prehistórico', reto: 'Desentierren un dulce muy, muy viejo', art: () => drawLoot('alfajor', 50, 50, 38) },
  { n: 'Cazatesoros', reto: 'Desentierren los 5 tesoros', art: () => { T = 100; drawMound(50, 62, 0, 0); drawWand(0, 62, 40, 30, 0.5); drawWand(1, 34, 40, 30, -0.5); } },
  { n: 'Detective del bosque', reto: 'Encuentren las 4 pistas del bosque', art: () => { T = 120; foot(44, 52, true); ctx.globalAlpha = 0.55; ctx.save(); ctx.translate(44, 42); lupa(27); ctx.restore(); ctx.globalAlpha = 1; T = 95; foot(44, 50, true); } },
  { n: 'El primo lejano', reto: 'Resuelvan el memorice de las hojas', img: 'sticker-conejo.webp' }, // foto de una figura de plasticina
];
const ALBUM_ORDER = [0, 1, 2, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 3, 4, 5, 6, 7, 8];
// dibuja un sticker con las mismas funciones del juego
function stickerArt(i) {
  const s = STICKERS[i];
  if (s.img) { const m = new Image(); m.src = s.img; m.alt = ''; return m; }
  const c = document.createElement('canvas');
  c.width = c.height = 200; c.style.cssText = 'width:64px;height:64px';
  const oc = ctx, oT = T, g = c.getContext('2d');
  g.scale(2, 2);
  if (s.art) { ctx = g; try { s.art(); } finally { ctx = oc; T = oT; } }
  else { g.font = '60px sans-serif'; g.textAlign = 'center'; g.fillText(s.e, 50, 70); }
  return c;
}
function stickerCard(i, got, isNew) {
  const s = STICKERS[i], d = document.createElement('div'), t = document.createElement('small');
  d.className = 'stk' + (got ? ' got' : '') + (got && s.img ? ' alto' : '') + (isNew ? ' new' : '');
  if (got) d.appendChild(stickerArt(i)); else { const q = document.createElement('span'); q.textContent = '?'; d.appendChild(q); }
  t.textContent = got ? s.n : s.reto ? 'Reto: ' + s.reto : s.soon ? 'Próximamente' : '???';
  d.appendChild(t);
  return d;
}
// los puentes que dibuja Angela también quedan como stickers
const MAX_DRAWINGS = 12;
function getDrawings() { try { return JSON.parse(localStorage.getItem('porota-dibujos') || '[]'); } catch (e) { return []; } }
function saveDrawing(d) {
  const a = getDrawings(); a.unshift({ n: d.n, s: d.s });
  try { localStorage.setItem('porota-dibujos', JSON.stringify(a.slice(0, MAX_DRAWINGS))); } catch (e) {}
}
function drawingCard(d, isNew) {
  const c = document.createElement('div'), t = document.createElement('small');
  c.className = 'stk got wide' + (isNew ? ' new' : '');
  c.appendChild(drawingCanvas(d, 190)); t.textContent = 'Puente de la Porota'; c.appendChild(t);
  return c;
}
function getAlbum() { try { return JSON.parse(localStorage.getItem('porota-stickers') || '[]'); } catch (e) { return []; } }
function award(ids) {
  const a = getAlbum(); const nuevos = [];
  for (const id of ids) if (!a.includes(id)) { a.push(id); nuevos.push(id); }
  localStorage.setItem('porota-stickers', JSON.stringify(a));
  return nuevos;
}
function renderAlbum() {
  const a = getAlbum(), ds = getDrawings();
  $('albumGrid').replaceChildren(...ds.map(d => drawingCard(d)), ...ALBUM_ORDER.map(i => stickerCard(i, a.includes(i))));
  $('albumCount').textContent = a.length + ' de ' + STICKERS.length + ' stickers' + (ds.length ? ' y ' + ds.length + (ds.length > 1 ? ' puentes dibujados' : ' puente dibujado') : '');
}
$('btnAlbum').onclick = () => { renderAlbum(); show('sAlbum'); };
$('btnAlbumBack').onclick = () => show('sMenu');

function showWin(m, ids) {
  $('winSub').textContent = m || '';
  const nuevos = award(ids);
  $('winStickers').replaceChildren(...drawings.map(d => drawingCard(d, true)), ...ids.map(i => stickerCard(i, true, nuevos.includes(i))));
  const falta = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18].find(i => !getAlbum().includes(i));
  $('winReto').textContent = falta ? 'Reto para la próxima: ' + STICKERS[falta].reto.toLowerCase() : '¡Tienen todos los stickers de este nivel!';
  $('btnAgain').style.display = mode === 'guest' ? 'none' : '';
  SFX.win();
  show('sWin');
}

// ---------- dibujar el puente con el dedo ----------
// Un trazo es { c: color, p: [x, y, x, y…] }, con x e y en milésimas del largo del puente.
const CRAYONS = ['#e63946', '#ff8c42', '#ffd23f', '#5cb85c', '#2a9d8f', '#4aa8ff', '#5a4fcf', '#c45ad6', '#ff8fc7', '#8a5a34', '#2b2b2b', '#ffffff'];
const RAINBOW_CRAYON = CRAYONS.push('arcoiris') - 1; // se gana desenterrándolo; su color es un degradado
const RAINBOW_STICKER = 12;
let rainbow = false; // ya lo encontraron en esta partida
let nextCol = null;  // color elegido al abrir el próximo dibujo
const hasRainbow = () => rainbow || getAlbum().includes(RAINBOW_STICKER);
function rainbowFill(g, w) {
  const q = g.createLinearGradient(0, 0, w, 0), n = 12;
  for (let i = 0; i <= n; i++) q.addColorStop(i / n, RAINBOW[i % RAINBOW.length]);
  return q;
}
const MAX_POINTS = 6000; // números en total (x e y)
let drawings = [];  // puentes de esta partida: { cells, n, s }
let pad = null;     // { n, s, col, count, id }
function cleanStrokes(a) {
  if (!Array.isArray(a)) return [];
  let left = MAX_POINTS;
  return a.slice(0, 300).map(q => {
    const p = (q && Array.isArray(q.p) ? q.p : []).slice(0, left).map(v => Math.max(0, Math.min(1000, Math.round(+v) || 0)));
    if (p.length % 2) p.pop();
    left -= p.length;
    return { c: (q && CRAYONS[q.c]) ? q.c : 0, p };
  }).filter(q => q.p.length >= 2);
}
function paintStrokes(g, strokes, w, n) {
  const k = w / 1000, lw = w / n * 0.12;
  g.lineCap = g.lineJoin = 'round';
  for (const q of strokes) {
    g.beginPath(); g.moveTo(q.p[0] * k, q.p[1] * k); g.lineTo(q.p[0] * k + 0.1, q.p[1] * k);
    for (let i = 2; i < q.p.length; i += 2) g.lineTo(q.p[i] * k, q.p[i + 1] * k);
    g.strokeStyle = q.c === RAINBOW_CRAYON ? rainbowFill(g, w) : CRAYONS[q.c]; g.lineWidth = lw; g.stroke();
  }
}
function paperBridge(w, n, strokes) {
  const c = document.createElement('canvas'), h = w / n;
  c.width = Math.ceil(w); c.height = Math.ceil(h);
  const g = c.getContext('2d');
  g.fillStyle = '#f6ecd2'; g.fillRect(0, h * 0.04, w, h * 0.92);
  g.strokeStyle = '#b98d55'; g.lineWidth = h * 0.04; g.strokeRect(0, h * 0.04, w, h * 0.92);
  paintStrokes(g, strokes, w, n);
  return c;
}
function drawingCanvas(d, w) {
  const n = Math.max(1, Math.min(5, d.n | 0)), W = Math.min(w, n * 66), c = paperBridge(W * 2, n, cleanStrokes(d.s));
  c.style.cssText = 'width:' + W + 'px;height:' + W / n + 'px;border-radius:6px';
  return c;
}
function addDrawing(e) { drawings.push({ cells: e.cells, dir: e.dir, n: e.cells.length, s: cleanStrokes(e.strokes), t0: time }); }
// el dibujo se ve en el río tal como quedó; si el puente es vertical, va girado
function drawDrawnBridge(d) {
  const w = d.n * T, key = Math.round(w * DPR);
  if (d.key !== key) { d.cv = paperBridge(key, d.n, d.s); d.key = key; }
  const x = Math.min(...d.cells.map(c => c[0])), y = Math.min(...d.cells.map(c => c[1]));
  ctx.save();
  if (d.n > 1 ? d.cells[0][0] === d.cells[1][0] : d.dir && d.dir[0] === 0) { ctx.translate((x + 1) * T, y * T); ctx.rotate(Math.PI / 2); }
  else ctx.translate(x * T, y * T);
  ctx.drawImage(d.cv, 0, 0, w, T);
  ctx.restore();
}
function reaches(strokes) { // ¿el trazo une las dos orillas?
  const N = 25, hit = new Array(N).fill(false);
  const bin = x => Math.max(0, Math.min(N - 1, Math.floor(x / 1000 * N)));
  for (const q of strokes) for (let i = 0; i < q.p.length; i += 2) {
    const a = bin(i ? q.p[i - 2] : q.p[i]), b = bin(q.p[i]);
    for (let k = Math.min(a, b); k <= Math.max(a, b); k++) hit[k] = true;
  }
  return hit.every(Boolean);
}
const padCv = $('pad');
function openDraw(n) {
  pad = { n, s: [], col: nextCol !== null ? nextCol : pad ? pad.col : 0, count: 0, id: null };
  nextCol = null;
  joy = null;
  $('drawMsg').textContent = '¡Dibuja tu puente! Une las dos orillas con el dedo';
  $('draw').classList.add('on');
  sizePad(); paintPad(); paintCrayons();
}
function closeDraw() { $('draw').classList.remove('on'); }
function drawOpen() { return $('draw').classList.contains('on'); }
function sizePad() {
  if (!pad) return;
  const u = Math.max(60, Math.min(VH - 150, (VW - 150) / pad.n, 260));
  padCv.style.width = u * pad.n + 'px'; padCv.style.height = u + 'px';
  padCv.width = Math.round(u * pad.n * DPR); padCv.height = Math.round(u * DPR);
}
window.addEventListener('resize', () => { if (drawOpen()) { sizePad(); paintPad(); } });
function paintPad() {
  const g = padCv.getContext('2d'), W = padCv.width, H = padCv.height;
  g.fillStyle = '#2f7fb8'; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(246,236,210,.88)'; g.fillRect(0, H * 0.04, W, H * 0.92);
  if (!pad.s.length) {
    g.setLineDash([W * 0.02, W * 0.02]); g.strokeStyle = 'rgba(120,90,50,.45)'; g.lineWidth = H * 0.03;
    g.beginPath(); g.moveTo(W * 0.03, H / 2); g.quadraticCurveTo(W / 2, H * 0.3, W * 0.97, H / 2); g.stroke(); g.setLineDash([]);
  }
  paintStrokes(g, pad.s, W, pad.n);
  const ok = reaches(pad.s);
  $('btnDrawOk').classList.toggle('ready', ok);
  if (ok) $('drawMsg').textContent = '¡Llegaste al otro lado! Sigue decorando o toca ¡Listo!';
}
function paintCrayons() {
  $('crayons').replaceChildren(...CRAYONS.map((c, i) => {
    if (i === RAINBOW_CRAYON && !hasRainbow()) return '';
    const b = document.createElement('div');
    b.className = 'crayon' + (i === pad.col ? ' sel' : ''); b.style.background = i === RAINBOW_CRAYON ? 'linear-gradient(90deg,' + RAINBOW.join() + ')' : c;
    b.addEventListener('pointerdown', () => { pad.col = i; paintCrayons(); });
    return b;
  }));
}
function padPoint(e) {
  const r = padCv.getBoundingClientRect(), k = 1000 / r.width, f = v => Math.round(v * k);
  return [Math.max(0, Math.min(1000, f(e.clientX - r.left))), Math.max(0, Math.min(Math.round(1000 / pad.n), f(e.clientY - r.top)))];
}
padCv.addEventListener('pointerdown', e => {
  if (!pad || pad.id !== null || pad.count >= MAX_POINTS) return;
  pad.id = e.pointerId; try { padCv.setPointerCapture(e.pointerId); } catch (x) {}
  pad.s.push({ c: pad.col, p: padPoint(e) }); pad.count += 2; paintPad();
});
padCv.addEventListener('pointermove', e => {
  if (!pad || pad.id !== e.pointerId || pad.count >= MAX_POINTS) return;
  const p = pad.s[pad.s.length - 1].p, [x, y] = padPoint(e);
  if (Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) < 6) return;
  p.push(x, y); pad.count += 2; paintPad();
});
const padUp = e => { if (pad && pad.id === e.pointerId) pad.id = null; };
padCv.addEventListener('pointerup', padUp); padCv.addEventListener('pointercancel', padUp);
function sendDrawing(s) {
  closeDraw();
  if (mode === 'guest') { if (conn && conn.open) conn.send({ t: 'draw', s }); }
  else if (sim) Sim.finishDraw(sim, s);
}
// Con touchstart y no con click: el navegador a veces se come el click que viene justo después de un trazo.
bindBtn($('btnDrawOk'), () => {
  if (!drawOpen()) return;
  if (!reaches(pad.s)) { $('drawMsg').textContent = '¡Casi! Le falta un pedacito para llegar a las dos orillas'; return; }
  sendDrawing(pad.s);
});
bindBtn($('btnDrawClear'), () => { pad.s = []; pad.count = 0; pad.id = null; paintPad(); });
bindBtn($('btnDrawBack'), () => { if (drawOpen()) sendDrawing(null); });

// ---------- dibujo ----------
function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
let level = null, staticFor = '', piso = null;
const FM = 10; // píxeles de más a cada lado del fondo, para cuando la pantalla tiembla

// Fondo fijo de una pantalla: ocupa justo lo que se ve. Fuera de ella solo hay bosque.
function buildStatic(lv, rm) {
  if (!level || level.lv !== lv) { level = Sim.parseLevel(lv); level.lv = lv; }
  piso = document.createElement('canvas');
  piso.width = Math.round((VW + 2 * FM) * DPR); piso.height = Math.round((VH + 2 * FM) * DPR);
  const g = piso.getContext('2d');
  g.scale(DPR, DPR); g.translate(FM + Math.round(view.x - rm * Sim.ROOM.step * T), FM + view.y);
  paintStatic(g, rm);
  staticFor = lv + ':' + rm;
}
const OUT = 2; // casillas de sendero que se ven más allá de una puerta
function paintStatic(g, rm) {
  const { W, H, tiles } = level, R = Sim.ROOM, rx = rm * R.step, first = rx, last = rx + R.w - 1;
  const at = (x, y) => { // lo de afuera es bosque, salvo el sendero que sale por cada puerta
    if (y < 0 || y >= H) return '#';
    if (x >= first && x <= last) return tiles[y][x];
    const e = x < first ? first : last;
    return Math.abs(x - e) <= OUT && tiles[y][e] !== '#' ? '.' : '#';
  };
  const a0 = Math.floor(rx - (view.x + FM) / T) - 1, a1 = Math.ceil(rx + (VW - view.x + FM) / T) + 1;
  const b0 = Math.floor(-(view.y + FM) / T) - 1, b1 = Math.ceil((VH - view.y + FM) / T) + 1;
  // pasto parejo, con manchas suaves
  g.fillStyle = '#64aa4e'; g.fillRect((rx - OUT) * T, 0, (R.w + 2 * OUT) * T, H * T);
  for (let k = 0; k < R.w * H / 3; k++) {
    g.fillStyle = k % 2 ? 'rgba(78,150,62,.22)' : 'rgba(150,205,100,.16)';
    g.beginPath(); g.ellipse((rx + hash(k + rm * 71, 3) * R.w) * T, hash(k + rm * 71, 8) * H * T, T * (0.6 + hash(k, 5)), T * (0.4 + hash(k, 6) * 0.6), 0, 0, 7); g.fill();
  }
  for (let y = 0; y < H; y++) for (let x = first - OUT; x <= last + OUT; x++) {
    const t = at(x, y), px = x * T, py = y * T;
    if (t === '#' || t === 'N') continue;
    // matitas de pasto
    for (let k = 0; k < 3; k++) {
      const r1 = hash(x * 7 + k, y * 13), r2 = hash(x * 3 + k, y * 5 + 1);
      g.strokeStyle = 'rgba(120,200,110,.45)'; g.lineWidth = T * 0.03;
      const gx = px + r1 * T, gy = py + r2 * T;
      g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx - T * 0.04, gy - T * 0.1); g.moveTo(gx, gy); g.lineTo(gx + T * 0.05, gy - T * 0.12); g.stroke();
    }
    if (t === ',' || hash(x + 99, y) < 0.06) {
      const cols = ['#ffd6f0', '#fff3a8', '#c9e7ff'];
      for (let k = 0; k < 3; k++) {
        const fx = px + T * (0.25 + hash(x, y + k) * 0.5), fy = py + T * (0.25 + hash(x + k, y) * 0.5);
        g.fillStyle = cols[(hash(x + k, y + k) * 3) | 0];
        for (let a = 0; a < 5; a++) { g.beginPath(); g.arc(fx + Math.cos(a * 1.256) * T * 0.05, fy + Math.sin(a * 1.256) * T * 0.05, T * 0.04, 0, 7); g.fill(); }
        g.fillStyle = '#ffb84d'; g.beginPath(); g.arc(fx, fy, T * 0.03, 0, 7); g.fill();
      }
    }
  }
  // árboles (de arriba hacia abajo para que se superpongan bien)
  for (let y = b0; y < b1; y++) for (let x = a0; x < a1; x++) {
    const t = at(x, y);
    if (t !== '#' && t !== 'N') continue;
    const px = x * T, py = y * T;
    g.fillStyle = '#123a38'; g.fillRect(px, py, T + 1, T + 1);
    const r = hash(x, y);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(px + T * 0.5, py + T * 0.8, T * 0.55, T * 0.25, 0, 0, 7); g.fill();
    const greens = ['#1d5a50', '#256a5a', '#174a45'];
    for (let k = 0; k < 4; k++) {
      const cx = px + T * (0.2 + hash(x + k, y) * 0.6), cy = py + T * (0.2 + hash(x, y + k) * 0.5), rr = T * (0.32 + hash(x + k, y + k) * 0.18);
      g.fillStyle = greens[k % 3]; g.beginPath(); g.arc(cx, cy, rr, 0, 7); g.fill();
    }
    g.fillStyle = 'rgba(150,240,200,.22)'; g.beginPath(); g.arc(px + T * 0.4, py + T * 0.3, T * 0.22, 0, 7); g.fill();
    if (r < 0.12) { g.fillStyle = '#ff7a7a'; g.beginPath(); g.arc(px + T * 0.6, py + T * 0.45, T * 0.06, 0, 7); g.fill(); }
  }
  g.save(); roomClip(g, rm); dibujarRastros(g, level.L); g.restore();
  // lo que no es de esta pantalla queda en penumbra, para que se note dónde termina
  const L = first * T, Rr = (last + 1) * T, far = VW + VH;
  for (const [x, d] of [[L, -1], [Rr, 1]]) {
    const q = g.createLinearGradient(x, 0, x + d * OUT * T, 0); q.addColorStop(0, 'rgba(8,20,28,0)'); q.addColorStop(1, 'rgba(8,20,28,.62)');
    g.fillStyle = q; g.fillRect(d < 0 ? x - far : x, -far, far, far * 3);
  }
}
function roomClip(g, rm) { // media casilla más allá de los bordes: no alcanza a verse la pantalla de al lado
  const R = Sim.ROOM; g.beginPath(); g.rect((rm * R.step - 0.5) * T, -4 * T, (R.w + 1) * T, (R.h + 8) * T); g.clip();
}

let camX = 0, camY = 0; // esquina del teléfono, en píxeles del mundo; solo cambia al pasar por una puerta
let cruce = null, lastRoom = -1; // { t, out }: se oscurece al cruzar una puerta y se aclara al otro lado
const FADE = 0.26;
function drawCruce(dt) {
  if (S.rm !== lastRoom) { cruce = { t: 0, out: true }; lastRoom = S.rm; }
  if (!cruce) return;
  cruce.t += dt;
  const k = Math.min(1, cruce.t / FADE);
  if (cruce.out ? k >= 1 : cruce.t > 1.5) { cruce = null; return; }
  ctx.fillStyle = 'rgba(8,18,14,' + (cruce.out ? 1 - k : k) + ')'; ctx.fillRect(0, 0, VW, VH);
}
// flechas en las puertas abiertas
function drawExits() {
  const R = Sim.ROOM, { tiles, H } = level;
  for (const [c, d] of [[0, -1], [R.w - 1, 1]]) {
    const x = S.rm * R.step + c, ys = [];
    for (let y = 0; y < H; y++) if (tiles[y][x] !== '#' && (!Sim.GATES.includes(tiles[y][x]) || S.g.includes(tiles[y][x]))) ys.push(y);
    if (!ys.length) continue;
    ctx.save(); ctx.translate((x + 0.5 + d * (0.12 + 0.12 * Math.sin(time * 4))) * T, (ys[0] + ys.length / 2) * T); ctx.scale(d, 1);
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const [w, col] of [[0.24, 'rgba(60,35,10,.55)'], [0.13, '#fff0b0']]) { ctx.strokeStyle = col; ctx.lineWidth = T * w; ctx.beginPath(); ctx.moveTo(-T * 0.14, -T * 0.3); ctx.lineTo(T * 0.16, 0); ctx.lineTo(-T * 0.14, T * 0.3); ctx.stroke(); }
    ctx.restore();
  }
}
const disp = {};
function sm(key, x, y, k) {
  let d = disp[key];
  if (!d || Math.hypot(d.x - x, d.y - y) > 3) { d = disp[key] = { x, y }; return d; }
  d.x += (x - d.x) * k; d.y += (y - d.y) * k;
  return d;
}

let time = 0;
function render(dt) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#0d1a13'; ctx.fillRect(0, 0, VW, VH);
  if (!S) { ctx.fillStyle = '#fff8e7'; ctx.font = '20px sans-serif'; ctx.textAlign = 'center'; if (running) ctx.fillText('Cargando…', VW / 2, VH / 2); return; }
  if (staticFor !== S.lv + ':' + S.rm) buildStatic(S.lv, S.rm);
  const { W, H, tiles } = level, here = o => Sim.roomOf(o.x) === S.rm;
  if (mode === 'guest') Fluido.cuadro(dt);
  const k = 1; // en el teléfono que se une, las posiciones ya vienen suavizadas (fluido.js)
  const P = S.p.map((p, i) => Object.assign({}, p, sm('p' + i, p.x, p.y, k)));
  const rx = S.rm * Sim.ROOM.step;
  camX = rx * T - view.x; camY = -view.y;
  let sx = 0, sy = 0;
  if (shake > 0) { shake -= dt; const m = CALM ? 0 : Math.min(7, 38 * shake); sx = Math.sin(time * 95) * m; sy = Math.cos(time * 83) * m; }
  ctx.drawImage(piso, Math.round(sx) - FM, Math.round(sy) - FM, VW + 2 * FM, VH + 2 * FM);
  ctx.save();
  ctx.translate(Math.round(-camX + sx), Math.round(-camY + sy));
  ctx.save(); roomClip(ctx, S.rm);

  // agua, puentes, placas, zarzas, jaula, huellas
  const brSet = new Set(S.br || []);
  for (let y = 0; y < H; y++) for (let x = rx; x < rx + Sim.ROOM.w; x++) {
    const t = tiles[y][x], px = x * T, py = y * T;
    if (t === '~') { if (brSet.has(x + y * W) && !bridgePainting(x, y)) drawBridge(px, py, x, y); else drawWater(px, py, x, y); }
    else if (t === 'u') drawCageFloor(px, py, x, y);
    else if (Sim.PLATES.includes(t)) drawPlate(px, py, t, x, y);
    else if (Sim.GATES.includes(t)) drawGate(px, py, S.g.includes(t), x, y);
    else if (t === 'X') drawPortal(px, py, S.sc >= S.tot);
    else if (t === 'N') drawNest(px, py, (S.ne || []).some(n => n.x === x && n.y === y));
  }
  dibujarGrises(dt);
  drawExits();
  fxFloor(dt);
  const cage = cageBox();
  if (cage) drawCageBack(cage);
  for (const d of drawings) fxBridge(d);
  if (S.g.includes('D') === false) drawFlower();

  // entidades ordenadas por altura
  const list = [];
  if (cage) { const drop = fxCage(dt, cage); list.push({ y: cage.y + cage.h - 0.02, f: () => drawCageFront(cage, drop, S.en.some(e => e.c), S.en.some(e => e.k === 2 && !e.c && Math.abs(e.x - cage.x) < 9)) }); }
  drawLeaves(list);
  for (const b of S.bl) list.push({ y: b.y + 0.5, f: () => drawBlock((b.x + b.ax) * T, (b.y + b.ay) * T) });
  for (const m of S.mo || []) if (m.s === 2) drawHole(m.x * T, m.y * T); else list.push({ y: m.y - 0.1, f: () => drawMound(m.x * T, m.y * T, m.s, S.p.some(p => p.pg.includes('tierra'))) });
  for (const q of S.pg) list.push({ y: q.y, f: () => drawSpell(q.x * T, q.y * T) });
  for (const h of S.hr) list.push({ y: h.y, f: () => drawHeart(h.x * T, h.y * T + Math.sin(time * 4) * T * 0.05, T * 0.22, true) });
  for (const s of S.sd) list.push({ y: s.y, f: () => drawSticker(s.x * T, s.y * T) });
  for (const b of (S.ba || [])) { const d = sm('b' + b.i, b.x, b.y, b.f ? k : 1); list.push({ y: d.y, f: () => drawAlfajor(d.x * T, d.y * T - (b.f ? T * 0.3 : 0), b.b, T * 0.18) }); }
  for (const dp of (S.di || [])) { const d = sm('d' + dp.i, dp.x, dp.y, k); list.push({ y: d.y + 5, f: () => drawDiaper(d.x * T, d.y * T) }); }
  for (const q of S.tr || []) { const d = sm('t' + q.i, q.x, q.y, k); list.push({ y: d.y + 0.3, f: () => drawStroke(d.x, d.y - 0.2, q) }); }
  for (const it of S.it) if (it.s !== 1 && here(it)) {
    const d = sm('i' + it.i, it.x, it.y, it.s === 2 ? k : 1);
    list.push({ y: d.y, f: () => it.s === 2 ? fxFlyingMush(d.x, d.y - 0.4) : drawMush(d.x * T, d.y * T, false) });
  }
  for (const e of S.en) if (here(e)) {
    const d = sm('e' + e.i, e.x, e.y, k);
    list.push({ y: d.y, f: () => e.k === 1 ? drawBoss(d.x * T, d.y * T, e) : e.k === 2 ? drawSquirrel(d.x * T, d.y * T, e) : e.k === 3 ? drawShell(d.x * T, d.y * T, e) : drawSpike(d.x * T, d.y * T, e) });
  }
  P.forEach((p, i) => list.push({ y: p.y, f: () => drawPlayer(p, i) }));
  list.sort((a, b) => a.y - b.y);
  for (const o of list) o.f();

  level.L.pistas.forEach((q, i) => { if (S.pi && !S.pi[i]) dibujarLupa(q.x, q.y - 0.7); });

  // partículas
  const drag = Math.pow(0.92, dt * 60); // igual en pantallas de 60, 90 o 120 Hz
  for (let i = parts.length - 1; i >= 0; i--) {
    const q = parts[i];
    q.life -= dt; if (q.life <= 0) { parts.splice(i, 1); continue; }
    q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= drag; q.vy *= drag;
    ctx.globalAlpha = Math.min(1, q.life / q.max * 1.5);
    ctx.fillStyle = q.col; ctx.beginPath(); ctx.arc(q.x * T, q.y * T, q.size * T, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawGust();
  fxWorld(dt);
  ctx.restore(); ctx.restore();

  fxLight(P, sx, sy);
  fxSparks(dt, sx, sy);
  drawCruce(dt);
  drawHUD(P, dt);
  drawJoystick();
}

function drawWater(px, py, x, y) {
  ctx.fillStyle = '#2f7fb8'; ctx.fillRect(px, py, T + 1, T + 1);
  ctx.strokeStyle = 'rgba(200,235,255,.5)'; ctx.lineWidth = T * 0.04;
  for (let k = 0; k < 2; k++) {
    const yy = py + T * (0.3 + k * 0.4) + Math.sin(time * 2 + x + k) * T * 0.05;
    ctx.beginPath(); ctx.moveTo(px + T * 0.15, yy); ctx.quadraticCurveTo(px + T * 0.35, yy - T * 0.08, px + T * 0.55, yy); ctx.stroke();
  }
  fxShore(px, py, x, y);
}
function drawPlate(px, py, t, x, y) {
  let pressed = false;
  for (const p of S.p) if (Math.floor(p.x) === x && Math.floor(p.y) === y) pressed = true;
  for (const b of S.bl) if (b.x === x && b.y === y) pressed = true;
  const cx = px + T / 2, cy = py + T / 2;
  ctx.fillStyle = '#7d8a86'; ctx.beginPath(); ctx.arc(cx, cy, T * 0.4, 0, 7); ctx.fill();
  ctx.fillStyle = pressed ? '#9af7ff' : '#a8b5ae'; ctx.beginPath(); ctx.arc(cx, cy - (pressed ? 0 : T * 0.04), T * 0.32, 0, 7); ctx.fill();
  if (pressed) { const r = T * 0.42; ctx.drawImage(glow('150,255,255'), cx - r, cy - r, r * 2, r * 2); }
  ctx.fillStyle = pressed ? '#ffffff' : '#6b7873';
  star(cx, cy - (pressed ? 0 : T * 0.04), T * 0.16, T * 0.07);
}
function star(cx, cy, r1, r2) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? r2 : r1; ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
  ctx.closePath(); ctx.fill();
}
function drawNest(px, py, full) {
  const cx = px + T / 2, cy = py + T * 0.62;
  if (full) { // asoma el sticker
    const b = Math.sin(time * 3) * T * 0.05;
    ctx.fillStyle = 'rgba(255,240,160,' + (0.35 + 0.2 * Math.sin(time * 4)) + ')'; ctx.beginPath(); ctx.arc(cx, cy - T * 0.2, T * 0.5, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(cx, cy - T * 0.25 + b); ctx.rotate(0.2);
    ctx.fillStyle = '#fff'; roundRect(-T * 0.18, -T * 0.18, T * 0.36, T * 0.36, T * 0.05); ctx.fill();
    ctx.fillStyle = '#ffc93c'; star(0, 0, T * 0.13, T * 0.055); ctx.restore();
  }
  ctx.fillStyle = '#8a5f33'; ctx.beginPath(); ctx.ellipse(cx, cy, T * 0.42, T * 0.26, 0, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#a9794a'; ctx.fillRect(cx - T * 0.44, cy - T * 0.05, T * 0.88, T * 0.1);
  ctx.strokeStyle = '#5f3f1f'; ctx.lineWidth = T * 0.03;
  for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.moveTo(cx + T * (-0.36 + k * 0.13), cy + T * 0.02); ctx.lineTo(cx + T * (-0.24 + k * 0.1), cy + T * 0.18); ctx.stroke(); }
}
// flor gigante de nariz delicada: tapa la puerta D hasta que huele un pañal
function drawFlower() {
  const ts = [];
  for (let y = 0; y < level.H; y++) for (let x = 0; x < level.W; x++) if (level.tiles[y][x] === 'D') ts.push([x, y]);
  if (!ts.length) return;
  const cx = (ts[0][0] + 0.5) * T, cy = (ts[0][1] + ts.length / 2) * T, sw = Math.sin(time * 1.5) * 0.08;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(sw);
  ctx.fillStyle = '#ff7fb6';
  for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; ctx.beginPath(); ctx.ellipse(Math.cos(a) * T * 0.62, Math.sin(a) * T * 0.62, T * 0.34, T * 0.24, a, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#ffd95e'; ctx.beginPath(); ctx.arc(0, 0, T * 0.5, 0, 7); ctx.fill();
  eyes(0, -T * 0.14, T * 0.13, true);
  ctx.fillStyle = '#f08a3c'; ctx.beginPath(); ctx.ellipse(0, T * 0.1, T * 0.15, T * 0.11, 0, 0, 7); ctx.fill(); // narizota
  ctx.fillStyle = '#7a3b10'; ctx.beginPath(); ctx.arc(-T * 0.05, T * 0.13, T * 0.03, 0, 7); ctx.arc(T * 0.05, T * 0.13, T * 0.03, 0, 7); ctx.fill();
  ctx.strokeStyle = '#7a3b10'; ctx.lineWidth = T * 0.04; ctx.beginPath(); ctx.arc(0, T * 0.4, T * 0.12, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
  ctx.restore();
}
function drawFaintedFlower(px, py) {
  ctx.fillStyle = '#4f8f3f'; ctx.fillRect(px + T * 0.1, py + T * 0.45, T * 0.8, T * 0.1);
  ctx.fillStyle = '#d99ab8'; for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc(px + T * hash(px | 0, k), py + T * hash(k, 9), T * 0.1, 0, 7); ctx.fill(); }
}
function drawPencil(cx, cy, r) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#ffc93c'; ctx.fillRect(-r * 0.24, -r * 0.8, r * 0.48, r * 1.3);
  ctx.fillStyle = '#f2a51d'; ctx.fillRect(r * 0.08, -r * 0.8, r * 0.16, r * 1.3);
  ctx.fillStyle = '#ff8fc7'; ctx.fillRect(-r * 0.24, -r * 1.05, r * 0.48, r * 0.25);
  ctx.fillStyle = '#f0d3a8'; ctx.beginPath(); ctx.moveTo(-r * 0.24, r * 0.5); ctx.lineTo(r * 0.24, r * 0.5); ctx.lineTo(0, r * 1.05); ctx.fill();
  ctx.fillStyle = '#5a4fcf'; ctx.beginPath(); ctx.moveTo(-r * 0.1, r * 0.82); ctx.lineTo(r * 0.1, r * 0.82); ctx.lineTo(0, r * 1.05); ctx.fill();
  ctx.restore();
}
// La punta mágica apunta hacia arriba. r = medio largo de la varita.
function drawWand(i, cx, cy, r, ang) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
  if (i === 0) { ctx.rotate(Math.PI * 0.75); drawPencil(0, 0, r); } else {
    ctx.fillStyle = '#7a4a1e'; roundRect(-r * 0.13, -r * 0.3, r * 0.26, r * 1.3, r * 0.12); ctx.fill();
    ctx.fillStyle = '#c98a48'; roundRect(-r * 0.09, -r * 0.3, r * 0.14, r * 1.25, r * 0.06); ctx.fill();
    ctx.fillStyle = '#7a4a1e'; ctx.beginPath(); ctx.ellipse(0, -r * 0.62, r * 0.36, r * 0.46, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#d9a05c'; ctx.beginPath(); ctx.ellipse(0, -r * 0.62, r * 0.27, r * 0.37, 0, 0, 7); ctx.fill();
  }
  ctx.restore();
}
// Montículo de tierra blanda: s = 1 mientras se remueve; ready = alguna lleva el pergamino
function drawMound(cx, cy, s, ready) {
  const j = s ? Math.sin(time * 45) * T * 0.035 : 0, up = s ? 1 + Math.abs(Math.sin(time * 16)) * 0.18 : 1;
  ctx.save(); ctx.translate(cx + j, cy + T * 0.26);
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(0, 0, T * 0.47, T * 0.15, 0, 0, 7); ctx.fill();
  ctx.scale(1, up);
  ctx.fillStyle = '#5f3a1c'; ctx.beginPath(); ctx.moveTo(-T * 0.45, 0); ctx.bezierCurveTo(-T * 0.34, -T * 0.5, T * 0.3, -T * 0.62, T * 0.45, 0); ctx.quadraticCurveTo(0, T * 0.16, -T * 0.45, 0); ctx.fill();
  ctx.fillStyle = '#8a5a30'; ctx.beginPath(); ctx.moveTo(-T * 0.39, -T * 0.04); ctx.bezierCurveTo(-T * 0.28, -T * 0.46, T * 0.18, -T * 0.55, T * 0.3, -T * 0.12); ctx.quadraticCurveTo(-T * 0.05, T * 0.03, -T * 0.39, -T * 0.04); ctx.fill();
  ctx.fillStyle = '#b98352';
  for (const [a, b, r] of [[-0.18, -0.2, 0.05], [0.02, -0.33, 0.06], [0.14, -0.17, 0.04], [-0.05, -0.1, 0.035]]) { ctx.beginPath(); ctx.arc(a * T, b * T, r * T, 0, 7); ctx.fill(); }
  ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = T * 0.055; ctx.lineCap = 'round'; // la cruz que marca el tesoro
  ctx.beginPath(); ctx.moveTo(-T * 0.09, -T * 0.29); ctx.lineTo(T * 0.09, -T * 0.13); ctx.moveTo(T * 0.09, -T * 0.29); ctx.lineTo(-T * 0.09, -T * 0.13); ctx.stroke();
  ctx.restore();
  if (ready && !s) {
    ctx.fillStyle = '#fff3a8';
    for (let k = 0; k < 3; k++) { const q = (time * 0.7 + k / 3 + cx) % 1, z = Math.sin(q * Math.PI) * T; star(cx + (k - 1) * T * 0.3, cy - T * (0.1 + q * 0.5), z * 0.09, z * 0.035); }
  }
}
function drawHole(cx, cy) {
  cy += T * 0.2;
  ctx.fillStyle = '#8a5a30'; ctx.beginPath(); ctx.ellipse(cx, cy, T * 0.45, T * 0.22, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#2e1a0c'; ctx.beginPath(); ctx.ellipse(cx, cy + T * 0.02, T * 0.32, T * 0.13, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#6f4522'; for (const [a, b] of [[-0.45, 0.08], [0.42, 0.12], [0.3, -0.18]]) { ctx.beginPath(); ctx.arc(cx + a * T, cy + b * T, T * 0.07, 0, 7); ctx.fill(); }
}
// pergamino en el suelo
function drawSpell(cx, cy) {
  const b = Math.sin(time * 2.5) * T * 0.07;
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(cx, cy + T * 0.32, T * 0.25, T * 0.07, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(cx, cy - T * 0.1 + b); ctx.rotate(Math.sin(time * 1.7) * 0.1); scrollArt(T * 0.3); ctx.restore();
}
function scrollArt(z) { // z = medio alto; centrado en el origen
  ctx.fillStyle = '#fff0c9'; ctx.fillRect(-z * 0.85, -z, z * 1.7, z * 2);
  ctx.fillStyle = '#c9975a'; for (const y of [-1.15, 0.85]) { roundRect(-z * 1.05, y * z, z * 2.1, z * 0.32, z * 0.15); ctx.fill(); }
  ctx.fillStyle = '#8a5a30'; ctx.beginPath(); ctx.arc(0, z * 0.45, z * 0.5, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#8f5bd0'; star(0, -z * 0.38, z * 0.36, z * 0.15);
}
function drawLoot(k, cx, cy, r) {
  ctx.save(); ctx.translate(cx, cy);
  if (k === 'lapiz') {
    ctx.rotate(-Math.PI * 0.75 + Math.PI); drawPencil(0, 0, r); ctx.rotate(Math.PI / 4);
    RAINBOW.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(-r * 0.24 + i * r * 0.08, -r * 0.8, r * 0.081, r * 1.3); });
  } else if (k === 'diente') {
    ctx.rotate(0.2); ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-r * 0.55, -r * 0.55); ctx.quadraticCurveTo(0, -r * 1.05, r * 0.55, -r * 0.55); ctx.quadraticCurveTo(r * 0.45, r * 0.35, -r * 0.1, r); ctx.quadraticCurveTo(-r * 0.6, r * 0.2, -r * 0.55, -r * 0.55); ctx.closePath();
    ctx.fillStyle = '#fff8e2'; ctx.fill(); ctx.strokeStyle = '#b59a68'; ctx.lineWidth = r * 0.09; ctx.stroke();
    ctx.fillStyle = 'rgba(200,170,110,.45)'; ctx.beginPath(); ctx.moveTo(r * 0.45, -r * 0.5); ctx.quadraticCurveTo(r * 0.35, r * 0.3, -r * 0.05, r * 0.85); ctx.quadraticCurveTo(r * 0.2, r * 0.1, r * 0.2, -r * 0.6); ctx.fill();
  } else if (k === 'calcetin') {
    const sock = () => { ctx.beginPath(); ctx.moveTo(-r * 0.35, -r * 0.8); ctx.lineTo(r * 0.2, -r * 0.8); ctx.lineTo(r * 0.2, r * 0.05); ctx.quadraticCurveTo(r * 0.85, r * 0.2, r * 0.75, r * 0.55); ctx.quadraticCurveTo(r * 0.6, r * 0.8, 0, r * 0.7); ctx.quadraticCurveTo(-r * 0.4, r * 0.65, -r * 0.35, r * 0.1); ctx.closePath(); };
    sock(); ctx.fillStyle = '#e8e2c8'; ctx.fill();
    ctx.save(); sock(); ctx.clip(); ctx.fillStyle = '#d9485f'; for (const y of [-0.6, -0.3, 0]) ctx.fillRect(-r, y * r, r * 1.25, r * 0.13); ctx.fillStyle = '#8fae45'; ctx.beginPath(); ctx.arc(r * 0.75, r * 0.55, r * 0.33, 0, 7); ctx.arc(-r * 0.3, r * 0.55, r * 0.28, 0, 7); ctx.fill(); ctx.restore();
    sock(); ctx.strokeStyle = '#6b6244'; ctx.lineWidth = r * 0.07; ctx.stroke();
    ctx.strokeStyle = '#8cc63f'; ctx.lineWidth = r * 0.09; ctx.lineCap = 'round';
    for (const x of [0.4, 0.68]) { ctx.beginPath(); ctx.moveTo(x * r, -r * 0.1); ctx.bezierCurveTo((x + 0.2) * r, -r * 0.3, (x - 0.2) * r, -r * 0.5, x * r, -r * 0.75); ctx.stroke(); }
  } else if (k === 'alfajor') {
    drawAlfajor(0, 0, 0, r * 0.9);
    ctx.fillStyle = 'rgba(110,120,115,.5)'; ctx.beginPath(); ctx.ellipse(0, r * 0.02, r * 0.9, r * 0.6, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#4a4038'; ctx.lineWidth = r * 0.06; ctx.beginPath(); ctx.moveTo(-r * 0.4, -r * 0.45); ctx.lineTo(-r * 0.15, -r * 0.15); ctx.lineTo(-r * 0.3, r * 0.1); ctx.lineTo(-r * 0.05, r * 0.4); ctx.stroke();
    ctx.fillStyle = '#7fae4a'; for (const [a, b, q] of [[0.45, -0.3, 0.16], [0.62, -0.12, 0.11], [-0.65, 0.2, 0.13]]) { ctx.beginPath(); ctx.arc(a * r, b * r, q * r, 0, 7); ctx.fill(); }
  } else drawHeart(0, 0, r * 0.7, false);
  ctx.restore();
}
function drawGate(px, py, open, x, y) {
  if (level.tiles[y][x] === 'D') { if (open) drawFaintedFlower(px, py); return; }
  if (open) {
    ctx.fillStyle = 'rgba(90,60,40,.35)'; ctx.fillRect(px + T * 0.1, py + T * 0.1, T * 0.8, T * 0.8);
    ctx.fillStyle = '#5a3d2a';
    for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(px + T * (0.25 + hash(x, y + k) * 0.5), py + T * (0.2 + k * 0.3), T * 0.05, 0, 7); ctx.fill(); }
    return;
  }
  ctx.fillStyle = '#2c1b33'; ctx.fillRect(px, py, T + 1, T + 1);
  ctx.strokeStyle = '#6d3f7a'; ctx.lineWidth = T * 0.09; ctx.lineCap = 'round';
  for (let k = 0; k < 4; k++) {
    ctx.beginPath();
    const o = Math.sin(time * 1.5 + k + x) * T * 0.04;
    ctx.moveTo(px + T * 0.05, py + T * (0.15 + k * 0.23) + o);
    ctx.bezierCurveTo(px + T * 0.35, py + T * (k * 0.23 - 0.05), px + T * 0.65, py + T * (0.35 + k * 0.23), px + T * 0.95, py + T * (0.12 + k * 0.23) - o);
    ctx.stroke();
  }
  ctx.fillStyle = '#c38bd1';
  for (let k = 0; k < 6; k++) {
    const tx = px + T * hash(x + k, y * 3), ty = py + T * hash(x * 2, y + k);
    ctx.beginPath(); ctx.moveTo(tx, ty - T * 0.09); ctx.lineTo(tx + T * 0.04, ty); ctx.lineTo(tx - T * 0.04, ty); ctx.fill();
  }
}
function drawBlock(px, py) {
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(px + T / 2, py + T * 0.9, T * 0.45, T * 0.14, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#7c7f86'; roundRect(px + T * 0.06, py + T * 0.05, T * 0.88, T * 0.86, T * 0.16); ctx.fill();
  ctx.fillStyle = '#9599a1'; roundRect(px + T * 0.1, py + T * 0.06, T * 0.8, T * 0.6, T * 0.14); ctx.fill();
  ctx.fillStyle = '#5fa35a'; roundRect(px + T * 0.1, py + T * 0.05, T * 0.5, T * 0.14, T * 0.07); ctx.fill();
  ctx.strokeStyle = '#6a6e75'; ctx.lineWidth = T * 0.05;
  ctx.beginPath(); ctx.moveTo(px + T * 0.5, py + T * 0.22); ctx.quadraticCurveTo(px + T * 0.72, py + T * 0.4, px + T * 0.5, py + T * 0.58); ctx.quadraticCurveTo(px + T * 0.28, py + T * 0.4, px + T * 0.5, py + T * 0.22); ctx.stroke();
}
function roundRect(x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function drawHeart(cx, cy, s, halo) {
  if (halo) { const r = s * 2; ctx.drawImage(glow('255,143,171'), cx - r, cy - r, r * 2, r * 2); }
  ctx.fillStyle = '#ff4d6d';
  ctx.beginPath(); ctx.moveTo(cx, cy + s * 0.9);
  ctx.bezierCurveTo(cx - s * 1.3, cy, cx - s * 0.8, cy - s * 0.9, cx, cy - s * 0.35);
  ctx.bezierCurveTo(cx + s * 0.8, cy - s * 0.9, cx + s * 1.3, cy, cx, cy + s * 0.9);
  ctx.fill();
}
function drawMush(cx, cy, flying) {
  if (!flying) { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(cx, cy + T * 0.22, T * 0.24, T * 0.08, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#f3e6cf'; roundRect(cx - T * 0.09, cy - T * 0.02, T * 0.18, T * 0.24, T * 0.06); ctx.fill();
  ctx.fillStyle = '#e2483d'; ctx.beginPath(); ctx.ellipse(cx, cy - T * 0.02, T * 0.26, T * 0.2, 0, Math.PI, 0); ctx.fill();
  ctx.fillRect(cx - T * 0.26, cy - T * 0.04, T * 0.52, T * 0.04);
  ctx.fillStyle = '#fff';
  [[-0.12, -0.1, 0.05], [0.06, -0.15, 0.06], [0.15, -0.06, 0.04], [-0.02, -0.05, 0.035]].forEach(([a, b, r]) => { ctx.beginPath(); ctx.arc(cx + a * T, cy + b * T, r * T, 0, 7); ctx.fill(); });
}
// mancha de pintura bajo un bicho pegado
function glueBlob(cx, cy, e) {
  if (!e.gl) return;
  ctx.fillStyle = RAINBOW[e.gl - 1];
  for (const [a, b, q] of [[0, 0.24, 0.36], [-0.34, 0.2, 0.15], [0.35, 0.28, 0.17], [-0.12, 0.38, 0.16]]) { ctx.beginPath(); ctx.ellipse(cx + a * T, cy + b * T, q * T, q * T * 0.55, 0, 0, 7); ctx.fill(); }
}
// gotas que quedan sobre el bicho
function glueDrops(cx, cy, e) {
  if (!e.gl) return;
  ctx.fillStyle = RAINBOW[e.gl - 1];
  for (const [a, b, q] of [[-0.12, -0.17, 0.09], [0.1, -0.2, 0.07], [0.19, 0.08, 0.07], [-0.2, 0.06, 0.055]]) { ctx.beginPath(); ctx.arc(cx + a * T, cy + b * T, q * T, 0, 7); ctx.fill(); }
}
// trazo de color de Angela: un garabato que vuela
function drawStroke(x, y, q) {
  ctx.save(); ctx.translate(x * T, y * T); ctx.rotate(Math.atan2(q.dy, q.dx));
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const [w, c] of [[0.2, 'rgba(255,255,255,.85)'], [0.13, RAINBOW[q.c]]]) {
    ctx.strokeStyle = c; ctx.lineWidth = T * w; ctx.beginPath();
    for (let k = 0; k <= 8; k++) ctx.lineTo(-k * T * 0.1, Math.sin(k * 1.3 + time * 25) * T * 0.09 * Math.min(1, k / 3));
    ctx.stroke();
  }
  ctx.restore();
}
// cascarudo: duerme sobre un botón y gira como trompo si se le acercan
function drawShell(cx, cy, e) {
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(cx, cy + T * 0.3, T * 0.44, T * 0.13, 0, 0, 7); ctx.fill();
  glueBlob(cx, cy, e);
  const awake = e.w || e.gl;
  if (!e.w) { // cabeza y patitas
    ctx.fillStyle = '#5b4a2f';
    for (const s of [-1, 1]) for (const a of [0.12, 0.3]) { ctx.beginPath(); ctx.ellipse(cx + s * T * a, cy + T * 0.27, T * 0.07, T * 0.09, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#8a6b3d'; ctx.beginPath(); ctx.arc(cx, cy + T * 0.14, T * 0.2, 0, 7); ctx.fill();
  }
  const wob = e.w ? Math.sin(time * 40) * T * 0.03 : 0, br = awake ? 1 : 1 + Math.sin(time * 2) * 0.03;
  ctx.save(); ctx.translate(cx + wob, cy - T * 0.08); ctx.scale(br, br);
  const dome = () => { ctx.beginPath(); ctx.ellipse(0, 0, T * 0.43, T * 0.36, 0, 0, 7); };
  ctx.fillStyle = '#1d6b66'; dome(); ctx.fill();
  ctx.save(); dome(); ctx.clip();
  ctx.fillStyle = '#35a39a'; ctx.beginPath(); ctx.ellipse(-T * 0.03, -T * 0.06, T * 0.38, T * 0.29, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#8fe0d2';
  for (let k = 0; k < 6; k++) { // al girar, las manchas pasan de lado a lado
    const a = k / 6 * Math.PI * 2 + (e.w ? time * 16 : 0.5), z = Math.sin(a);
    if (z < -0.15) continue;
    ctx.beginPath(); ctx.ellipse(Math.cos(a) * T * 0.33, -T * 0.05 + (k % 2) * T * 0.13, T * (0.03 + 0.05 * z), T * 0.075, 0, 0, 7); ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = '#0f4541'; ctx.lineWidth = T * 0.045; dome(); ctx.stroke();
  ctx.restore();
  if (e.w) { // líneas de giro
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = T * 0.05; ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) { const a = time * 14 + k * 2.09; ctx.beginPath(); ctx.ellipse(cx, cy, T * 0.56, T * 0.3, 0, a, a + 0.9); ctx.stroke(); }
  } else if (e.gl) { glueDrops(cx, cy - T * 0.06, e); eyes(cx, cy + T * 0.13, T * 0.08, true); }
  else {
    ctx.strokeStyle = '#2b1d14'; ctx.lineWidth = T * 0.03; ctx.lineCap = 'round';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(cx + s * T * 0.08, cy + T * 0.16, T * 0.04, 0.2, Math.PI - 0.2); ctx.stroke(); }
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    for (let k = 0; k < 2; k++) { const q = (time * 0.5 + k / 2) % 1; ctx.globalAlpha = Math.sin(q * Math.PI); ctx.font = 'bold ' + Math.round(T * (0.2 + q * 0.16)) + 'px sans-serif'; ctx.fillText('z', cx + T * (0.3 + q * 0.25), cy - T * (0.35 + q * 0.5)); }
    ctx.globalAlpha = 1;
  }
}
// sin caparazón: un bichito colorado de vergüenza, en calzoncillos
function drawShellless() {
  ctx.fillStyle = '#c98f6a'; ctx.beginPath(); ctx.ellipse(0, 0, T * 0.22, T * 0.28, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, T * 0.22, T * 0.28, 0, 0, 7); ctx.clip();
  ctx.fillStyle = '#fff'; ctx.fillRect(-T * 0.3, T * 0.06, T * 0.6, T * 0.14);
  ctx.fillStyle = '#ff5d7a'; for (const [a, b] of [[-0.14, 0.1], [0, 0.15], [0.14, 0.1]]) { ctx.beginPath(); ctx.arc(a * T, b * T, T * 0.03, 0, 7); ctx.fill(); }
  ctx.restore();
  eyes(0, -T * 0.1, T * 0.08, false);
  ctx.fillStyle = 'rgba(255,90,90,.6)'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * T * 0.15, 0, T * 0.05, 0, 7); ctx.fill(); }
}
function drawSpike(cx, cy, e) {
  if (e.gl) glueBlob(cx, cy, e);
  const bounce = e.gl ? 0 : Math.abs(Math.sin(time * 8 + e.i)) * T * 0.08;
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(cx, cy + T * 0.28, T * 0.28, T * 0.08, 0, 0, 7); ctx.fill();
  cy -= bounce;
  const col = e.h ? '#ffffff' : '#7b3fa0';
  ctx.fillStyle = e.h ? '#fff' : '#5a2a7a';
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + (e.gl ? 0.2 + Math.sin(time * 30) * 0.05 : time);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * T * 0.4, cy + Math.sin(a) * T * 0.4);
    ctx.lineTo(cx + Math.cos(a + 0.3) * T * 0.22, cy + Math.sin(a + 0.3) * T * 0.22);
    ctx.lineTo(cx + Math.cos(a - 0.3) * T * 0.22, cy + Math.sin(a - 0.3) * T * 0.22);
    ctx.fill();
  }
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(cx, cy, T * 0.27, 0, 7); ctx.fill();
  eyes(cx, cy - T * 0.03, T * 0.09, true);
  if (e.gl) glueDrops(cx, cy, e); else if (e.s) stunStars(cx, cy - T * 0.42);
}
function eyes(cx, cy, s, angry) {
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(cx - s, cy, s * 0.75, 0, 7); ctx.arc(cx + s, cy, s * 0.75, 0, 7); ctx.fill();
  ctx.fillStyle = '#1b1022';
  ctx.beginPath(); ctx.arc(cx - s, cy + s * 0.15, s * 0.38, 0, 7); ctx.arc(cx + s, cy + s * 0.15, s * 0.38, 0, 7); ctx.fill();
  if (angry) {
    ctx.strokeStyle = '#1b1022'; ctx.lineWidth = s * 0.35;
    ctx.beginPath(); ctx.moveTo(cx - s * 1.7, cy - s * 1.0); ctx.lineTo(cx - s * 0.4, cy - s * 0.55); ctx.moveTo(cx + s * 1.7, cy - s * 1.0); ctx.lineTo(cx + s * 0.4, cy - s * 0.55); ctx.stroke();
  }
}
function drawBoss(cx, cy, e) {
  const wob = e.w ? Math.sin(time * 40) * T * 0.05 : 0;
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(cx, cy + T * 0.5, T * 0.55, T * 0.15, 0, 0, 7); ctx.fill();
  cx += wob;
  ctx.fillStyle = e.h ? '#fff' : '#3d1650';
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2 + time * 0.6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * T * 0.78, cy + Math.sin(a) * T * 0.78);
    ctx.lineTo(cx + Math.cos(a + 0.22) * T * 0.45, cy + Math.sin(a + 0.22) * T * 0.45);
    ctx.lineTo(cx + Math.cos(a - 0.22) * T * 0.45, cy + Math.sin(a - 0.22) * T * 0.45);
    ctx.fill();
  }
  ctx.fillStyle = e.h ? '#fff' : (e.w ? '#b03a6a' : '#6a2a8a'); ctx.beginPath(); ctx.arc(cx, cy, T * 0.5, 0, 7); ctx.fill();
  // corona de espinas
  ctx.fillStyle = '#e8b93a';
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(cx + i * T * 0.12 - T * 0.06, cy - T * 0.42); ctx.lineTo(cx + i * T * 0.12, cy - T * (0.66 + (i === 0 ? 0.08 : 0))); ctx.lineTo(cx + i * T * 0.12 + T * 0.06, cy - T * 0.42); ctx.fill(); }
  eyes(cx, cy - T * 0.05, T * 0.15, true);
  ctx.fillStyle = '#1b1022'; ctx.beginPath(); ctx.arc(cx, cy + T * 0.22, T * 0.12, Math.PI, 0); ctx.fill();
  // vida
  for (let i = 0; i < 5; i++) { ctx.fillStyle = i < e.hp ? '#ff5d7a' : 'rgba(0,0,0,.4)'; ctx.fillRect(cx - T * 0.5 + i * T * 0.205, cy - T * 0.95, T * 0.18, T * 0.08); }
}
function drawBridge(px, py, x, y) {
  ctx.fillStyle = '#2f7fb8'; ctx.fillRect(px, py, T + 1, T + 1);
  // tablas dibujadas con lápiz de colores
  const cols = ['#e9b872', '#d9a45c', '#f0c27f'];
  for (let k = 0; k < 4; k++) {
    ctx.fillStyle = cols[(x + y + k) % 3];
    ctx.fillRect(px + T * 0.06, py + T * (0.04 + k * 0.24), T * 0.88, T * 0.2);
  }
  ctx.strokeStyle = '#7a4a1e'; ctx.lineWidth = T * 0.03;
  ctx.setLineDash([T * 0.08, T * 0.05]);
  ctx.strokeRect(px + T * 0.06, py + T * 0.04, T * 0.88, T * 0.92);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(px + T * 0.1, py + T * 0.06, T * 0.3, T * 0.05);
}
// La jaula de las ardillas: piso de paja, techo de madera y una puerta de barrotes que cae cuando entra una.
function cageBox() {
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  level.tiles.forEach((row, y) => row.forEach((t, x) => { if (t === 'u') { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1); } }));
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
function drawCageFloor(px, py, x, y) {
  ctx.fillStyle = '#b98f45'; ctx.fillRect(px, py, T + 1, T + 1);
  ctx.strokeStyle = 'rgba(240,205,120,.7)'; ctx.lineWidth = T * 0.03;
  for (let k = 0; k < 9; k++) {
    const a = hash(x + k, y + 3) * 3, sx = px + T * (0.1 + 0.8 * hash(x * 3 + k, y)), sy = py + T * (0.1 + 0.8 * hash(x, y * 5 + k));
    ctx.beginPath(); ctx.moveTo(sx - Math.cos(a) * T * 0.1, sy - Math.sin(a) * T * 0.1); ctx.lineTo(sx + Math.cos(a) * T * 0.1, sy + Math.sin(a) * T * 0.1); ctx.stroke();
  }
}
function cageBar(x, y0, y1, w) { // barrote redondo, con luz a la izquierda
  ctx.fillStyle = '#5a3414'; ctx.fillRect(x - w / 2, y0, w, y1 - y0);
  ctx.fillStyle = '#b87a3c'; ctx.fillRect(x - w / 2 + w * 0.12, y0, w * 0.55, y1 - y0);
  ctx.fillStyle = '#e0a662'; ctx.fillRect(x - w / 2 + w * 0.2, y0, w * 0.18, y1 - y0);
}
function drawCageBack(b) {
  const x = b.x * T, y = b.y * T, w = b.w * T, h = b.h * T;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(45,22,8,.8)'); g.addColorStop(0.45, 'rgba(45,22,8,.3)'); g.addColorStop(1, 'rgba(45,22,8,0)');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  for (let k = 1; k < 8; k++) cageBar(x + w * k / 8, y, y + h * 0.36, T * 0.07);
}
// parte de adelante: tapa a la ardilla cuando la puerta está abajo
function drawCageFront(b, drop, busy, more) {
  const x = b.x * T, y = b.y * T, w = b.w * T, h = b.h * T, bot = y + h, top = y + T * 0.28;
  // puerta: abierta solo asoma bajo el techo; cerrada llega al suelo
  ctx.save(); ctx.beginPath(); ctx.rect(x, top, w, h); ctx.clip();
  const len = bot - top, lift = (1 - drop) * (len - T * 0.24), dy = -lift;
  for (let k = 1; k < 5; k++) {
    const bx = x + w * k / 5;
    cageBar(bx, top + dy, bot - T * 0.08 + dy, T * 0.1);
    ctx.fillStyle = '#5a3414'; ctx.beginPath(); ctx.moveTo(bx - T * 0.05, bot - T * 0.09 + dy); ctx.lineTo(bx + T * 0.05, bot - T * 0.09 + dy); ctx.lineTo(bx, bot + dy); ctx.fill();
  }
  for (const q of [0.24, 0.8]) { ctx.fillStyle = '#5a3414'; ctx.fillRect(x, top + len * q + dy, w, T * 0.12); ctx.fillStyle = '#c98a48'; ctx.fillRect(x, top + len * q + dy + T * 0.02, w, T * 0.06); }
  ctx.restore();
  // postes
  for (const px of [x + T * 0.04, x + w - T * 0.04]) {
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(px, bot + T * 0.02, T * 0.16, T * 0.06, 0, 0, 7); ctx.fill();
    cageBar(px, y, bot + T * 0.03, T * 0.18);
  }
  // techo de tablas
  const ry = y - T * 0.42, rb = y + T * 0.32, over = T * 0.16;
  ctx.fillStyle = 'rgba(30,14,4,.45)'; ctx.fillRect(x, rb, w, T * 0.1);
  const roof = ['#a5652c', '#8f5423'];
  for (let k = 0; k < 3; k++) {
    const a = k / 3, c = (k + 1) / 3, in0 = T * 0.3 * (1 - a) - over, in1 = T * 0.3 * (1 - c) - over, yy0 = ry + (rb - ry) * a, yy1 = ry + (rb - ry) * c;
    ctx.fillStyle = roof[k % 2]; ctx.beginPath(); ctx.moveTo(x + in0, yy0); ctx.lineTo(x + w - in0, yy0); ctx.lineTo(x + w - in1, yy1); ctx.lineTo(x + in1, yy1); ctx.fill();
    ctx.fillStyle = 'rgba(255,215,150,.35)'; ctx.fillRect(x + in0, yy0, w - in0 * 2, T * 0.035);
  }
  // cartel con el alfajor
  const cx = x + w / 2, cy = y - T * 0.12, sw = T * 0.44, sh = T * 0.32;
  ctx.fillStyle = '#5a3414'; roundRect(cx - sw - T * 0.05, cy - sh - T * 0.05, sw * 2 + T * 0.1, sh * 2 + T * 0.1, T * 0.1); ctx.fill();
  ctx.fillStyle = '#fff0cf'; roundRect(cx - sw, cy - sh, sw * 2, sh * 2, T * 0.07); ctx.fill();
  drawAlfajor(cx, cy, 0, T * (busy && more ? 0.27 + 0.035 * Math.sin(time * 5) : 0.27)); // late si queda otra ardilla cerca
  if (!busy) { // aquí va el alfajor
    const ay = y + h * 0.5 + Math.sin(time * 4) * T * 0.07;
    ctx.fillStyle = 'rgba(255,240,170,.9)'; ctx.beginPath(); ctx.moveTo(cx - T * 0.09, ay - T * 0.2); ctx.lineTo(cx + T * 0.09, ay - T * 0.2); ctx.lineTo(cx + T * 0.09, ay); ctx.lineTo(cx + T * 0.2, ay); ctx.lineTo(cx, ay + T * 0.22); ctx.lineTo(cx - T * 0.2, ay); ctx.lineTo(cx - T * 0.09, ay); ctx.fill();
  }
}
function drawPortal(px, py, active) {
  // huellas gigantes de tiranosaurio que llevan a la cueva
  const cx = px + T / 2, cy = py + T / 2;
  ctx.fillStyle = '#2a1d14'; ctx.beginPath(); ctx.ellipse(cx, cy - T * 0.15, T * 0.55, T * 0.45, 0, Math.PI, 0); ctx.fill(); // boca de la cueva
  ctx.fillRect(cx - T * 0.55, cy - T * 0.16, T * 1.1, T * 0.2);
  ctx.fillStyle = '#6b5a4a';
  for (let k = 0; k < 7; k++) { const a = Math.PI + k / 6 * Math.PI; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * T * 0.6, cy - T * 0.15 + Math.sin(a) * T * 0.5, T * 0.11, 0, 7); ctx.fill(); }
  for (let k = 0; k < 3; k++) foot(cx - T * 0.2 + (k % 2) * T * 0.4, cy + T * 0.9 + k * T * 0.8, active);
  if (active) {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, T * 0.9);
    g.addColorStop(0, 'rgba(255,240,170,.75)'); g.addColorStop(1, 'rgba(255,200,60,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, T * 0.9, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff3c4'; ctx.font = 'bold ' + Math.round(T * 0.4) + 'px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('⬇', cx, cy - T * 0.8 + Math.sin(time * 5) * T * 0.08);
  }
}
function foot(x, y, glow) {
  ctx.fillStyle = glow ? 'rgba(120,80,40,.75)' : 'rgba(70,50,30,.5)';
  ctx.beginPath(); ctx.ellipse(x, y, T * 0.16, T * 0.12, 0, 0, 7); ctx.fill();
  for (const a of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.ellipse(x + Math.sin(a) * T * 0.2, y - Math.cos(a) * T * 0.2, T * 0.05, T * 0.11, a, 0, 7); ctx.fill(); }
}
function drawSticker(cx, cy) {
  const b = Math.sin(time * 3 + cx) * T * 0.07;
  const g = ctx.createRadialGradient(cx, cy + b, 0, cx, cy + b, T * 0.55);
  g.addColorStop(0, 'rgba(255,250,200,.9)'); g.addColorStop(1, 'rgba(255,200,50,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy + b, T * 0.55, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(cx, cy + b); ctx.rotate(Math.sin(time * 2) * 0.15);
  ctx.fillStyle = '#fff'; roundRect(-T * 0.2, -T * 0.2, T * 0.4, T * 0.4, T * 0.06); ctx.fill();
  ctx.fillStyle = '#ffc93c'; star(0, 0, T * 0.15, T * 0.065);
  ctx.fillStyle = '#e3e3e3'; ctx.beginPath(); ctx.moveTo(T * 0.2, T * 0.08); ctx.lineTo(T * 0.08, T * 0.2); ctx.lineTo(T * 0.2, T * 0.2); ctx.fill();
  ctx.restore();
}
function drawAlfajor(cx, cy, bites, r) {
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.9, r, r * 0.3, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#c88a4a'; ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.15, r, r * 0.55, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#7a3e14'; ctx.fillRect(cx - r * 0.95, cy - r * 0.05, r * 1.9, r * 0.2); // manjar
  ctx.fillStyle = '#e0a868'; ctx.beginPath(); ctx.ellipse(cx, cy - r * 0.1, r, r * 0.55, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.arc(cx + Math.cos(k * 1.1) * r * 0.55, cy - r * 0.1 + Math.sin(k * 1.1) * r * 0.25, r * 0.08, 0, 7); ctx.fill(); }
  if (bites) { ctx.fillStyle = '#3f8a4a'; ctx.beginPath(); ctx.arc(cx + r * 0.9, cy - r * 0.2, r * 0.35, 0, 7); ctx.fill(); }
}
function drawDiaper(cx, cy, rot) {
  ctx.save(); ctx.translate(cx, cy - T * 0.3); ctx.rotate(rot === undefined ? time * 12 : rot);
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(-T * 0.18, -T * 0.1); ctx.lineTo(T * 0.18, -T * 0.1); ctx.lineTo(T * 0.08, T * 0.14); ctx.lineTo(-T * 0.08, T * 0.14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#9bd45a'; ctx.beginPath(); ctx.arc(0, T * 0.02, T * 0.06, 0, 7); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(155,212,90,.8)'; ctx.lineWidth = T * 0.03;
  for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(cx - T * 0.15 + k * T * 0.15, cy - T * 0.45); ctx.quadraticCurveTo(cx - T * 0.1 + k * T * 0.15, cy - T * 0.6, cx - T * 0.15 + k * T * 0.15, cy - T * 0.75 + Math.sin(time * 8 + k) * 3); ctx.stroke(); }
}
function drawSquirrel(cx, cy, e) {
  const hop = e.c ? Math.abs(Math.sin(time * 6)) * T * 0.05 : (e.s || e.ea) ? 0 : Math.abs(Math.sin(time * 10 + e.i)) * T * 0.1;
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(cx, cy + T * 0.25, T * 0.22, T * 0.07, 0, 0, 7); ctx.fill();
  glueBlob(cx, cy, e);
  cy -= hop;
  // cola grande
  ctx.fillStyle = '#b5652b'; ctx.beginPath(); ctx.ellipse(cx + T * 0.2, cy - T * 0.15, T * 0.14, T * 0.26, 0.4, 0, 7); ctx.fill();
  ctx.fillStyle = '#d98a4a'; ctx.beginPath(); ctx.ellipse(cx + T * 0.22, cy - T * 0.2, T * 0.07, T * 0.17, 0.4, 0, 7); ctx.fill();
  ctx.fillStyle = e.h ? '#fff' : '#c8743a'; ctx.beginPath(); ctx.ellipse(cx, cy, T * 0.17, T * 0.2, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#f3d2a8'; ctx.beginPath(); ctx.ellipse(cx, cy + T * 0.04, T * 0.09, T * 0.12, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#c8743a'; ctx.beginPath(); ctx.arc(cx, cy - T * 0.2, T * 0.13, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx - T * 0.12, cy - T * 0.26); ctx.lineTo(cx - T * 0.08, cy - T * 0.4); ctx.lineTo(cx - T * 0.03, cy - T * 0.28); ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx + T * 0.12, cy - T * 0.26); ctx.lineTo(cx + T * 0.08, cy - T * 0.4); ctx.lineTo(cx + T * 0.03, cy - T * 0.28); ctx.fill();
  // antifaz de ladrona
  ctx.fillStyle = '#2b1d14'; roundRect(cx - T * 0.12, cy - T * 0.25, T * 0.24, T * 0.07, T * 0.03); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx - T * 0.05, cy - T * 0.215, T * 0.02, 0, 7); ctx.arc(cx + T * 0.05, cy - T * 0.215, T * 0.02, 0, 7); ctx.fill();
  if (e.ea) drawAlfajor(cx, cy + T * 0.08, 1, T * 0.09);
  if (e.gl) glueDrops(cx, cy, e); else if (e.s) stunStars(cx, cy - T * 0.4);
  if (e.c) { // pillada: ojos enormes, boca abierta y gota de sudor
    const look = Math.sin(time * 2.5) * T * 0.02;
    for (const s of [-1, 1]) {
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx + s * T * 0.065, cy - T * 0.215, T * 0.06, 0, 7); ctx.fill();
      ctx.fillStyle = '#1b1022'; ctx.beginPath(); ctx.arc(cx + s * T * 0.065 + look, cy - T * 0.21, T * 0.025, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#5a2410'; ctx.beginPath(); ctx.ellipse(cx, cy - T * 0.115, T * 0.03, T * 0.035, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#9fe0ff'; ctx.beginPath(); ctx.arc(cx - T * 0.17, cy - T * 0.3 + (time * 0.6 % 1) * T * 0.12, T * 0.03, 0, 7); ctx.fill();
  }
}
function stunStars(cx, cy) {
  ctx.fillStyle = '#ffe066';
  for (let k = 0; k < 3; k++) { const a = time * 5 + k * 2.1; star(cx + Math.cos(a) * T * 0.18, cy + Math.sin(a) * T * 0.06, T * 0.06, T * 0.025); }
}
const flies = [];
for (let i = 0; i < 40; i++) flies.push({ x: 1 + Math.random() * 13, y: 1 + Math.random() * 9, p: Math.random() * 10 });
const roomMid = () => view.x + Sim.ROOM.w * T / 2;
const stickerX = (n, s) => roomMid() + (n - (S.tot - 1) / 2) * s * 2.2, stickerY = s => Math.max(s * 0.95, view.y + T * 0.55);
const hudSize = () => Math.max(12, Math.min(20, T * 0.42));
function drawHUD(P, dt) {
  const s = hudSize();
  const top = 10 + (window.visualViewport ? 0 : 0);
  P.forEach((p, i) => {
    const right = i === 1;
    ctx.font = 'bold ' + Math.round(s * 0.95) + 'px sans-serif';
    ctx.textAlign = right ? 'right' : 'left';
    const x = right ? VW - 16 : 16;
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillText(p.n, x + 1, top + s + 1);
    ctx.fillStyle = PCOL[i].name; ctx.fillText(p.n, x, top + s);
    for (let h = 0; h < 3; h++) {
      const hx = right ? VW - 16 - s * 0.8 - h * s * 1.8 : 16 + s * 0.8 + h * s * 1.8;
      if (h < p.hp) drawHeart(hx, top + s * 2.1, s * 0.7, false);
      else { ctx.globalAlpha = 0.3; drawHeart(hx, top + s * 2.1, s * 0.7, false); ctx.globalAlpha = 1; }
    }
    // los pergaminos que lleva cada una
    p.pg.forEach((k, n) => { const d = 16 + s * (0.9 + n * 2.2); ctx.save(); ctx.translate(right ? VW - d : d, top + s * 4.3); scrollArt(s * 0.95); ctx.restore(); });
  });
  // stickers del nivel, sobre los árboles de arriba; en el memorice va ahí el reloj
  const shown = fxShown(), clock = drawMemoClock(s);
  for (let k = 0; k < S.tot && !clock; k++) {
    const x = stickerX(k, s), y = stickerY(s);
    ctx.save(); ctx.translate(x, y);
    if (k < shown) {
      ctx.fillStyle = '#fff'; roundRect(-s * 0.7, -s * 0.7, s * 1.4, s * 1.4, s * 0.25); ctx.fill();
      ctx.fillStyle = '#ffc93c'; star(0, 0, s * 0.55, s * 0.24);
    } else { ctx.strokeStyle = 'rgba(255,240,180,.55)'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]); roundRect(-s * 0.6, -s * 0.6, s * 1.2, s * 1.2, s * 0.2); ctx.stroke(); ctx.setLineDash([]); }
    ctx.restore();
  }
  fxHud(dt, s);
  // avisos
  if (toasts.length) {
    const t = toasts[0];
    t.t -= dt;
    if (t.t <= 0) toasts.shift();
    else {
      if (!t.t0) t.t0 = t.t;
      const a = Math.min(1, t.t * 2, (t.t0 - t.t) * 4 + 0.2);
      ctx.globalAlpha = Math.max(0, Math.min(1, a));
      ctx.font = 'bold ' + Math.round(s * 1.05) + 'px sans-serif'; ctx.textAlign = 'center';
      const msg = t.loro ? '🦜 ' + t.m : t.m;
      // sobre los árboles de abajo, para no tapar nada
      const mid = roomMid(), max = Math.max(Sim.ROOM.w * T, 2 * Math.min(mid, VW - 212 - mid) - 8), w = Math.min(max, ctx.measureText(msg).width + 30), y = Math.min(VH - s * 0.7, view.y + (Sim.ROOM.h - 0.45) * T);
      ctx.fillStyle = t.loro ? 'rgba(255,250,240,.95)' : 'rgba(20,35,25,.8)'; roundRect(mid - w / 2, y - s * 1.1, w, s * 1.7, s * 0.6); ctx.fill();
      ctx.fillStyle = t.loro ? '#3a2566' : '#fff3c4'; ctx.fillText(msg, mid, y + s * 0.15, max - 24);
      ctx.globalAlpha = 1;
    }
  }
}
function drawJoystick() {
  if (!joy || joy.id === 'm') return;
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(joy.ox, joy.oy, 60, 0, 7); ctx.stroke();
  const dx = joy.x - joy.ox, dy = joy.y - joy.oy, d = Math.hypot(dx, dy), m = Math.min(d, 60);
  ctx.fillStyle = 'rgba(255,230,150,.5)';
  ctx.beginPath(); ctx.arc(joy.ox + (d ? dx / d * m : 0), joy.oy + (d ? dy / d * m : 0), 28, 0, 7); ctx.fill();
}

// ---------- bucle principal ----------
function idle(i) { const p = sim.players[i]; return { x: 0, y: 0, a: p.lastA, b: p.lastB, f: p.lastF, s: p.lastS }; }
let last = performance.now(), acc = 0, lastGuestSend = 0;
// Los controles se mandan apenas cambian; si no cambian, solo de vez en cuando.
let lastIn = '', lastBtns = '', lastA = 0;
function sendInput(now) {
  if (!conn || !conn.open) return;
  const d = { t: 'in', x: Math.round(input.x * 50) / 50, y: Math.round(input.y * 50) / 50, a: input.a, b: input.b, f: input.f, s: input.s };
  const btns = d.a + ',' + d.b + ',' + d.f + ',' + d.s, all = d.x + ',' + d.y + ',' + btns, wait = now - lastGuestSend;
  if (btns === lastBtns && wait < (all === lastIn ? (porInternet() ? 150 : 60) : porInternet() ? 60 : 15)) return;
  const boton = btns !== lastBtns;
  lastGuestSend = now; lastBtns = btns; lastIn = all;
  d.n = Fluido.enviado();
  const fue = rapidoOk && rapido && rapido(d);
  if (boton || !fue) conn.send(d); // un botón no se puede perder
}
function frame(now) {
  let dt = Math.min(0.1, (now - last) / 1000); last = now;
  time += dt;
  readInput();
  if (drawOpen()) { input.x = 0; input.y = 0; }
  if (running && !paused && (mode === 'host' || mode === 'solo') && sim) {
    if (fx.freeze > 0) fx.freeze -= dt; else acc += dt; // pausa brevísima en cada golpe
    while (acc >= 1 / 60) {
      acc -= 1 / 60;
      const inputs = mode === 'solo'
        ? (sim.active === 0 ? [input, idle(1)] : [idle(0), input])
        : (me === 0 ? [input, guestInput] : [guestInput, input]);
      Sim.update(sim, inputs, 1 / 60);
      flushSimEvents();
      if (sim.resetT > 1.5) {
        Sim.respawn(sim);
        const msg = { k: 'toast', m: '¡A intentarlo otra vez! No perdieron nada' };
        handleEvent(msg); if (mode === 'host') netEvents.push(msg);
      }
    }
    S = Sim.snapshot(sim);
    if (mode === 'host' && conn && conn.open && now - lastSend > (porInternet() ? (netEvents.length ? 30 : 85) : 28)) {
      lastSend = now;
      if (guestInput.n) S.ak = [guestInput.n, Math.round(now - guestAt) / 1000]; // para que el otro teléfono sepa a qué momento corresponde
      // lo que pasó (eventos) no se puede perder: va siempre por la conexión normal, y cada segundo también va una foto
      const seguro = netEvents.length || now - lastFull > 1000 || !rapidoOk || !rapido || !rapido({ t: 's', s: S });
      if (seguro) { lastFull = now; conn.send({ t: 's', s: S, ev: netEvents }); }
      netEvents = [];
    }
  } else acc = 0;
  if (mode === 'solo' && sim) me = sim.active;
  if (running && mode === 'guest') {
    if (input.a !== lastA) { lastA = input.a; Fluido.atacar(); }
    sendInput(now);
  }
  music(dt);
  frameCuento(dt);
  if (running) { if (!paused) Calidad.cuadro(dt); render(dt); updateButtons(); }
  else if (portadaOn()) framePortada(dt);
  else { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.fillStyle = '#0d1a13'; ctx.fillRect(0, 0, VW, VH); }
  requestAnimationFrame(frame);
}
resize();
window.addEventListener('DOMContentLoaded', () => requestAnimationFrame(frame)); // portada.js se carga después

// para poder instalarla y jugar sin conexión en modo un teléfono
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
