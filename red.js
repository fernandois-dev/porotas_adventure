'use strict';
// Segundo camino entre los teléfonos. Lo normal es que se hablen directo (PeerJS); si el wifi o la red del celular
// no lo permiten, los mensajes pasan por un servidor público de MQTT, cifrados con una clave que solo tienen los dos.
// Un enlace se usa igual que una conexión de PeerJS: open, send(), close() y on('open' | 'data' | 'close').

const Relevo = (() => {
  const q = new URLSearchParams(location.search);
  const SERVIDORES = q.get('relevo') ? q.get('relevo').split(',') : q.get('peer') ? [] : ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  const BASE = 'porota-adventure-v1/', MUDO = 40000, LATIDO = 2500, TODO = 2000; // milisegundos
  const enc = new TextEncoder(), dec = new TextDecoder();
  const azar = () => [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');
  const sirve = () => SERVIDORES.length > 0 && !!(window.crypto && crypto.subtle);

  // ---------- cliente MQTT 3.1.1 mínimo (calidad 0) ----------
  const texto = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  function paquete(tipo, cab, datos) {
    let n = cab.length + (datos ? datos.length : 0); const largo = [];
    do { let b = n % 128; n = Math.floor(n / 128); if (n) b |= 128; largo.push(b); } while (n);
    const out = new Uint8Array(1 + largo.length + cab.length + (datos ? datos.length : 0));
    out[0] = tipo; out.set(largo, 1); out.set(cab, 1 + largo.length); if (datos) out.set(datos, 1 + largo.length + cab.length);
    return out;
  }
  function mqtt(url, tema, alListo, alMensaje) {
    let ws, vivo = true, listo = false, pulso, espera = 1000, buf = new Uint8Array(0);
    const abrir = () => {
      if (!vivo) return;
      buf = new Uint8Array(0);
      try { ws = new WebSocket(url, 'mqtt'); } catch (e) { return; }
      ws.binaryType = 'arraybuffer';
      ws.onopen = () => ws.send(paquete(0x10, [...texto('MQTT'), 4, 2, 0, 30, ...texto('p' + azar())]));
      ws.onmessage = e => { const a = new Uint8Array(e.data), j = new Uint8Array(buf.length + a.length); j.set(buf); j.set(a, buf.length); buf = j; leer(); };
      ws.onclose = () => { listo = false; clearInterval(pulso); if (vivo) { setTimeout(abrir, espera); espera = Math.min(15000, espera * 2); } };
    };
    const leer = () => {
      for (;;) {
        let n = 0, m = 1, i = 1, b;
        do { if (i >= buf.length) return; b = buf[i++]; n += (b & 127) * m; m *= 128; } while (b & 128);
        if (buf.length < i + n) return;
        const tipo = buf[0] >> 4, p = buf.slice(i, i + n); buf = buf.slice(i + n);
        if (tipo === 2) { if (p[1]) { ws.close(); return; } ws.send(paquete(0x82, [0, 1, ...texto(tema), 0])); pulso = setInterval(() => { if (ws.readyState === 1) ws.send(paquete(0xc0, [])); }, 20000); }
        else if (tipo === 9) { listo = true; espera = 1000; alListo(); }
        else if (tipo === 3) { const l = p[0] << 8 | p[1]; alMensaje(dec.decode(p.subarray(2, 2 + l)), p.slice(2 + l)); }
      }
    };
    abrir();
    return {
      get listo() { return listo; },
      enviar(t, datos) { if (listo && ws.readyState === 1) ws.send(paquete(0x30, texto(t), datos)); },
      cerrar() { vivo = false; clearInterval(pulso); try { ws.close(); } catch (e) {} },
    };
  }

  // ---------- cifrado ----------
  const CURVA = { name: 'ECDH', namedCurve: 'P-256' };
  const par = () => crypto.subtle.generateKey(CURVA, false, ['deriveKey']);
  const publica = async k => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey))));
  async function clave(k, otra) {
    const p = await crypto.subtle.importKey('raw', Uint8Array.from(atob(otra), c => c.charCodeAt(0)), CURVA, false, []);
    return crypto.subtle.deriveKey({ name: 'ECDH', public: p }, k.privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }

  // ---------- enlace ----------
  function enlace(llave, enviar) {
    const oyen = {}, emitir = (k, v) => (oyen[k] || []).forEach(f => f(v));
    let sale = Promise.resolve(), entra = Promise.resolve(), oido = Date.now(), previo = {}, completo = 0, foto = {};
    const mandar = o => { sale = sale.then(async () => {
      const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, llave, enc.encode(JSON.stringify(o))));
      const b = new Uint8Array(13 + c.length); b[0] = 1; b.set(iv, 1); b.set(c, 13); enviar(b);
    }).catch(() => {}); };
    const L = {
      open: true, relevo: true,
      on(k, f) { (oyen[k] = oyen[k] || []).push(f); },
      send(d) {
        if (!L.open) return;
        if (d.t !== 's') { mandar(d); return; }
        // de la foto del juego viaja solo lo que cambió, y cada tanto completa
        const todo = Date.now() - completo > TODO, s = {};
        if (todo) completo = Date.now();
        for (const k in d.s) { const j = JSON.stringify(d.s[k]); if (todo || previo[k] !== j) { s[k] = d.s[k]; previo[k] = j; } }
        mandar({ t: 's', s, ev: d.ev && d.ev.length ? d.ev : undefined, todo: todo ? 1 : undefined });
      },
      recibir(b) { entra = entra.then(async () => {
        const d = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(1, 13) }, llave, b.subarray(13))));
        if (!L.open) return;
        oido = Date.now();
        if (d.t === 'latido') return;
        if (d.t === 'chao') { fin(); return; }
        if (d.t === 's') { if (d.todo) foto = d.s; else foto = Object.assign({}, foto, d.s); if (!foto.p) return; d.s = foto; }
        emitir('data', d);
      }).catch(e => { if (e && e.name !== 'OperationError') console.error(e); }); },
      close() { if (!L.open) return; mandar({ t: 'chao' }); fin(); },
    };
    let ultimo = Date.now();
    const pulso = setInterval(() => {
      const t = Date.now();
      if (t - ultimo > LATIDO * 3) oido = t; // este teléfono estuvo dormido: el silencio no es culpa del otro
      ultimo = t; mandar({ t: 'latido' });
      if (t - oido > MUDO) fin();
    }, LATIDO);
    function fin() { if (!L.open) return; L.open = false; clearInterval(pulso); emitir('close'); }
    return L;
  }
  const json = o => enc.encode(JSON.stringify(o));
  const leerJson = b => { try { return JSON.parse(dec.decode(b)); } catch (e) { return {}; } };

  // Quien creó la partida espera en todos los servidores. alUnirse(enlace, primerMensaje)
  function esperar(code, alListo, alUnirse) {
    if (!sirve()) return { listo: false, cerrar() {} };
    const mias = par(), otras = {};
    const cs = SERVIDORES.map(url => { const c = mqtt(url, BASE + code + '/h/+', () => alListo(), async (tema, b) => {
      const id = tema.split('/').pop(), yo = url + id, g = otras[yo];
      if (b[0] === 1) { if (g && g.en) g.en.recibir(b); return; }
      const d = leerJson(b); if (d.k !== 'hola' || !d.pub) return;
      if (!g) {
        const o = otras[yo] = {};
        try {
          o.en = enlace(await clave(await mias, d.pub), x => c.enviar(BASE + code + '/g/' + id, x));
          let ya = false; o.en.on('data', m => { if (!ya && m.t === 'hello') { ya = true; alUnirse(o.en, m); } });
        } catch (e) { delete otras[yo]; return; }
      }
      c.enviar(BASE + code + '/g/' + id, json({ k: 'aqui', pub: await publica(await mias) }));
    }); return c; });
    return { get listo() { return cs.some(c => c.listo); }, cerrar() { setTimeout(() => cs.forEach(c => c.cerrar()), 300); } };
  }

  // Quien se une pregunta en todos; el primero que responde queda como camino. alEncontrar(enlace)
  function buscar(code, alEncontrar) {
    if (!sirve()) return { cerrar() {} };
    const mias = par(), id = azar(); let en = null, vivo = true; const timers = [];
    const cs = SERVIDORES.map(url => {
      const c = mqtt(url, BASE + code + '/g/' + id, () => {}, async (tema, b) => {
        if (b[0] === 1) { if (en && en.c === c) en.recibir(b); return; }
        const d = leerJson(b); if (d.k !== 'aqui' || en || !vivo) return;
        en = { c, recibir() {} };
        const l = enlace(await clave(await mias, d.pub), x => c.enviar(BASE + code + '/h/' + id, x));
        l.c = c; en = l; if (vivo) alEncontrar(l); else l.close();
      });
      const hola = async () => { if (!en && c.listo) c.enviar(BASE + code + '/h/' + id, json({ k: 'hola', pub: await publica(await mias) })); };
      timers.push(setInterval(hola, 700));
      return c;
    });
    return { cerrar() { vivo = false; timers.forEach(clearInterval); if (en && en.close) en.close(); setTimeout(() => cs.forEach(c => c.cerrar()), 300); } };
  }
  return { esperar, buscar };
})();

