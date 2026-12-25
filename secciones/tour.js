// Modo presentación: guía de 6 pasos para mostrarle la demo al dueño del rental.
// Va y viene entre la web del cliente (?cliente) y el panel; el paso se guarda aparte para sobrevivir al cambio de página.
(() => {
  const C = window.CUADRA, K = 'cuadra-tour';
  const PASOS = [
    ['La web que vende', '?cliente#/web', 'Así ve tu web el cliente. Tocá «Armá tu reserva con el asistente» y escribí: «somos 2 del 20 al 24 de julio, principiantes». Después, nombre y WhatsApp.'],
    ['La reserva entra sola', '#/reservas/proximos', 'Nadie la cargó a mano: la reserva ya está en el panel, marcada «Nueva · desde la web».'],
    ['Entregar el equipo', '#/reservas/hoy', 'Abrí un grupo que retira hoy, asigná los equipos (o tocá Escanear) y que firme en la tablet.'],
    ['Vuelve con un daño', '#/reservas/hoy', 'En el grupo que devuelve hoy, tocá Recibir. Marcá un equipo «Con daño» y tocá «Devolver todos los equipos»: se cobra de la garantía y queda en la caja.'],
    ['El taller ya lo sabe', '#/taller', 'El equipo dañado entró solo a la cola del taller, con el arreglo y el tiempo que lleva.'],
    ['La caja del día', '#/caja', 'Toda la plata del día ordenada: alquileres, garantías y el daño. Al final, cerrá la caja.']
  ];
  const leer = () => { const n = parseInt(localStorage.getItem(K), 10); return n >= 0 && n < PASOS.length ? n : -1; };
  // si cambia ?cliente la página recarga y pinta al cargar; si solo cambia el #, pinta acá
  const ir = (n) => { localStorage.setItem(K, n); location.href = location.pathname + PASOS[n][1]; pintar(); };

  function pintar() {
    let el = document.getElementById('tour');
    const n = leer();
    document.body.classList.toggle('tour-on', n >= 0);
    if (n < 0) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('aside'); el.id = 'tour'; el.className = 'tour'; el.setAttribute('aria-label', 'Presentación de la demo'); document.body.appendChild(el); }
    const [t, , txt] = PASOS[n], ult = n === PASOS.length - 1;
    el.innerHTML = `<div class="tour-cab"><span>Presentación · paso ${n + 1} de ${PASOS.length}</span>
        <button type="button" data-accion="tour-salir" aria-label="Salir de la presentación">${C.icono('cerrar', 16)}</button></div>
      <div class="tour-pasos">${PASOS.map((_, i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</div>
      <b>${t}</b><p>${txt}</p>
      <div class="tour-acc">${n ? `<button type="button" data-accion="tour-ir" data-n="${n - 1}">Anterior</button>` : ''}
        <button type="button" class="tour-sig" data-accion="${ult ? 'tour-salir' : 'tour-ir'}" data-n="${n + 1}">${ult ? 'Terminar' : 'Siguiente'}</button></div>`;
  }

  // en el paso 2, bajar hasta la reserva que entró por la web
  const enfocar = () => setTimeout(() => {
    if (leer() !== 1) return;
    const x = [...document.querySelectorAll('#vista .estado')].find((e) => e.textContent === 'Nueva · desde la web');
    if (x) x.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, 300);
  window.addEventListener('hashchange', enfocar);

  C.acciones['tour-ir'] = (d) => ir(+d.n);
  C.acciones['tour-salir'] = () => { localStorage.removeItem(K); pintar(); };
  // arranca con los datos de ejemplo limpios, para que cada reunión empiece igual
  C.acciones['tour-empezar'] = () => { localStorage.removeItem(C.CLAVE); localStorage.setItem(K, 0); location.href = location.pathname + PASOS[0][1]; };

  pintar(); enfocar();
})();
