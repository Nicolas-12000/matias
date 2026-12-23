// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

/** Política de tratamiento de datos (Ley 1581 de 2012 y Decreto 1377 de 2013). Borrador: falta la revisión de una persona abogada. */
export const privacy = {
  title: "Política de datos",
  description: "Qué guarda M.A.T.I.A.S. de ti, para qué, quién lo ve y cómo pedir que se corrija o se borre.",
  draft: "Borrador en revisión legal. Versión 2026-12.",
  link: "Política de datos",
  contactTitle: "Escríbenos",
  contact: "Escribe a {email}. Respondemos una consulta en máximo 10 días hábiles y un reclamo en máximo 15.",
  contactPending: "El correo de contacto se publica aquí antes de abrir cuentas.",
  sections: [
    { title: "Quién responde por tus datos", body: ["Nicolás Alejandro García Pasmiño, desde Colombia, creó y administra M.A.T.I.A.S. y es responsable del tratamiento."] },
    { title: "Sin cuenta", body: ["Todo lo que registras se queda en tu navegador. No nos llega nada, así que no lo podemos ver ni recuperar. Lo borras desde tu perfil o borrando los datos del navegador."] },
    { title: "Qué guardamos si tienes cuenta", body: [
      "Para entrar: tu correo y tu nombre. La contraseña la maneja el servicio de identidad de Amazon Web Services: nosotros nunca la vemos.",
      "Para entrenar: tus rutinas, gimnasios, entrenos, series, pausas y semanas de descarga.",
      "De tu cuerpo: tu peso, tu peso meta, tu fase y, si quieres, el año en que naciste.",
      "Si activas los avisos: la dirección que da tu navegador para enviártelos y la hora que elijas.",
      "Por seguridad: un registro técnico de errores, sin tu correo ni tu peso. Se borra a los 7 días.",
    ] },
    { title: "Datos sensibles", body: ["Tu peso y tu historial de entrenos pueden decir algo de tu salud, y la ley los protege más. No estás en la obligación de autorizar que los guardemos: sin cuenta usas la app igual y se quedan en tu navegador."] },
    { title: "Para qué los usamos", body: ["Para sugerirte pesos, mostrar tu progreso, avisarte y tener lo mismo en todos tus dispositivos. No los vendemos, no hay publicidad y no hay rastreadores de terceros."] },
    { title: "Quién los ve", body: [
      "Tú. Quien administra la app ve tu nombre, tu correo y el estado de tu cuenta, nunca tus entrenos ni tu peso.",
      "Tu entrenador, solo si lo autorizas, y hasta que tú quieras.",
      "Si haces pública una rutina, cualquier persona con cuenta ve la rutina y tu nombre.",
      "Amazon Web Services los guarda por encargo nuestro, en servidores que pueden estar fuera de Colombia.",
    ] },
    { title: "Tus derechos", body: [
      "Conocer, actualizar y corregir tus datos, y pedir prueba de la autorización que diste.",
      "Saber cómo los hemos usado y descargarlos gratis desde tu perfil.",
      "Retirar tu autorización y borrar tu cuenta con todo lo que tiene, también desde tu perfil.",
      "Presentar una queja ante la Superintendencia de Industria y Comercio si crees que no cumplimos.",
    ] },
    { title: "Menores de edad", body: ["Las cuentas son para mayores de 18 años."] },
    { title: "Cuánto tiempo", body: ["Los conservamos mientras tengas tu cuenta. Al borrarla se borran tus datos. Si esta política cambia, te la mostramos y te pedimos aceptarla otra vez."] },
  ],
} as const;