// ---------- canal rápido ----------
// En la conexión directa, la conexión normal repite cada mensaje perdido y detiene a los que vienen atrás: con un wifi irregular eso
// se siente como un tirón. Por este canal van solo los controles y las fotos del juego, que no importa perder: enseguida llega otra más nueva.
function canalRapido(c, alLlegar) {
  try {
    const d = c.peerConnection.createDataChannel('rapido', { negotiated: true, id: 100, ordered: false, maxRetransmits: 0 });
    d.onmessage = e => { try { alLlegar(JSON.parse(e.data)); } catch (x) { console.error(x); } };
    return o => {
      if (d.readyState !== 'open') return false;
      if (d.bufferedAmount < 8000) d.send(JSON.stringify(o)); // si el wifi no da abasto, se salta esta
      return true;
    };
  } catch (e) { return null; }
}

// ---------- buscar el camino directo mientras ya se juega por el segundo ----------
// Los teléfonos se ponen de acuerdo por el segundo camino, sin depender del servidor de códigos. Si resulta, los mensajes pasan a ir
// directo y el segundo camino queda de respaldo. c: enlace de Relevo; inicia: true en el teléfono que se unió.
function buscarDirecto(c, inicia, alLlegar) {
  let pc = null, seguro = null, rapido = null, intento = 0, fallos = 0, espera = null, timer = null, estado = 'buscando';
  const vistos = { local: new Set(), otro: new Set() };
  const clase = s => { const t = s.split(' '); return t[7] !== 'host' ? 'externa' : /\.local$/.test(t[4]) ? 'oculta' : 'wifi'; };
  const abierto = d => !!d && d.readyState === 'open';
  const porRelevo = c.send, avisar = o => porRelevo.call(c, Object.assign({ t: 'rtc', k: intento }, o));
  const soltar = () => { clearTimeout(timer); if (pc) { pc.onicecandidate = pc.onconnectionstatechange = null; pc.close(); } pc = seguro = rapido = null; c.directo = false; };
  function preparar() {
    soltar(); espera = []; estado = 'buscando';
    const p = pc = new RTCPeerConnection({ iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] });
    const canal = (id, op) => { const d = p.createDataChannel('c' + id, Object.assign({ negotiated: true, id }, op)); d.onmessage = e => { try { alLlegar(JSON.parse(e.data)); } catch (x) { console.error(x); } }; d.onopen = listo; d.onclose = () => { if (pc === p) otraVez(); }; return d; };
    const listo = () => { if (pc === p && abierto(seguro) && abierto(rapido)) { clearTimeout(timer); c.directo = true; fallos = 0; estado = 'directa'; } };
    seguro = canal(1, {}); rapido = canal(2, { ordered: false, maxRetransmits: 0 });
    p.onicecandidate = e => { if (e.candidate && e.candidate.candidate) { vistos.local.add(clase(e.candidate.candidate)); avisar({ c: e.candidate.toJSON() }); } };
    p.onconnectionstatechange = () => { if (pc === p && (p.connectionState === 'failed' || p.connectionState === 'disconnected')) otraVez(); };
    if (inicia) timer = setTimeout(otraVez, 15000);
    return p;
  }
  function otraVez() { // se corta o no resulta: se sigue por el segundo camino y se prueba de nuevo, pocas veces
    soltar(); estado = 'sin ruta';
    if (inicia && c.open && ++fallos < 4) timer = setTimeout(ofrecer, 4000);
  }
  async function ofrecer() {
    if (!c.open) return;
    intento++;
    try { const p = preparar(); await p.setLocalDescription(await p.createOffer()); avisar({ d: { type: p.localDescription.type, sdp: p.localDescription.sdp } }); } catch (e) { soltar(); estado = 'no disponible'; }
  }
  let fila = Promise.resolve();
  async function atender(m) {
    if (m.d && m.d.type === 'offer') { intento = m.k; preparar(); }
    if (!pc || m.k !== intento) return;
    const p = pc;
    if (m.d) {
      await p.setRemoteDescription(m.d);
      if (m.d.type === 'offer') { await p.setLocalDescription(await p.createAnswer()); avisar({ d: { type: p.localDescription.type, sdp: p.localDescription.sdp } }); }
      for (const q of espera.splice(0)) await p.addIceCandidate(q);
    } else if (m.c) { vistos.otro.add(clase(m.c.candidate)); if (p.remoteDescription) await p.addIceCandidate(m.c); else espera.push(m.c); }
  }
  // por el canal seguro si está; si no, por el segundo camino
  c.send = o => { if (c.directo && abierto(seguro)) seguro.send(JSON.stringify(o)); else porRelevo.call(c, o); };
  c.on('close', () => { estado = 'cerrada'; soltar(); });
  if (inicia) ofrecer();
  return {
    recibir(m) { fila = fila.then(() => atender(m)).catch(() => {}); },
    rapido(o) { if (!c.directo || !abierto(rapido)) return false; if (rapido.bufferedAmount < 8000) rapido.send(JSON.stringify(o)); return true; },
    get detalle() { return estado === 'directa' ? '' : ' (' + estado + ': ' + [...vistos.local].join('+') + ' / ' + [...vistos.otro].join('+') + ')'; },
  };
}
