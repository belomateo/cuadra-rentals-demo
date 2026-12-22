// Web del rental para el cliente (?cliente): la que vende. Foto grande, gamas con precio, servicios,
// cómo funciona, opiniones y WhatsApp. Todo lleva a «Reservar». Es un rental de ejemplo: datos inventados.
(function (C) {
  const { D, esc } = C;
  const G = (id) => C.gama(id);

  // Barra de arriba de la web (también la usa «Reservar»)
  C.sitioNav = (activo) => `<nav class="sw-nav">
      <a class="sw-logo" href="#/web"><span class="sw-logo-m">${C.iso(20, '#0F1B3A', C.ROJO, [3])}</span>${esc(C.marcaRental())}</a>
      <div class="sw-links"><a href="#/web" class="${activo === 'web' ? 'on' : ''}">Inicio</a><a href="#/web/tarifas">Tarifas</a><a href="#/web/contacto">Contacto</a></div>
      <a class="sw-sis" href="./#/inicio" title="Ver el panel del rental">${C.iso(15, '#fff', C.ROJO, [3])}Sistema Cuadra</a>
      <a class="sw-cta" href="#/reservar">Reservá tu equipo</a>
    </nav>`;

  C.sitioPie = () => `<footer class="sw-pie">
      <div><a class="sw-logo claro" href="#/web"><span class="sw-logo-m">${C.iso(20, '#0F1B3A', C.ROJO, [3])}</span>${esc(C.marcaRental())}</a>
        <p>Mitre 600, Bariloche, Río Negro<br>hola@cuadrarentalski.com.ar<br>Todos los días de 8 a 21</p></div>
      <div class="sw-pie-col"><b>Reservas</b><a href="#/reservar">Reservá online</a><a href="#/web/tarifas">Tarifas 2027</a><button type="button" data-accion="web-wa">WhatsApp</button></div>
      <div class="sw-pie-col"><b>Seguinos</b><button type="button" data-accion="web-wa">Instagram</button><button type="button" data-accion="web-wa">Facebook</button></div>
      <p class="sw-pie-nota">Sitio de ejemplo hecho por Cuadra · el rental y sus datos son inventados para la demo</p>
    </footer>`;

  const opiniones = [
    ['Excelente atención. Nos probamos todo el día antes, así que a la mañana solo retiramos y subimos al cerro. Los equipos, impecables.', 'Mariana', 'Rosario'],
    ['Reservé desde el celular en dos minutos y el equipo nos esperaba con nuestros talles. Volvemos el año que viene.', 'Joaquín', 'Buenos Aires'],
    ['Fuimos en familia, cinco equipos. Nos asesoraron con paciencia y el traslado al Catedral fue puntual todos los días.', 'Fernanda', 'São Paulo']
  ];

  C.V.web = (param) => {
    const gama = (g) => `<article class="sw-gama">
        <a href="#/reservar" class="sw-gama-foto"><img src="assets/gamas/${g.foto}-kit.jpg" alt="Equipo ${esc(g.nombre.toLowerCase())}" loading="lazy"></a>
        <div class="sw-gama-txt"><span class="sw-gama-n">${C.marca(g.id)}</span><h3>${esc(g.lema)}</h3>
          <p class="sw-desde"><small>Equipo completo desde</small><b class="num">${C.plata(g.tarifa)}</b><small>por día</small></p>
          <a class="sw-btn" href="#/reservar">Reservar</a></div></article>`;
    const html = `<div class="sw">
      ${C.sitioNav('web')}
      <header class="sw-hero">
        <div class="sw-hero-txt">
          <small>Bariloche · Cerro Catedral · Temporada 2027</small>
          <h1>El rental de esquí más completo de Bariloche</h1>
          <p>Elegí tu equipo mirando las fotos, probátelo el día antes y retiralo listo para subir.</p>
          <div class="sw-hero-btns"><a class="sw-btn grande" href="#/reservar">Reservá tu equipo</a><a class="sw-btn claro grande" href="#/web/tarifas">Ver tarifas</a></div>
        </div>
        <ul class="sw-datos"><li><b class="num">+3.000</b>equipos de esquí</li><li><b class="num">17</b>temporadas en el cerro</li><li><b class="num">4,9</b>de puntaje en Google</li><li><b class="num">2 min</b>para reservar</li></ul>
      </header>

      <section class="sw-sec sw-quienes">
        <div><small class="sw-pre">Quiénes somos</small><h2>Te probás el equipo un día antes y lo devolvés el último día</h2>
          <p>Somos un rental de Bariloche con equipos de esquí de primeras marcas, que renovamos todas las temporadas. Te asesoramos con calma para que elijas bien: la prueba de talles la hacés el día anterior y a la mañana solo retirás.</p>
          <ul class="sw-checks"><li>${C.icono('check', 18)}El equipo se retira el día que te lo probás</li><li>${C.icono('check', 18)}No hace falta devolverlo cada día</li><li>${C.icono('check', 18)}Rossignol, Salomon, Völkl y Atomic</li></ul></div>
        <img src="assets/gamas/alta-esquis.jpg" alt="Esquís de gama alta en la nieve" loading="lazy">
      </section>

      <section class="sw-sec" id="tarifas"><div class="sw-cab"><small class="sw-pre">Tarifas 2027</small><h2>Elegí tu gama</h2><p>Precios por día del equipo completo: esquís, botas, bastones y casco. Desde 3 días tenés descuento.</p></div>
        <div class="sw-gamas">${D.gamas.map((g) => gama(G(g.id))).join('')}</div></section>

      <section class="sw-sec sw-oscura"><div class="sw-cab"><small class="sw-pre">Nuestros servicios</small><h2>Todo para tu semana de nieve</h2></div>
        <div class="sw-servicios">
          ${[['esqui', 'Alquiler de equipos', 'Esquís, botas, cascos, antiparras y ropa de nieve para toda la familia.'],
             ['combi', 'Traslados al cerro', 'Te buscamos por el hotel y te llevamos al Catedral con tu equipo.'],
             ['clase', 'Clases de esquí', 'Instructores para todos los niveles, desde el primer día en la nieve.']]
            .map(([ic, t, p]) => `<div class="sw-serv"><span>${C.icono(ic, 30)}</span><h3>${t}</h3><p>${p}</p></div>`).join('')}
        </div></section>

      <section class="sw-sec"><div class="sw-cab"><small class="sw-pre">Cómo funciona</small><h2>Reservás en 2 minutos</h2></div>
        <ol class="sw-pasos">${[['Elegí las fechas', 'Los días que vas a esquiar.'], ['Elegí tu equipo', 'Mirando las fotos de cada gama.'], ['Dejá tu WhatsApp', 'Te escribimos para la prueba de talles.'], ['Retirá y subí', 'El equipo te espera listo.']]
          .map(([t, p], i) => `<li><span class="num">${i + 1}</span><b>${t}</b><p>${p}</p></li>`).join('')}</ol></section>

      <section class="sw-sec"><div class="sw-cab"><small class="sw-pre">Opiniones</small><h2>Lo que dicen los que esquiaron con nosotros</h2></div>
        <div class="sw-opis">${opiniones.map(([t, n, c]) => `<figure class="sw-opi"><div class="sw-estrellas" aria-label="5 estrellas">★★★★★</div><blockquote>${esc(t)}</blockquote><figcaption><b>${esc(n)}</b> · ${esc(c)}</figcaption></figure>`).join('')}</div></section>

      <section class="sw-final" id="contacto"><div><h2>Asegurá tu equipo para julio</h2><p>Las fechas de vacaciones de invierno se llenan primero. Reservá ahora y pagás al retirar.</p></div>
        <div class="sw-hero-btns"><a class="sw-btn grande" href="#/reservar">Reservá tu equipo</a><button type="button" class="sw-btn claro grande" data-accion="web-wa">Escribinos por WhatsApp</button></div></section>
      ${C.sitioPie()}
      <button type="button" class="sw-wa" data-accion="web-wa" aria-label="Escribinos por WhatsApp"><svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.2.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.6.3-.2.2-.8.8-.8 2s.8 2.3 1 2.5c.1.2 1.6 2.5 4 3.5 1.5.6 2 .7 2.8.6.4-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.4-.2Z"/></svg></button>
    </div>`;
    if (param) setTimeout(() => { const el = document.getElementById(param); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 30);
    return html;
  };

  C.acciones['web-wa'] = () => C.aviso('En la web real esto abre el WhatsApp del rental');
})(window.CUADRA);
