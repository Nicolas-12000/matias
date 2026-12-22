// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Textos del sitio público (DESIGN.md §6.5). Solo se promete lo que ya funciona.
export const site = {
  skip: "Saltar al contenido",
  nav: { label: "Sitio", how: "Cómo funciona", questions: "Preguntas", guides: "Guías", about: "Matías", open: "Abrir la app", home: "Inicio" },
  start: "Probar sin cuenta",
  invite: "Por ahora las cuentas son por invitación. Para probarla no hace falta ninguna.",
  hero: {
    title: "Entrena con datos, no con memoria.",
    body: "Anota cada serie con un toque y llega al siguiente entreno sabiendo qué peso toca.",
    demo: "Demostración que puedes usar: guarda, corrige y cambia de unidad",
    pause: "Pausar demostración",
    play: "Reproducir demostración",
    day: "Tren superior",
    tryIt: "Pruébala: toca cualquier número.",
    again: "Empezar de nuevo",
  },
  progression: {
    title: "Sabe cuándo subir",
    body: "Cuando llegas al tope del rango en todas las series, sube. Si no, buscas una repetición más. Cambia lo que hiciste y mira qué te sugeriría.",
    did: "Hoy hiciste {weight} {unit}",
    set: "Serie {n}",
    next: "La próxima vez",
    up: "Llegaste a {max} en todas las series: subes y vuelves a empezar desde {min}.",
    hold: "Te quedas en el mismo peso y buscas una repetición más en las series que no llegaron al tope.",
  },
  warmup: {
    title: "Las aproximaciones ya están calculadas",
    body: "Salen de tu peso de trabajo y de los discos que hay en tu gimnasio. También te dice qué poner en cada lado de la barra.",
    work: "¿Con cuánto vas a entrenar?",
    steps: "Sube así hasta llegar. Toca un paso y mira qué discos poner.",
    goal: "meta",
    pick: "Aproximaciones para {weight} {unit}",
  },
  week: {
    title: "Descansar cuenta como plan",
    body: "La constancia se mide en semanas cumplidas, no en días seguidos. Si te saltas el martes y entrenas el jueves, la semana vale igual.",
    label: "Cuatro semanas de ejemplo: todas cumplidas, con el entreno en días distintos.",
    result: "4 semanas cumpliendo tu plan",
    done: "Entreno",
    rest: "Descanso",
  },
  progress: {
    title: "Mira si de verdad avanzas",
    body: "Tu fuerza estimada, tu peso corporal y tu constancia, cada uno en su gráfico y con la conclusión escrita arriba. Desliza sobre la línea para ver cada día.",
    pick: "Qué mirar",
    views: { strength: "Fuerza", weight: "Peso corporal" },
    sample: "Datos de ejemplo",
    titles: { strength: "Press de banca subió 20 % en 11 semanas", weight: "Bajas 0,3 kg por semana" },
    expectedNote: "Junto a tu peso va lo esperado para tu fase. Se revisa cada cuatro semanas desde lo que de verdad pesas.",
  },
  more: {
    title: "Y además",
    points: [
      { title: "Semana de descarga", body: "La activas con dos fechas: mismos pesos, la mitad de las series, y no cuenta como estancamiento." },
      { title: "Vuelta de una pausa", body: "Si dejaste un ejercicio dos semanas o más, arrancas más liviano." },
      { title: "Récords", body: "Te avisa cuando superas tu mejor marca, sin celebraciones que estorben." },
      { title: "Kilos, libras y varios gimnasios", body: "Cada gimnasio guarda sus discos, su barra y sus mancuernas." },
      { title: "Fuerza en definición", body: "Si bajas de peso y mueves lo mismo, lo cuenta como avance." },
      { title: "Sin conexión y sin anuncios", body: "Cada serie se guarda al instante en tu celular. No hay rastreadores." },
    ],
  },
  guides: { title: "Guías cortas", all: "Ver todas las guías" },
  matias: { title: "Por Matías", question: "¿Por qué Matías?", body: "El nombre, la historia y quién la hizo.", link: "Conoce el proyecto" },
  faq: {
    title: "Preguntas frecuentes",
    items: [
      { q: "¿Es gratis?", a: "Sí. No tiene anuncios ni planes de pago." },
      { q: "¿Funciona sin internet?", a: "Sí. Ábrela una vez con conexión y desde ahí puedes registrar entrenos completos sin señal." },
      { q: "¿Qué es la doble progresión?", a: "Primero sumas repeticiones con el mismo peso hasta llegar al tope del rango, por ejemplo 12. Entonces subes el peso y vuelves a empezar desde el mínimo, por ejemplo 8." },
      { q: "¿Y si no llego a las repeticiones?", a: "Se guarda igual. La app te avisa, nunca te bloquea, y si un peso nuevo no sale dos sesiones seguidas te propone volver al anterior." },
      { q: "¿Sirve si entreno en libras o en varios gimnasios?", a: "Sí. Cada ejercicio puede ir en kilos o en libras, y cada gimnasio guarda sus propios discos, barra y mancuernas." },
      { q: "¿Dónde quedan mis datos si no tengo cuenta?", a: "Solo en el navegador donde la usas. Si borras los datos del navegador, se borran también." },
    ],
  },
  closing: { title: "Arma tu primera rutina en un minuto", body: "Sin cuenta y sin instalar nada. Tus series se quedan en tu celular." },
  footer: {
    links: "Enlaces del sitio",
    letters: [["M", "Monitor de"], ["A", "Avance para"], ["T", "Tu"], ["I", "Intensidad,"], ["A", "Aproximaciones y"], ["S", "Series"]],
  },
  about: { description: "Por qué la app se llama M.A.T.I.A.S. y quién la hizo.", name: "Qué significa el nombre", acronym: "Monitor de Avance para Tu Intensidad, Aproximaciones y Series", made: "Quién la hizo" },
} as const;
