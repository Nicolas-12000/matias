// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Guías públicas (AGENTS.md §16.3): cada una responde una pregunta en menos de 800 palabras y usa el motor de la app para el ejemplo.
export const guides = {
  title: "Guías",
  description: "Respuestas cortas sobre cómo progresar en fuerza, con ejemplos que calcula la misma app.",
  more: "Sigue con",
  open: "Pruébalo en la app",
  example: "El ejemplo",
  strength: {
    caption: "Press de banca de una persona que pasa de {from} kg a {to} kg de peso corporal",
    measure: "Medida", before: "Antes", after: "Después", change: "Cambio",
    absolute: "Fuerza absoluta (kg)", simple: "Relativa, fuerza ÷ peso", adjusted: "Relativa ajustada, fuerza ÷ peso^0,67",
  },
  deload: { caption: "Press de banca, 3 series de 8 a 12", week: "Semana", normal: "Normal", light: "De descarga", weight: "Peso (kg)", sets: "Series", reps: "Repeticiones" },
  items: [
    {
      slug: "double-progression", demo: "progression",
      title: "Doble progresión para saber cuándo subir de peso",
      description: "Primero sumas repeticiones y después kilos. Cómo funciona la doble progresión y qué hacer cuando el salto es muy grande.",
      sections: [
        { title: "La idea en una frase", text: ["Eliges un rango, por ejemplo de 8 a 12 repeticiones. Con el mismo peso buscas una repetición más cada vez. Cuando llegas a 12 en todas las series, subes el peso y vuelves a empezar desde 8.", "Se llama doble porque progresas en dos cosas, siempre en el mismo orden, que es primero las repeticiones y luego la carga."] },
        { title: "Las series no tienen que salir iguales", text: ["Hacer 12, 10 y 9 con el mismo peso es normal, porque la fatiga se acumula. Por eso cada serie se compara con lo que esa misma serie hizo la vez pasada y no con la primera del día."] },
        { title: "Si el salto es muy grande", text: ["Pasar de 10 a 12 kg por mancuerna es un 20 % más. Muchas veces las repeticiones caen por debajo del mínimo y parece que perdiste fuerza.", "La salida es subir por partes, con la primera serie en el peso nuevo y las demás en el anterior. En cada entreno subes una serie más, hasta tenerlas todas arriba."] },
        { title: "Si te quedas quieto", text: ["Un mal día no significa nada, pero si en varias semanas tu mejor marca no se mueve, baja un escalón de peso y reconstruye desde ahí, porque suele funcionar mejor que insistir."] },
      ],
      related: ["warm-up-sets", "deload-weeks"],
    },
    {
      slug: "warm-up-sets", demo: "warmup",
      title: "Cuántas series de aproximación hacer y con qué peso",
      description: "Cómo llegar al peso de trabajo sin cansarte antes de tiempo, con los discos que hay en tu gimnasio.",
      sections: [
        { title: "Para qué sirven", text: ["Una aproximación es una serie liviana antes de las que cuentan. Repasas el movimiento y te acostumbras a la carga. No busca cansarte, así que si terminas sin aire, fue demasiado."] },
        { title: "Más peso, menos repeticiones", text: ["En el primer ejercicio compuesto de cada músculo, la app usa tres pasos, 40 % por 8, 60 % por 5 y 80 % por 3, y suma uno de 90 % por 1 si vas a hacer 5 repeticiones o menos. El siguiente compuesto del mismo músculo pide uno solo, y un aislamiento uno o ninguno.", "Los porcentajes salen de tu peso de trabajo, así que nunca calientas con más de lo que vas a entrenar. Puedes cambiar cuántas haces en cada ejercicio, o saltarlas. Son una guía práctica, porque la investigación sobre cuántas convienen es limitada."] },
        { title: "El peso tiene que existir", text: ["El 55 % de 72,5 kg es 39,9 kg, y nadie puede armar eso. Se usa el peso más cercano que permiten tus discos, y con barra nunca baja del peso de la barra vacía."] },
        { title: "No cuentan como trabajo", text: ["No suman al volumen de la semana ni a tus marcas. Y son opcionales, así que si un día las saltas, tu progresión no cambia."] },
      ],
      related: ["double-progression", "relative-strength"],
    },
    {
      slug: "relative-strength", demo: "strength",
      title: "Fuerza relativa para saber si avanzas en definición",
      description: "Mover lo mismo pesando menos también es progreso. Tres formas de medir tu fuerza cuando baja la báscula.",
      sections: [
        { title: "Por qué engaña mirar solo los kilos", text: ["Si bajas de peso y tu press de banca se mantiene, los kilos de la barra dicen que no pasó nada. Sin embargo, cada kilo de tu cuerpo está moviendo más, y eso es la fuerza relativa."] },
        { title: "Tres números para tres preguntas", text: ["La absoluta dice cuánto mueves. La relativa simple divide esa fuerza por tu peso. La ajustada usa el peso elevado a 0,67, porque la fuerza no crece al mismo ritmo que el cuerpo.", "La simple suele exagerar el avance cuando bajas de peso. Por eso en definición la app mira primero la ajustada."] },
        { title: "Qué esperar en cada fase", text: ["En definición, mantener la ajustada ya es un buen resultado, aunque pierdas algo de fuerza absoluta. En volumen y en mantenimiento debería subir la absoluta."] },
        { title: "Lo que estos números no dicen", text: ["No miden grasa ni músculo. Compárate solo contigo y en el mismo ejercicio, porque el número de una máquina no equivale al de otra. Si bajas rápido y tu fuerza cae, puede valer la pena ir más despacio, y si tienes dudas, habla con un profesional."] },
      ],
      related: ["deload-weeks", "double-progression"],
    },
    {
      slug: "deload-weeks", demo: "deload",
      title: "Semana de descarga para descansar sin perder lo ganado",
      description: "Qué es una semana de descarga, cuándo puede servirte y cómo armarla sin dejar de entrenar.",
      sections: [
        { title: "Qué es", text: ["Una semana en la que sigues yendo al gimnasio, pero haces menos. Mantienes el peso para no perder la costumbre de la carga y recortas las series, que son las que más cansan."] },
        { title: "Señales de que puede tocar", text: ["Varios ejercicios se estancan a la vez, repites pesos que antes salían fáciles o las últimas series se caen mucho más de lo normal. Un solo ejercicio quieto no basta, porque ese se arregla por separado."] },
        { title: "Cómo la arma la app", text: ["Mismo peso, la mitad de las series y las repeticiones en el mínimo del rango. Debes terminar cada ejercicio sintiendo que podías hacer más."] },
        { title: "Después", text: ["Vuelves a tu plan donde lo dejaste. Esa semana no cuenta como estancamiento, así que tu progresión sigue igual."] },
      ],
      related: ["double-progression", "relative-strength"],
    },
  ],
} as const;
