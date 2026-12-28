(function () {
'use strict';
// Porota's Adventure: simulación (sin DOM). La ejecuta solo el teléfono anfitrión
// (o el único teléfono en modo "un solo teléfono").
// Jugadora 0 = Angela (lápiz mágico), jugadora 1 = Gabriela (alfajores). La Fran va en la espalda de una.

const PLATES = 'abcg';
const GATES = 'ABCDFG';
const CHARS = ['Angela', 'Gabriela'];

// Cada pantalla cabe entera en el teléfono. La número i parte en la columna i * step.
// Una puerta es todo lo que no es árbol en la primera o la última columna: lleva a la pantalla de al lado.
const ROOM = { w: 15, h: 11, step: 16 };
const roomOf = x => Math.floor(x / ROOM.step);
const isDoor = tx => { const c = tx % ROOM.step; return c === 0 || c === ROOM.w - 1; };
const CROSS = 0.3; // segundos entre tocar la puerta y aparecer al otro lado

const LEVELS = [
  {
    name: 'El bosque mordisqueado',
    // Seis pantallas de 15 x 11, una al lado de la otra, con una columna de separación.
    map: [
      '###############################################################################################',
      '#......N......###.,...~~~#uu#####..,..........###....#......S.###..,......,...########...######',
      '#a..,.R.......###.....~~~#uu#####.R........R..###.g..#.g......###............,######.......####',
      '#..........,.####..R..~~~#..#####...~~~~~..e..###....####..e..###.............#####....X....###',
      '##........e...###.....~~~.....###...~~~~~.....###..,.#..#.....###.............#####.........###',
      '#..1..........A#......~~~.....B#....~~S~~.....C#.....G..D...q..#..............F#............###',
      '#.......,.....A#....e.~~~..q..B#....~~.~~..,..C#.....G..D......#..............F#............###',
      '#..2..........###.....~~~.R...###...~~~~~.....###....#..#.....###.............#####.........###',
      '#.,....e......###.R...~~~...q.###........e....###.R..####..e..###.............######.......####',
      '#..R..##...R.a###...,.~~~..,R.###.R..#....Rc..###....#..hR...,###,....,.....,.#################',
      '###############################################################################################',
    ],
    groups: { A: 'all', B: 'cage', C: 'any', D: 'stink', F: 'memo', G: 'any' },
    gateMsgs: {
      A: '¡Muy bien! ¡Se abrió el camino!',
      D: '¡La flor se desmayó de la pura hediondez!',
      F: '¡Todas las parejas! Se abrió la entrada de la cueva',
    },
    // Pistas del loro: parten como adivinanza y se vuelven más claras si pasa el tiempo.
    clues: [
      ['Dos piedras con estrella… ¿y cuántas aventureras?', 'Una piedra sola no hace nada. Mi tía ya lo intentó.', 'Pisen las dos piedras con estrella al mismo tiempo'],
      ['¡El río se quedó sin puente! ¿Quién sabe dibujar por aquí?', 'Dicen que el lápiz mágico funciona mirando al agua…', 'Angela: mira al río, toca ✏️ y dibuja un puente'],
      ['¡Ardillas ladronas! ¿Alguien trae algo dulce?', 'Una jaula vacía, una ardilla golosa… mmm…', 'Gabriela: ponte frente a la jaula y lanza un alfajor 🍪'],
      ['Un cascarudo se quedó dormido encima del botón. ¡Qué fresco!', 'Si gira, todo le rebota. ¿Qué se podrá usar para que no gire?', 'Angela lo pinta con 🎨 para que quede pegado y Gabriela le da un cucharazo 🥄'],
      ['Un botón, una puerta y dos aventureras. ¡Hagan la cuenta!', 'El botón se suelta apenas se bajan. ¿Y si una se queda?', 'Una pisa el botón y la otra sale por la puerta. ¡Salen las dos!'],
      ['¡Una flor tapa el paso! Dicen que tiene la nariz muy delicada…', '¿Quién de la familia huele más fuerte?', 'Una pisa el botón. La otra pasa con la Fran y le lanza un pañal 👶 a la flor'],
      ['¡Pasó una! ¿Y la otra? Aquí falta gente…', 'Me contaron que hay otro botón por este lado', 'Pisa el otro botón para que pase, o sal por la puerta: ¡salen las dos!'],
      ['¡Aún falta un sticker! Algo brilla por ahí…', null, null], // se completa según cuál falte
      ['¡Sigan las huellas! Hay un claro con hojas que esconden figuras…', 'Cada una da vuelta una hoja. Si son iguales, se quedan', 'Angela da vuelta hojas de lejos 🎨 y Gabriela, de cerca 🥄. ¡Antes de que llegue el viento!'],
      ['¡Las huellas entran a la cueva! ¡Ahí está el culpable!', 'Bueno, el sospechoso. Mi abogado me corrigió.', 'Vayan juntas a la cueva'],
    ],
    // Pergaminos en el suelo. Con el de la tierra se remueven los montículos.
    scrolls: [{ x: 20, y: 2, k: 'tierra' }],
    // Montículos: solo aquí se puede remover la tierra. El primero se ve antes de tener el pergamino.
    mounds: [
      { x: 7, y: 7, k: 'diente' },
      { x: 18, y: 7, k: 'lapiz' },
      { x: 25, y: 8, k: 'corazones' },
      { x: 44, y: 8, k: 'calcetin' },
      { x: 51, y: 8, k: 'alfajor' },
    ],
    // Cascarudos: duermen sobre un botón y lo tapan. Giran si alguien se acerca y todo les rebota;
    // hay que pegarlos con pintura (Angela) y romperles el caparazón de un cucharazo (Gabriela).
    shells: [{ x: 43, y: 9 }],
    // Historia: por donde pasó Rescoldito hay huellas [x, y, ángulo] y mordiscos (van sobre árboles, no estorban).
    // Los rincones sin color están siempre en otro lado, sin huellas ni mordiscos.
    tracks: [[5.2, 3.6, 80], [6.6, 4.2, 95], [8, 3.7, 85], [9.6, 4.2, 100], [11.2, 4.4, 100], [12.7, 5.2, 110], [25.7, 9.2, 45], [26.7, 8.3, 60], [28, 7.5, 60], [29.2, 6.5, 50], [33.8, 7.2, 150], [34.9, 8.4, 105], [36.4, 8.4, 90], [38.7, 8.6, 100], [40.4, 9, 85], [42, 8.2, 45], [43.6, 7, 50], [45, 6.2, 70], [49.6, 6.7, 80], [51.2, 6.1, 85], [54.4, 7.2, 10], [57.8, 6.7, 100], [59.2, 6.1, 80], [60.8, 6.5, 95], [81.8, 6.4, 85], [83.6, 5.9, 70], [85.4, 5.2, 50]],
    bites: [{ k: 'letrero', x: 13, y: 3 }, { k: 'arbol', x: 30, y: 8, flip: 1 }, { k: 'arbol', x: 37, y: 9 }, { k: 'arbol', x: 56, y: 3 }],
    // r = tamaño inicial; crecen hasta max cuando alguien se acerca
    grays: [
      { x: 2, y: 8.4, r: 1.7, max: 2.3 },
      { x: 19.2, y: 8.6, r: 0, max: 2.6 },
      { x: 43.4, y: 2.4, r: 0.6, max: 2.8 },
      { x: 60.6, y: 2, r: 0, max: 2 },
    ],
    // Pistas: se encuentran al acercarse a menos de r
    pistas: [
      { k: 'letrero', x: 13.1, y: 4.1, r: 1.6 },
      { k: 'gris1', x: 2.2, y: 8.6, r: 1.6 },
      { k: 'arbol', x: 29.4, y: 8.6, r: 1.6 },
      { k: 'gris2', x: 43.4, y: 2.4, r: 2.2 },
    ],
    // Memorice: el claro de hojas que cierra la cueva. x, y = centro de la primera hoja; dx, dy = separación.
    memo: { x: 66.65, y: 3.1, dx: 1.4, dy: 1.55, cols: 8, rows: 4, x0: 64 },
    winMsg: '¡Siguieron las huellas hasta la cueva!',
  },
];

// Qué sticker del álbum entrega cada tesoro (los corazones no son sticker) y el de encontrarlos todos.
const LOOT_STICKER = { lapiz: 12, diente: 13, calcetin: 14, alfajor: 15 };
const ALL_LOOT = 16;
const DETECTIVE = 17; // sticker por encontrar todas las pistas
const MEMORICE = 18; // sticker por resolver el memorice
const DIG_RANGE = 1.15; // qué tan cerca del montículo hay que estar
const DIG_TIME = 0.8;

// ---------- ataques ----------
// Angela, de lejos: pega poco, pero deja pegado. Gabriela, de cerca: pega fuerte y manda a volar.
// Un espinito aguanta 3: un trazo + un cucharazo, dos cucharazos o tres trazos. El hongo y el pañal lo vencen de una.
const SPIKE_HP = 3;
const STROKE = { dmg: 1, speed: 10, range: 6, cd: 0.45, glue: 2.6 };
const SPOON = { dmg: 2, reach: 1.1, cd: 0.5, push: 10 };
const SHELL_GLUE = 4, SHELL_GLUE_SOLO = 8; // con un solo teléfono hay que alcanzar a cambiar de personaje
const SHELL_WAKE = 2.6;
const PAINTS = 6; // colores de los trazos (RAINBOW en fx.js)

const PR = 0.3; // radio de colisión de las jugadoras

function parseLevel(idx) {
  const L = LEVELS[idx];
  const H = L.map.length, W = L.map[0].length;
  const tiles = [];
  const ent = { spawns: [], items: [], blocks: [], enemies: [], seeds: [], hearts: [], plates: {}, gates: {}, portal: null, nests: [] };
  for (let y = 0; y < H; y++) {
    const row = L.map[y];
    if (row.length !== W) throw new Error('fila ' + y + ' con largo ' + row.length);
    const out = [];
    for (let x = 0; x < W; x++) {
      const c = row[x];
      let t = c;
      const cx = x + 0.5, cy = y + 0.5;
      if (c === '1' || c === '2') { ent.spawns[+c - 1] = { x: cx, y: cy }; t = '.'; }
      else if (c === 'R') { ent.items.push({ x: cx, y: cy }); t = '.'; }
      else if (c === 'K') { ent.blocks.push({ x, y }); t = '.'; }
      else if (c === 'e') { ent.enemies.push({ k: 'spike', x: cx, y: cy }); t = '.'; }
      else if (c === 'q') { ent.enemies.push({ k: 'squirrel', x: cx, y: cy }); t = '.'; }
      else if (c === 'E') { ent.enemies.push({ k: 'boss', x: cx, y: cy }); t = '.'; }
      else if (c === 'S') { ent.seeds.push({ x: cx, y: cy }); t = '.'; }
      else if (c === 'h') { ent.hearts.push({ x: cx, y: cy }); t = '.'; }
      else if (c === 'N') { ent.nests.push({ x, y }); }
      else if (c === 'X') { ent.portal = { x, y }; }
      else if (PLATES.includes(c)) { (ent.plates[c] = ent.plates[c] || []).push({ x, y }); }
      else if (GATES.includes(c)) { (ent.gates[c] = ent.gates[c] || []).push({ x, y }); }
      out.push(t);
    }
    tiles.push(out);
  }
  for (const q of L.shells || []) ent.enemies.push({ k: 'shell', x: q.x + 0.5, y: q.y + 0.5 });
  return { L, W, H, tiles, ent };
}

function newGame(levelIdx, solo) {
  const P = parseLevel(levelIdx);
  const st = {
    lv: levelIdx, W: P.W, H: P.H, tiles: P.tiles, L: P.L,
    plates: P.ent.plates, gates: P.ent.gates, portal: P.ent.portal,
    solo: !!solo, active: 0, time: 0,
    players: [0, 1].map(i => ({
      x: P.ent.spawns[i].x, y: P.ent.spawns[i].y, fx: 1, fy: 0, hp: 3, down: false, inv: 0,
      carry: -1, revive: 0, kx: 0, ky: 0, push: null, name: CHARS[i], lastA: 0, lastB: 0, lastF: 0, lastS: 0, scrolls: [], moving: false,
      cdA: 0, cdB: 0, cdF: 0, drawing: null, cast: 0,
    })),
    fran: 1, // quién lleva a la Fran
    items: P.ent.items.map((it, i) => ({ id: i, ox: it.x, oy: it.y, x: it.x, y: it.y, s: 'ground', vx: 0, vy: 0, dist: 0, resp: 0, by: -1 })),
    blocks: P.ent.blocks.map(b => ({ x: b.x, y: b.y, ax: 0, ay: 0 })),
    enemies: P.ent.enemies.map((e, i) => ({
      id: i, k: e.k, x: e.x, y: e.y, dx: 0, dy: 0, t: 0, hp: e.k === 'boss' ? 5 : SPIKE_HP, alive: true, hurt: 0, kx: 0, ky: 0,
      r: e.k === 'boss' ? 0.55 : e.k === 'squirrel' ? 0.28 : e.k === 'shell' ? 0.45 : 0.32, mode: 'walk', mt: 2, stun: 0, glue: 0, gc: 0, caught: false, eat: 0,
    })),
    baits: [],   // alfajores en el suelo o volando
    diapers: [], // pañales volando
    strokes: [], // trazos de color volando
    nextId: 1,
    seeds: P.ent.seeds.map(s => ({ x: s.x, y: s.y, taken: false, where: roomOf(s.x) === 2 ? 'isla' : 'final' })),
    nests: P.ent.nests.map(n => ({ x: n.x, y: n.y, full: true })),
    hearts: P.ent.hearts.map(h => ({ x: h.x, y: h.y })),
    scrolls: P.L.scrolls.map(q => ({ x: q.x + 0.5, y: q.y + 0.5, k: q.k })), hinted: {},
    mounds: P.L.mounds.map(m => ({ x: m.x + 0.5, y: m.y + 0.5, k: m.k, s: 0, t: 0 })), // s: 0 cerrado, 1 removiéndose, 2 abierto
    grays: P.L.grays.map(q => ({ x: q.x, y: q.y, r: q.r, max: q.max, on: false })),
    pistas: P.L.pistas.map(q => ({ k: q.k, x: q.x, y: q.y, r: q.r, found: false })),
    total: P.ent.seeds.length + P.ent.nests.length + P.ent.enemies.filter(e => e.k === 'boss').length,
    collected: 0,
    open: {}, latched: {}, cageShut: false,
    stage: -1, stageT: 0, clue: 0,
    room: 0, far: 0, entry: null, cross: null, // pantalla actual, la más lejana, dónde aparecieron y si van cruzando una puerta
    stats: { naps: 0, mush: 0, diaper: 0 },
    resetT: 0, won: false,
    memo: P.L.memo ? newMemo(P.L.memo, !!solo) : null,
    events: [],
  };
  return st;
}

function ev(st, e) { st.events.push(e); }

function blockAt(st, tx, ty) {
  for (let i = 0; i < st.blocks.length; i++) if (st.blocks[i].x === tx && st.blocks[i].y === ty) return i;
  return -1;
}

function tileSolid(st, tx, ty, who) {
  if (tx < 0 || ty < 0 || tx >= st.W || ty >= st.H) return true;
  const c = st.tiles[ty][tx];
  if (c === '#' || c === 'N') return true;
  if ((who === 'e' || who === 'bait') && isDoor(tx)) return true; // los bichos no cambian de pantalla
  // la jaula solo se pisa persiguiendo un alfajor que cayó adentro
  // con ardillas adentro solo pasan los alfajores (caben entre los barrotes) y, si la puerta se levanta, otra ardilla
  if (c === 'u' && (who === 'e' || (who === 'bait' && st.cageShut) || (who !== 'bait' && who !== 'snack' && st.enemies.some(e => e.caught)))) return true;
  if (c === '~' && st.puentes && st.puentes.includes(tx + ty * st.W)) return false;
  if (c === '~') return who !== 'fly' && who !== 'snack';
  if (GATES.includes(c) && !st.open[c]) return true;
  if (blockAt(st, tx, ty) >= 0) return true;
  if ((who === 'p' || who === 'e') && st.enemies.some(e => e.k === 'shell' && e.alive && Math.floor(e.x) === tx && Math.floor(e.y) === ty)) return true;
  return false;
}

function boxHits(st, x, y, r, who) {
  const x0 = Math.floor(x - r), x1 = Math.floor(x + r - 1e-6);
  const y0 = Math.floor(y - r), y1 = Math.floor(y + r - 1e-6);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (tileSolid(st, tx, ty, who)) return true;
  return false;
}

function moveBox(st, o, dx, dy, r, who) {
  let bx = false, by = false;
  if (dx) { const nx = o.x + dx; if (!boxHits(st, nx, o.y, r, who)) o.x = nx; else bx = true; }
  if (dy) { const ny = o.y + dy; if (!boxHits(st, o.x, ny, r, who)) o.y = ny; else by = true; }
  return { bx, by };
}

function overlapsTile(x, y, r, tx, ty) {
  return x + r > tx && x - r < tx + 1 && y + r > ty && y - r < ty + 1;
}

function platePressed(st, p) {
  for (const pl of st.players) if (Math.floor(pl.x) === p.x && Math.floor(pl.y) === p.y) return true;
  return blockAt(st, p.x, p.y) >= 0;
}

function gateOccupied(st, g) {
  for (const t of st.gates[g]) {
    for (const pl of st.players) if (overlapsTile(pl.x, pl.y, PR, t.x, t.y)) return true;
    for (const e of st.enemies) if (e.alive && overlapsTile(e.x, e.y, e.r, t.x, t.y)) return true;
    if (blockAt(st, t.x, t.y) >= 0) return true;
  }
  return false;
}

function updateGates(st) {
  for (const g in st.gates) {
    const mode = st.L.groups[g] || 'all';
    const plates = st.plates[g.toLowerCase()] || [];
    const was = !!st.open[g];
    let now;
    if (st.latched[g]) now = true;
    else if (mode === 'all') now = plates.length > 0 && plates.every(p => platePressed(st, p));
    else if (mode === 'any') now = plates.some(p => platePressed(st, p)) || (was && gateOccupied(st, g));
    else if (mode === 'kills') now = st.enemies.every(e => e.k !== 'spike' || !e.alive);
    else if (mode === 'memo') now = st.memo.done;
    else if (mode === 'cage') now = st.enemies.some(e => e.caught);
    if (now && mode !== 'any') st.latched[g] = true;
    st.open[g] = now;
    if (now && !was) {
      ev(st, { k: 'gate' });
      if (st.L.gateMsgs[g] && !st['msg' + g]) { st['msg' + g] = 1; ev(st, { k: 'toast', m: st.L.gateMsgs[g] }); }
    }
    if (!now && was) ev(st, { k: 'gateclose' });
  }
}

function dropCarry(st, p) {
  if (p.carry >= 0) {
    const it = st.items[p.carry];
    it.s = 'ground'; it.x = p.x; it.y = p.y + 0.1; it.by = -1;
    p.carry = -1;
  }
}

function hurtPlayer(st, p, fromX, fromY) {
  if (p.down || p.inv > 0 || p.drawing) return;
  p.hp -= 1; p.inv = 1.5;
  let dx = p.x - fromX, dy = p.y - fromY; const d = Math.hypot(dx, dy) || 1;
  p.kx = dx / d * 7; p.ky = dy / d * 7;
  ev(st, { k: 'hurt', x: p.x, y: p.y });
  dropCarry(st, p);
  if (p.hp <= 0) { p.hp = 0; p.down = true; p.revive = 0; st.stats.naps++; ev(st, { k: 'down', x: p.x, y: p.y }); }
}

// los botones llegan como contadores: cada toque suma 1
function pressed(p, inp, key, lastKey) {
  const v = inp[key] || 0;
  if (v !== p[lastKey]) { const was = p[lastKey]; p[lastKey] = v; return v > was; }
  return false;
}

// Caminar. También la usa el teléfono que se une, para mover a su jugadora sin esperar respuesta (fluido.js).
function walk(st, p, i, inp, dt) {
  let ix = inp.x || 0, iy = inp.y || 0;
  const m = Math.hypot(ix, iy);
  if (m > 1) { ix /= m; iy /= m; }
  p.moving = m > 0.2;
  if (!p.moving) return null;
  const a = Math.round(Math.atan2(iy, ix) / (Math.PI / 4)) * (Math.PI / 4);
  p.fx = Math.round(Math.cos(a) * 100) / 100; p.fy = Math.round(Math.sin(a) * 100) / 100;
  let speed = p.carry >= 0 ? 3.2 : 3.8;
  if (st.fran === i) speed *= 0.92;
  const sp = speed * dt, res = moveBox(st, p, ix * sp, iy * sp, PR, 'p');
  return { ix, iy, bx: res.bx, by: res.by };
}

function updatePlayer(st, i, inp, dt) {
  const p = st.players[i];
  if (p.inv > 0) p.inv -= dt;
  if (p.cdA > 0) p.cdA -= dt;
  if (p.cdB > 0) p.cdB -= dt;
  if (p.cdF > 0) p.cdF -= dt;
  if (p.cast > 0) p.cast -= dt;
  if (p.kx || p.ky) {
    moveBox(st, p, p.kx * dt, p.ky * dt, PR, 'p');
    p.kx *= Math.pow(0.001, dt); p.ky *= Math.pow(0.001, dt);
    if (Math.abs(p.kx) < 0.1) p.kx = 0; if (Math.abs(p.ky) < 0.1) p.ky = 0;
  }
  const pa = pressed(p, inp, 'a', 'lastA'), pb = pressed(p, inp, 'b', 'lastB'), pf = pressed(p, inp, 'f', 'lastF'), ps = pressed(p, inp, 's', 'lastS');
  if (p.down || p.drawing) { p.moving = false; return; }
  const res = walk(st, p, i, inp, dt);
  if (res) {
    const { ix, iy } = res;
    let pushed = false;
    if ((res.bx && Math.abs(ix) > 0.6) || (res.by && Math.abs(iy) > 0.6)) {
      const horiz = res.bx && Math.abs(ix) > 0.6;
      const sx = horiz ? Math.sign(ix) : 0, sy = horiz ? 0 : Math.sign(iy);
      const tx = Math.floor(p.x + sx * (PR + 0.05)), ty = Math.floor(p.y + sy * (PR + 0.05));
      const bi = blockAt(st, tx, ty);
      const aligned = horiz ? Math.abs(p.y - (ty + 0.5)) < 0.4 : Math.abs(p.x - (tx + 0.5)) < 0.4;
      if (bi >= 0 && aligned && p.carry < 0) {
        pushed = true;
        if (!p.push || p.push.b !== bi || p.push.sx !== sx || p.push.sy !== sy) p.push = { b: bi, sx, sy, t: 0 };
        p.push.t += dt;
        if (p.push.t > 0.3) { tryPushBlock(st, bi, sx, sy); p.push.t = -0.1; }
      }
    }
    if (!pushed) p.push = null;
  } else p.push = null;

  if (pa) action(st, i);
  if (pb) ability(st, i);
  if (pf) franAction(st, i);
  if (ps) passScroll(st, i);
}

function tryPushBlock(st, bi, sx, sy) {
  const b = st.blocks[bi];
  const nx = b.x + sx, ny = b.y + sy;
  if (tileSolid(st, nx, ny, 'block')) return false;
  for (const p of st.players) if (overlapsTile(p.x, p.y, PR, nx, ny)) return false;
  for (const e of st.enemies) if (e.alive && overlapsTile(e.x, e.y, e.r, nx, ny)) return false;
  b.x = nx; b.y = ny; b.ax = -sx; b.ay = -sy;
  ev(st, { k: 'push' });
  return true;
}

// Botón principal: si lleva un hongo, lo lanza; si hay uno a mano y ningún bicho encima, lo levanta; si no, ataca
function action(st, i) {
  const p = st.players[i];
  if (p.carry >= 0) {
    const it = st.items[p.carry];
    p.carry = -1;
    it.s = 'fly'; it.x = p.x; it.y = p.y - 0.2; it.dist = 0; it.by = i;
    const d = Math.hypot(p.fx, p.fy) || 1;
    it.vx = p.fx / d * 10; it.vy = p.fy / d * 10;
    p.cdA = 0.3;
    ev(st, { k: 'throw' });
    return;
  }
  const it = liftable(st, i);
  if (it) {
    it.s = 'carried'; it.by = i; p.carry = it.id;
    ev(st, { k: 'lift' });
    return;
  }
  if (p.cdA > 0 || p.cast > 0) return;
  const leaf = memoAim(st, i);
  if (i === 0) throwStroke(st, p, leaf);
  else { swingSpoon(st, p); if (leaf >= 0) flipLeaf(st, 1, leaf); }
}

const target = e => e.alive && !e.caught;
function liftable(st, i) {
  const p = st.players[i], danger = i === 0 ? 3 : 1.9;
  let best = null, bd = 1.0;
  for (const it of st.items) {
    if (it.s !== 'ground') continue;
    const d = Math.hypot(it.x - p.x, it.y - p.y);
    if (d < bd) { bd = d; best = it; }
  }
  // con un bicho cerca, el botón ataca aunque haya un hongo a los pies
  if (best && st.enemies.some(e => target(e) && e.k !== 'squirrel' && Math.hypot(e.x - p.x, e.y - p.y) < danger)) return null;
  return best;
}

// ¿hay camino libre para algo que vuela?
function clearLine(st, x0, y0, x1, y1) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.2);
  for (let k = 1; k < n; k++) if (tileSolid(st, Math.floor(x0 + (x1 - x0) * k / n), Math.floor(y0 + (y1 - y0) * k / n), 'fly')) return false;
  return true;
}

