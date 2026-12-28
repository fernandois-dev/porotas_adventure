'use strict';
// Solo dentro de la app de Android: los dos teléfonos se conectan directo, sin servidores ni internet.
// La app busca a la vez por el wifi y de teléfono a teléfono (Nearby Connections), y aquí se recibe un solo enlace,
// que game.js usa igual que uno de PeerJS: open, send(), close() y on('open' | 'data' | 'close').

const Directo = (() => {
  const N = window.PorotaNativo, LIMITE = 40000;
  const VIAS = { wifi: 'directa por wifi', directo: 'directa entre teléfonos', bluetooth: 'directa por Bluetooth' };
  const PROBLEMAS = {
    permiso: 'Falta dar el permiso de «dispositivos cercanos» a la app. Sin él, los dos teléfonos deben estar en el mismo wifi.',
    ubicacion: 'Enciende la ubicación del teléfono para encontrar al otro, o usen el mismo wifi.',
    'wifi-apagado': 'Enciende también el wifi, aunque no tenga internet: así la conexión es más rápida.',
    bluetooth: 'Enciende el Bluetooth para encontrar al otro teléfono, o usen el mismo wifi.',
  };
  let num = 0, intento = null; // { n, abrir(enlace), problema(texto), enlace }

  // Las fotos del juego y los controles viajan por un camino rápido que puede perder alguno: solo sirve el más nuevo.
  // Cada mensaje rápido dice cuántos seguros salieron antes; si aún no llegan todos, se descarta.
  function crearEnlace(n, via) {
    const oyen = {}, emitir = (k, v) => (oyen[k] || []).forEach(f => f(v));
    let seguros = 0, rapidos = 0, oidos = 0, ultimo = 0, foto = null;
    const L = {
      open: true, via,
      on(k, f) { (oyen[k] = oyen[k] || []).push(f); },
      send(d) {
        if (!L.open) return;
        const rapido = d.t === 'in' || (d.t === 's' && !(d.ev && d.ev.length)); // un aviso (ev) no se puede perder
        const j = JSON.stringify(rapido ? { r: ++rapidos, g: seguros, d } : { r: d.t === 's' ? ++rapidos : 0, d });
        if (!rapido) seguros++;
        N.enviar(n, j, rapido);
        // los controles pesan poco: van dos veces, por si se pierde uno justo al tocar un botón
        if (d.t === 'in' && L.via === 'wifi') setTimeout(() => { if (L.open) N.enviar(n, j, true); }, 12);
      },
      recibir(j) {
        const m = JSON.parse(j), d = m.d;
        if ('g' in m) { if (m.g > oidos || m.r <= ultimo) return; } else oidos++;
        if (d.t === 's') {
          if (m.r > ultimo) foto = d.s; else d.s = foto; // llegó tarde: solo interesan sus avisos
        }
        if (m.r > ultimo) ultimo = m.r;
        emitir('data', d);
      },
      fin() { if (!L.open) return; L.open = false; emitir('close'); },
      close() { if (!L.open) return; L.open = false; N.cerrar(n); emitir('close'); },
    };
    return L;
  }

  function empezar(como, codigo, abrir, problema) {
    const n = ++num; intento = { n, abrir, problema, enlace: null };
    N[como](n, codigo);
    return { destroy() { if (intento && intento.n === n) intento = null; N.cerrar(n); } }; // ocupa el lugar de `peer` en game.js
  }
  function aviso(n, que, dato) { // lo llama la app
    const i = intento; if (!i || i.n !== n) return;
    if (que === 'abierto') { i.enlace = crearEnlace(n, dato); i.abrir(i.enlace); }
    else if (que === 'dato') { if (i.enlace) i.enlace.recibir(dato); }
    else if (que === 'cerrado') { if (i.enlace) i.enlace.fin(); }
    else if (que === 'via') { if (i.enlace) i.enlace.via = dato; }
    else if (que === 'problema') { console.warn('conexión: ' + dato); if (!i.enlace && PROBLEMAS[dato]) i.problema(PROBLEMAS[dato]); }
  }

  function escuchar(c, recibe) {
    conn = c;
    c.on('data', d => { if (c === conn) recibe(d); });
    c.on('close', () => { if (c === conn) lostConnection(); });
  }

  // ---------- reemplazan a las de game.js ----------
  openHost = () => {
    closeNet();
    guestInput = { x: 0, y: 0, a: 0, b: 0, f: 0, s: 0 }; // quien se una puede no ser el mismo de antes
    const code = randCode();
    $('hostCode').textContent = code; $('hostStatus').textContent = 'Esperando a tu compañera…';
    peer = empezar('esperar', code, c => escuchar(c, onHostData), m => { $('hostStatus').textContent = m; });
  };
  joinGame = code => {
    if (peer && joining === code) return;
    closeNet(); joining = code;
    let nota = '';
    const msg = m => { $('joinMsg').textContent = m; };
    msg('Buscando el otro teléfono…');
    const p = peer = empezar('buscar', code, c => { msg('¡Conectadas!'); escuchar(c, onGuestData); c.send({ t: 'hello' }); }, m => { nota = m; msg(m); });
    setTimeout(() => {
      if (peer !== p || conn) return;
      closeNet(); mode = 'menu';
      msg(nota || 'No encontré el otro teléfono. Revisa el código, acérquense y dejen encendidos el wifi y el Bluetooth en los dos.');
    }, LIMITE);
  };
  const pintar = paintPause;
  paintPause = (v, by) => {
    pintar(v, by);
    if (conn && conn.via) $('pauseNet').textContent = 'Conexión: ' + (VIAS[conn.via] || 'directa') + (mode === 'guest' && Fluido.ping ? ' · ' + Math.round(Fluido.ping * 1000) + ' ms' : '');
  };

  // El juego se dibuja con el navegador interno de Android, que se actualiza por Play Store: uno muy viejo no lo muestra bien.
  if (!CSS.supports('inset', '0')) {
    const a = document.createElement('div'); a.textContent = 'Para jugar, actualiza «Android System WebView» en Play Store y vuelve a abrir la app.';
    a.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;z-index:99;background:#14261c;font-size:24px;padding:80px;text-align:center'; document.body.append(a);
  }

  function atras() { // el botón o gesto de volver de Android
    const ve = id => $(id).classList.contains('on');
    if (ve('draw')) $('btnDrawBack').click();
    else if (ve('sMenu')) N.salir();
    else if (ve('sHost')) $('btnHostBack').click();
    else if (ve('sJoin')) $('btnJoinBack').click();
    else if (ve('sAlbum')) $('btnAlbumBack').click();
    else if (ve('sLost')) $('btnLostBack').click();
    else if (ve('sWin')) $('btnWinQuit').click();
    else if (running) togglePause();
  }
  return { aviso, atras };
})();
