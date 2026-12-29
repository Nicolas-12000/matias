// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Lo que se comparte: Huellas para historias y documentos en PDF (REQ-SHARE).
export const share = {
  share: "Compartir", download: "Descargar", making: "Preparando…", failed: "No se pudo preparar. Cierra e inténtalo otra vez.",
  huellas: {
    action: "Huellas", title: "Tus Huellas", pick: "Elige una Huella", none: "Con estos filtros no hay entrenos. Guarda uno, o cambia el periodo, y aquí aparece tu primera Huella.",
    follows: "Siguen tus filtros de Progreso: {range}, {part}. Si los cambias, tus Huellas cambian con ellos.",
    more: "Solo se comparte lo que ves en la imagen.",
    missing: "Las que te faltan",
    needs: {
      ROUTINE: "Está en Rutinas, en el botón Compartir.", PRINT: "Aparece con 2 entrenos.", WORKOUT: "Aparece con tu primer entreno.",
      BAR: "Aparece con una serie en barra que se pueda armar con discos comunes.", WEEKS: "Aparece con 2 semanas seguidas cumplidas.",
      STRENGTH: "Aparece cuando tu fuerza suba y haya 2 semanas entre tu primera marca y la última.", LIFT: "Aparece cuando un ejercicio suba 1 kg o más en 2 semanas o más.",
      SETS: "Aparece con 20 series.", BODY: "Aparece con 3 pesajes en 2 semanas o más, si tu peso cambió medio kilo.",
    },
    ranges: { "4w": "4 semanas", "12w": "12 semanas", "6m": "6 meses", all: "todo tu historial" }, wholeBody: "todo el cuerpo",
    names: { ROUTINE: "Mi rutina", PRINT: "Mi huella", WORKOUT: "Mi entreno", BAR: "Mi barra", WEEKS: "Constancia", STRENGTH: "Fuerza", LIFT: "Mejor ejercicio", SETS: "Series", BODY: "Peso corporal" },
    print: "entrenos en {span}, y esta es la huella que dejaron",
    workout: "Mi mejor serie: {set} en {exercise}", workoutPlain: "y la próxima vez, un poco más",
    bar: "en la barra, {reps} veces, en {exercise}", barOnce: "en la barra, de una, en {exercise}",
    workoutSets: "{n} series",
    weeks: "semanas seguidas cumpliendo lo que me prometí",
    strength: "más fuerte que hace {span}",
    strengthOf: "más fuerte en {part} que hace {span}",
    lift: "más en {exercise} que hace {span}",
    sets: "series en {span}, y todas empezaron con la primera", setsOf: "series de {part} en {span}, y todas empezaron con la primera",
    body: "en {span}, a mi ritmo",
    facts: { sessions: "entrenos", sets: "series", exercises: "ejercicios", weeks: "semanas seguidas", minutes: "minutos" },
    period: "{from} – {to}",
    estimated: "Máximo estimado",
    span: { weeks: "{n} semanas", days: "{n} días" },
    alt: "Huella: {value} {phrase}",
  },
  pdf: {
    page: "Página {n} de {total}", preview: "Primera página del documento", made: "Hecho con {name}", by: "De {name}",
  },
  routine: {
    action: "Compartir", actionLabel: "Compartir la rutina", title: "Comparte tu rutina", as: "Cómo compartirla", image: "Imagen", pdf: "PDF",
    imageHelp: "Para tus historias, con toda tu semana. Nunca lleva tus pesos.", imageAlt: "Imagen con tu semana de entreno", slogan: "Yo entreno con Matías", restDay: "Descanso", count: "{n} ejercicios", countOne: "1 ejercicio", help: "Para imprimirla o mandarla. Lleva los días, los ejercicios, las series y tus notas, pero nunca tus pesos ni tu historial.",
    summary: "Días de entreno: {days} · Ejercicios: {exercises} · Series por semana: {sets}", rest: "Descanso: {days}", file: "rutina",
    columns: { exercise: "Ejercicio", plan: "Series", scheme: "Cómo" }, empty: "Sin ejercicios todavía: {days}",
  },
  report: {
    action: "Informe en PDF", title: "Informe en PDF", help: "Un documento sobrio para tu médico o tu entrenador. Tú decides qué lleva.",
    include: "Qué incluir", parts: { strength: "Fuerza", body: "Peso corporal", routine: "Rutina" },
    heading: "Informe de entrenamiento", file: "informe", period: "Del {from} al {to}", tiles: { sessions: "Entrenos", sets: "Series", weeks: "Semanas cumplidas" },
    strength: { title: "Fuerza por ejercicio", columns: { exercise: "Ejercicio", first: "Primera marca", last: "Última marca", change: "Cambio", sets: "Series" }, none: "Sin entrenos en este periodo." },
    body: { title: "Peso corporal", summary: "De {from} a {to} kg ({change} kg), en promedios de 7 días.", one: "{from} kg, en promedio de 7 días.", phase: "Fase actual: {phase}, desde el {date}.", columns: { date: "Fecha", average: "Promedio de 7 días" }, none: "Sin pesajes en este periodo." },
    routine: "Rutina actual: {name}",
    units: { KG: "kg", SECONDS: "s", REPS: "reps" },
    method: "Los datos los registró la propia persona. La marca en kilos es el máximo estimado para una repetición con la fórmula de Epley, así que no es una prueba medida, y los números de las máquinas no son comparables entre gimnasios. Este documento informa, pero no es un examen ni una recomendación médica.",
  },
} as const;