// Hacia dónde sale el trazo de Angela. hoja: centro de la hoja del memorice a la que apunta, si hay.
// También la usa el teléfono que se une, para mostrar el trazo sin esperar respuesta (fluido.js).
function aimStroke(st, p, hoja) {
  const d = Math.hypot(p.fx, p.fy) || 1;
  let ux = p.fx / d, uy = p.fy / d, best = 0.85; // puntería asistida: unos 30 grados a cada lado
  const fx = ux, fy = uy;
  for (const e of st.enemies) {
    if (!target(e)) continue;
    const dx = e.x - p.x, dy = e.y - p.y, q = Math.hypot(dx, dy) || 1, c = (dx * fx + dy * fy) / q;
    if (q < STROKE.range && c > best && clearLine(st, p.x, p.y, e.x, e.y)) { best = c; ux = dx / q; uy = dy / q; }
  }
  if (hoja) { const q = Math.hypot(hoja.x - p.x, hoja.y - p.y) || 1; ux = (hoja.x - p.x) / q; uy = (hoja.y - p.y) / q; }
  return [ux, uy];
}
// ¿el trazo choca aquí con un bicho o una pared, o llegó a su límite?
function strokeEnds(st, q) {
  return q.dist > STROKE.range || tileSolid(st, Math.floor(q.x), Math.floor(q.y), 'fly') || st.enemies.some(o => target(o) && Math.hypot(o.x - q.x, o.y - q.y) < o.r + 0.24);
}

