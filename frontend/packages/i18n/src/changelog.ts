// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Novedades para quien usa la app: qué cambió, en palabras, lo más nuevo primero (REQ-SITE-4).
export const changelog = {
  title: "Novedades",
  description: "Qué ha cambiado en la app, lo más nuevo primero.",
  entries: [
    {
      date: "2026-12-31",
      title: "Más claro mientras entrenas",
      changes: [
        "Cuando una serie sale del rango, la app te dice qué hacer en la siguiente según cuántas hiciste y las que pide ese ejercicio.",
        "En dominadas, fondos, flexiones y máquinas asistidas ya sabes qué anotar, porque la app habla de lastre o de ayuda en lugar de peso.",
        "La rutina en PDF le sirve a quien no tiene la app, ya que trae las aproximaciones, los descansos y una guía para entrenar con ella.",
        "El informe para tu entrenador ahora incluye las series por músculo y lo que hiciste la última vez en cada ejercicio.",
        "Si sales de la app mientras descansas, el celular te deja a la vista la hora en que termina. El sonido del final todavía depende de que Android no pause el navegador.",
        "La cuenta del descanso baja de manera fluida y muestra décimas al final.",
      ],
    },
    {
      date: "2026-12-28",
      title: "La pata de Matías",
      changes: [
        "Tu Huella ahora es la pata de Matías, hecha con tus repeticiones, y cada punto crece con el peso, cambia con el ejercicio y se acomoda en espiral áurea.",
        "Cada historia tiene su propio diseño, en blanco o en negro según el tema que uses, llega hasta los bordes y ya no deja ese hueco de abajo.",
        "Los discos bajan de tamaño parejo, tanto en alto como en ancho. El de 25 es el más grande y van juntos, como en la barra.",
      ],
    },
    {
      date: "2026-12-26",
      title: "Matías te avisa",
      changes: [
        "Los avisos ahora traen a Matías, con la barra si toca entrenar, dormido si descansas y con la báscula cuando toca pesarte.",
        "Si cambias de app mientras descansas, un aviso discreto te dice cuando termina. Funciona mejor en el computador, porque algunos Android lo cortan al salir de la app y en iPhone todavía no se puede.",
        "Cuando un aviso no se puede activar, la app te dice por qué y qué hacer.",
        "Algunos navegadores de Android, como Brave, no podían activar el aviso diario. Ya pueden.",
        "La app instalada abre con el ícono de Matías, y las barras del teléfono van con el tema que elijas. En Android, la de abajo puede tardar un día o más en cambiar.",
      ],
    },
    {
      date: "2026-12-25",
      title: "Descansa lo que toca",
      changes: [
        "Al guardar cada serie, la app cuenta tu descanso. Lo decide según el ejercicio o lo eliges tú, y puedes saltarlo cuando quieras.",
        "Si hoy no quieres aproximar, sáltate las aproximaciones con un toque. Tu rutina sigue igual.",
        "Al editar un ejercicio encuentras lo mismo que al crearlo, con días, aproximaciones, series, descanso y clave.",
      ],
    },
    {
      date: "2026-12-25",
      title: "Para compartir, si quieres",
      changes: [
        "Tus Huellas son imágenes listas para tus historias con tu último entreno, tu constancia, tu fuerza o un dibujo hecho con tus series que nadie más tiene. Están en Progreso, siguen sus filtros y solo salen si tú las compartes.",
        "Comparte tu rutina desde Rutinas, como imagen para tus historias o en un PDF para imprimirla.",
        "Un informe en PDF para tu médico o tu entrenador, y tú eliges qué lleva.",
        "Las rutinas de la comunidad quedan a un toque desde tu rutina, cuando entras con tu cuenta.",
      ],
    },
    {
      date: "2026-12-23",
      title: "Más tuya, y todo a la vista",
      changes: [
        "Instala la app con un botón, desde la portada o desde tu perfil.",
        "Marca las barras que hay en tu gimnasio, igual que los discos, y elígelas en cada ejercicio.",
        "Cambia de gimnasio desde una lista, ponles nombre o elimina los que ya no uses.",
        "Cuéntale desde cuándo entrenas, tu fecha de nacimiento y tu género, si quieres, y así ajusta el ritmo y las sugerencias.",
        "En una semana de descarga, tu rutina muestra las series de esos días junto a las normales. Al terminar vuelve a como estaba.",
        "Entrena en línea recta, porque cada ejercicio pide primero sus aproximaciones y luego las series efectivas.",
        "Al sincronizar ves si tu cuenta y tu celular tienen lo mismo, y qué hacer si algo no se guardó.",
        "Di desde cuándo sigues cada rutina. Las primeras tres semanas no cuentan como estancamiento.",
        "Busca rutinas de la comunidad por nombre y mira qué traen antes de copiarlas.",
        "Las pantallas aprovechan mejor las tabletas, y un botón para sincronizar cuando quieras.",
      ],
    },
    {
      date: "2026-12-22",
      title: "Cuentas, varias rutinas y entrenadores",
      changes: [
        "Entra con tu cuenta y sigue en otro dispositivo. Sin cuenta, todo funciona igual en tu navegador.",
        "Guarda varias rutinas, con una activa, y comparte las que quieras.",
        "Autoriza a quien te entrena a ver tu avance y ajustar tu rutina. Ves cada cambio y puedes terminar el permiso cuando quieras.",
        "Crea tus propios ejercicios y anota la clave de técnica de cada uno.",
        "Tu peso corporal junto a lo esperado para tu fase, con un solo pesaje por semana.",
        "Récords, resumen al terminar y un aviso diario opcional.",
      ],
    },
    {
      date: "2026-12-21",
      title: "Para entrenar de principio a fin",
      changes: [
        "Registra cada serie con un toque, también sin señal.",
        "Sugerencias de peso, aproximaciones y discos por lado, según lo que hay en tu gimnasio.",
        "Kilos y libras, varios gimnasios y una barra distinta por ejercicio si hace falta.",
        "Tu progreso y cuatro guías cortas.",
      ],
    },
  ],
} as const;
