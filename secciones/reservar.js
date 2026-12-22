// Reservar: la entrada principal, para el cliente (desde el enlace ?cliente o un QR) y para el mostrador.
// La gente no lee: se elige mirando fotos. Cuatro pasos con barra de avance: fechas, equipos, datos y listo.
(function (C) {
  const { S, D, esc } = C;
  const ANIO = 2027, HOY_ISO = '2027-07-18', TOPE = 20;
  const MESES = ['Junio', 'Julio', 'Agosto', 'Septiembre'], MES0 = 5; // temporada: junio (5) a septiembre
  const PASOS = ['Fechas', 'Equipos', 'Datos', 'Listo'];
  // Qué se alquila de cada gama: [id, nombre, foto, parte de la tarifa del equipo completo, qué incluye]
  const TIPOS = [
    ['completo', 'Equipo completo', 'kit', 1, 'Esquís, botas, bastones y casco'],
    ['esquis', 'Solo esquís', 'esquis', 0.6, 'Esquís con fijaciones y bastones'],
    ['botas', 'Botas', 'botas', 0.32, 'Botas de esquí, talles 35 a 46'],
    ['casco', 'Casco', 'casco', 0.14, 'Casco con regulación, S, M y L']
  ];
  const DESC = [[7, 12], [5, 8], [3, 5]]; // desde tantos días, tanto % de descuento
  const PIEZAS = [['esquis', 'Esquís'], ['botas', 'Botas'], ['casco', 'Casco']];

  const iso = (m, d) => `${ANIO}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const deIso = (s) => s.slice(8) + '/' + s.slice(5, 7);
  const dif = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const rv = () => (S.ui.rv = S.ui.rv && S.ui.rv.paso ? S.ui.rv : { paso: 1, mes: 6, filtro: 'completo', cant: {}, desde: '', hasta: '', hecho: null });
  const dias = () => (rv().desde ? dif(rv().desde, rv().hasta || rv().desde) + 1 : 0);
  const descuento = (d) => (DESC.find(([n]) => d >= n) || [0, 0])[1];
  const productos = () => D.gamas.flatMap((g) => TIPOS.map(([t, nombre, foto, parte, incluye]) => ({ id: `${g.id}-${t}`, g, t, nombre, foto, incluye, dia: Math.round(g.tarifa * parte / 500) * 500 })));
  const prod = (id) => productos().find((p) => p.id === id);
  const totalDe = (p, n = 1) => { const d = dias(); return Math.round(p.dia * d * n * (100 - descuento(d)) / 100); };
  const elegidos = () => Object.entries(rv().cant).map(([id, n]) => ({ p: prod(id), n })).filter((x) => x.p && x.n > 0);
  const unidades = () => elegidos().reduce((s, x) => s + x.n, 0);
  const total = () => elegidos().reduce((s, x) => s + totalDe(x.p, x.n), 0);
  const rango = () => (rv().desde ? `${deIso(rv().desde)} → ${deIso(rv().hasta || rv().desde)}` : '-- / --  →  -- / --');

  // Foto con respaldo: si falta el archivo, queda el dibujo del equipo en el color de la gama
  const foto = (g, pieza, cls = '') => `<div class="rv-foto ${cls} f-${g.id}"><img src="assets/gamas/${g.foto}-${pieza}.jpg" alt="${esc(g.nombre)}" loading="lazy" onerror="this.parentNode.classList.add('sin-foto');this.remove()"><span class="rv-dibujo">${C.icono(pieza === 'botas' ? 'botas' : pieza === 'casco' ? 'casco' : 'esqui', 34)}</span></div>`;

  function barraPasos(paso) {
    return `<ol class="rv-pasos">${PASOS.map((t, i) => {
      const n = i + 1, hecho = n < paso, cls = hecho ? 'hecho' : n === paso ? 'on' : '';
      const marca = hecho ? C.icono('check', 14) : n;
      return `<li class="${cls}">${hecho && paso < 4 ? `<button type="button" data-accion="rv-paso" data-p="${n}" aria-label="Volver a ${t}">${marca}</button>` : `<span>${marca}</span>`}<small>${t}</small></li>`;
    }).join('')}</ol>`;
  }

  function mes(m) {
    const v = rv(), primero = new Date(Date.UTC(ANIO, m, 1)).getUTCDay(), largo = new Date(Date.UTC(ANIO, m + 1, 0)).getUTCDate();
    const vacios = (primero + 6) % 7; // la semana arranca el lunes
    const celdas = Array.from({ length: vacios }, () => '<span></span>').concat(Array.from({ length: largo }, (_, k) => {
      const d = iso(m, k + 1), antes = d < HOY_ISO;
      const on = v.desde && d >= v.desde && d <= (v.hasta || v.desde), borde = d === v.desde || d === (v.hasta || v.desde);
      return `<button type="button" data-accion="rv-dia" data-d="${d}" class="${on ? 'on' : ''}${borde ? ' borde' : ''}"${antes ? ' disabled' : ''} aria-pressed="${!!on}">${k + 1}</button>`;
    }));
    return `<div class="rv-mes"><h4>${MESES[m - MES0]} ${ANIO}</h4><div class="rv-sem">${['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'].map((x) => `<span>${x}</span>`).join('')}</div><div class="rv-cal">${celdas.join('')}</div></div>`;
  }

  function pasoFechas() {
    const v = rv(), d = dias(), m = v.mes;
    return `<div class="rv-caja">
      <div class="rv-meses">
        <button type="button" class="rv-flecha" data-accion="rv-mes" data-k="-1" aria-label="Mes anterior"${m <= MES0 ? ' disabled' : ''}>‹</button>
        ${mes(m)}${mes(m + 1)}
        <button type="button" class="rv-flecha" data-accion="rv-mes" data-k="1" aria-label="Mes siguiente"${m + 1 >= MES0 + MESES.length - 1 ? ' disabled' : ''}>›</button>
      </div>
      <div class="rv-elegidas"><small>Fechas elegidas</small><b class="num">${rango()}</b>
        <span class="muted">${!v.desde ? 'Tocá el día que retirás' : !v.hasta ? 'Ahora tocá el día que devolvés (o seguí si es un solo día)' : `${d} ${d === 1 ? 'día' : 'días'}${descuento(d) ? ` · ${descuento(d)} % de descuento` : ''}`}</span></div>
      <div class="rv-sigue">${C.btn('Ver equipos', { accion: 'rv-paso', data: { p: 2 } })}</div>
    </div>`;
  }

  function tarjeta(p) {
    const n = rv().cant[p.id] || 0;
    return `<article class="rv-prod${n ? ' on' : ''}">
      <button type="button" class="rv-ver" data-accion="rv-ver" data-id="${p.id}" aria-label="Ver detalle de ${esc(p.nombre)} ${esc(p.g.nombre)}">${foto(p.g, p.foto)}<span class="rv-lupa">${C.icono('buscar', 15)}Ver detalle</span></button>
      <div class="rv-prod-txt"><span class="rv-gama-n">${C.marca(p.g.id)}</span><h3>${esc(p.nombre)}</h3><p class="muted">${esc(p.incluye)}</p></div>
      <div class="rv-prod-pie"><div class="rv-tot"><small>${dias()} ${dias() === 1 ? 'día' : 'días'}</small><b class="num">${C.plata(totalDe(p))}</b></div>
        <div class="rv-cant">${n
          ? `${C.btn('−', { accion: 'rv-menos', tipo: 'sec', data: { id: p.id } })}<b class="num">${n}</b>${C.btn('+', { accion: 'rv-mas', tipo: 'sec', data: { id: p.id } })}`
          : C.btn('Agregar', { accion: 'rv-mas', data: { id: p.id } })}</div></div>
    </article>`;
  }

  function pasoEquipos() {
    const v = rv(), n = unidades();
    return `<div class="rv-chip-fila"><span class="rv-chip-rango">${C.icono('reservar', 15)}${rango()} · ${dias()} ${dias() === 1 ? 'día' : 'días'}</span></div>
      <div class="rv-filtros" role="group" aria-label="Qué querés alquilar">${TIPOS.map(([t, nombre]) => `<button type="button" data-accion="rv-filtro" data-t="${t}" class="${v.filtro === t ? 'on' : ''}" aria-pressed="${v.filtro === t}">${nombre}</button>`).join('')}</div>
      <div class="rv-prods">${productos().filter((p) => p.t === v.filtro).map(tarjeta).join('')}</div>
      <div class="rv-barra"><div><small>${n ? `${n} ${n === 1 ? 'equipo' : 'equipos'}` : 'Todavía no agregaste nada'}</small><b class="num">${C.plata(total())}</b></div>
        ${C.btn('Seguir', { accion: 'rv-paso', data: { p: 3 } })}</div>`;
  }

  const resumen = () => `<div class="rv-resumen">${elegidos().map(({ p, n }) => `<div class="rv-res-fila">${foto(p.g, p.foto, 'mini')}<div><b>${n} × ${esc(p.nombre)}</b><span class="muted">${esc(p.g.nombre)}</span></div><b class="num">${C.plata(totalDe(p, n))}</b></div>`).join('')}
    <div class="rv-res-tot"><span>${rango()} · ${dias()} ${dias() === 1 ? 'día' : 'días'}${descuento(dias()) ? ` · ${descuento(dias())} % off incluido` : ''}</span><b class="num">${C.plata(total())}</b></div></div>`;

  function pasoDatos() {
    return `<div class="rv-datos"><div class="rv-caja">
        <h3 class="rv-sub">Tu reserva</h3>${resumen()}</div>
      <div class="rv-caja"><h3 class="rv-sub">Tus datos</h3>
        <form id="rv-form" class="form rv-form" novalidate>
          <div class="campo ancho"><label for="rv-nom">Nombre y apellido</label><input id="rv-nom" name="nombre" maxlength="40" autocomplete="name"></div>
          <div class="campo ancho"><label for="rv-tel">WhatsApp</label><input id="rv-tel" name="tel" maxlength="25" inputmode="tel" autocomplete="tel" placeholder="Por ejemplo 294 455-1234"></div>
          <p class="muted ancho">Te escribimos para la prueba de talles: el equipo se retira el día que te lo probás.</p>
          <div class="campo ancho"><span class="error" id="rv-err" role="alert"></span></div>
          <div class="ancho">${C.btn('Confirmar reserva', { submit: true })}</div>
        </form></div></div>`;
  }

  function hecho(h) {
    return `<div class="rv-caja rv-listo"><span class="rv-check">${C.icono('check', 34)}</span>
      <h2>Listo, ${esc(C.primerNombre(h.nombre))}: te esperamos</h2>
      <p class="muted">Del ${esc(h.desde)} al ${esc(h.hasta)}. Te escribimos por WhatsApp para la prueba de talles.</p>
      <div class="rv-mini">${h.items.map(([id, n]) => { const p = prod(id); return p ? `<span>${foto(p.g, p.foto, 'chica')}<b>${n} × ${esc(p.nombre)}</b><small class="muted">${esc(p.g.nombre)}</small></span>` : ''; }).join('')}</div>
      <p class="rv-total num">${C.plata(h.total)}</p>
      <div class="acciones">${C.btn('Hacer otra reserva', { accion: 'rv-otra' })}</div></div>`;
  }

  C.V.reservar = () => {
    const v = rv(), paso = v.hecho ? 4 : v.paso;
    const cuerpo = paso === 4 ? hecho(v.hecho) : paso === 3 ? pasoDatos() : paso === 2 ? pasoEquipos() : pasoFechas();
    const titulo = ['', 'Elegí tus fechas', 'Elegí tus equipos', 'Confirmá tu reserva', ''][paso];
    return `${C.cliente && C.sitioNav ? C.sitioNav('reservar') : ''}<div class="rv">
      <header class="rv-hero"><div class="rv-hero-txt"><small>${esc(C.marcaRental())}</small><h1>Temporada <span>${ANIO}</span></h1></div>${barraPasos(paso)}</header>
      ${titulo ? `<h2 class="rv-h">${titulo}</h2>` : ''}${cuerpo}
    </div>${C.cliente && C.sitioPie ? C.sitioPie() : ''}`;
  };

  const ir = (p) => { const v = rv(); v.paso = p; C.guardar(); C.render(); document.querySelector('#vista').scrollTop = 0; };
  C.acciones['rv-paso'] = (d) => {
    const p = +d.p;
    if (p >= 2 && !rv().desde) return C.aviso('Elegí primero los días');
    if (p >= 3 && !unidades()) return C.aviso('Agregá al menos un equipo');
    ir(p);
  };
  C.acciones['rv-mes'] = (d) => { const v = rv(); v.mes = Math.min(MES0 + MESES.length - 2, Math.max(MES0, v.mes + +d.k)); C.guardar(); C.render(); };
  C.acciones['rv-dia'] = (d) => {
    const v = rv();
    if (d.d < HOY_ISO) return;
    if (!v.desde || v.hasta || d.d < v.desde) { v.desde = d.d; v.hasta = ''; } else v.hasta = d.d;
    if (v.hasta && dif(v.desde, v.hasta) > 29) { v.hasta = ''; C.aviso('Hasta 30 días por reserva'); }
    C.guardar(); C.render();
  };
  C.acciones['rv-filtro'] = (d) => { if (TIPOS.some(([t]) => t === d.t)) { rv().filtro = d.t; C.guardar(); C.render(); } };
  C.acciones['rv-ver'] = (d) => {
    const p = prod(d.id); if (!p) return;
    const dd = dias(), desc = descuento(dd);
    C.modal(`<div class="rv-detalle">${foto(p.g, p.foto, 'grande')}
      ${p.t === 'completo' ? `<div class="rv-piezas">${PIEZAS.map(([pz, nom]) => `<figure>${foto(p.g, pz)}<figcaption>${esc(nom)}</figcaption></figure>`).join('')}</div>` : ''}
      <div class="rv-det-txt"><span class="rv-gama-n">${C.marca(p.g.id)}</span><h3>${esc(p.nombre)}</h3><p class="muted">${esc(p.incluye)} · ${esc(p.g.lema)}</p></div>
      <table class="rv-precios"><tbody>
        <tr><td>Precio por día</td><td class="num">${C.plata(p.dia)}</td></tr>
        <tr><td>Días</td><td class="num">${dd} (${rango()})</td></tr>
        <tr><td>Descuento por días</td><td class="num rv-off">${desc ? `${desc} %` : 'Desde 3 días'}</td></tr>
        <tr class="rv-neto"><td>Total por persona</td><td class="num">${C.plata(totalDe(p))}</td></tr>
      </tbody></table>
      <div class="acciones">${C.btn('Agregar', { accion: 'rv-elegir', data: { id: p.id } })}<button type="button" class="btn fan" data-cerrar>Cerrar</button></div></div>`);
  };
  const sumar = (id, k) => {
    const v = rv(); if (!prod(id)) return;
    const n = (v.cant[id] || 0) + k;
    if (k > 0 && unidades() >= TOPE) { C.aviso(`Hasta ${TOPE} equipos por reserva`); return; }
    if (n > 0) v.cant[id] = n; else delete v.cant[id];
    C.guardar(); C.render();
  };
  C.acciones['rv-mas'] = (d) => sumar(d.id, 1);
  C.acciones['rv-menos'] = (d) => sumar(d.id, -1);
  C.acciones['rv-elegir'] = (d) => { C.cerrarModal(); sumar(d.id, 1); };
  C.acciones['rv-otra'] = () => { S.ui.rv = null; C.guardar(); C.render(); };
  C.acciones['rv-enlace'] = () => {
    const url = location.href.split('#')[0].split('?')[0] + '?cliente#/reservar';
    C.modal(`<h3>Enlace para clientes</h3><p class="modal-sub">Ponelo en Instagram, en WhatsApp o en un QR en el mostrador. El cliente ve solo esta pantalla.</p>
      <div class="campo"><input readonly value="${esc(url)}" id="rv-url"></div>
      <div class="acciones" style="margin-top:14px">${C.btn('Abrir como cliente', { href: url })}<button class="btn fan" data-cerrar>Cerrar</button></div>`);
  };

  C.formularios['rv-form'] = (fd) => {
    const v = rv(), el = document.querySelector('#rv-err'), fallo = (t) => { if (el) el.textContent = t; return t; };
    const t = (k) => String(fd.get(k) || '').trim().replace(/\s+/g, ' ');
    const nombre = t('nombre'), tel = t('tel');
    if (!unidades()) return fallo('Agregá al menos un equipo');
    if (!v.desde) return fallo('Elegí los días');
    if (nombre.length < 2) return fallo('Poné tu nombre');
    if (tel.replace(/\D/g, '').length < 8 || !/^[0-9+()\-\s]+$/.test(tel)) return fallo('Poné un WhatsApp válido');
    const desde = v.desde, hasta = v.hasta || v.desde, ps = [], sueltos = [];
    // Completos y esquís llevan un número de equipo por persona; botas y cascos sueltos van como nota del grupo
    elegidos().forEach(({ p, n }) => {
      if (p.t === 'completo' || p.t === 'esquis') for (let i = 0; i < n; i++) ps.push({ nombre: ps.length ? `Persona ${ps.length + 1}` : nombre, tipo: 'Esquí', gama: p.g.id, nivel: '', desde, hasta });
      else sueltos.push(`${n} × ${p.nombre.toLowerCase()} ${p.g.nombre.toLowerCase()}`);
    });
    if (!ps.length) ps.push({ nombre, tipo: 'Esquí', gama: elegidos()[0].p.g.id, nivel: '', desde, hasta, soloAccesorios: true });
    const { g, rs } = C.crearReservas({ nombre, contacto: nombre, tel, origen: 'Otros', ciudad: '', canal: C.cliente ? 'Web (fotos)' : 'Mostrador', nota: sueltos.length ? 'También: ' + sueltos.join(', ') : '' }, ps);
    rs.forEach((r) => r.personas.forEach((p, k) => { if (k || p.nombre !== nombre) p.porCompletar = true; }));
    rs[0].total = total(); // mismas fechas para todos: un solo tramo; guarda el precio que vio el cliente (con descuento, esquís sueltos y accesorios)
    v.hecho = { nombre: g.nombre, items: Object.entries(v.cant), total: total(), desde: deIso(desde), hasta: deIso(hasta) };
    v.cant = {}; v.desde = v.hasta = ''; v.paso = 1;
    C.guardar(); C.render(); document.querySelector('#vista').scrollTop = 0;
  };

  // Lo que usa el asistente para llenar el mismo carrito
  C.rv = { estado: rv, productos, prod, totalDe, total, dias, descuento, rango, unidades, elegidos, ANIO, HOY_ISO,
    confirmar: (nombre, tel) => C.formularios['rv-form']({ get: (k) => ({ nombre, tel })[k] }) };
})(window.CUADRA);