function throwStroke(st, p, leaf) {
  const [ux, uy] = aimStroke(st, p, leaf >= 0 ? st.memo.at[leaf] : null);
  st.strokes.push({ leaf, id: st.nextId, x: p.x, y: p.y, ux, uy, dist: 0, c: st.nextId % PAINTS });
  st.nextId++;
  p.cdA = STROKE.cd;
  ev(st, { k: 'stroke', p: 0 });
}

function updateStrokes(st, dt) {
  for (const q of st.strokes) {
    for (let s = 0; s < 3 && !q.done; s++) {
      const v = STROKE.speed * dt / 3;
      q.x += q.ux * v; q.y += q.uy * v; q.dist += v;
      const l = q.leaf >= 0 ? st.memo.at[q.leaf] : null;
      if (l && Math.hypot(l.x - q.x, l.y - q.y) < 0.2) { q.done = true; ev(st, { k: 'splat', x: l.x, y: l.y, c: q.c, e: 1 }); flipLeaf(st, 0, q.leaf); break; }
      const nest = st.nests.find(n => n.full && Math.hypot(n.x + 0.5 - q.x, n.y + 0.5 - q.y) < 0.85);
      if (nest) dropNest(st, nest);
      const e = st.enemies.find(o => target(o) && Math.hypot(o.x - q.x, o.y - q.y) < o.r + 0.24);
      if (e) paintEnemy(st, e, q);
      if (e || nest || q.dist > STROKE.range || tileSolid(st, Math.floor(q.x), Math.floor(q.y), 'fly')) {
        q.done = true;
        ev(st, { k: 'splat', x: q.x, y: q.y, c: q.c, e: e ? 1 : 0 });
      }
    }
  }
  st.strokes = st.strokes.filter(q => !q.done);
}

