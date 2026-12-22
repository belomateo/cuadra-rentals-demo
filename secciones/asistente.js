// Asistente de reservas de la web del cliente (?cliente). Simulado: entiende frases comunes con reglas,
// sin IA ni servidor, así la demo no falla. Pregunta lo que falta, recomienda gama por nivel y llena el
// mismo carrito de «Reservar» (C.rv). Al final pide nombre y WhatsApp y crea la reserva de verdad.
(function (C) {
  if (!C.cliente) return;
  const { S, esc, norm } = C;
  const NUM = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10 };
  const MES = { junio: 6, julio: 7, agosto: 8, septiembre: 9, setiembre: 9 };
  const GAMA_NIVEL = { p: 'estandar', i: 'premium', a: 'alta' };
  const NOMBRE_NIVEL = { p: 'principiante', i: 'intermedio', a: 'avanzado' };
  const nuevo = () => ({ abierto: false, msgs: [], espera: 'n', d: { n: 0, niv: { p: 0, i: 0, a: 0 }, desde: '', hasta: '', gama: '', tipo: 'completo' } });
  const A = () => (S.ui.asis = S.ui.asis && S.ui.asis.d ? S.ui.asis : nuevo());
  const n2 = (x) => (/^\d+$/.test(x) ? +x : NUM[x] || 0);
  const iso = (d, m) => `${C.rv.ANIO}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const sumaNiv = () => { const v = A().d.niv; return v.p + v.i + v.a; };
  const N = '(\\d+|un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)';

  // ---------- Entender el mensaje ----------
  function entender(texto) {
    const t = ' ' + norm(texto).replace(/[¿?¡!.,;]/g, ' ').replace(/\s+/g, ' ') + ' ';
    const d = A().d, hizo = [];
    // Volver a empezar
    if (/\b(empezar de nuevo|reiniciar|borrar todo|vaciar)\b/.test(t)) return { reset: true };
    // Cuántos son
    let m = t.match(new RegExp(`\\bsomos ${N}\\b`)) || t.match(new RegExp(`\\b${N} (personas|adultos|amigos|chicos|esquiadores)\\b`)) || t.match(new RegExp(`\\bpara ${N} (personas|adultos)?\\b(?! de| al)`));
    if (m && n2(m[1])) { d.n = Math.min(20, n2(m[1])); hizo.push('n'); }
    else if (/\b(voy solo|voy sola|solo yo|yo solo|yo sola|para mi)\b/.test(t)) { d.n = 1; hizo.push('n'); }
    else if (/\b(en pareja|mi pareja y yo|somos pareja)\b/.test(t)) { d.n = 2; hizo.push('n'); }
    else if (A().espera === 'n' && (m = t.match(new RegExp(`^ ${N} $`)))) { d.n = n2(m[1]); hizo.push('n'); }
    // Niveles
    let alguno = false;
    for (const [k, re] of [['p', 'principiantes?|nunca esquie|primera vez'], ['i', 'intermedios?|algo|mas o menos'], ['a', 'avanzados?|expertos?|muy bien']]) {
      const mm = t.match(new RegExp(`\\b${N} (${re})\\b`));
      if (mm) { if (!alguno) d.niv = { p: 0, i: 0, a: 0 }; alguno = true; d.niv[k] = n2(mm[1]); }
    }
    if (!alguno) {
      const solo = [['p', /\b(principiantes?|nunca esquie|primera vez|no sabemos|no se esquiar)\b/], ['i', /\bintermedios?\b/], ['a', /\b(avanzados?|expertos?)\b/]].filter(([, re]) => re.test(t));
      if (solo.length === 1) { d.niv = { p: 0, i: 0, a: 0 }; d.niv[solo[0][0]] = d.n || 1; if (!d.n) d.n = 1; alguno = true; }
    }
    if (alguno) { if (sumaNiv() > d.n) d.n = sumaNiv(); d.gama = ''; hizo.push('niv'); }
    // Fechas: «del 20 al 24 (de julio)», «20/07 al 24/07», «5 días desde el 20», «una semana desde el 1 de agosto»
    const mesTxt = (t.match(/\b(junio|julio|agosto|septiembre|setiembre)\b/) || [])[1];
    const mes = MES[mesTxt] || 7;
    m = t.match(/\b(?:del? )?(\d{1,2})(?:\/(\d{1,2}))? (?:al?|hasta el?) (\d{1,2})(?:\/(\d{1,2}))?\b/);
    if (m) {
      const m1 = +(m[2] || m[4] || mes), m2 = +(m[4] || m1);
      d.desde = iso(+m[1], m1); d.hasta = iso(+m[3], m2); hizo.push('f');
    } else if ((m = t.match(new RegExp(`\\b(${N} dias|una semana|un finde|fin de semana)\\b.*?\\b(?:desde|a partir de)(?: el| del)? (\\d{1,2})\\b`)))) {
      const largo = /semana/.test(m[1]) && !/fin/.test(m[1]) ? 7 : /fin|finde/.test(m[1]) ? 2 : n2(m[2]);
      d.desde = iso(+m[3], mes); d.hasta = new Date(Date.parse(d.desde) + (largo - 1) * 864e5).toISOString().slice(0, 10); hizo.push('f');
    } else if (A().espera === 'f' && (m = t.match(/\b(?:el )?(\d{1,2})(?:\/(\d{1,2}))?\b/))) {
      d.desde = d.hasta = iso(+m[1], +(m[2] || mes)); hizo.push('f');
    }
    // Gama elegida a mano
    m = t.match(/\bgama (baja|media|alta)\b/) || t.match(/\b(?:pasalo|pasala|pasalos|cambialo|cambia|quiero|mejor) (?:a |la )?(baja|media|alta)\b/);
    if (m) { d.gama = { baja: 'estandar', media: 'premium', alta: 'alta' }[m[1]]; hizo.push('g'); }
    else if (/\b(lo mas barato|economic[oa]|barat[oa])\b/.test(t)) { d.gama = 'estandar'; hizo.push('g'); }
    else if (/\b(lo mejor|premium|top|alta gama)\b/.test(t)) { d.gama = 'alta'; hizo.push('g'); }
    // Qué llevan
    if (/\b(tengo|tenemos|llevo|llevamos) (las |mis |nuestras )?botas\b/.test(t) || /\bsolo (los )?esquis\b/.test(t)) { d.tipo = 'esquis'; hizo.push('t'); }
    else if (/\b(completo|todo el equipo|equipo entero|con botas)\b/.test(t)) { d.tipo = 'completo'; hizo.push('t'); }
    return { hizo, precio: /\b(precio|cuanto (sale|cuesta|es|seria)|tarifa|valor)\b/.test(t), incluye: /\b(que incluye|que trae|que viene)\b/.test(t), si: /^ (si|sii|dale|ok|okey|listo|perfecto|reserva|reservar|confirmo|confirmar|de una|va)\b/.test(t), t };
  }

  // ---------- Armar el carrito ----------
  function armar() {
    const d = A().d, v = C.rv.estado();
    v.cant = {}; v.desde = d.desde; v.hasta = d.hasta;
    const sumar = (gama, n) => { if (!n) return; const id = `${gama}-${d.tipo}`; v.cant[id] = (v.cant[id] || 0) + n; };
    if (d.gama) sumar(d.gama, d.n);
    else { Object.entries(d.niv).forEach(([k, n]) => sumar(GAMA_NIVEL[k], n)); sumar('premium', d.n - sumaNiv()); }
    C.guardar(); C.render();
  }
  const fotoMini = (p) => `<img src="assets/gamas/${p.g.foto}-${p.foto}.jpg" alt="">`;
  const carrito = () => {
    const R = C.rv, d = R.dias(), desc = R.descuento(d);
    return `<div class="as-carro">${R.elegidos().map(({ p, n }) => `<div class="as-item">${fotoMini(p)}<div><b>${n} × ${esc(p.nombre)}</b><small>${esc(p.g.nombre)} · ${C.plata(p.dia)} por día</small></div><b class="num">${C.plata(R.totalDe(p, n))}</b></div>`).join('')}
      <div class="as-tot"><span>${esc(R.rango())} · ${d} ${d === 1 ? 'día' : 'días'}${desc ? ` · ${desc} % off` : ''}</span><b class="num">${C.plata(R.total())}</b></div></div>`;
  };

  // ---------- Qué decir después ----------
  function siguiente() {
    const a = A(), d = a.d;
    if (!d.n) { a.espera = 'n'; return ['Para arrancar: cuántos van a esquiar?', ['Voy solo', 'Somos 2', 'Somos 4']]; }
    if (!d.desde) { a.espera = 'f'; return [`Perfecto, ${d.n === 1 ? 'una persona' : `${d.n} personas`}. Qué días van a esquiar?`, ['Del 20 al 24 de julio', 'Del 27 al 31 de julio', 'Una semana desde el 2 de agosto']]; }
    if (d.desde < C.rv.HOY_ISO) { d.desde = d.hasta = ''; a.espera = 'f'; return ['Esas fechas ya pasaron para esta temporada. Elegí días desde el 18 de julio.', ['Del 20 al 24 de julio', 'Del 27 al 31 de julio']]; }
    if (Math.round((Date.parse(d.hasta) - Date.parse(d.desde)) / 864e5) > 29 || d.hasta < d.desde) { d.desde = d.hasta = ''; a.espera = 'f'; return ['No me cerraron esas fechas. Decime el primer y el último día, por ejemplo «del 20 al 24 de julio».', ['Del 20 al 24 de julio']]; }
    if (!d.gama && sumaNiv() < d.n) {
      a.espera = 'niv';
      return [d.n === 1 ? 'Qué nivel tenés? Así te recomiendo el equipo justo.' : `Qué nivel tienen? Si son distintos, decime cuántos de cada uno (por ejemplo «1 principiante y 1 avanzado»).`,
        d.n === 1 ? ['Principiante', 'Intermedio', 'Avanzado'] : ['Todos principiantes', 'Todos intermedios', `${Math.ceil(d.n / 2)} principiante${Math.ceil(d.n / 2) > 1 ? 's' : ''} y ${Math.floor(d.n / 2)} intermedio${Math.floor(d.n / 2) > 1 ? 's' : ''}`]];
    }
    armar();
    a.espera = 'ok';
    const porNivel = d.gama ? '' : Object.entries(d.niv).filter(([, n]) => n).map(([k, n]) => `${n} ${NOMBRE_NIVEL[k]}${n > 1 ? 's' : ''} → ${C.gama(GAMA_NIVEL[k]).nombre.toLowerCase()}`).join(', ');
    const otra = d.gama === 'alta' ? 'Pasalo a gama media' : 'Pasalo a gama alta', botas = d.tipo === 'esquis' ? 'Mejor equipo completo' : 'Ya tenemos botas';
    return [`Te armé esto${porNivel ? ` (${porNivel})` : ''}:${carrito()}Lo reservo así? También podés decirme «${otra.toLowerCase()}» o «${botas.toLowerCase()}».`, ['Sí, reservar', otra, botas]];
  }

  function responder(texto) {
    const a = A(), t = texto.trim();
    if (!t) return;
    a.msgs.push({ de: 'yo', h: esc(t) });
    if (a.espera === 'nombre') {
      if (t.length < 2 || t.length > 40) return bot(['Decime tu nombre y apellido, así queda la reserva a tu nombre.']);
      a.d.nombre = t.replace(/\s+/g, ' '); a.espera = 'tel';
      return bot([`Gracias, ${esc(C.primerNombre(a.d.nombre))}. Y tu WhatsApp? Te escribimos para la prueba de talles.`]);
    }
    if (a.espera === 'tel') {
      if (t.replace(/\D/g, '').length < 8 || !/^[0-9+()\-\s]+$/.test(t)) return bot(['Ese número no me cerró. Pasámelo con característica, por ejemplo 294 455-1234.']);
      const error = C.rv.confirmar(a.d.nombre, t);
      if (error) { a.espera = 'n'; return bot([`No pude cerrarla: ${esc(error)}. Probemos de nuevo.`, ...siguiente().slice(1)]); }
      a.espera = 'fin';
      location.hash = '#/reservar';
      return bot([`Listo, ${esc(C.primerNombre(a.d.nombre))}: tu reserva quedó hecha. Te escribimos por WhatsApp para la prueba de talles. Te esperamos!`, ['Hacer otra reserva']]);
    }
    const r = entender(t);
    if (r.reset) { const ab = a.abierto; S.ui.asis = nuevo(); S.ui.asis.abierto = ab; C.rv.estado().cant = {}; C.render(); return bot(['Arrancamos de cero. ' + siguiente()[0], siguiente()[1]]); }
    if (a.espera === 'fin' && /otra/.test(norm(t))) { const ab = a.abierto; S.ui.asis = nuevo(); S.ui.asis.abierto = ab; C.acciones['rv-otra'](); return bot(siguiente()); }
    if (a.espera === 'ok' && r.si && !r.hizo.length) { a.espera = 'nombre'; return bot(['Genial. A nombre de quién la reservo?']); }
    const extra = [];
    if (r.precio) extra.push(`Equipo completo por día: ${C.rv.productos().filter((p) => p.t === 'completo').map((p) => `${p.g.nombre.toLowerCase()} ${C.plata(p.dia)}`).join(', ')}. Desde 3 días hay descuento.`);
    if (r.incluye) extra.push('El equipo completo trae esquís, botas, bastones y casco. Si ya tenés botas, te cobro solo los esquís.');
    if (!r.hizo.length && !extra.length) return bot(['No te entendí del todo. Probá con algo como «somos 3, del 20 al 24 de julio, principiantes».', siguiente()[1]]);
    const [txt, chips] = siguiente();
    bot([(extra.length ? extra.join(' ') + '<br><br>' : '') + txt, chips]);
  }

  // ---------- Dibujo ----------
  let escribiendo = false;
  function bot([h, chips]) {
    escribiendo = true; pintar();
    setTimeout(() => { escribiendo = false; A().msgs.push({ de: 'bot', h, chips }); C.guardar(); pintar(); }, 450);
  }
  function pintar() {
    let el = document.getElementById('asis');
    if (!el) { el = document.createElement('div'); el.id = 'asis'; document.body.appendChild(el); }
    const a = A();
    if (!a.abierto) { el.innerHTML = `<button type="button" class="as-lanzar" data-accion="as-abrir"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12Z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01"/></svg><span>Armá tu reserva con el asistente</span></button>`; return; }
    const ult = a.msgs[a.msgs.length - 1], chips = !escribiendo && ult && ult.de === 'bot' ? ult.chips || [] : [];
    el.innerHTML = `<section class="as-panel" role="dialog" aria-label="Asistente de reservas">
      <header class="as-cab"><span class="as-ava">${C.iso(16, '#fff', C.ROJO, [3])}</span><div><b>Asistente de ${esc(C.marcaRental())}</b><small>Te arma la reserva en un minuto</small></div>
        <button type="button" class="as-x" data-accion="as-cerrar" aria-label="Cerrar">${C.icono('cerrar', 18)}</button></header>
      <div class="as-msgs" id="as-msgs">${a.msgs.map((m) => `<div class="as-m ${m.de}">${m.h}</div>`).join('')}${escribiendo ? '<div class="as-m bot as-esc"><i></i><i></i><i></i></div>' : ''}</div>
      ${chips.length ? `<div class="as-chips">${chips.map((c) => `<button type="button" data-accion="as-chip" data-t="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}
      <form id="as-form" class="as-form"><input id="as-in" name="t" autocomplete="off" maxlength="200" placeholder="${a.espera === 'nombre' ? 'Tu nombre y apellido' : a.espera === 'tel' ? 'Tu WhatsApp' : 'Escribí, por ejemplo: somos 3 del 20 al 24'}" aria-label="Mensaje"><button type="submit" aria-label="Enviar">${C.icono('flecha', 18)}</button></form>
    </section>`;
    const box = document.getElementById('as-msgs'); if (box) box.scrollTop = box.scrollHeight;
    const i = document.getElementById('as-in'); if (i && !escribiendo) i.focus({ preventScroll: true });
  }

  C.acciones['as-abrir'] = () => {
    const a = A(); a.abierto = true;
    if (!a.msgs.length) { a.msgs.push({ de: 'bot', h: `Hola! Soy el asistente de ${esc(C.marcaRental())}. Te armo la reserva de equipos en un minuto: contame cuántos son, qué días y qué nivel tienen.`, chips: ['Voy solo', 'Somos 2', 'Somos 4'] }); a.espera = 'n'; }
    C.guardar(); pintar();
  };
  C.acciones['as-cerrar'] = () => { A().abierto = false; C.guardar(); pintar(); };
  C.acciones['as-chip'] = (d) => responder(d.t);
  C.formularios['as-form'] = (fd, f) => { const t = String(fd.get('t') || ''); f.reset(); responder(t); };
  pintar();
})(window.CUADRA);
