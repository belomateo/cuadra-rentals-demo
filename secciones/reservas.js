// Reservas de Cuadra · Rentals: hoy, todas (con buscador al toque), la ficha de cada reserva (entregar, devolver todo,
// pagos, garantía y avisos al cliente), próximos días, lista de espera, reserva por audio y la reserva nueva en una pantalla.
(function (C) {
  const { S, D, esc, norm } = C;
  const HOY = '18/07', ANIO = '2026', MIN_ISO = '2026-07-18', MAX_ISO = '2026-09-30', CORTE = 8;
  const TIPOS = ['Esquí', 'Snowboard'], NIVELES = ['Principiante', 'Intermedio', 'Avanzado'];
  const ORIGENES = D.origenes.map((o) => o[0]);
  let uid = 0;

  // ---------- Helpers ----------
  const min = (hhmm) => { const [h, m] = String(hhmm).split(':'); return +h * 60 + +m; };
  const nPers = (n) => `${n} ${n === 1 ? 'persona' : 'personas'}`;
  const aIso = (f) => { const [d, m] = f.split('/'); return `${ANIO}-${m}-${d}`; };
  const deIso = (s) => s.slice(8) + '/' + s.slice(5, 7);
  const dif = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const sig = (pre, lista) => pre + (Math.max(0, ...lista.map((x) => parseInt(String(x.id).slice(pre.length), 10) || 0)) + 1);
  const personasDe = (gid) => C.reservasDe(gid).reduce((s, r) => s + r.personas.length, 0);
  const ocupados = (t) => t.reservas.reduce((s, id) => s + (C.reserva(id) ? C.reserva(id).personas.length : 0), 0);
  const opts = (arr, sel) => arr.map((x) => `<option ${x === sel ? 'selected' : ''}>${esc(x)}</option>`).join('');
  const campo = (lbl, ctl, cls = '') => { const id = 'rc' + (++uid); return `<div class="campo ${cls}"><label for="${id}">${lbl}</label>${ctl(id)}</div>`; };
  const ir = (hash) => { if (location.hash === hash) C.render(); else location.hash = hash; };
  const yJunta = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} y ${a[a.length - 1]}` : a[0] || '');
  // Equipos de esta reserva que todavía están afuera
  const afuera = (r) => r.personas.map((p, k) => [p, k, p.equipo && C.equipo(p.equipo)]).filter(([p, , e]) => e && !p.devuelto && e.reserva === r.id && e.estado === 'alquilado');
  // Lista larga: corta en CORTE filas y deja un «Ver todas» (no corta para esconder solo 1 o 2). filas = html de cada fila
  const cortar = (filas, clave, todas) => (todas || S.ui[clave] || filas.length <= CORTE + 2 ? filas.join('')
    : `${filas.slice(0, CORTE).join('')}<button type="button" class="mas-link" data-accion="res-todas" data-clave="${clave}">Ver todas (${filas.length})</button>`);
  const errorFechas = (a, b) => {
    const ok = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
    if (!ok(a) || !ok(b)) return 'completá las dos fechas';
    if (a < MIN_ISO) return 'la entrada no puede ser anterior a hoy';
    if (b < a) return 'la salida no puede ser antes de la entrada';
    if (b > MAX_ISO) return 'las fechas llegan hasta fin de septiembre';
    if (dif(a, b) > 29) return 'el alquiler no puede pasar de 30 días';
    return '';
  };
  const nuevaPersona = (p) => ({ nombre: p.nombre, tipo: p.tipo, gama: p.gama, nivel: p.nivel, altura: null, peso: null, calzado: null, equipo: null, pago: 'Pendiente', contrato: false, fijacion: false, devuelto: false });
  // Prueba de equipos: el grupo viene a probarse la tarde anterior o esa mañana, y ahí se completan nombres y talles
  const pruebaHoy = (gid) => C.reservasDe(gid).find((r) => r.estado === 'manana' && r.prueba && r.prueba.dia === HOY);
  const cuandoPrueba = (pr) => `Prueba ${pr.dia === HOY ? 'hoy' : 'el ' + pr.dia} a las ${pr.hora}`;

  // ---------- Plata, garantía y avisos de cada reserva ----------
  // Lo pagado sale de cada persona (lo que pagó al reservar) y de lo que se cobró después en el local
  const pagado = (r) => r.personas.filter((p) => p.pago && p.pago !== 'Pendiente').reduce((s, p) => s + C.montoPersona(r, p), 0) + (r.cobros || []).reduce((s, c) => s + c.monto, 0);
  const falta = (r) => Math.max(0, C.montoReserva(r) - pagado(r));
  const garDe = (r) => S.garantias.find((x) => x.reserva === r.id);
  const retenida = (g) => !!g && (g.estado === 'retenida' || g.estado === 'vence_hoy');
  const daniosDe = (g) => (g ? g.danios || (g.danio ? [g.danio] : []) : []);
  const enUso = (r) => r.estado === 'en_curso' || r.estado === 'devuelve_hoy'; // ya tienen el equipo: se puede devolver
  const conectada = (id) => (S.integraciones.find((i) => i.id === id) || {}).estado === 'conectada';
  // Los avisos al cliente van por mail si dejó uno; si no, por WhatsApp (en la demo se simulan)
  const canal = (g) => (!g ? '' : g.email && conectada('correo') ? 'mail' : g.tel && conectada('whatsapp') ? 'WhatsApp' : '');
  const destino = (g, por) => (por === 'mail' ? g.email : g.tel);
  const avisar = (r, tipo) => { const por = canal(C.grupo(r.grupo)); if (por) (r.avisos = r.avisos || []).push({ tipo, por, hora: C.ahora() }); return por; };
  const ESTADOS = { retira_hoy: ['Retira hoy', 'info'], devuelve_hoy: ['Devuelve hoy', 'aviso'], en_curso: ['En curso', ''], devuelta: ['Terminada', 'ok'] };
  const estadoDe = (r) => {
    if (ESTADOS[r.estado]) return ESTADOS[r.estado];
    if ((C.grupo(r.grupo) || {}).canal === 'Web (fotos)' && !r.prueba) return ['Nueva · desde la web', 'ok'];
    if (r.prueba && r.prueba.dia === HOY) return [`Prueba hoy ${r.prueba.hora}`, 'info'];
    return [r.desde === '19/07' ? 'Retira mañana' : `Retira el ${r.desde}`, ''];
  };
  const CANALES = { 'Web (fotos)': 'la web', Web: 'la web', 'WhatsApp (audio)': 'un audio de WhatsApp', WhatsApp: 'WhatsApp', Instagram: 'Instagram', Mostrador: 'el mostrador' };

  // ---------- Pestañas ----------
  const ALIAS = { grupos: 'hoy', transfers: 'hoy', agenda: 'proximos' };
  const PARTES = ['hoy', 'todas', 'proximos', 'espera', 'audio'];
  C.V.reservas = (param) => {
    if (param === 'nueva') return vistaNueva();
    const r = C.reserva(param), q = (S.ui.resQ || '').trim();
    const clave = r || q ? 'todas' : PARTES.includes(param) ? param : ALIAS[param] || 'hoy';
    const tabs = C.subtabs('reservas', clave, [['hoy', 'Hoy'], ['todas', 'Todas', S.reservas.length], ['proximos', 'Próximos días'], ['espera', 'Lista de espera', S.espera.length], ['audio', 'Por audio']]);
    if (r) return tabs + vistaFicha(r);
    return tabs + buscador() + (clave === 'todas' ? vistaTodas() : ({ hoy: vistaHoy, proximos: vistaProximos, espera: vistaEspera, audio: vistaAudio })[clave]());
  };
  C.cab.reservas = (param) => (param === 'nueva' ? '' : `<a class="btn sec" href="?cliente#/reservar" target="_blank" rel="noopener">${C.icono('reservar', 16)}Reserva con fotos</a>${C.btn('Enlace para clientes', { accion: 'rv-enlace', tipo: 'sec' })}${C.puede('reservar') ? C.btn('Nueva reserva', { accion: 'res-nueva', icono: 'mas' }) : ''}`);
  C.acciones['res-todas'] = (d) => { S.ui[d.clave] = true; C.guardar(); C.render(); };

  // Buscador de arriba: se escribe y aparecen al toque las reservas que coinciden, en cualquier parte
  const buscador = () => `<div class="res-buscador">${C.icono('buscar', 18)}<input id="res-q" type="search" data-busca="resQ" value="${esc(S.ui.resQ || '')}" placeholder="Buscá una reserva: nombre, teléfono, mail o número de equipo" aria-label="Buscar reserva" autocomplete="off">${S.ui.resQ ? C.btn('Borrar', { accion: 'res-q-borrar', tipo: 'fan', chico: true }) : ''}</div>`;
  C.acciones['res-q-borrar'] = () => { S.ui.resQ = ''; C.guardar(); C.render(); const i = document.getElementById('res-q'); if (i) i.focus(); };
  // Tocar otra parte de Reservas borra la búsqueda; «Todas» y las fichas la conservan para volver a los resultados
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('.subtabs a[href^="#/reservas/"]');
    if (!a || !S.ui.resQ || /\/todas$/.test(a.getAttribute('href'))) return;
    S.ui.resQ = ''; C.guardar();
    if (location.hash === a.getAttribute('href')) C.render();
  });

  // ---------- Hoy ----------
  function filaPersona(r, p, k, cls = 'sub') {
    const e = p.equipo && C.equipo(p.equipo), hecha = p.devuelto || r.estado === 'devuelta', puede = C.puede('asignar') && !hecha;
    const datos = [p.tipo, p.nivel, p.altura ? `${p.altura} cm` : '', p.peso ? `${p.peso} kg` : '', p.calzado ? `calzado ${p.calzado}` : ''].filter(Boolean);
    if (!p.altura && !p.peso && !p.calzado) datos.push('sin medidas');
    const mano = { accion: 'res-asignar', chico: true, data: { r: r.id, k } };
    let acc = '';
    if (puede) acc = p.porCompletar ? C.btn('Completar', { accion: 'res-datos', chico: true, data: { r: r.id, k } })
      : !p.contrato ? C.btn('Firmar', { accion: 'res-firmar', chico: true, data: { r: r.id, k } })
        : !e ? C.btn('Asignar equipo', mano)
          : r.estado === 'devuelve_hoy' ? '' : C.btn('Cambiar', Object.assign({ tipo: 'sec' }, mano));
    return C.fila({
      cls, lead: C.avatar(p.nombre, 28), titulo: esc(p.nombre), meta: `${C.marca(p.gama)} · ${esc(datos.join(' · '))}`, acc,
      lado: hecha ? C.estado('Devuelta') + (e ? C.placa(e.n) : '')
        : p.porCompletar ? C.estado('Faltan nombre y talles', 'aviso') + '<span class="muted">Sin equipo</span>'
          : C.estado(p.contrato ? 'Firmó' : 'Falta firmar', p.contrato ? 'ok' : 'aviso') + (e ? C.placa(e.n) : '<span class="muted">Sin equipo</span>')
    });
  }

  function filasGrupo(g) {
    const rs = C.reservasDe(g.id), abierto = S.ui.grupoAbierto === g.id, multi = rs.length > 1;
    const vivas = rs.filter((r) => r.estado !== 'devuelta').flatMap((r) => r.personas.filter((p) => !p.devuelto));
    const conTabla = vivas.filter((p) => p.equipo).length;
    const devuelve = rs.some((r) => r.estado === 'devuelve_hoy'), retira = rs.some((r) => r.estado === 'retira_hoy');
    const porDevolver = rs.filter((r) => r.estado === 'devuelve_hoy').reduce((s, r) => s + afuera(r).length, 0);
    const desde = rs.map((r) => r.desde).sort((a, b) => aIso(a).localeCompare(aIso(b)))[0];
    const hasta = rs.map((r) => r.hasta).sort((a, b) => aIso(b).localeCompare(aIso(a)))[0];
    const enLocal = S.espera.some((e) => e.grupo === g.id), prueba = pruebaHoy(g.id);
    const lado = !vivas.length ? C.estado('Devuelto', 'ok')
      : devuelve && porDevolver ? C.estado(`${porDevolver} por devolver`, 'aviso')
        : prueba ? C.estado(`Prueba ${prueba.prueba.hora} · ${conTabla} de ${vivas.length} listas`, conTabla === vivas.length ? 'ok' : 'info')
          : C.estado(`${conTabla} de ${vivas.length} con equipo`, conTabla === vivas.length ? 'ok' : 'aviso');
    const alternar = (txt, tipo) => C.btn(abierto ? 'Cerrar' : txt, { accion: 'res-abrir', tipo: abierto ? 'fan' : tipo, chico: true, data: { id: g.id } });
    let acc;
    if (devuelve && porDevolver && C.puede('asignar')) acc = C.btn('Recibir', { accion: 'res-recibir', chico: true, data: { g: g.id } }) + alternar('Ver', 'fan');
    else if ((retira || prueba) && C.puede('asignar')) acc = alternar(retira ? 'Entregar' : 'Atender prueba', '');
    else acc = alternar('Ver', 'sec');
    let html = C.fila({
      lead: C.avatar(g.nombre, 34), titulo: esc(g.nombre) + (enLocal ? ` ${C.etiqueta('En el local', 'aviso')}` : ''),
      meta: [nPers(personasDe(g.id)), `${desde} al ${hasta}`, g.origen].filter(Boolean).map(esc).join(' · '), lado, acc
    });
    if (abierto) {
      if (multi) html += `<div class="res-nota">${C.nota(`Van en días distintos: quedan en ${rs.length} reservas del mismo grupo.`)}</div>`;
      html += rs.map((r) => (multi ? `<div class="res-tramo">${esc(r.desde)} al ${esc(r.hasta)} · ${nPers(r.personas.length)}</div>` : '')
        + r.personas.map((p, k) => filaPersona(r, p, k)).join('') + filaExtras(r)
        + `<a class="mas-link" href="#/reservas/${esc(r.id)}">Ver la reserva: pagos, garantía y avisos</a>`).join('');
    }
    return html;
  }

  function vistaHoy() {
    const abierto = S.ui.grupoAbierto;
    const rango = (g) => {
      const est = C.reservasDe(g.id).map((r) => r.estado);
      return g.id === abierto ? 0 : S.espera.some((e) => e.grupo === g.id) ? 1 : est.includes('retira_hoy') ? 2 : pruebaHoy(g.id) ? 3 : est.includes('devuelve_hoy') ? 4 : est.includes('en_curso') ? 5 : 6;
    };
    const grupos = S.grupos.filter((g) => g.id === abierto || pruebaHoy(g.id) || C.reservasDe(g.id).some((r) => r.estado !== 'manana')).sort((a, b) => rango(a) - rango(b));
    const filas = grupos.map(filasGrupo);
    const transfers = S.transfers.map((t) => {
      const chofer = S.personal.find((p) => p.id === t.chofer), hecho = t.estado === 'hecho';
      return C.fila({
        lead: C.icono('combi', 20), titulo: `${esc(t.hora)} · ${esc(t.desde)} a ${esc(t.hacia)}`,
        meta: `${esc(chofer ? chofer.nombre : 'Sin chofer')} · ${ocupados(t)} de ${t.lugares} lugares`,
        lado: hecho ? C.estado('Hecho', 'ok') : C.estado('Próximo', 'info'),
        acc: hecho ? '' : C.btn('Marcar hecho', { accion: 'res-transfer-hecho', tipo: 'sec', chico: true, data: { id: t.id } })
      });
    });
    return C.panel({ titulo: 'Grupos de hoy', sinPad: true, cuerpo: filas.length ? `<div class="lista">${cortar(filas, 'resTodasHoy')}</div>` : C.vacio('Hoy no hay grupos.') })
      + C.panel({ titulo: 'Transfers de hoy', sinPad: true, cuerpo: transfers.length ? `<div class="lista">${transfers.join('')}</div>` : C.vacio('Hoy no hay transfers.') });
  }

  C.acciones['res-abrir'] = (d) => { S.ui.grupoAbierto = S.ui.grupoAbierto === d.id ? null : d.id; C.guardar(); C.render(); };
  C.acciones['res-transfer-hecho'] = (d) => {
    const t = S.transfers.find((x) => x.id === d.id); if (!t) return;
    t.estado = 'hecho'; C.guardar(); C.render(); C.aviso(`Transfer de las ${t.hora} hecho`);
  };
  C.acciones['res-firmar'] = (d) => {
    const r = C.reserva(d.r), p = r && r.personas[+d.k];
    if (!p || !C.puede('asignar')) return;
    C.firmar(r.id, +d.k); C.render(); C.aviso(`${C.primerNombre(p.nombre)} firmó el contrato`);
  };

  // ---------- Extras: lo que se llevan de más en el local, con el total al instante (no en comentarios) ----------
  const puedeSumar = () => C.puede('asignar') || C.puede('reservar');
  const alquiler = (r) => r.personas.reduce((s, p) => s + C.montoPersona(r, p), 0);
  const unidad = (x) => (x.por === 'día' ? 'por día' : 'cada una');
  function filaExtras(r) {
    const ex = r.extras || [];
    return C.fila({
      cls: 'sub', lead: `<span class="res-ex-ic">${C.icono('mas', 16)}</span>`, titulo: 'Extras',
      meta: ex.length ? esc(ex.map((x) => x.nombre + (x.cant > 1 ? ` ×${x.cant}` : '')).join(' · ')) : 'Nada sumado todavía',
      lado: `<span class="num"><b>${C.plata(C.montoReserva(r))}</b><span class="muted"> total</span></span>`,
      acc: puedeSumar() && r.estado !== 'devuelta' ? C.btn('Sumar', { accion: 'res-extras', tipo: 'sec', chico: true, data: { r: r.id } }) : ''
    });
  }
  function modalExtras(rid, foco) {
    const r = C.reserva(rid), g = r && C.grupo(r.grupo); if (!r) return;
    const ex = r.extras || [], suma = ex.reduce((s, x) => s + C.montoExtra(r, x), 0);
    const filas = ex.map((x, i) => C.fila({
      titulo: esc(x.nombre), meta: `${C.plata(x.precio)} ${unidad(x)}${x.por === 'día' ? ` · ${r.dias} días` : ''}`,
      lado: `<span class="num">${C.plata(C.montoExtra(r, x))}</span>`,
      acc: `<span class="res-ex-cant">${C.btn('−', { accion: 'res-extra-menos', tipo: 'sec', chico: true, data: { r: r.id, i } })}<b class="num">${x.cant}</b>${C.btn('+', { accion: 'res-extra-mas', tipo: 'sec', chico: true, data: { r: r.id, i } })}</span>`
    })).join('');
    C.modal(`<h3>Sumar a la reserva</h3><p class="modal-sub">${esc(g ? g.nombre : 'Reserva')} · ${esc(r.desde)} al ${esc(r.hasta)} · ${r.dias} días</p>
      <div class="res-ex-total"><span>Total de la reserva</span><b class="num">${C.plata(C.montoReserva(r))}</b>
        <span class="muted">Alquiler ${C.plata(alquiler(r))} + extras ${C.plata(suma)}</span></div>
      <div class="res-ex-chips">${D.extras.map((x) => `<button type="button" data-accion="res-extra-mas" data-r="${esc(r.id)}" data-id="${x.id}"><b>+ ${esc(x.nombre)}</b><span>${C.plata(x.precio)} ${unidad(x)}</span></button>`).join('')}</div>
      ${filas ? `<div class="lista res-modal-lista">${filas}</div>` : ''}
      <form id="res-form-extra" class="form" novalidate><input type="hidden" name="r" value="${esc(r.id)}">
        ${campo('Otra cosa', (id) => `<input id="${id}" name="nombre" maxlength="40" placeholder="Ej: Mochila" autocomplete="off">`)}
        ${campo('Precio total', (id) => `<input id="${id}" name="precio" inputmode="numeric" maxlength="9" placeholder="Ej: 20000" autocomplete="off">`)}
        <div class="campo ancho"><span class="error" id="res-err-ex" role="alert"></span></div>
        <div class="acciones">${C.btn('Sumar otra cosa', { submit: true, tipo: 'sec' })}<button type="button" class="btn" data-cerrar>Listo</button></div></form>`);
    // vuelve a enfocar el botón que se tocó (el modal se redibuja con cada toque)
    const b = foco && document.querySelector(`#capa [data-accion="${foco[0]}"][data-${foco[1]}="${foco[2]}"]`); if (b) b.focus();
  }
  const cambioExtras = (r, txt, foco) => { C.guardar(); C.render(); modalExtras(r.id, foco); C.aviso(`${txt} · total ${C.plata(C.montoReserva(r))}`); };
  C.acciones['res-extras'] = (d) => { if (puedeSumar()) modalExtras(d.r); };
  C.acciones['res-extra-mas'] = (d) => {
    const r = C.reserva(d.r); if (!r || !puedeSumar()) return;
    r.extras = r.extras || [];
    let x = d.i != null ? r.extras[+d.i] : r.extras.find((y) => y.id === d.id);
    if (!x) { const base = D.extras.find((y) => y.id === d.id); if (!base) return; x = Object.assign({ cant: 0 }, base); r.extras.push(x); }
    x.cant++; cambioExtras(r, `${x.nombre} sumado`, d.i != null ? ['res-extra-mas', 'i', d.i] : ['res-extra-mas', 'id', d.id]);
  };
  C.acciones['res-extra-menos'] = (d) => {
    const r = C.reserva(d.r), x = r && (r.extras || [])[+d.i]; if (!x || !puedeSumar()) return;
    x.cant--; if (x.cant <= 0) r.extras.splice(+d.i, 1);
    cambioExtras(r, `${x.nombre} ${x.cant > 0 ? 'restado' : 'quitado'}`, x.cant > 0 ? ['res-extra-menos', 'i', d.i] : null);
  };
  C.formularios['res-form-extra'] = (fd) => {
    const r = C.reserva(String(fd.get('r'))), el = document.querySelector('#res-err-ex'), fallo = (t) => { if (el) el.textContent = t; };
    if (!r || !puedeSumar()) return;
    const nombre = String(fd.get('nombre') || '').trim().replace(/\s+/g, ' '), precio = String(fd.get('precio') || '').replace(/[.\s$]/g, '');
    if (nombre.length < 2) return fallo('Escribí qué se lleva (por ejemplo «Campera»).');
    if (!/^\d{1,8}$/.test(precio) || +precio <= 0) return fallo('Poné el precio en pesos, solo números (por ejemplo 20000).');
    (r.extras = r.extras || []).push({ id: 'otro' + Date.now(), nombre, precio: +precio, por: 'una', cant: 1 });
    cambioExtras(r, `${nombre} sumado`);
  };

  // Asignar un equipo: las libres de su gama y tipo, o escribir el número
  C.acciones['res-asignar'] = (d) => {
    const r = C.reserva(d.r), p = r && r.personas[+d.k];
    if (!p || !C.puede('asignar')) return;
    const libres = S.equipos.filter((e) => e.gama === p.gama && e.tipo === p.tipo && e.estado === 'disponible').sort((a, b) => a.n - b.n);
    C.modal(`<h3>Equipo para ${esc(p.nombre)}</h3><p class="modal-sub">${esc(p.tipo)} · ${C.marca(p.gama)}${p.altura ? ` · mide ${p.altura} cm` : ''}</p>
      <form id="res-form-num" class="form" novalidate><input type="hidden" name="r" value="${esc(r.id)}"><input type="hidden" name="k" value="${+d.k}">
        ${campo('Escribí o escaneá el número', (id) => `<input id="${id}" name="n" inputmode="numeric" maxlength="3" placeholder="Ej: 412" autocomplete="off">`, 'ancho')}
        <div class="campo ancho"><span class="error" id="res-err" role="alert"></span></div></form>
      <div class="opciones">${libres.slice(0, 12).map((e) => `<button type="button" data-accion="res-asignar-ok" data-n="${e.n}" data-r="${esc(r.id)}" data-k="${+d.k}">${C.placa(e.n)}<span>${esc(e.marca)} ${esc(e.modelo)} · ${e.largo} cm · ${esc(e.ubic || 'Sin ubicación')}</span></button>`).join('') || C.vacio('No quedan equipos libres de esta gama y tipo.')}</div>
      ${libres.length > 12 ? `<p class="muted">Hay ${libres.length - 12} más: escribí el número arriba.</p>` : ''}
      <div class="acciones"><button type="submit" form="res-form-num" class="btn">Asignar</button><button type="button" class="btn fan" data-cerrar>Cerrar</button></div>`);
  };
  const asignar = (n, rid, k) => {
    const err = C.asignar(n, rid, k), el = document.querySelector('#res-err');
    if (err) { if (el) el.textContent = err; C.aviso(err); return; }
    const p = C.reserva(rid).personas[k];
    C.cerrarModal(); C.render(); C.aviso(`El #${n} quedó para ${C.primerNombre(p.nombre)}`);
  };
  C.acciones['res-asignar-ok'] = (d) => { if (C.puede('asignar')) asignar(+d.n, d.r, +d.k); };
  C.formularios['res-form-num'] = (fd) => {
    const t = String(fd.get('n') || '').trim(), el = document.querySelector('#res-err'), r = C.reserva(String(fd.get('r'))), k = +fd.get('k');
    if (!C.puede('asignar') || !r || !r.personas[k]) return;
    if (!/^\d{3}$/.test(t)) { if (el) el.textContent = 'Escribí el número del equipo, de tres cifras (por ejemplo 412).'; return; }
    asignar(+t, r.id, k);
  };

  // Completar en la prueba: nombre, nivel y talles de cada lugar reservado por cantidad
  C.acciones['res-datos'] = (d) => {
    const r = C.reserva(d.r), p = r && r.personas[+d.k];
    if (!p || !puedeSumar()) return;
    const num = (name, lbl, ph, val) => campo(lbl, (id) => `<input id="${id}" name="${name}" inputmode="numeric" maxlength="3" placeholder="${ph}" value="${val == null ? '' : +val}" autocomplete="off">`);
    C.modal(`<h3>Datos para la prueba</h3><p class="modal-sub">${esc(p.tipo)} · ${C.marca(p.gama)}. Con la altura, el peso y el calzado se preparan el equipo y las botas.</p>
      <form id="res-form-datos" class="form" novalidate><input type="hidden" name="r" value="${esc(r.id)}"><input type="hidden" name="k" value="${+d.k}">
        ${campo('Nombre y apellido', (id) => `<input id="${id}" name="nombre" maxlength="40" placeholder="Ej: Lucía Pérez" value="${p.porCompletar ? '' : esc(p.nombre)}" autocomplete="off">`)}
        ${campo('Nivel', (id) => `<select id="${id}" name="nivel">${opts(NIVELES, p.nivel || 'Intermedio')}</select>`)}
        ${num('altura', 'Altura (cm)', 'Ej: 172', p.altura)}${num('peso', 'Peso (kg)', 'Ej: 70', p.peso)}${num('calzado', 'Calzado', 'Ej: 41', p.calzado)}
        <div class="campo ancho"><span class="error" id="res-err-datos" role="alert"></span></div>
        <div class="acciones">${C.btn('Guardar', { submit: true })}<button type="button" class="btn fan" data-cerrar>Cancelar</button></div></form>`);
  };
  C.formularios['res-form-datos'] = (fd) => {
    const r = C.reserva(String(fd.get('r'))), k = +fd.get('k'), p = r && r.personas[k];
    const el = document.querySelector('#res-err-datos'), fallo = (t) => { if (el) el.textContent = t; };
    if (!p || !puedeSumar()) return;
    const nombre = String(fd.get('nombre') || '').trim().replace(/\s+/g, ' '), nivel = String(fd.get('nivel') || '');
    if (nombre.length < 2 || nombre.length > 40) return fallo('Poné el nombre (entre 2 y 40 letras)');
    if (/^persona \d+$/i.test(nombre)) return fallo('Poné el nombre de la persona');
    if (r.personas.some((x, i) => i !== k && norm(x.nombre) === norm(nombre))) return fallo('Ya hay alguien con ese nombre en esta reserva');
    if (!NIVELES.includes(nivel)) return fallo('Elegí el nivel');
    // Vacío = todavía no se midió; si hay número, tiene que tener sentido
    const medida = (name, a, b) => { const s = String(fd.get(name) || '').trim(); return !s ? [null, ''] : /^\d{1,3}$/.test(s) && +s >= a && +s <= b ? [+s, ''] : [null, `entre ${a} y ${b}`]; };
    const [altura, eA] = medida('altura', 90, 220), [peso, eP] = medida('peso', 15, 150), [calzado, eC] = medida('calzado', 20, 48);
    if (eA) return fallo(`La altura va en centímetros, ${eA}`);
    if (eP) return fallo(`El peso va en kilos, ${eP}`);
    if (eC) return fallo(`El calzado va ${eC}`);
    Object.assign(p, { nombre, nivel, altura, peso, calzado, porCompletar: false });
    C.guardar(); C.cerrarModal(); C.render(); C.aviso(`Listo: ${C.primerNombre(nombre)} ya tiene sus datos`);
  };

  // Daños típicos al devolver: [qué, trabajo del taller, costo del arreglo]
  const DANIOS = [['Base rayada', 'Reparar base', 45000], ['Canto golpeado', 'Afilar cantos', 60000], ['Fijación floja o rota', 'Ajustar fijaciones', 90000]];
  const ES_DANIO = /^d\d$/; // valor de «Con daño» en el selector de cada equipo
  // Anota el daño en la garantía de la reserva (la crea si la reserva no tenía) y cobra el arreglo de ahí
  function danio(r, g, e, [que, , costo]) {
    let gar = S.garantias.find((x) => x.reserva === r.id && (x.estado === 'retenida' || x.estado === 'vence_hoy'));
    if (!gar) { gar = { id: 'g' + Date.now() + e.n, reserva: r.id, cliente: g.contacto || g.nombre, tarjeta: 'Visa ···· 4417', estado: 'retenida', desde: r.desde, vence: r.hasta, danio: null }; S.garantias.push(gar); }
    const nuevo = { que, costo, arreglado: false, equipo: e.n };
    gar.danios = (gar.danios || (gar.danio ? [gar.danio] : [])).concat(nuevo); gar.danio = nuevo;
    const monto = Math.min(costo, C.garantiaReserva(r) || costo); // nunca más que la garantía
    S.movimientos.push({ hora: C.ahora(), concepto: `Daño #${e.n} · ${que.toLowerCase()} (garantía de ${C.primerNombre(gar.cliente)})`, categoria: 'Daños', medio: 'Tarjeta', monto });
  }

  // Recibir (desde Hoy): abre la ficha de la reserva que vuelve, con «Devolver todos los equipos»
  C.acciones['res-recibir'] = (d) => {
    const rs = C.reservasDe(d.g).filter((r) => enUso(r) && afuera(r).length);
    const r = rs.find((x) => x.estado === 'devuelve_hoy') || rs[0];
    if (!r) { C.aviso('Ya está todo devuelto'); return; }
    ir('#/reservas/' + r.id);
  };

  // ---------- Todas: buscador al toque y filtros con la cuenta de cada uno ----------
  const FILTROS = [
    ['todas', 'Todas', () => true],
    ['retira_hoy', 'Retiran hoy', (r) => r.estado === 'retira_hoy'],
    ['devuelve_hoy', 'Devuelven hoy', (r) => r.estado === 'devuelve_hoy'],
    ['en_curso', 'En curso', (r) => r.estado === 'en_curso'],
    ['manana', 'Próximas', (r) => r.estado === 'manana'],
    ['falta', 'Falta pagar', (r) => falta(r) > 0],
    ['devuelta', 'Terminadas', (r) => r.estado === 'devuelta']
  ];
  const ORDEN = { retira_hoy: 0, devuelve_hoy: 1, en_curso: 2, manana: 3, devuelta: 4 };
  // Todo lo que sirve para encontrarla: grupo, contacto, teléfono (con y sin espacios), mail, personas y números de equipo
  const textoDe = (r) => {
    const g = C.grupo(r.grupo) || {};
    return norm([g.nombre, g.contacto, g.tel, String(g.tel || '').replace(/\D/g, ''), g.email, ...r.personas.map((p) => `${p.nombre} ${p.equipo || ''}`)].join(' '));
  };
  function filaReserva(r) {
    const g = C.grupo(r.grupo) || { nombre: 'Grupo' }, [txt, tono] = estadoDe(r), deber = falta(r);
    return C.fila({
      href: `#/reservas/${r.id}`, lead: C.avatar(g.nombre, 34),
      titulo: esc(g.nombre) + (g.contacto && g.contacto !== g.nombre ? ` <span class="res-de">${esc(g.contacto)}</span>` : ''),
      meta: [nPers(r.personas.length), `${r.desde} al ${r.hasta}`, g.tel].filter(Boolean).map(esc).join(' · '),
      lado: (deber ? C.estado(`Falta ${C.plata(deber)}`, 'aviso') : '') + C.estado(txt, tono)
    });
  }
  function vistaTodas() {
    const crudo = (S.ui.resQ || '').trim(), q = norm(crudo), f = FILTROS.find((x) => x[0] === S.ui.resFiltro) || FILTROS[0];
    const halladas = S.reservas.filter((r) => !q || textoDe(r).includes(q));
    const chips = FILTROS.map(([k, l, ok]) => {
      const on = k === f[0];
      return `<button type="button" class="res-chip${on ? ' on' : ''}" data-accion="segmento" data-clave="resFiltro" data-valor="${k}" aria-pressed="${on}">${esc(l)}<b class="num">${halladas.filter(ok).length}</b></button>`;
    }).join('');
    const lista = halladas.filter(f[2]).sort((a, b) => ORDEN[a.estado] - ORDEN[b.estado] || aIso(a.desde).localeCompare(aIso(b.desde)));
    return `<div class="res-chips" role="group" aria-label="Filtrar reservas">${chips}</div>` + C.panel({
      titulo: crudo ? `Resultados para «${crudo}»` : f[0] === 'todas' ? 'Todas las reservas' : f[1], sub: `${lista.length} ${lista.length === 1 ? 'reserva' : 'reservas'}`, sinPad: true,
      cuerpo: lista.length ? `<div class="lista">${cortar(lista.map(filaReserva), 'resTodasLista', !!q)}</div>`
        : C.vacio(q ? 'No hay reservas con eso. Probá con otro nombre, el teléfono o el número del equipo.' : 'No hay reservas acá.')
    });
  }

  // ---------- Ficha de una reserva: en qué paso está, los equipos, la plata, la garantía y los avisos ----------
  function pasos(r, fuera) {
    const n = r.personas.length, con = r.personas.filter((p) => p.equipo).length, deber = falta(r), gar = garDe(r);
    const entregada = enUso(r) || r.estado === 'devuelta' || (n > 0 && con === n);
    const devuelta = r.estado === 'devuelta', cerrada = devuelta && !deber && !retenida(gar);
    const hechos = [true, entregada, devuelta, cerrada], ahora = hechos.indexOf(false);
    const sub = [
      r.creada ? `Hoy a las ${r.creada}` : 'Confirmada',
      entregada ? (r.estado === 'retira_hoy' ? 'Hoy' : `El ${r.desde}`) : r.estado === 'retira_hoy' ? `Hoy · ${con} de ${n} con equipo` : `Retira el ${r.desde}`,
      devuelta ? 'Todo de vuelta' : r.estado === 'devuelve_hoy' ? `Hoy · ${fuera} por recibir` : `Vuelve el ${r.hasta}`,
      cerrada ? 'Pago y garantía al día' : deber ? `Falta cobrar ${C.plata(deber)}` : devuelta ? 'Falta resolver la garantía' : 'Al devolver y pagar'
    ];
    return `<ol class="res-pasos" aria-label="En qué paso está">${['Reservada', 'Entregada', 'Devuelta', 'Cerrada'].map((l, i) => `<li class="${hechos[i] ? 'hecho' : i === ahora ? 'ahora' : ''}"${i === ahora ? ' aria-current="step"' : ''}>
      <span class="res-paso-n">${hechos[i] ? C.icono('check', 14) : i + 1}</span><span class="res-paso-t"><b>${l}</b><span>${esc(sub[i])}</span></span></li>`).join('')}</ol>`;
  }
  // Un equipo afuera: elegís cómo vuelve (bien, al taller o con daño) y lo devolvés solo, o todos juntos arriba
  function filaVuelve(r, p, e, puede) {
    const v = vuelve(r.id)[e.n] || '', dn = ES_DANIO.test(v) ? DANIOS[+v[1]] : null;
    const sel = `<select class="res-vuelve" id="rv-${esc(r.id)}-${e.n}" data-cambio="res-vuelve" data-r="${esc(r.id)}" data-n="${e.n}" aria-label="Cómo vuelve el ${e.n}">
      <option value="">Vuelve bien · al stock</option>${D.trabajos.map(([t]) => `<option value="${esc(t)}"${v === t ? ' selected' : ''}>Al taller · ${esc(t.toLowerCase())}</option>`).join('')}${DANIOS.map(([que, , costo], i) => `<option value="d${i}"${v === 'd' + i ? ' selected' : ''}>Con daño · ${esc(que.toLowerCase())} (${C.plata(costo)})</option>`).join('')}</select>`;
    return C.fila({
      cls: 'res-fv', lead: C.avatar(p.nombre, 28), titulo: esc(p.nombre),
      meta: `${C.marca(p.gama)} · ${esc(e.marca)} ${esc(e.modelo)} · ${e.largo} cm${puede ? `<span class="res-vuelve-c">${sel}</span>` : ''}`,
      lado: (dn ? C.estado(`Con daño · ${C.plata(dn[2])}`, 'aviso') : v ? C.estado('Va al taller', 'aviso') : '') + C.placa(e.n),
      acc: puede ? C.btn('Devolver', { accion: 'res-dev-uno', tipo: 'sec', chico: true, data: { r: r.id, n: e.n } }) : ''
    });
  }
  function vistaFicha(r) {
    const g = C.grupo(r.grupo) || { id: '', nombre: 'Grupo', contacto: '', tel: '' }, fuera = enUso(r) ? afuera(r) : [], [txt, tono] = estadoDe(r);
    const datos = [g.contacto !== g.nombre ? g.contacto : '', g.tel, g.email, g.ciudad || g.origen, CANALES[g.canal] ? `Entró por ${CANALES[g.canal]}` : ''].filter(Boolean);
    const otras = C.reservasDe(g.id).filter((x) => x !== r);
    const puede = C.puede('asignar'), con = r.personas.filter((p) => p.equipo).length;
    const filas = r.personas.map((p, k) => {
      const e = p.equipo && C.equipo(p.equipo);
      return enUso(r) && e && !p.devuelto && e.reserva === r.id && e.estado === 'alquilado' ? filaVuelve(r, p, e, puede) : filaPersona(r, p, k, '');
    }).join('') + filaExtras(r);
    const equipos = C.panel({
      titulo: 'Equipos', sub: fuera.length ? `${fuera.length} ${fuera.length === 1 ? 'equipo afuera' : 'equipos afuera'}` : `${con} de ${r.personas.length} con equipo`, sinPad: true,
      acciones: fuera.length && puede ? C.btn(fuera.length === 1 ? 'Devolver el equipo' : `Devolver todos los equipos (${fuera.length})`, { accion: 'res-dev-todo', data: { r: r.id } }) : '',
      cuerpo: `${fuera.length && puede ? '<p class="res-ayuda">Si alguno vuelve roto o tiene que ir al taller, marcalo en su fila. El resto vuelve al stock.</p>' : ''}<div class="lista">${filas}</div>`
    });
    return `<a class="res-volver" href="#/reservas/todas">${C.icono('flecha', 14)}Todas las reservas</a>
      <section class="res-ficha"><div class="res-ficha-tit">${C.avatar(g.nombre, 44)}<div class="res-ficha-txt"><h2>${esc(g.nombre)}</h2><p>${datos.map(esc).join(' · ')}</p></div>${C.estado(txt, tono)}</div>${pasos(r, fuera.length)}</section>
      ${otras.length ? C.nota(`${esc(g.nombre)} tiene ${otras.length === 1 ? 'otra reserva' : `${otras.length} reservas más`}: ${otras.map((x) => `<a href="#/reservas/${esc(x.id)}">${esc(x.desde)} al ${esc(x.hasta)}</a>`).join(' · ')}`) : ''}
      <div class="grid-2 res-ficha-grid"><div class="pila">${equipos}${panelAvisos(r, g)}</div><div class="pila">${panelPagos(r)}${panelGarantia(r)}</div></div>`;
  }

  // ---------- Devolver: uno por uno o todos juntos, con confirmación ----------
  // Cómo vuelve cada equipo (se elige antes de devolver): '' al stock, un trabajo del taller o «dN» con daño
  const vuelve = (rid) => { S.ui.vuelve = S.ui.vuelve || {}; return (S.ui.vuelve[rid] = S.ui.vuelve[rid] || {}); };
  C.cambios['res-vuelve'] = (el) => {
    vuelve(el.dataset.r)[el.dataset.n] = el.value; C.guardar();
    const id = el.id; C.render(); const x = document.getElementById(id); if (x) x.focus();
  };
  const comoVuelve = (rid, n) => {
    const t = vuelve(rid)[n] || '', dn = ES_DANIO.test(t) ? DANIOS[+t[1]] : null;
    return dn ? { txt: `Con daño · ${dn[0].toLowerCase()}`, dn, trabajo: dn[1] } : D.trabajos.some((x) => x[0] === t) ? { txt: `Al taller · ${t.toLowerCase()}`, trabajo: t } : { txt: 'Al stock', trabajo: '' };
  };
  // Con daño primero se anota en la garantía (así no se libera sola) y después vuelve al taller
  function devolverEquipos(r, items) {
    const g = C.grupo(r.grupo) || { nombre: 'Grupo' }, res = { stock: 0, taller: 0, rotos: 0 };
    items.forEach(([, , e]) => {
      const c = comoVuelve(r.id, e.n);
      if (c.dn) { danio(r, g, e, c.dn); res.rotos++; }
      C.devolver(e.n, c.trabajo || null);
      if (c.trabajo) res.taller++; else res.stock++;
      delete vuelve(r.id)[e.n];
    });
    if (r.estado === 'devuelta') res.aviso = avisar(r, 'devolucion');
    C.guardar(); return res;
  }
  const textoDev = ({ stock, taller, rotos, aviso }) => [stock && `${stock} al stock`, taller && `${taller} al taller`].filter(Boolean).join(' y ')
    + (rotos ? ` · ${rotos} con daño, cobrado de la garantía` : '') + (aviso ? ` · aviso enviado por ${aviso}` : '');
  C.acciones['res-dev-uno'] = (d) => {
    const r = C.reserva(d.r), it = r && enUso(r) && afuera(r).find(([, , e]) => e.n === +d.n);
    if (!it || !C.puede('asignar')) return;
    const c = comoVuelve(r.id, +d.n), res = devolverEquipos(r, [it]);
    C.render(); C.aviso(`El #${d.n} ${c.dn ? 'volvió con daño: se cobra de la garantía' : c.trabajo ? 'volvió y entró al taller' : 'volvió al stock'}${r.estado === 'devuelta' ? ` · reserva terminada${res.aviso ? `, aviso enviado por ${res.aviso}` : ''}` : ''}`);
  };
  C.acciones['res-dev-todo'] = (d) => {
    const r = C.reserva(d.r), g = r && C.grupo(r.grupo); if (!r || !g || !C.puede('asignar')) return;
    const items = enUso(r) ? afuera(r) : []; if (!items.length) { C.aviso('Ya está todo devuelto'); return; }
    const filas = items.map(([p, , e]) => { const c = comoVuelve(r.id, e.n); return C.fila({ lead: C.placa(e.n), titulo: esc(p.nombre), lado: C.estado(c.txt, c.trabajo ? 'aviso' : 'ok') }); }).join('');
    const cobro = items.reduce((s, [, , e]) => { const c = comoVuelve(r.id, e.n); return s + (c.dn ? Math.min(c.dn[2], C.garantiaReserva(r) || c.dn[2]) : 0); }, 0);
    const al = items.filter(([, , e]) => comoVuelve(r.id, e.n).trabajo).length, por = canal(g);
    const lineas = [
      al ? `${al === 1 ? 'Un equipo entra' : `${al} equipos entran`} a la cola del taller con su trabajo.` : 'Todos vuelven al stock, listos para alquilar.',
      cobro ? `Se cobran ${C.plata(cobro)} de la garantía por el daño y quedan en la caja.` : retenida(garDe(r)) ? `La garantía se libera sola: ${C.plata(C.garantiaReserva(r))} vuelven a la tarjeta.` : '',
      por ? `Le avisamos por ${por} a ${esc(destino(g, por))} que recibimos todo.` : ''
    ].filter(Boolean);
    C.modal(`<h3>Devolver todos los equipos</h3><p class="modal-sub">${items.length === 1 ? 'Vuelve 1 equipo' : `Vuelven ${items.length} equipos`} de ${esc(g.nombre)}.</p>
      <div class="lista res-modal-lista">${filas}</div>
      <ul class="res-conf">${lineas.map((l) => `<li>${C.icono('check', 16)}<span>${l}</span></li>`).join('')}</ul>
      <div class="acciones">${C.btn('Confirmar devolución', { accion: 'res-dev-ok', data: { r: r.id } })}<button type="button" class="btn fan" data-cerrar>Cancelar</button></div>`);
  };
  C.acciones['res-dev-ok'] = (d) => {
    const r = C.reserva(d.r); if (!r || !C.puede('asignar')) return;
    const items = enUso(r) ? afuera(r) : []; if (!items.length) { C.cerrarModal(); return; }
    const res = devolverEquipos(r, items); C.cerrarModal(); C.render(); C.aviso(`Listo: ${textoDev(res)}`);
  };

  // ---------- Pagos: cuánto es, cuánto pagó y cobrar lo que falta (queda en la caja) ----------
  const MEDIOS = { Efectivo: 'en efectivo', Tarjeta: 'con tarjeta', Transferencia: 'por transferencia' };
  const linea = (t, v, cls = '') => `<div class="res-linea ${cls}"><span>${t}</span><b class="num">${v}</b></div>`;
  function panelPagos(r) {
    const total = C.montoReserva(r), deber = falta(r), ext = (r.extras || []).reduce((s, x) => s + C.montoExtra(r, x), 0);
    const porMedio = {};
    r.personas.forEach((p) => { if (p.pago && p.pago !== 'Pendiente') porMedio[p.pago] = (porMedio[p.pago] || 0) + C.montoPersona(r, p); });
    (r.cobros || []).forEach((c) => { porMedio[c.medio] = (porMedio[c.medio] || 0) + c.monto; });
    const medios = Object.entries(porMedio);
    const cuerpo = `<div class="res-saldo ${deber ? 't-aviso' : 't-ok'}">${deber ? `<span>Falta pagar</span><b class="num">${C.plata(deber)}</b>` : `<span>${C.icono('check', 18)}Todo pagado</span><b class="num">${C.plata(total)}</b>`}</div>
      ${linea(`Alquiler · ${nPers(r.personas.length)} · ${r.dias} ${r.dias === 1 ? 'día' : 'días'}`, C.plata(total - ext))}${ext ? linea('Extras', C.plata(ext)) : ''}
      ${linea('Total', C.plata(total), 'fuerte')}${linea('Pagado', C.plata(Math.min(total, pagado(r))))}
      ${medios.length ? `<p class="res-medios">${medios.map(([m, v]) => `${esc(m)} ${C.plata(v)}`).join(' · ')}</p>` : ''}
      ${deber && C.puede('caja') ? `<div class="acciones res-cobrar">${C.btn(`Cobrar ${C.plata(deber)}`, { accion: 'res-cobrar', data: { r: r.id } })}</div>` : ''}`;
    return C.panel({ titulo: 'Pagos', cuerpo });
  }
  C.acciones['res-cobrar'] = (d) => {
    const r = C.reserva(d.r), g = r && C.grupo(r.grupo), deber = r ? falta(r) : 0;
    if (!r || !deber || !C.puede('caja')) return;
    C.modal(`<h3>Cobrar ${C.plata(deber)}</h3><p class="modal-sub">${esc(g ? g.nombre : 'Reserva')} · ${esc(r.desde)} al ${esc(r.hasta)}. Elegí cómo paga: queda anotado en la caja del día.</p>
      <div class="opciones">${Object.keys(MEDIOS).map((m) => `<button type="button" data-accion="res-cobrar-ok" data-r="${esc(r.id)}" data-medio="${m}"><b>${m}</b></button>`).join('')}</div>
      <div class="acciones"><button type="button" class="btn fan" data-cerrar>Cancelar</button></div>`);
  };
  C.acciones['res-cobrar-ok'] = (d) => {
    const r = C.reserva(d.r), g = r && C.grupo(r.grupo), deber = r ? falta(r) : 0;
    if (!r || !deber || !C.puede('caja') || !MEDIOS[d.medio]) return;
    (r.cobros = r.cobros || []).push({ medio: d.medio, monto: deber, hora: C.ahora() });
    S.movimientos.push({ hora: C.ahora(), concepto: `Alquiler · ${g ? g.nombre : 'Reserva'} (saldo)`, categoria: 'Alquiler', medio: d.medio, monto: deber });
    C.guardar(); C.cerrarModal(); C.render(); C.aviso(`Cobrado ${C.plata(deber)} ${MEDIOS[d.medio]} · quedó en la caja`);
  };

  // ---------- Garantía: lo retenido en la tarjeta y lo que se cobró por daños ----------
  function panelGarantia(r) {
    const gar = garDe(r), monto = C.garantiaReserva(r), ds = daniosDe(gar);
    const txt = !gar ? (r.estado === 'devuelta' ? 'No quedó plata retenida.' : `Se retiene al retirar: ${C.plata(monto)} en la tarjeta, sin cobrarlos. Se libera sola cuando vuelve todo bien.`)
      : retenida(gar) ? `${C.estado('Retenida', 'info')}<b class="num">${C.plata(monto)}</b> · ${esc(gar.tarjeta)}<br>${ds.length ? 'Queda retenida hasta resolver el daño.' : 'Se libera sola cuando vuelve todo bien.'}`
        : gar.estado === 'liberada' ? `${C.estado('Liberada', 'ok')}Volvió a la tarjeta: no se cobró nada.` : `${C.estado('Cobrada')}${esc(gar.tarjeta)}`;
    const danios = ds.map((x) => C.fila({ lead: x.equipo ? C.placa(x.equipo) : '', titulo: esc(x.que), meta: x.arreglado ? 'Arreglado' : 'En el taller', lado: `<span class="num">${C.plata(x.costo)}</span>` })).join('');
    return C.panel({
      titulo: 'Garantía', acciones: gar && C.visible('garantias') ? C.btn('Ver en Garantías', { href: '#/garantias', tipo: 'fan', chico: true }) : '',
      cuerpo: `<p class="res-gar">${txt}</p>${danios ? `<div class="lista res-danios">${danios}</div>` : ''}`
    });
  }

  // ---------- Avisos al cliente: la confirmación al reservar y el «recibimos todo» al devolver ----------
  const AVISOS = { confirmacion: 'Confirmación de la reserva', devolucion: 'Recibimos los equipos' };
  function panelAvisos(r, g) {
    const c = canal(g), hechos = [{ tipo: 'confirmacion', hora: r.creada || '', por: c }, ...(r.avisos || [])].filter((a) => a.por);
    const ic = (por) => `<span class="res-ex-ic">${C.icono(por === 'mail' ? 'mail' : 'chat', 16)}</span>`;
    const filas = hechos.map((a) => C.fila({
      lead: ic(a.por), titulo: AVISOS[a.tipo], meta: `Por ${a.por} a ${esc(destino(g, a.por))} · ${a.hora ? `hoy a las ${esc(a.hora)}` : 'al reservar'}`,
      lado: C.estado('Enviado', 'ok'), acc: C.btn('Ver', { accion: 'res-aviso', tipo: 'sec', chico: true, data: { r: r.id, tipo: a.tipo, por: a.por, hora: a.hora } })
    })).join('') + (c && r.estado !== 'devuelta' ? C.fila({ lead: ic(c), titulo: AVISOS.devolucion, meta: 'Sale solo cuando vuelve todo el equipo', lado: C.estado('Programado') }) : '');
    return C.panel({
      titulo: 'Avisos al cliente', sub: c ? `por ${c}` : '', sinPad: true,
      cuerpo: filas ? `<div class="lista">${filas}</div>` : C.vacio('No dejó mail ni WhatsApp para avisarle.')
    });
  }
  const equiposDe = (r) => {
    const m = new Map();
    r.personas.forEach((p) => { const k = `${p.tipo.toLowerCase()} ${C.gama(p.gama).nombre.toLowerCase()}`; m.set(k, (m.get(k) || 0) + 1); });
    return [...[...m].map(([k, n]) => `${n} ${k}`), ...(r.extras || []).map((x) => nombreCant(x, x.cant))].join(' · ');
  };
  // Vista previa del aviso, como le llega al cliente
  C.acciones['res-aviso'] = (d) => {
    const r = C.reserva(d.r), g = r && C.grupo(r.grupo); if (!r || !g || !AVISOS[d.tipo]) return;
    const hola = `<p>Hola ${esc(C.primerNombre(g.contacto || g.nombre))},</p>`, ds = daniosDe(garDe(r)), deber = falta(r);
    const pr = r.prueba ? cuandoPrueba(r.prueba).slice(7) : '';
    const cuerpo = d.tipo === 'devolucion'
      ? `${hola}<p>Ya recibimos los equipos. Gracias por elegirnos.</p>
        <div class="res-mail-datos">${linea('Devolvieron', `${r.personas.filter((p) => p.equipo).length} equipos`)}${linea('Garantía', ds.length ? `Se cobraron ${C.plata(ds.reduce((s, x) => s + x.costo, 0))} por ${esc(ds.map((x) => x.que.toLowerCase()).join(', '))}` : 'Liberada: no se cobró nada')}</div>
        <p>Te esperamos la próxima temporada.</p>`
      : `${hola}<p>Tu reserva está confirmada. Te esperamos.</p>
        <div class="res-mail-datos">${linea('Fechas', `${esc(r.desde)} al ${esc(r.hasta)} · ${r.dias} ${r.dias === 1 ? 'día' : 'días'}`)}${linea('Equipos', esc(equiposDe(r)))}
          ${linea('Prueba', pr ? esc(pr[0].toUpperCase() + pr.slice(1)) : 'Retiran directo en el local')}${linea('Total', C.plata(C.montoReserva(r)))}${deber ? linea('Falta pagar', C.plata(deber)) : linea('Pagado', 'Todo')}
          ${linea('Garantía', `${C.plata(C.garantiaReserva(r))}, retenidos en la tarjeta al retirar`)}</div>
        <p>Antes de venir, firmá el contrato desde el celular: así no hacés fila.</p>`;
    C.modal(`<h3>${AVISOS[d.tipo]}</h3><p class="modal-sub">Por ${esc(d.por)} a ${esc(destino(g, d.por))} · ${d.hora ? `hoy a las ${esc(d.hora)}` : 'al reservar'}</p>
      <div class="res-mail"><div class="res-mail-de">${C.iso(18, '#0F1B3A', C.ROJO, [3])}<b>${esc(C.marcaRental())}</b></div>${cuerpo}</div>
      <div class="acciones"><button type="button" class="btn fan" data-cerrar>Cerrar</button></div>`);
  };

  // ---------- Próximos días ----------
  const web = (r) => ((C.grupo(r.grupo) || {}).canal === 'Web (fotos)' ? 1 : 0);
  function vistaProximos() {
    const max = Math.max(...D.agenda.map((a) => a.personas));
    const dias = D.agenda.map((a, i) => `<div class="res-dia"><div class="barra-fila"><span>${esc(a.dia)}${i === 0 ? ' · hoy' : i === 1 ? ' · mañana' : ''}</span>${C.barra(a.personas, max, i === 0 ? 'info' : '')}<b>${a.personas}</b></div>
      <div class="res-ret"><span class="muted">Retiran</span>${D.gamas.map((g) => `<span class="res-g">${C.marca(g.id, false)}<b class="num">${a.retiran[g.id]}</b></span>`).join('')}</div>
      ${a.evento ? `<div class="res-ret muted">${esc(a.evento)}</div>` : ''}</div>`).join('');
    // las que entran por la web, arriba
    const rs = S.reservas.filter((r) => r.estado === 'manana').sort((a, b) => web(b) - web(a) || aIso(a.desde).localeCompare(aIso(b.desde)));
    const filas = rs.map((r) => {
      const g = C.grupo(r.grupo) || { nombre: 'Grupo', origen: '', id: '' };
      return C.fila({
        lead: C.avatar(g.nombre, 34), titulo: esc(g.nombre),
        meta: [nPers(r.personas.length), `${r.desde} al ${r.hasta}`, g.origen, C.puede('reservar') ? C.plata(C.montoReserva(r)) : ''].filter(Boolean).map(esc).join(' · '),
        lado: g.canal === 'Web (fotos)' && !r.prueba ? C.estado('Nueva · desde la web', 'ok') : r.prueba ? C.estado(cuandoPrueba(r.prueba), r.prueba.dia === HOY ? 'aviso' : 'info')
          : r.desde === '19/07' ? C.estado('Retira mañana', 'info') : C.estado(`Retira el ${r.desde}`),
        acc: C.btn('Ver', { href: `#/reservas/${r.id}`, tipo: 'sec', chico: true })
      });
    });
    return C.panel({ titulo: 'Gente por día', sub: 'personas con equipo', cuerpo: dias })
      + C.panel({ titulo: 'Reservas de mañana en adelante', sinPad: true, cuerpo: filas.length ? `<div class="lista">${cortar(filas, 'resTodasProx')}</div>` : C.vacio('No hay reservas para los próximos días.') });
  }
  // Ver la reserva de un grupo (desde Inicio, el audio o el buscador de arriba): la que sigue abierta
  C.acciones['res-ver'] = (d) => {
    const rs = C.reservasDe(d.id), r = rs.find((x) => x.estado !== 'devuelta') || rs[0];
    if (r) { ir('#/reservas/' + r.id); return; }
    S.ui.grupoAbierto = d.id; C.guardar(); ir('#/reservas/hoy');
  };

  // ---------- Lista de espera ----------
  function vistaEspera() {
    const lista = S.espera.map((e) => ({ g: C.grupo(e.grupo), hora: e.llegada })).filter((x) => x.g).sort((a, b) => min(a.hora) - min(b.hora));
    const puede = C.puede('asignar');
    const filas = lista.map(({ g, hora }, i) => {
      const m = Math.max(0, min(D.hora) - min(hora)), n = C.reservasDe(g.id).length;
      return C.fila({
        lead: `<span class="avatar" style="width:32px;height:32px;background:var(--noche)">${i + 1}</span>`, titulo: esc(g.nombre),
        meta: `${nPers(personasDe(g.id))} · ${n === 1 ? '1 reserva' : `${n} reservas`} · llegó a las ${esc(hora)}`,
        lado: C.estado(`${m} min`, m >= 25 ? 'alerta' : m >= 15 ? 'aviso' : ''),
        acc: puede ? C.btn('Atender', { accion: 'res-atender', chico: true, data: { g: g.id } }) : ''
      });
    });
    const eligibles = S.grupos.filter((g) => !S.espera.some((e) => e.grupo === g.id) && C.reservasDe(g.id).some((r) => r.estado === 'retira_hoy'));
    const llego = !puede ? '' : C.panel({
      titulo: 'Llegó al local',
      cuerpo: eligibles.length ? `<form id="res-form-llego" class="form">${campo('Grupo que retira hoy', (id) => `<select id="${id}" name="g">${eligibles.map((g) => `<option value="${esc(g.id)}">${esc(g.nombre)}</option>`).join('')}</select>`)}
        <div class="acciones">${C.btn('Anotar en la fila', { submit: true, tipo: 'sec' })}</div></form>` : '<p class="muted">Todos los grupos que retiran hoy ya están anotados.</p>'
    });
    return C.nota('El grupo se atiende junto, aunque haya reservado por separado.')
      + C.panel({ titulo: 'En la fila', sinPad: true, cuerpo: filas.length ? `<div class="lista">${filas.join('')}</div>` : C.vacio('No hay nadie esperando en el local.') }) + llego;
  }
  C.acciones['res-atender'] = (d) => {
    const g = C.grupo(d.g); if (!g || !C.puede('asignar')) return;
    S.espera = S.espera.filter((e) => e.grupo !== g.id); S.ui.grupoAbierto = g.id; C.guardar();
    C.aviso(`Atendiendo a ${g.nombre}`); ir('#/reservas/hoy');
  };
  C.formularios['res-form-llego'] = (fd) => {
    const g = C.grupo(String(fd.get('g')));
    if (!g || !C.puede('asignar') || S.espera.some((e) => e.grupo === g.id)) return;
    S.espera.push({ grupo: g.id, llegada: D.hora }); C.guardar(); C.render(); C.aviso(`${g.nombre} quedó en la fila`);
  };

  // ---------- Por audio ----------
  function vistaAudio() {
    const a = D.audioEjemplo, hecho = S.grupos.find((g) => g.audio), puede = C.puede('reservar');
    if (S.ui.audioDescartado && !hecho) return C.nota(`Descartaste el audio de ${esc(a.de)}. No se creó ninguna reserva.`, '', C.btn('Recuperar', { accion: 'res-audio-volver', tipo: 'sec', chico: true }));
    const izq = C.panel({
      titulo: 'Audio de WhatsApp', sinPad: true,
      cuerpo: `${C.fila({ lead: C.icono('audio', 20), titulo: esc(a.de), meta: `${esc(a.origen)} · ${esc(a.dur)}` })}<p class="res-cita sec-txt">«${esc(a.txt)}»</p>`
    });
    const acciones = hecho || !puede ? '' : C.btn('Descartar', { accion: 'res-audio-descartar', tipo: 'fan' }) + C.btn('Confirmar reserva', { accion: 'res-audio-ok' });
    const der = C.panel({
      titulo: 'Reserva armada', acciones, sinPad: true,
      cuerpo: `<div class="lista">${C.fila({ lead: C.icono('reservas', 20), titulo: esc(a.grupo), meta: `${esc(a.desde)} al ${esc(a.hasta)} · ${a.dias} días · ${nPers(a.personas.length)}` })}
        ${a.personas.map((p) => C.fila({ lead: C.avatar(p.nombre, 28), titulo: esc(p.nombre), meta: `${C.marca(p.gama)} · ${esc(p.tipo)} · ${esc(p.nivel)}` })).join('')}</div>`
    });
    const rs = hecho ? C.reservasDe(hecho.id) : [];
    const nota = hecho
      ? C.nota(`<b>${esc(hecho.nombre)}</b> ya está en el sistema: ${nPers(personasDe(hecho.id))}, del ${esc(rs[0].desde)} al ${esc(rs[0].hasta)}.`, 'ok',
        C.btn('Ver reserva', { accion: 'res-ver', tipo: 'sec', chico: true, data: { id: hecho.id } }) + (puede ? C.btn('Deshacer', { accion: 'res-audio-deshacer', tipo: 'sec', chico: true }) : ''))
      : C.nota(puede ? 'La revisás antes de confirmar.' : 'La revisás antes de confirmar. La confirma Administración.');
    return `${nota}<div class="grid-par">${izq}${der}</div>`;
  }
  C.acciones['res-audio-ok'] = () => {
    const a = D.audioEjemplo;
    if (!C.puede('reservar') || S.grupos.some((g) => g.audio)) return;
    const { g } = crearReservas({ nombre: a.grupo, contacto: a.de, tel: '', origen: a.origen, ciudad: a.origen, canal: 'WhatsApp (audio)', audio: true },
      a.personas.map((p) => Object.assign({}, p, { desde: aIso(a.desde), hasta: aIso(a.hasta) })));
    S.ui.audioDescartado = false; C.guardar(); C.render(); C.aviso(`Reserva confirmada: ${g.nombre}`);
  };
  C.acciones['res-audio-descartar'] = () => { if (!C.puede('reservar')) return; S.ui.audioDescartado = true; C.guardar(); C.render(); C.aviso('Audio descartado'); };
  C.acciones['res-audio-volver'] = () => { S.ui.audioDescartado = false; C.guardar(); C.render(); };
  C.acciones['res-audio-deshacer'] = () => {
    const g = S.grupos.find((x) => x.audio); if (!g || !C.puede('reservar')) return;
    C.reservasDe(g.id).forEach((r) => r.personas.forEach((p) => { const e = p.equipo && C.equipo(p.equipo); if (e && e.reserva === r.id) { e.estado = 'disponible'; e.reserva = null; e.ubic = 'Mostrador'; } }));
    S.reservas = S.reservas.filter((r) => r.grupo !== g.id); S.grupos = S.grupos.filter((x) => x !== g);
    S.espera = S.espera.filter((e) => e.grupo !== g.id); if (S.ui.grupoAbierto === g.id) S.ui.grupoAbierto = null;
    C.guardar(); C.render(); C.aviso('Listo, el audio volvió a estar sin confirmar');
  };

  // ---------- Nueva reserva: todo en una pantalla, con el total al costado mientras se carga ----------
  // Cada esquí o snowboard es un lugar («Persona 1», «Persona 2»…): el nombre y los talles se completan en la prueba.
  // La reserva aparta cantidades por gama; el número de equipo se asigna en la prueba, desde el stock.
  const TABLAS = () => TIPOS.flatMap((tipo) => D.gamas.map((g) => ({
    id: `${tipo === 'Esquí' ? 'esqui' : 'snow'}-${g.id}`, tipo, gama: g.id, nombre: `${tipo} ${g.nombre.toLowerCase()}`, precio: g.tarifa, por: 'día', ic: tipo === 'Esquí' ? 'esqui' : 'snowboard'
  })));
  const TOPE = 30;
  const PRUEBAS = [['antes|17:00', 'El día antes, a las 17'], ['antes|18:00', 'El día antes, a las 18'], ['antes|19:30', 'El día antes, a las 19:30'],
    ['mismo|08:00', 'El mismo día, a las 8'], ['mismo|08:30', 'El mismo día, a las 8:30'], ['no|', 'Sin prueba: retiran directo']];
  const libresDe = (t) => S.equipos.filter((e) => e.gama === t.gama && e.tipo === t.tipo && e.estado === 'disponible').length;
  const nombreCant = (x, n) => `${n} ${(n === 1 ? x.nombre : x.pl || x.nombre).toLowerCase()}`;
  // Borrador de la reserva nueva: se guarda en el navegador, así no se pierde si se sale de la pantalla
  const nueva = () => S.ui.nueva || (S.ui.nueva = { cant: {}, datos: {} });
  const elegidos = () => [...TABLAS(), ...D.extras].filter((x) => nueva().cant[x.id]);
  const nTablas = () => TABLAS().reduce((s, t) => s + (nueva().cant[t.id] || 0), 0);
  const diasN = () => { const v = nueva().datos; return errorFechas(v.desde || '', v.hasta || '') ? 0 : dif(v.desde, v.hasta) + 1; };
  const faltantes = () => {
    const v = nueva().datos, f = [];
    if (String(v.grupo || '').trim().length < 2 || String(v.contacto || '').trim().length < 2) f.push('el cliente');
    if (!diasN()) f.push('las fechas');
    if (!nTablas()) f.push('los equipos');
    return f;
  };
  const contador = (id, n, nombre) => `<span class="res-ex-cant"><button type="button" class="btn sec chico" data-accion="rn-menos" data-id="${id}" aria-label="Uno menos: ${esc(nombre)}"${n ? '' : ' disabled'}>−</button><b class="num">${n}</b><button type="button" class="btn sec chico" data-accion="rn-mas" data-id="${id}" aria-label="Uno más: ${esc(nombre)}">+</button></span>`;

  // Clientes que ya vinieron: grupos que reservaron y clientes de otras temporadas
  function sugerencias() {
    const q = norm((S.ui.rnBusca || '').trim()); if (q.length < 2) return [];
    const tel = (t) => `${t || ''} ${String(t || '').replace(/\D/g, '')}`;
    const gs = S.grupos.filter((g) => norm(`${g.nombre} ${g.contacto} ${tel(g.tel)} ${g.email || ''}`).includes(q))
      .map((g) => ({ k: 'g', id: g.id, nombre: g.nombre, meta: [g.contacto !== g.nombre ? g.contacto : '', g.tel, g.email].filter(Boolean).join(' · ') }));
    const ya = new Set(S.grupos.flatMap((g) => [norm(g.nombre), norm(g.contacto)]));
    const cs = D.clientes.filter((c) => norm(c.nombre).includes(q) && !ya.has(norm(c.nombre)))
      .map((c) => ({ k: 'c', id: c.nombre, nombre: c.nombre, meta: `${c.ciudad} · vino ${c.visitas} ${c.visitas === 1 ? 'vez' : 'veces'}` }));
    return [...gs, ...cs].slice(0, 6);
  }
  function detalleHtml() {
    const B = nueva(), v = B.datos, dias = diasN();
    const lineas = elegidos().map((x) => { const n = B.cant[x.id];
      return `<div class="res-linea"><span>${esc(nombreCant(x, n))}<small>${C.plata(x.precio)} ${unidad(x)}</small></span><b class="num">${C.plata(x.precio * n * (x.por === 'día' ? dias || 1 : 1))}</b></div>`; }).join('');
    const gar = TABLAS().reduce((s, t) => s + (B.cant[t.id] || 0) * C.gama(t.gama).garantia, 0);
    return `<h2>Resumen</h2><div class="res-res-cli">${String(v.grupo || '').trim() ? `<b>${esc(v.grupo)}</b>` : '<span>Sin cliente todavía</span>'}
        <span>${dias ? `${esc(deIso(v.desde))} al ${esc(deIso(v.hasta))} · ${dias} ${dias === 1 ? 'día' : 'días'}` : 'Sin fechas todavía'}</span></div>
      ${lineas ? `<div class="res-res-lineas">${lineas}</div>` : '<p class="res-res-vacio">Sumá los equipos con el +.</p>'}
      ${gar ? `<p class="res-res-gar">Garantía: ${C.plata(gar)} retenidos en la tarjeta al retirar, sin cobrarlos.</p>` : ''}`;
  }
  function totalHtml() {
    const B = nueva(), dias = diasN(), f = faltantes(), c = canal({ email: String(B.datos.email || '').trim(), tel: String(B.datos.tel || '').trim() });
    const porDia = elegidos().filter((x) => x.por === 'día').reduce((s, x) => s + x.precio * B.cant[x.id], 0);
    const unaVez = elegidos().filter((x) => x.por !== 'día').reduce((s, x) => s + x.precio * B.cant[x.id], 0);
    return `<span>${dias ? 'Total estimado' : 'Por día'}</span><b class="num">${C.plata(dias ? porDia * dias + unaVez : porDia)}</b>
      ${!dias && unaVez ? `<small>más ${C.plata(unaVez)} una sola vez</small>` : ''}
      <small class="${f.length ? 'res-falta' : 'res-listo'}">${f.length ? `Falta elegir ${yJunta(f)}` : c ? `Le llega la confirmación por ${c}` : 'Lista para crear'}</small>`;
  }
  function vistaNueva() {
    const volver = `<a class="res-volver" href="#/reservas/hoy">${C.icono('flecha', 14)}Reservas</a>`;
    if (!C.puede('reservar')) return volver + C.nota('Tu puesto no puede crear reservas: las crea Administración.');
    const B = nueva(), v = B.datos, sug = sugerencias(), nt = nTablas(), q = (S.ui.rnBusca || '').trim();
    const inp = (name, extra) => (id) => `<input id="${id}" name="${name}" form="res-form-nueva" value="${esc(v[name] || '')}" autocomplete="off" ${extra}>`;
    const cliente = C.panel({
      titulo: 'Cliente',
      cuerpo: `<div class="res-buscador chico">${C.icono('buscar', 16)}<input id="rn-busca" type="search" data-busca="rnBusca" value="${esc(S.ui.rnBusca || '')}" placeholder="Si ya vino, buscalo: nombre, teléfono o mail" aria-label="Buscar un cliente que ya vino" autocomplete="off"></div>
        ${sug.length ? `<div class="res-sug">${sug.map((x) => `<button type="button" data-accion="rn-cliente" data-k="${x.k}" data-id="${esc(x.id)}">${C.avatar(x.nombre, 28)}<span><b>${esc(x.nombre)}</b><small>${esc(x.meta)}</small></span><span class="res-sug-usar">Usar</span></button>`).join('')}</div>`
          : q.length > 1 ? '<p class="res-sug-no">No vino antes: cargá sus datos acá abajo.</p>' : ''}
        <div class="form">
          ${campo('Grupo', inp('grupo', 'maxlength="40" placeholder="Ej: Familia Pérez"'))}
          ${campo('Contacto', inp('contacto', 'maxlength="40" placeholder="Nombre y apellido"'))}
          ${campo('Teléfono', inp('tel', 'maxlength="25" inputmode="tel" placeholder="+54 9 11 5555 0100"'))}
          ${campo('Mail', inp('email', 'type="email" maxlength="60" placeholder="Para mandarle la confirmación"'))}
          ${campo('De dónde vienen', (id) => `<select id="${id}" name="origen" form="res-form-nueva">${opts(ORIGENES, v.origen || 'Buenos Aires')}</select>`)}
        </div>`
    });
    const fechas = C.panel({
      titulo: 'Fechas',
      cuerpo: `<div class="form">${campo('Desde', inp('desde', `type="date" min="${MIN_ISO}" max="${MAX_ISO}"`))}${campo('Hasta', inp('hasta', `type="date" min="${MIN_ISO}" max="${MAX_ISO}"`))}
        ${campo('Prueba de equipos', (id) => `<select id="${id}" name="prueba" form="res-form-nueva">${PRUEBAS.map(([k, l]) => `<option value="${k}"${k === (v.prueba || 'antes|18:00') ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`, 'ancho')}</div>`
    });
    const gamas = D.gamas.map((g) => {
      const ts = TABLAS().filter((t) => t.gama === g.id), n = ts.reduce((s, t) => s + (B.cant[t.id] || 0), 0);
      const filas = ts.map((t) => { const k = B.cant[t.id] || 0;
        return `<div class="res-g-fila${k ? ' on' : ''}"><span class="res-g-tipo">${C.icono(t.ic, 18)}<span>${esc(t.tipo)}<small>${libresDe(t)} libres hoy</small></span></span>${contador(t.id, k, t.nombre)}</div>`; }).join('');
      return `<div class="res-gama${n ? ' on' : ''}"><div class="res-gama-foto"><img src="assets/gamas/${g.foto}-esquis.jpg" alt="Equipo de ${esc(g.nombre.toLowerCase())}" loading="lazy"></div>
        <div class="res-gama-cab">${C.marca(g.id)}<span class="num">${C.plata(g.tarifa)} por día</span></div><p class="res-gama-lema">${esc(g.lema)}</p>${filas}</div>`;
    }).join('');
    const extras = D.extras.map((x) => { const n = B.cant[x.id] || 0;
      return `<div class="res-art${n ? ' on' : ''}"><span class="res-art-ic">${C.icono(x.ic, 22)}</span><div class="res-art-txt"><b>${esc(x.nombre)}</b><span>${C.plata(x.precio)} ${unidad(x)}</span></div>
        <div class="res-art-pie">${contador(x.id, n, x.nombre)}${nt > 1 && n !== nt ? `<button type="button" class="res-todos" data-accion="rn-todos" data-id="${x.id}">Para los ${nt}</button>` : ''}</div></div>`; }).join('');
    const equipos = C.panel({
      titulo: 'Equipos',
      cuerpo: `<p class="res-ayuda-p">Cada esquí o snowboard es una persona: los nombres y los talles se completan en la prueba.</p>
        <div class="res-gamas">${gamas}</div><h4 class="res-h">Lo que se suma</h4><div class="res-arts">${extras}</div>`
    });
    const resumen = `<aside class="res-resumen" aria-label="Resumen de la reserva"><div class="res-res-det" id="rn-det">${detalleHtml()}</div>
      <div class="res-res-pie"><div class="res-res-total" id="rn-total">${totalHtml()}</div>
        <button type="submit" form="res-form-nueva" class="btn res-crear" id="rn-crear"${faltantes().length ? ' disabled' : ''}>Crear reserva</button></div>
      <span class="error" id="rn-err" role="alert"></span></aside>`;
    return `${volver}<div class="res-nueva-cab"><div><h2>Nueva reserva</h2><p>El total se arma mientras cargás. Al crearla, al cliente le llega la confirmación.</p></div>${C.btn('Descartar', { accion: 'rn-descartar', tipo: 'fan' })}</div>
      <form id="res-form-nueva" novalidate></form>
      <div class="res-nueva"><div class="res-nueva-main">${cliente}${fechas}${equipos}</div>${resumen}</div>`;
  }
  // Lo que se escribe se guarda en el borrador y el resumen se actualiza sin redibujar (no se pierde el foco)
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (!t.name || !t.form || t.form.id !== 'res-form-nueva') return;
    nueva().datos[t.name] = t.value; C.guardar();
    const det = document.getElementById('rn-det'), tot = document.getElementById('rn-total'), b = document.getElementById('rn-crear');
    if (det) det.innerHTML = detalleHtml();
    if (tot) tot.innerHTML = totalHtml();
    if (b) b.disabled = faltantes().length > 0;
  });

  // pre: id de un equipo que ya viene cargado (por ejemplo, desde Stock)
  C.acciones['res-nueva'] = (d) => {
    if (!C.puede('reservar')) { C.aviso('Tu puesto no puede crear reservas'); return; }
    if (!S.ui.nueva || (d && d.pre)) S.ui.nueva = { cant: {}, datos: {} };
    if (d && d.pre && TABLAS().some((t) => t.id === d.pre)) S.ui.nueva.cant[d.pre] = 1;
    S.ui.rnBusca = ''; C.guardar(); ir('#/reservas/nueva');
  };
  C.acciones['rn-descartar'] = () => { S.ui.nueva = null; S.ui.rnBusca = ''; C.guardar(); ir('#/reservas/hoy'); C.aviso('Reserva descartada'); };
  const poner = (id, n) => {
    const B = nueva(), esTabla = TABLAS().some((t) => t.id === id), antes = B.cant[id] || 0;
    if (!esTabla && !D.extras.some((x) => x.id === id)) return false;
    if (esTabla && nTablas() - antes + n > TOPE) { C.aviso(`Hasta ${TOPE} equipos por reserva`); return false; }
    if (n > 0) B.cant[id] = Math.min(TOPE, n); else delete B.cant[id];
    return true;
  };
  // Redibuja y vuelve a enfocar el botón que se tocó (si se deshabilitó, el «+» de al lado)
  const tocar = (id, n, accion) => {
    if (!C.puede('reservar') || !poner(id, n)) return;
    C.guardar(); C.render();
    const b = document.querySelector(`#vista [data-accion="${accion}"][data-id="${id}"]:not([disabled])`) || document.querySelector(`#vista [data-accion="rn-mas"][data-id="${id}"]`);
    if (b) b.focus({ preventScroll: true });
  };
  C.acciones['rn-mas'] = (d) => tocar(d.id, (nueva().cant[d.id] || 0) + 1, 'rn-mas');
  C.acciones['rn-menos'] = (d) => tocar(d.id, (nueva().cant[d.id] || 0) - 1, 'rn-menos');
  C.acciones['rn-todos'] = (d) => tocar(d.id, nTablas(), 'rn-mas');
  C.acciones['rn-cliente'] = (d) => {
    const v = nueva().datos;
    if (d.k === 'g') {
      const g = C.grupo(d.id); if (!g) return;
      Object.assign(v, { grupo: g.nombre, contacto: g.contacto || g.nombre, tel: g.tel || '', email: g.email || '', origen: ORIGENES.includes(g.origen) ? g.origen : 'Otros', ciudad: g.ciudad || '' });
    } else {
      const c = D.clientes.find((x) => x.nombre === d.id); if (!c) return;
      Object.assign(v, { grupo: c.nombre, contacto: c.nombre, tel: '', email: '', origen: ORIGENES.includes(c.origen) ? c.origen : 'Otros', ciudad: c.ciudad || '' });
    }
    S.ui.rnBusca = ''; C.guardar(); C.render(); C.aviso(`Datos de ${v.contacto} cargados`);
  };

  // Arma el grupo y una reserva por cada tramo de fechas distinto
  function crearReservas(datosGrupo, personas) {
    const g = Object.assign({ id: sig('gr', S.grupos) }, datosGrupo), tramos = new Map();
    personas.forEach((p) => { const k = p.desde + '|' + p.hasta; if (!tramos.has(k)) tramos.set(k, []); tramos.get(k).push(p); });
    S.grupos.unshift(g);
    const rs = [...tramos.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, ps]) => {
      const [desde, hasta] = k.split('|');
      const r = { id: sig('r', S.reservas), grupo: g.id, desde: deIso(desde), hasta: deIso(hasta), dias: dif(desde, hasta) + 1, estado: deIso(desde) === HOY ? 'retira_hoy' : 'manana', personas: ps.map(nuevaPersona) };
      S.reservas.push(r); return r;
    });
    return { g, rs };
  }

  C.crearReservas = crearReservas; // también la usa «Reservar»

  C.formularios['res-form-nueva'] = (fd) => {
    const el = document.querySelector('#rn-err'), fallo = (t) => { if (el) el.textContent = t; C.aviso(t); };
    if (!C.puede('reservar')) return fallo('Tu puesto no puede crear reservas');
    const t = (k) => String(fd.get(k) || '').trim().replace(/\s+/g, ' ');
    const nombre = t('grupo'), contacto = t('contacto'), tel = t('tel'), email = t('email').toLowerCase(), origen = t('origen');
    if (nombre.length < 2 || nombre.length > 40) return fallo('Poné el nombre del grupo (entre 2 y 40 letras)');
    if (contacto.length < 2 || contacto.length > 40) return fallo('Poné quién contacta (entre 2 y 40 letras)');
    if (tel.length > 25 || !/^[0-9+()\-\s]*$/.test(tel)) return fallo('El teléfono solo puede tener números, espacios, + y guiones');
    if (email && (email.length > 60 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))) return fallo('Revisá el mail: tiene que ser como nombre@dominio.com');
    if (!ORIGENES.includes(origen)) return fallo('Elegí de dónde vienen');
    if (!nTablas()) return fallo('Sumá al menos un esquí o un snowboard: cada uno es una persona');
    const desde = t('desde'), hasta = t('hasta'), ef = errorFechas(desde, hasta);
    if (ef) return fallo(ef[0].toUpperCase() + ef.slice(1));
    const pr = String(fd.get('prueba') || '');
    if (!PRUEBAS.some(([k]) => k === pr)) return fallo('Elegí cuándo se prueban el equipo');
    const [cuando, hora] = pr.split('|');
    if (cuando === 'antes' && desde === MIN_ISO) return fallo('Retiran hoy: la prueba tiene que ser hoy a la mañana, o sin prueba');
    // Un lugar por cada esquí o snowboard, numerados; el nombre real se pone en la prueba
    const B = nueva(), personas = [];
    TABLAS().forEach((a) => { for (let i = 0; i < (B.cant[a.id] || 0); i++) personas.push({ nombre: `Persona ${personas.length + 1}`, tipo: a.tipo, gama: a.gama, nivel: '', desde, hasta }); });
    const { g, rs } = crearReservas({ nombre, contacto, tel, email, origen, ciudad: B.datos.ciudad || origen, canal: 'Mostrador' }, personas), r = rs[0];
    r.personas.forEach((p) => { p.porCompletar = true; });
    r.extras = D.extras.filter((x) => B.cant[x.id]).map((x) => Object.assign({}, x, { cant: B.cant[x.id] }));
    r.prueba = cuando === 'no' ? null : { dia: cuando === 'antes' ? deIso(new Date(Date.parse(desde) - 864e5).toISOString().slice(0, 10)) : deIso(desde), hora };
    r.creada = C.ahora(); S.ui.nueva = null; S.ui.rnBusca = '';
    const por = canal(g); C.guardar();
    C.aviso(`Reserva creada: ${g.nombre}, ${nPers(r.personas.length)}${por ? ` · confirmación enviada por ${por}` : ''}`);
    ir('#/reservas/' + r.id);
  };
})(window.CUADRA);