function paintEnemy(st, e, q) {
  e.gc = q.c;
  if (e.k === 'shell') {
    e.glue = st.solo ? SHELL_GLUE_SOLO : SHELL_GLUE;
    once(st, 'shellGlue', '¡La pintura lo dejó pegado! Ya no puede girar');
    return;
  }
  e.glue = e.stun = Math.max(e.stun, STROKE.glue);
  if (e.k !== 'squirrel') damage(st, e, q.ux, q.uy, STROKE.dmg);
}

function swingSpoon(st, p) {
  const d = Math.hypot(p.fx, p.fy) || 1, ux = p.fx / d, uy = p.fy / d;
  p.cdA = SPOON.cd;
  ev(st, { k: 'swing', p: 1, dx: ux, dy: uy });
  for (const e of st.enemies) {
    if (!target(e)) continue;
    const dx = e.x - p.x, dy = e.y - p.y, q = Math.hypot(dx, dy) || 1;
    if (q > e.r + SPOON.reach || (q > 0.6 && (dx * ux + dy * uy) / q < 0.35) || !clearLine(st, p.x, p.y, e.x, e.y)) continue;
    if (e.k === 'shell' && e.glue <= 0) { p.kx = -dx / q * 8; p.ky = -dy / q * 8; } // el rebote la empuja, sin dañarla
    const combo = e.glue > 0;
    hitEnemy(st, e, dx / q, dy / q, SPOON.dmg, 'spoon');
    if (combo && !e.alive) ev(st, { k: 'combo', x: e.x, y: e.y });
  }
}

function once(st, key, m) { if (!st.hinted[key]) { st.hinted[key] = 1; ev(st, { k: 'toast', m }); } }

// la primera vez que a cada una se le acerca un espinito, le recuerda su ataque
function attackHints(st) {
  st.players.forEach((p, i) => {
    if (p.down || st.hinted['atk' + i] || (st.solo && st.active !== i)) return;
    if (!st.enemies.some(e => e.alive && e.k === 'spike' && roomOf(e.x) === st.room && Math.hypot(e.x - p.x, e.y - p.y) < 5)) return;
    st.hinted['atk' + i] = 1;
    ev(st, { k: 'toast', m: i === 0 ? '🎨 Lanza pintura desde lejos: deja pegados a los bichos' : '🥄 Pega fuerte, pero de cerca. Mejor si están pegados en pintura', to: i });
  });
}

function nearMound(st, p) {
  let best = null, bd = DIG_RANGE;
  for (const m of st.mounds) {
    const d = Math.hypot(m.x - p.x, m.y - p.y);
    if (m.s === 0 && d < bd) { bd = d; best = m; }
  }
  return best;
}

function castDig(st, i, m) {
  const p = st.players[i];
  m.s = 1; m.t = DIG_TIME;
  p.cast = DIG_TIME; p.cdB = DIG_TIME + 0.2;
  ev(st, { k: 'dig', x: m.x, y: m.y, p: i });
}

// ---------- memorice de hojas ----------
// Cada una da vuelta una hoja: Angela de lejos, Gabriela de cerca. Si no calzan se tapan solas.
// Al acabarse el tiempo, el viento revuelve TODAS las hojas, también las parejas encontradas.
// Con un solo teléfono, la misma jugadora puede dar vuelta las dos y hay más tiempo.
const MEMO = { time: 120, solo: 240, warn: 12, wind: 1.6, close: 1.4, far: 5.8, near: 0.85 };

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function newMemo(m, solo) {
  const at = [];
  for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) at.push({ x: m.x + x * m.dx, y: m.y + y * m.dy });
  const total = solo ? MEMO.solo : MEMO.time;
  return { at, k: shuffle(at.map((_, i) => i >> 1)), ok: at.map(() => false), up: [], close: 0, total, left: total, go: false, wind: 0, from: null, done: false };
}

const inMemo = (st, p) => st.memo && p.x > st.L.memo.x0;

// Qué hoja daría vuelta ahora la jugadora i (o -1). Es la misma que se marca en su pantalla.
function memoAim(st, i) {
  const m = st.memo, p = st.players[i];
  if (!m || m.done || m.wind > 0 || m.close > 0 || p.down || !inMemo(st, p)) return -1;
  const d = Math.hypot(p.fx, p.fy) || 1, ux = p.fx / d, uy = p.fy / d;
  let best = -1, bs = 1e9;
  m.at.forEach((l, n) => {
    if (m.ok[n] || m.up.some(u => u.i === n)) return;
    const dx = l.x - p.x, dy = l.y - p.y;
    let s;
    if (i === 1) { // la más cercana a la punta de la cuchara
      s = Math.hypot(dx - ux * 0.5, dy - uy * 0.5);
      if (s > MEMO.near) return;
    } else { // la primera que haya en línea
      const along = dx * ux + dy * uy, side = Math.abs(dx * uy - dy * ux);
      if (along < -0.3 || along > MEMO.far || side > 0.5 + along * 0.06) return;
      s = along + side * 1.2;
    }
    if (s < bs) { bs = s; best = n; }
  });
  return best;
}

function flipLeaf(st, i, n) {
  const m = st.memo;
  if (m.done || m.wind > 0 || m.close > 0 || m.ok[n] || m.up.some(u => u.i === n)) return;
  if (!st.solo && m.up.some(u => u.w === i)) {
    ev(st, { k: 'toast', m: 'Esa hoja le toca a ' + CHARS[1 - i] + '. ¡Una cada una!', to: i, d: 0.4 });
    return;
  }
  m.go = true; // el reloj parte con la primera hoja
  m.up.push({ i: n, w: i });
  ev(st, { k: 'hoja', x: m.at[n].x, y: m.at[n].y });
  if (m.up.length < 2) return;
  const [a, b] = m.up.map(u => u.i);
  if (m.k[a] !== m.k[b]) { m.close = MEMO.close; return; }
  m.ok[a] = m.ok[b] = true; m.up = [];
  m.done = m.ok.every(Boolean);
  ev(st, { k: 'par', a: m.at[a], b: m.at[b] });
}

function gust(st) {
  const m = st.memo, k = m.k.slice(), ids = m.k.map((_, i) => i);
  do shuffle(ids); while (ids.some((q, i) => q === i)); // ninguna queda donde estaba
  m.from = ids; m.k = ids.map(q => k[q]);
  m.ok = m.ok.map(() => false); m.up = []; m.close = 0; m.wind = MEMO.wind; m.left = m.total;
  m.go = st.players.some(p => inMemo(st, p)); // si no hay nadie en el claro, el reloj espera
  ev(st, { k: 'viento' });
  ev(st, { k: 'toast', m: '¡Fuuush! El viento revolvió todas las hojas. ¡De nuevo!' });
}

function updateMemo(st, dt) {
  const m = st.memo;
  if (!m || m.done || st.room !== roomOf(st.L.memo.x0)) return; // si salen del claro, el reloj espera
  if (st.players.some(p => inMemo(st, p))) once(st, 'memo', st.solo ? '¡Un memorice! Da vuelta dos hojas y busca las parejas' : '¡Un memorice! Cada una da vuelta una hoja. ¡Busquen las parejas!');
  if (m.wind > 0) { m.wind = Math.max(0, m.wind - dt); return; }
  if (m.close > 0 && (m.close -= dt) <= 0) { m.close = 0; m.up = []; ev(st, { k: 'tapa' }); }
  if (!m.go) return;
  const was = m.left;
  m.left -= dt;
  if (m.left <= 0) gust(st);
  else if (was > MEMO.warn && m.left <= MEMO.warn) { ev(st, { k: 'brisa' }); ev(st, { k: 'toast', m: '¡Se está levantando viento! ¡Apúrense!' }); }
}

