// Reservar: la entrada principal, para el cliente (desde el enlace ?cliente o un QR) y para el mostrador.
// La gente no lee: se elige mirando fotos. Tres pasos en una sola pantalla: equipo, días y datos.
(function (C) {
  const { S, D, esc } = C;
  const ANIO = '2026', DESDE_ISO = '2026-07-18', DIAS_VISTA = 14, TOPE = 20;
  const PIEZAS = [['esquis', 'Esquís', 'esqui'], ['botas', 'Botas', 'botas'], ['casco', 'Casco', 'casco']];

  const iso = (k) => new Date(Date.parse(DESDE_ISO) + k * 864e5).toISOString().slice(0, 10);
  const deIso = (s) => s.slice(8) + '/' + s.slice(5, 7);
  const dif = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const rv = () => (S.ui.rv = S.ui.rv || { cant: {}, desde: '', hasta: '', hecho: null });
  const personas = () => Object.values(rv().cant).reduce((s, n) => s + n, 0);
  const dias = () => (rv().desde ? dif(rv().desde, rv().hasta || rv().desde) + 1 : 0);
  const porDia = () => D.gamas.reduce((s, g) => s + g.tarifa * (rv().cant[g.id] || 0), 0);

  // Foto con respaldo: si falta el archivo, queda el dibujo del equipo en el color de la gama
  const foto = (g, pieza, cls = '') => `<div class="rv-foto ${cls} f-${g.id}"><img src="assets/gamas/${g.foto}-${pieza}.jpg" alt="${esc(g.nombre)}" loading="lazy" onerror="this.parentNode.classList.add('sin-foto');this.remove()"><span class="rv-dibujo">${PIEZAS.filter(([p]) => pieza === 'kit' || p === pieza).map(([, , ic]) => C.icono(ic, 34)).join('')}</span></div>`;

  function tarjeta(g) {
    const n = rv().cant[g.id] || 0;
    return `<article class="rv-gama${n ? ' on' : ''}">
      <button type="button" class="rv-ver" data-accion="rv-ver" data-g="${g.id}" aria-label="Ver de cerca ${esc(g.nombre)}">${foto(g, 'kit')}<span class="rv-lupa">${C.icono('buscar', 16)}Ver de cerca</span></button>
      <div class="rv-gama-txt"><b>${C.marca(g.id)}</b><span class="rv-lema">${esc(g.lema)}</span>
        <span class="rv-precio num">${C.plata(g.tarifa)}<small> por día</small></span></div>
      <div class="rv-cant">${n
        ? `${C.btn('−', { accion: 'rv-menos', tipo: 'sec', data: { g: g.id } })}<b class="num">${n}</b>${C.btn('+', { accion: 'rv-mas', tipo: 'sec', data: { g: g.id } })}<span class="muted">${n === 1 ? 'persona' : 'personas'}</span>`
        : C.btn('Elegir', { accion: 'rv-mas', data: { g: g.id } })}</div>
    </article>`;
  }

  function calendario() {
    const v = rv();
    return `<div class="rv-dias" role="group" aria-label="Días">${Array.from({ length: DIAS_VISTA }, (_, k) => {
      const d = iso(k), dt = new Date(d + 'T12:00:00');
      const on = v.desde && d >= v.desde && d <= (v.hasta || v.desde);
      const borde = d === v.desde || d === v.hasta;
      return `<button type="button" data-accion="rv-dia" data-d="${d}" class="${on ? 'on' : ''}${borde ? ' borde' : ''}" aria-pressed="${!!on}"><small>${DIAS[dt.getDay()]}</small><b class="num">${dt.getDate()}</b></button>`;
    }).join('')}</div>`;
  }

  function hecho(h) {
    return C.panel({ cuerpo: `<div class="rv-listo"><span class="rv-check">${C.icono('check', 34)}</span>
      <h2>Listo, ${esc(C.primerNombre(h.nombre))}: te esperamos</h2>
      <div class="rv-mini">${h.items.map(([gid, n]) => { const g = C.gama(gid); return `<span>${foto(g, 'kit', 'chica')}<b>${n} × ${esc(g.nombre)}</b></span>`; }).join('')}</div>
      <p class="rv-total num">${C.plata(h.total)}</p><p class="muted">Del ${esc(h.desde)} al ${esc(h.hasta)}. Te escribimos por WhatsApp para la prueba de talles.</p>
      <div class="acciones">${C.btn('Hacer otra reserva', { accion: 'rv-otra' })}${!C.cliente && C.visible('reservas') ? C.btn('Ver en Reservas', { href: '#/reservas/proximos', tipo: 'sec' }) : ''}</div></div>` });
  }

  C.V.reservar = () => {
    const v = rv();
    if (v.hecho) return hecho(v.hecho);
    const n = personas(), d = dias();
    const paso2 = n > 0, paso3 = paso2 && d > 0;
    return `<div class="rv">
      <section class="rv-paso"><h2 class="rv-h">Elegí tu equipo</h2>
        <div class="rv-gamas">${D.gamas.map(tarjeta).join('')}</div></section>
      <section class="rv-paso${paso2 ? '' : ' apagado'}" aria-disabled="${!paso2}"><h2 class="rv-h">Qué días</h2>${calendario()}
        <p class="muted rv-ayuda">${v.desde ? (v.hasta ? `${d} ${d === 1 ? 'día' : 'días'}` : 'Tocá el último día') : 'Tocá el primer día'}</p></section>
      <section class="rv-paso${paso3 ? '' : ' apagado'}" aria-disabled="${!paso3}"><h2 class="rv-h">Tus datos</h2>
        <form id="rv-form" class="form" novalidate>
          <div class="campo"><label for="rv-nom">Nombre</label><input id="rv-nom" name="nombre" maxlength="40" autocomplete="name" ${paso3 ? '' : 'disabled'}></div>
          <div class="campo"><label for="rv-tel">WhatsApp</label><input id="rv-tel" name="tel" maxlength="25" inputmode="tel" autocomplete="tel" ${paso3 ? '' : 'disabled'}></div>
          <div class="campo ancho"><span class="error" id="rv-err" role="alert"></span></div>
          <div class="rv-pie ancho"><div><span class="muted">${n} ${n === 1 ? 'persona' : 'personas'} · ${d || '—'} ${d === 1 ? 'día' : 'días'}</span><b class="num">${C.plata(porDia() * (d || 1))}</b></div>
            ${C.btn('Reservar', { submit: true })}</div>
        </form></section>
    </div>`;
  };
  C.cab.reservar = () => (C.cliente ? '' : C.btn('Enlace para clientes', { accion: 'rv-enlace', tipo: 'sec' }));

  C.acciones['rv-ver'] = (d) => {
    const g = C.gama(d.g); if (!g) return;
    C.modal(`<div class="rv-detalle">${foto(g, 'kit', 'grande')}
      <div class="rv-piezas">${PIEZAS.map(([p, nom]) => `<figure>${foto(g, p)}<figcaption>${esc(nom)}</figcaption></figure>`).join('')}</div>
      <div class="rv-detalle-pie"><div><b>${C.marca(g.id)}</b><span class="rv-precio num">${C.plata(g.tarifa)}<small> por día</small></span></div>
        ${C.btn('Elegir', { accion: 'rv-elegir', data: { g: g.id } })}<button class="btn fan" data-cerrar>Cerrar</button></div></div>`);
  };
  const sumar = (gid, k) => {
    const v = rv(), n = (v.cant[gid] || 0) + k;
    if (k > 0 && personas() >= TOPE) { C.aviso(`Hasta ${TOPE} personas por reserva`); return; }
    if (n > 0) v.cant[gid] = n; else delete v.cant[gid];
    C.guardar(); C.render();
  };
  C.acciones['rv-mas'] = (d) => sumar(d.g, 1);
  C.acciones['rv-menos'] = (d) => sumar(d.g, -1);
  C.acciones['rv-elegir'] = (d) => { C.cerrarModal(); if (!rv().cant[d.g]) sumar(d.g, 1); };
  C.acciones['rv-dia'] = (d) => {
    const v = rv();
    if (!personas()) return;
    if (!v.desde || v.hasta || d.d < v.desde) { v.desde = d.d; v.hasta = ''; } else v.hasta = d.d;
    if (v.hasta && dif(v.desde, v.hasta) > 29) { v.hasta = ''; C.aviso('Hasta 30 días por reserva'); }
    C.guardar(); C.render();
  };
  C.acciones['rv-otra'] = () => { S.ui.rv = null; C.guardar(); C.render(); };
  C.acciones['rv-enlace'] = () => {
    const url = location.href.split('#')[0].split('?')[0] + '?cliente#/reservar';
    C.modal(`<h3>Enlace para clientes</h3><p class="modal-sub">Ponelo en Instagram, en WhatsApp o en un QR en el mostrador. El cliente ve solo esta pantalla.</p>
      <div class="campo"><input readonly value="${esc(url)}" id="rv-url"></div>
      <div class="acciones" style="margin-top:14px">${C.btn('Abrir como cliente', { href: url })}<button class="btn fan" data-cerrar>Cerrar</button></div>`);
  };

  C.formularios['rv-form'] = (fd) => {
    const v = rv(), el = document.querySelector('#rv-err'), fallo = (t) => { if (el) el.textContent = t; };
    const t = (k) => String(fd.get(k) || '').trim().replace(/\s+/g, ' ');
    const nombre = t('nombre'), tel = t('tel');
    if (!personas()) return fallo('Elegí al menos un equipo');
    if (!v.desde) return fallo('Elegí los días');
    if (nombre.length < 2) return fallo('Poné tu nombre');
    if (tel.replace(/\D/g, '').length < 8 || !/^[0-9+()\-\s]+$/.test(tel)) return fallo('Poné un WhatsApp válido');
    const desde = v.desde, hasta = v.hasta || v.desde, ps = [];
    D.gamas.forEach((g) => { for (let i = 0; i < (v.cant[g.id] || 0); i++) ps.push({ nombre: ps.length ? `Persona ${ps.length + 1}` : nombre, tipo: 'Esquí', gama: g.id, nivel: '', desde, hasta }); });
    const { g, rs } = C.crearReservas({ nombre, contacto: nombre, tel, origen: 'Otros', ciudad: '', canal: C.cliente ? 'Web (fotos)' : 'Mostrador' }, ps);
    rs.forEach((r) => r.personas.forEach((p, k) => { if (k || p.nombre !== nombre) p.porCompletar = true; }));
    v.hecho = { nombre: g.nombre, items: Object.entries(v.cant), total: porDia() * dias(), desde: deIso(desde), hasta: deIso(hasta) };
    v.cant = {}; v.desde = v.hasta = '';
    C.guardar(); C.render(); document.querySelector('#vista').scrollTop = 0;
  };
})(window.CUADRA);