// lo que viaja al otro teléfono: 0 = tapada, 1 a 16 = dada vuelta, 101 en adelante = pareja encontrada
function memoShot(st) {
  const m = st.memo;
  if (!m) return null;
  return {
    c: m.k.map((k, i) => m.ok[i] ? 101 + k : m.up.some(u => u.i === i) ? 1 + k : 0),
    l: Math.round(m.left * 10) / 10, t: m.total, g: m.go ? 1 : 0, w: Math.round(m.wind * 100) / 100, f: m.wind > 0 ? m.from : 0, d: m.done ? 1 : 0,
    a: [memoAim(st, 0), memoAim(st, 1)], u: st.solo ? [0, 0] : [0, 1].map(i => m.up.some(q => q.w === i) ? 1 : 0),
  };
}

// ---------- pergaminos ----------
// Solo hace el hechizo quien lleva el pergamino. p.scrolls va del más antiguo al más nuevo.
const MAX_SCROLLS = 2;
const PASS_RANGE = 1.6;

// Botón 📜: pasa el pergamino más antiguo a la compañera; si ella ya lleva dos, le devuelve el más antiguo suyo
function passScroll(st, i) {
  const p = st.players[i], q = st.players[1 - i];
  if (!p.scrolls.length) return;
  if (q.down || Math.hypot(q.x - p.x, q.y - p.y) > PASS_RANGE) {
    ev(st, { k: 'toast', m: q.down ? 'Primero despierta a ' + q.name : 'Acércate a ' + q.name + ' para pasarle el pergamino', to: i, d: 0.4 });
    return;
  }
  const back = q.scrolls.length >= MAX_SCROLLS ? q.scrolls.shift() : null, l = p.scrolls.shift();
  q.scrolls.push(l);
  if (back) p.scrolls.push(back);
  st.hinted[i + needEarth(st, i)] = 1; // acaba de entregarlo: no hace falta decirle quién lo tiene
  ev(st, { k: 'scroll', l, back, x: q.x, y: q.y, p: 1 - i });
}

function needEarth(st, i) {
  const q = st.players[1 - i];
  return q.scrolls.includes('tierra') ? 'El pergamino de la tierra lo tiene ' + q.name + '. ¡Pídeselo!' : 'Tierra blandita… Falta un pergamino para removerla';
}

function updateMagic(st, dt) {
  st.players.forEach((p, i) => {
    if (p.down) return;
    const s = st.scrolls.find(q => Math.hypot(q.x - p.x, q.y - p.y) < 0.65);
    if (s && p.scrolls.length < MAX_SCROLLS) {
      st.scrolls.splice(st.scrolls.indexOf(s), 1);
      p.scrolls.push(s.k);
      ev(st, { k: 'scroll', l: s.k, x: s.x, y: s.y, p: i, found: 1 });
    }
    if (!p.scrolls.includes('tierra') && nearMound(st, p)) { // cada aviso, una vez a cada una
      const m = needEarth(st, i), key = i + m;
      if (!st.hinted[key]) { st.hinted[key] = 1; ev(st, { k: 'toast', m, to: i }); }
    }
  });
  for (const m of st.mounds) {
    if (m.s !== 1) continue;
    m.t -= dt;
    if (m.t <= 0) openMound(st, m);
  }
}

// Rincones que pierden el color y pistas de la historia. No cambian ningún acertijo.
const GRAY_SPEED = 0.45, GRAY_NEAR = 6;
function updateStory(st, dt) {
  const near = (q, d) => roomOf(q.x) === st.room && st.players.some(p => !p.down && Math.hypot(p.x - q.x, p.y - q.y) < d);
  for (const q of st.grays) {
    if (!q.on && near(q, GRAY_NEAR)) { q.on = true; ev(st, { k: 'fade', x: q.x, y: q.y }); }
    if (q.on && q.r < q.max) q.r = Math.min(q.max, q.r + GRAY_SPEED * dt);
  }
  for (const q of st.pistas) {
    if (q.found || !near(q, q.r)) continue;
    q.found = true;
    ev(st, { k: 'pista', l: q.k, x: q.x, y: q.y, n: st.pistas.filter(o => o.found).length, tot: st.pistas.length });
  }
}

function openMound(st, m) {
  m.s = 2;
  const n = st.mounds.filter(q => q.s === 2).length;
  ev(st, { k: 'treasure', l: m.k, x: m.x, y: m.y, n, tot: st.mounds.length });
  if (m.k === 'corazones') for (const dx of [-0.45, 0.45]) st.hearts.push({ x: m.x + dx, y: m.y + 0.35 });
  if (m.k === 'calcetin') { // el olor marea a los bichos cercanos
    ev(st, { k: 'stink', x: m.x, y: m.y });
    for (const e of st.enemies) if (e.alive && !e.caught && Math.hypot(e.x - m.x, e.y - m.y) < 4) e.stun = 4;
  }
}

function lootStickers(st) {
  const ids = st.mounds.filter(m => m.s === 2 && LOOT_STICKER[m.k]).map(m => LOOT_STICKER[m.k]);
  return st.mounds.every(m => m.s === 2) ? ids.concat(ALL_LOOT) : ids;
}

// Botón de habilidad: junto a un montículo, quien lleva el pergamino lo remueve; si no, Angela dibuja y Gabriela lanza alfajores
function ability(st, i) {
  const p = st.players[i];
  if (p.cdB > 0) return;
  const m = p.scrolls.includes('tierra') && nearMound(st, p);
  if (m) { castDig(st, i, m); return; }
  if (i === 0) drawBridge(st, p);
  else throwBait(st, p);
}

function drawBridge(st, p) {
  let sx = 0, sy = 0;
  if (Math.abs(p.fx) >= Math.abs(p.fy)) sx = Math.sign(p.fx); else sy = Math.sign(p.fy);
  let tx = Math.floor(p.x) + sx, ty = Math.floor(p.y) + sy;
  // si está a una casilla de la orilla, igual sirve
  if (st.tiles[ty] && st.tiles[ty][tx] !== '~') { tx += sx; ty += sy; }
  const cells = [];
  while (cells.length < 5 && st.tiles[ty] && st.tiles[ty][tx] === '~') { cells.push([tx, ty]); tx += sx; ty += sy; }
  const landOk = st.tiles[ty] && st.tiles[ty][tx] !== undefined && st.tiles[ty][tx] !== '~' && st.tiles[ty][tx] !== '#';
  if (!cells.length) { ev(st, { k: 'toast', m: nearMound(st, p) ? needEarth(st, 0) : 'Mira hacia el agua para dibujar un puente ✏️', to: 0, d: 0.4 }); return; }
  if (!landOk) { ev(st, { k: 'toast', m: 'Muy largo… busca un lugar más angosto', to: 0, d: 0.4 }); return; }
  // El puente aparece recién cuando termina de dibujarlo con el dedo (finishDraw).
  p.drawing = { cells, dir: [sx, sy] };
  ev(st, { k: 'drawstart', n: cells.length, to: 0 });
}

function finishDraw(st, strokes) {
  const p = st.players[0];
  if (!p.drawing) return;
  const { cells, dir } = p.drawing;
  p.drawing = null; p.cdB = 0.8;
  if (!strokes) return; // canceló
  for (const [x, y] of cells) st.tiles[y][x] = '=';
  ev(st, { k: 'bridge', cells, dir, strokes });
}

// Se durmieron las dos: vuelven a la puerta por la que entraron a esta pantalla y conservan todo lo logrado.
function respawn(st) {
  const spots = st.entry || parseLevel(st.lv).ent.spawns.map(q => [q.x, q.y]);
  st.players.forEach((p, i) => {
    p.x = spots[i][0]; p.y = spots[i][1];
    p.hp = 3; p.down = false; p.revive = 0; p.inv = 3; p.kx = p.ky = 0; p.push = null;
  });
  st.resetT = 0;
}

function currentStage(st) {
  const xs = st.players.map(p => p.x);
  if (!st.latched.A) return 0;
  if (!st.latched.B) return Math.max(...xs) < 25 ? 1 : 2; // antes o después de cruzar el río
  if (st.enemies.some(e => e.k === 'shell' && e.alive)) return 3;
  if (st.far < 3) return 4;
  if (!st.latched.D) return 5;
  if (st.far < 4 && st.stage <= 6 && Math.min(...xs) < 53) return 6;
  return st.collected < st.total ? 7 : st.memo && !st.memo.done ? 8 : 9;
}

function missingClue(st) {
  if (st.nests.some(n => n.full)) return 'Vi un sticker en un nido al comienzo. ¡Un hongazo o un trazo de Angela, y cae!';
  const s = st.seeds.find(q => !q.taken);
  if (!s) return '';
  if (s.where === 'nido') return 'El sticker que cayó del nido sigue al comienzo';
  return s.where === 'isla' ? 'Hay un sticker en la islita. ¿Y si dibujan otro puente?' : 'Hay un sticker brillando arriba, donde estaba la flor gigante';
}

const MEMO_SOLO = ['Da vuelta dos hojas. Si son iguales, se quedan', 'Recuerda dónde está cada figura. ¡Antes de que llegue el viento!'];
function updateClues(st, dt) {
  const now = currentStage(st);
  if (now > st.stage) { st.stage = now; st.stageT = 0; st.clue = 0; ev(st, { k: 'stage' }); }
  st.stageT += dt;
  const at = [st.stage === 0 ? 0.3 : 2, 40, 80];
  if (st.clue < 3 && st.stageT > at[st.clue]) {
    const m = st.stage === 7 && st.clue > 0 ? missingClue(st) : st.stage === 8 && st.solo && st.clue > 0 ? MEMO_SOLO[st.clue - 1] : st.L.clues[st.stage][st.clue];
    ev(st, { k: 'clue', m });
    st.clue++;
  }
  if (st.clue === 3 && st.stageT > 140) { st.clue = 2; st.stageT = 81; } // repite la última si siguen atascadas
}

function throwBait(st, p) {
  const live = st.baits.filter(b => b.s !== 'gone');
  if (live.length >= 2) live[0].s = 'gone';
  const d = Math.hypot(p.fx, p.fy) || 1;
  st.baits.push({ id: st.nextId++, x: p.x, y: p.y - 0.2, vx: p.fx / d * 7, vy: p.fy / d * 7, dist: 0, s: 'fly', life: 14, bites: 0 });
  p.cdB = 1.2;
  ev(st, { k: 'bait' });
}

// Botón de la Fran: pasarla a la compañera si está cerca; si no, lanzar un pañal
function facingFlower(st, p) {
  if (st.open.D || !st.gates.D) return false;
  const d = Math.hypot(p.fx, p.fy) || 1;
  for (let k = 0.5; k < 3.5; k += 0.25) {
    if (st.gates.D.some(t => Math.floor(p.x + p.fx / d * k) === t.x && Math.floor(p.y + p.fy / d * k) === t.y)) return true;
  }
  return false;
}

function franAction(st, i) {
  if (st.fran !== i) return;
  const p = st.players[i], q = st.players[1 - i];
  if (!q.down && !facingFlower(st, p) && Math.hypot(q.x - p.x, q.y - p.y) < 1.6) {
    st.fran = 1 - i;
    q.cdF = 0.6;
    ev(st, { k: 'pass', x: q.x, y: q.y });
    ev(st, { k: 'toast', m: 'La Fran ahora va con ' + q.name, d: 0.5 });
    return;
  }
  if (p.cdF > 0) return;
  let ax = p.fx, ay = p.fy;
  if (facingFlower(st, p)) { // puntería asistida: si mira a la flor, el pañal va a su nariz
    const fl = st.gates.D;
    ax = fl.reduce((t, q) => t + q.x + 0.5, 0) / fl.length - p.x;
    ay = fl.reduce((t, q) => t + q.y + 0.5, 0) / fl.length - (p.y - 0.3);
  }
  const d = Math.hypot(ax, ay) || 1;
  st.diapers.push({ x: p.x, y: p.y - 0.3, vx: ax / d * 8, vy: ay / d * 8, dist: 0, id: st.nextId++ });
  p.cdF = 2.2;
  ev(st, { k: 'diaper' });
}

function updateItems(st, dt) {
  for (const it of st.items) {
    if (it.s === 'carried') {
      const p = st.players[it.by];
      it.x = p.x; it.y = p.y;
    } else if (it.s === 'fly') {
      let done = false;
      for (let s = 0; s < 3 && !done; s++) {
        it.x += it.vx * dt / 3; it.y += it.vy * dt / 3;
        it.dist += Math.hypot(it.vx, it.vy) * dt / 3;
        const tx = Math.floor(it.x), ty = Math.floor(it.y);
        const nest = st.nests.find(n => n.full && Math.hypot(n.x + 0.5 - it.x, n.y + 0.5 - it.y) < 0.85);
        if (nest) {
          dropNest(st, nest);
          breakItem(st, it); done = true; break;
        }
        if (tileSolid(st, tx, ty, 'fly')) { breakItem(st, it); done = true; break; }
        for (const e of st.enemies) {
          if (!e.alive || e.caught) continue;
          if (Math.hypot(e.x - it.x, e.y - it.y) < e.r + 0.28) {
            if (hitEnemy(st, e, it.vx, it.vy, SPIKE_HP)) st.stats.mush++;
            breakItem(st, it); done = true; break;
          }
        }
        if (!done && it.dist > 7) {
          if (st.tiles[ty][tx] === '~') { ev(st, { k: 'splash', x: it.x, y: it.y }); it.s = 'gone'; it.resp = 4; }
          else { it.s = 'ground'; ev(st, { k: 'land', x: it.x, y: it.y }); }
          done = true;
        }
      }
    } else if (it.s === 'gone') {
      it.resp -= dt;
      if (it.resp <= 0) {
        it.s = 'ground'; it.x = it.ox; it.y = it.oy;
        ev(st, { k: 'sprout', x: it.x, y: it.y });
      }
    }
  }
}

function updateBaits(st, dt) {
  for (const b of st.baits) {
    if (b.s === 'fly') {
      for (let s = 0; s < 3; s++) {
        const nx = b.x + b.vx * dt / 3, ny = b.y + b.vy * dt / 3;
        b.dist += Math.hypot(b.vx, b.vy) * dt / 3;
        if (tileSolid(st, Math.floor(nx), Math.floor(ny), 'snack')) { b.s = 'ground'; break; }
        b.x = nx; b.y = ny;
        if (b.dist > 4.5) { b.s = 'ground'; break; }
      }
      if (b.s === 'ground') {
        if (st.tiles[Math.floor(b.y)][Math.floor(b.x)] === '~') { b.s = 'gone'; ev(st, { k: 'splash', x: b.x, y: b.y }); }
        else ev(st, { k: 'land', x: b.x, y: b.y });
      }
    } else if (b.s === 'ground') {
      b.life -= dt;
      if (b.life <= 0) b.s = 'gone';
    }
  }
  st.baits = st.baits.filter(b => b.s !== 'gone');
}

function updateDiapers(st, dt) {
  for (const d of st.diapers) {
    for (let s = 0; s < 3 && !d.done; s++) {
      d.x += d.vx * dt / 3; d.y += d.vy * dt / 3; d.dist += Math.hypot(d.vx, d.vy) * dt / 3;
      const flower = st.gates.D && !st.latched.D && st.gates.D.find(t => t.x === Math.floor(d.x) && t.y === Math.floor(d.y));
      if (flower) st.latched.D = true;
      if (flower || tileSolid(st, Math.floor(d.x), Math.floor(d.y), 'fly') || d.dist > 6) { d.done = true; ev(st, { k: 'stink', x: d.x, y: d.y }); break; }
      for (const e of st.enemies) {
        if (!e.alive || e.caught) continue;
        if (Math.hypot(e.x - d.x, e.y - d.y) < e.r + 0.3) {
          if (hitEnemy(st, e, d.vx, d.vy, SPIKE_HP)) st.stats.diaper++;
          d.done = true; ev(st, { k: 'stink', x: d.x, y: d.y }); break;
        }
      }
    }
  }
  st.diapers = st.diapers.filter(d => !d.done);
}

function dropNest(st, nest) {
  nest.full = false;
  st.seeds.push({ x: nest.x + 0.5, y: nest.y + 1.6, taken: false, where: 'nido' });
  ev(st, { k: 'nest', x: nest.x + 0.5, y: nest.y + 0.5 });
}

function breakItem(st, it) {
  ev(st, { k: 'poof', x: it.x, y: it.y });
  it.s = 'gone'; it.resp = 4; it.by = -1;
}

// golpe de hongo, pañal o cuchara; devuelve true si lo venció
function hitEnemy(st, e, vx, vy, dmg, how) {
  const d = Math.hypot(vx, vy) || 1, push = how === 'spoon' ? SPOON.push : 6;
  if (e.k === 'shell') {
    if (how === 'spoon' && e.glue > 0) {
      e.alive = false;
      ev(st, { k: 'hit', x: e.x, y: e.y });
      ev(st, { k: 'crack', x: e.x, y: e.y });
      ev(st, { k: 'defeat', x: e.x, y: e.y, b: 0, s: 1, dx: vx / d, dy: vy / d });
      ev(st, { k: 'toast', m: '¡Adiós, caparazón! El cascarudo se fue en calzoncillos' });
      return true;
    }
    ev(st, { k: 'toc', x: e.x, y: e.y });
    if (e.glue > 0) once(st, 'shellHard', 'Está pegado, pero el caparazón sigue duro. Hay que pegarle más fuerte');
    else once(st, 'shellSpin', '¡TOC! Gira tan rápido que todo le rebota');
    return false;
  }
  if (e.k === 'squirrel') {
    // las ardillas no se derrotan: quedan mareadas (las necesitamos para la jaula)
    e.stun = Math.max(e.stun, 2.5); e.kx = vx / d * push; e.ky = vy / d * push;
    ev(st, { k: 'hit', x: e.x, y: e.y });
    return false;
  }
  if (e.hurt > 0.25 && e.k === 'boss') return false;
  e.kx = vx / d * (e.k === 'boss' ? 4 : push); e.ky = vy / d * (e.k === 'boss' ? 4 : push);
  ev(st, { k: 'hit', x: e.x, y: e.y });
  return damage(st, e, vx, vy, e.k === 'boss' ? 1 : dmg);
}

function damage(st, e, vx, vy, dmg) {
  const d = Math.hypot(vx, vy) || 1;
  e.hp -= dmg; e.hurt = 0.3;
  if (e.hp > 0) return false;
  e.alive = false;
  ev(st, { k: 'defeat', x: e.x, y: e.y, b: e.k === 'boss' ? 1 : 0, dx: Math.round(vx / d * 100) / 100, dy: Math.round(vy / d * 100) / 100 });
  if (e.k === 'boss') st.seeds.push({ x: e.x, y: e.y, taken: false });
  else if (Math.random() < 0.35) st.hearts.push({ x: e.x, y: e.y });
  return true;
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function nearestBait(st, e, range) {
  let best = null, bd = range;
  for (const b of st.baits) {
    if (b.s !== 'ground') continue;
    const d = Math.hypot(b.x - e.x, b.y - e.y);
    // un alfajor en la jaula huele desde toda la zona
    if (e.k === 'squirrel' && d < CAGE_SMELL && st.tiles[Math.floor(b.y)][Math.floor(b.x)] === 'u') return b;
    if (d < bd) { bd = d; best = b; }
  }
  return best;
}

// ---------- jaula de las ardillas ----------
// La puerta cae con la primera. Si después hay otro alfajor adentro y otra ardilla cerca, se levanta para que entre.
function cageBox(st) {
  let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
  st.tiles.forEach((row, y) => row.forEach((t, x) => { if (t === 'u') { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); } }));
  return { x0, x1, y0, y1 };
}
const inCage = (st, o) => st.tiles[Math.floor(o.y)][Math.floor(o.x)] === 'u';
const CAGE_SMELL = 12; // desde qué distancia una ardilla huele un alfajor en la jaula
// dónde se acomoda cada ardilla (en casillas desde el centro), siempre entre dos barrotes para que se vea
const CAGE_SPOTS = [[[0, 0.68]], [[-0.4, 0.68], [0.4, 0.68]], [[-0.4, 0.76], [0.4, 0.76], [0, 0.6]]];

function shutCage(st, e) {
  const { x0, x1, y0, y1 } = cageBox(st);
  e.caught = true; e.eat = 0; e.bait = null; e.stun = 0; e.kx = e.ky = 0;
  st.cageShut = true;
  const all = st.enemies.filter(q => q.caught), spots = CAGE_SPOTS[Math.min(all.length, CAGE_SPOTS.length) - 1];
  all.forEach((q, i) => { const [dx, fy] = spots[i % spots.length]; q.cx = (x0 + x1) / 2 + dx; q.cy = y0 + (y1 - y0) * fy; });
  // se come lo que había adentro: para la siguiente hace falta otro alfajor
  for (const b of st.baits) if (b.s === 'ground' && inCage(st, b)) b.s = 'gone';
  for (const p of st.players) if (p.x + PR > x0 && p.x - PR < x1 && p.y + PR > y0 && p.y - PR < y1) {
    p.x = Math.max(x0 + PR, Math.min(x1 - PR, p.x)); p.y = y1 + PR + 0.02; p.kx = p.ky = 0;
  }
  for (const it of st.items) if (it.s === 'ground' && inCage(st, it)) { it.s = 'gone'; it.resp = 1; }
}

function updateCage(st) {
  if (!st.enemies.some(e => e.caught)) return;
  const bait = st.baits.find(b => b.s === 'ground' && inCage(st, b));
  st.cageShut = !(bait && st.enemies.some(e => e.k === 'squirrel' && e.alive && !e.caught && Math.hypot(e.x - bait.x, e.y - bait.y) < CAGE_SMELL));
}

function updateEnemies(st, dt) {
  for (const e of st.enemies) {
    if (roomOf(e.x) !== st.room) continue; // en las otras pantallas todo espera
    if (e.caught) { // corre al fondo de la jaula y se queda ahí
      const k = Math.min(1, dt * 7); e.x += (e.cx - e.x) * k; e.y += (e.cy - e.y) * k; continue;
    }
    if (!e.alive) continue;
    if (e.hurt > 0) e.hurt -= dt;
    if (e.glue > 0) e.glue -= dt;
    if (e.k === 'shell') { // no camina ni hace daño: duerme, y gira si alguien se acerca
      e.mode = e.glue <= 0 && st.players.some(p => !p.down && Math.hypot(p.x - e.x, p.y - e.y) < SHELL_WAKE) ? 'spin' : 'walk';
      continue;
    }
    if (e.kx || e.ky) {
      moveBox(st, e, e.kx * dt, e.ky * dt, e.r, 'e');
      e.kx *= Math.pow(0.002, dt); e.ky *= Math.pow(0.002, dt);
      if (Math.abs(e.kx) < 0.1) e.kx = 0; if (Math.abs(e.ky) < 0.1) e.ky = 0;
    }
    if (e.stun > 0) { e.stun -= dt; continue; }
    if (e.k === 'spike' || e.k === 'squirrel') {
      const sq = e.k === 'squirrel';
      if (e.eat > 0) {
        e.eat -= dt;
        if (e.eat <= 0 && e.bait) { e.bait.bites++; if (e.bait.bites >= 2) e.bait.s = 'gone'; e.bait = null; }
      } else {
        const bait = nearestBait(st, e, sq ? 7 : 3.5);
        if (bait) {
          const dx = bait.x - e.x, dy = bait.y - e.y, d = Math.hypot(dx, dy);
          if (d < 0.35) { e.eat = 1.8; e.bait = bait; ev(st, { k: 'munch', x: e.x, y: e.y }); }
          else {
            const sp = (sq ? 2.6 : 1.6) * dt;
            const who = sq && st.tiles[Math.floor(bait.y)][Math.floor(bait.x)] === 'u' ? 'bait' : 'e';
            const r = moveBox(st, e, dx / d * sp, dy / d * sp, e.r, who);
            if (r.bx && !r.by) moveBox(st, e, 0, Math.sign(dy || 1) * sp, e.r, who);
            if (r.by && !r.bx) moveBox(st, e, Math.sign(dx || 1) * sp, 0, e.r, who);
          }
        } else {
          e.t -= dt;
          if (e.t <= 0) { const d = DIRS[(Math.random() * 4) | 0]; e.dx = d[0]; e.dy = d[1]; e.t = 0.8 + Math.random() * (sq ? 1.2 : 2); }
          const sp = (sq ? 2.2 : 1.4) * dt;
          const r = moveBox(st, e, e.dx * sp, e.dy * sp, e.r, 'e');
          if (r.bx || r.by) e.t = 0;
        }
      }
      if (sq && st.tiles[Math.floor(e.y)][Math.floor(e.x)] === 'u') {
        shutCage(st, e);
        ev(st, { k: 'caught', x: e.x, y: e.y });
        continue;
      }
    } else {
      let tgt = null, td = 1e9;
      for (const p of st.players) {
        if (p.down) continue;
        const d = Math.hypot(p.x - e.x, p.y - e.y);
        if (d < td) { td = d; tgt = p; }
      }
      e.mt -= dt;
      if (!tgt || td > 9) { e.mode = 'walk'; continue; }
      if (e.mode === 'walk') {
        const d = td || 1;
        e.dx = (tgt.x - e.x) / d; e.dy = (tgt.y - e.y) / d;
        moveBox(st, e, e.dx * 1.0 * dt, e.dy * 1.0 * dt, e.r, 'e');
        if (e.mt <= 0) { e.mode = 'wind'; e.mt = 0.7; ev(st, { k: 'wind', x: e.x, y: e.y }); }
      } else if (e.mode === 'wind') {
        const d = td || 1;
        e.dx = (tgt.x - e.x) / d; e.dy = (tgt.y - e.y) / d;
        if (e.mt <= 0) { e.mode = 'dash'; e.mt = 0.55; }
      } else if (e.mode === 'dash') {
        const r = moveBox(st, e, e.dx * 5.5 * dt, e.dy * 5.5 * dt, e.r, 'e');
        if (e.mt <= 0 || r.bx || r.by) { e.mode = 'walk'; e.mt = 2.5 + Math.random(); if (r.bx || r.by) ev(st, { k: 'bonk', x: e.x, y: e.y }); }
      }
    }
    if (e.eat > 0 || e.k === 'squirrel') continue; // comiendo no muerde; las ardillas roban, no pegan (y van corriendo a la jaula)
    for (const p of st.players) {
      if (!p.down && Math.hypot(p.x - e.x, p.y - e.y) < e.r + 0.28) hurtPlayer(st, p, e.x, e.y);
    }
  }
}

// ---------- puertas ----------
// Si una cruza, aparecen las dos en la pantalla siguiente, aunque la otra esté lejos o dormida.
function tryDoor(st, dt) {
  if (st.doorWait > 0) st.doorWait -= dt;
  for (const p of st.players) {
    const tx = Math.floor(p.x), c = tx - st.room * ROOM.step, dir = c === 0 ? -1 : c === ROOM.w - 1 ? 1 : 0;
    if (!dir || p.down || !p.moving || p.fx * dir <= 0) continue;
    const to = st.room + dir;
    if (to < 0 || to * ROOM.step >= st.W) continue;
    if (st.players.some(q => q.drawing)) {
      if (!(st.doorWait > 0)) { st.doorWait = 3; ev(st, { k: 'toast', m: 'Esperen: Angela está dibujando', d: 0.4 }); }
      return;
    }
    const g = st.tiles[Math.floor(p.y)][tx];
    if (GATES.includes(g)) st.latched[g] = true; // una puerta ya cruzada queda abierta
    st.cross = { to, dir, t: CROSS, y: Math.floor(p.y) + 0.5, p: st.players.indexOf(p) };
    ev(st, { k: 'puerta' });
    return;
  }
}

function crossing(st, inputs, dt) {
  st.players.forEach((p, i) => { // lo que se toque mientras tanto no cuenta
    const inp = inputs[i] || {};
    p.moving = false; p.lastA = inp.a || 0; p.lastB = inp.b || 0; p.lastF = inp.f || 0; p.lastS = inp.s || 0;
  });
  const c = st.cross;
  if ((c.t -= dt) > 0) return;
  const x = c.to * ROOM.step + (c.dir > 0 ? 1.55 : ROOM.w - 1.55), rows = [];
  for (let y = 0; y < st.H; y++) if (st.tiles[y][c.to * ROOM.step + (c.dir > 0 ? 0 : ROOM.w - 1)] !== '#') rows.push(y + 0.5);
  const other = rows.find(y => y !== c.y);
  st.entry = [0, 1].map(i => [x, i === c.p ? c.y : other]);
  st.players.forEach((p, i) => {
    [p.x, p.y] = st.entry[i];
    p.fx = c.dir; p.fy = 0; p.kx = p.ky = 0; p.push = null; p.inv = Math.max(p.inv, 1.5);
  });
  st.room = c.to; st.far = Math.max(st.far, c.to); st.cross = null;
  st.strokes = []; st.diapers = [];
}

function update(st, inputs, dt) {
  if (st.won) return;
  st.time += dt;
  if (st.cross) { crossing(st, inputs, dt); return; }
  for (let i = 0; i < 2; i++) updatePlayer(st, i, inputs[i] || {}, dt);
  for (const b of st.blocks) {
    if (b.ax) b.ax -= Math.sign(b.ax) * Math.min(Math.abs(b.ax), dt * 6);
    if (b.ay) b.ay -= Math.sign(b.ay) * Math.min(Math.abs(b.ay), dt * 6);
  }
  updateItems(st, dt);
  updateBaits(st, dt);
  updateDiapers(st, dt);
  updateStrokes(st, dt);
  attackHints(st);
  updateCage(st);
  updateEnemies(st, dt);
  updateGates(st);
  updateMagic(st, dt);
  updateStory(st, dt);
  updateMemo(st, dt);

  for (const p of st.players) {
    if (!p.down) continue;
    const helper = st.players.find(q => q !== p && !q.down && Math.hypot(q.x - p.x, q.y - p.y) < 1.0);
    if (helper) {
      p.revive += dt / 1.2;
      if (p.revive >= 1) { p.down = false; p.hp = 2; p.inv = 2; p.revive = 0; ev(st, { k: 'revive', x: p.x, y: p.y }); }
    } else p.revive = Math.max(0, p.revive - dt);
  }
  for (const p of st.players) {
    if (p.down) continue;
    for (let h = st.hearts.length - 1; h >= 0; h--) {
      const ht = st.hearts[h];
      if (p.hp < 3 && Math.hypot(ht.x - p.x, ht.y - p.y) < 0.55) { p.hp++; st.hearts.splice(h, 1); ev(st, { k: 'heart', x: ht.x, y: ht.y }); }
    }
    for (const s of st.seeds) {
      if (!s.taken && Math.hypot(s.x - p.x, s.y - p.y) < 0.6) {
        s.taken = true; st.collected++;
        ev(st, { k: 'seed', x: s.x, y: s.y, n: st.collected });
        if (st.collected === st.total) ev(st, { k: 'toast', m: '¡Todos los stickers! Sigan juntas las huellas' });
      }
    }
  }
  tryDoor(st, dt);
  updateClues(st, dt);
  if (st.portal && st.collected >= st.total) {
    const inP = p => !p.down && Math.hypot(p.x - st.portal.x - 0.5, p.y - st.portal.y - 0.5) < 0.8;
    const ok = st.solo ? inP(st.players[st.active]) : st.players.every(inP);
    if (ok) { st.won = true; ev(st, { k: 'win', m: st.L.winMsg, lv: st.lv, retos: [st.stats.naps === 0 && 9, st.stats.mush >= 3 && 10, st.stats.diaper >= 2 && 11, st.pistas.every(q => q.found) && DETECTIVE, st.memo && st.memo.done && MEMORICE].filter(Boolean).concat(lootStickers(st)) }); }
    else if (!st.solo && st.players.some(inP) && !st.portalHint) { st.portalHint = 1; ev(st, { k: 'toast', m: 'Esperen a su compañera en las huellas' }); }
  }
  if (st.players.every(p => p.down)) st.resetT += dt;
}

function snapshot(st) {
  const r = v => Math.round(v * 100) / 100;
  let open = '';
  for (const g in st.open) if (st.open[g]) open += g;
  const br = []; // puentes dibujados
  for (let y = 0; y < st.H; y++) for (let x = 0; x < st.W; x++) if (st.tiles[y][x] === '=') br.push(x + y * st.W);
  return {
    lv: st.lv, rm: st.room, cz: st.cross ? 1 : 0, tm: r(st.time), so: st.solo ? 1 : 0, ac: st.active, fr: st.fran,
    p: st.players.map((p, i) => ({
      x: r(p.x), y: r(p.y), fx: p.fx, fy: p.fy, hp: p.hp, d: p.down ? 1 : 0, c: p.carry >= 0 ? 1 : 0,
      iv: p.inv > 0 ? 1 : 0, rv: r(p.revive), n: p.name, m: p.moving ? 1 : 0, ps: p.push ? 1 : 0,
      cb: r(Math.max(0, p.cdB)), cf: r(Math.max(0, p.cdF)), dr: p.drawing ? 1 : 0,
      ca: p.cast > 0 ? 1 : 0, li: p.carry >= 0 || (!p.down && liftable(st, i)) ? 1 : 0, ka: r(Math.max(0, p.cdA)), nm: p.scrolls.includes('tierra') && !p.down && nearMound(st, p) ? 1 : 0, pg: p.scrolls.slice(),
    })),
    it: st.items.filter(i => i.s !== 'gone').map(i => ({ i: i.id, x: r(i.x), y: r(i.y), s: i.s === 'ground' ? 0 : i.s === 'carried' ? 1 : 2 })),
    bl: st.blocks.map(b => ({ x: b.x, y: b.y, ax: r(b.ax), ay: r(b.ay) })),
    en: st.enemies.filter(e => e.alive).map(e => ({
      i: e.id, k: e.k === 'boss' ? 1 : e.k === 'squirrel' ? 2 : e.k === 'shell' ? 3 : 0, x: r(e.x), y: r(e.y), hp: e.hp,
      h: e.hurt > 0 ? 1 : 0, w: e.mode === 'wind' || e.mode === 'spin' ? 1 : 0, gl: e.glue > 0 ? e.gc + 1 : 0, s: e.stun > 0 ? 1 : 0, c: e.caught ? 1 : 0, ea: e.eat > 0 ? 1 : 0,
    })),
    ba: st.baits.map(b => ({ i: b.id, x: r(b.x), y: r(b.y), f: b.s === 'fly' ? 1 : 0, b: b.bites })),
    di: st.diapers.map(d => ({ i: d.id, x: r(d.x), y: r(d.y) })),
    tr: st.strokes.map(q => ({ i: q.id, x: r(q.x), y: r(q.y), dx: r(q.ux), dy: r(q.uy), c: q.c })),
    br, nc: st.nextId % PAINTS, // color del próximo trazo
    ne: st.nests.filter(n => n.full).map(n => ({ x: n.x, y: n.y })),
    sd: st.seeds.filter(s => !s.taken).map(s => ({ x: r(s.x), y: r(s.y) })),
    pg: st.scrolls.map(q => ({ x: q.x, y: q.y, k: q.k })),
    mo: st.mounds.map(m => ({ x: m.x, y: m.y, s: m.s })),
    gr: st.grays.map(q => r(q.r)), pi: st.pistas.map(q => q.found ? 1 : 0),
    mm: memoShot(st),
    hr: st.hearts.map(h => ({ x: r(h.x), y: r(h.y) })),
    cg: st.cageShut ? 1 : 0, g: open, sc: st.collected, tot: st.total,
  };
}

const Sim = { MEMO, ROOM, roomOf, LEVELS, PLATES, GATES, CHARS, parseLevel, newGame, update, snapshot, finishDraw, respawn, walk, aimStroke, strokeEnds, STROKE };
if (typeof module !== 'undefined') module.exports = Sim; else globalThis.Sim = Sim;
})();
