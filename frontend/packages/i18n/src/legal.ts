// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

/**
 * Textos legales (Ley 1581 de 2012, Decreto 1377 de 2013, Ley 1480 de 2011 y Código Civil). Borradores: falta la revisión de una
 * persona abogada. Los términos son amplios donde protegen al equipo; la política dice lo que la ley pide, con los derechos y plazos por
 * remisión a ella, sin promesas de más. Nada niega un derecho: una cláusula así no tiene efecto (Ley 1480, arts. 42 y 43).
 */
const draft = "Borrador en revisión legal. Versión 2026-12.";

export const terms = {
  title: "Términos de uso",
  description: "Hicimos M.A.T.I.A.S. de buena fe para entrenar mejor. Estas son las reglas para usarla.",
  draft, link: "Términos de uso",
  sections: [
    { title: "Aceptación", body: ["Al usar la app, con o sin cuenta, aceptas estos términos. Si no estás de acuerdo, no la uses."] },
    { title: "Qué es", body: [
      "Una herramienta gratuita para registrar entrenamientos. Sus sugerencias, avisos y gráficas son cálculos automáticos hechos con lo que tú escribes: informan y orientan, no son una orden ni una garantía de resultados.",
      "No es un servicio médico, de nutrición ni de entrenamiento personal, y no reemplaza a profesionales. Antes de entrenar, consulta si tienes una lesión, una condición de salud, un embarazo o cualquier duda.",
    ] },
    { title: "Tu entrenamiento es decisión tuya", body: [
      "Entrenar con peso tiene riesgos, incluidas lesiones graves. Al hacerlo los conoces y los aceptas.",
      "Tú eliges el ejercicio, el peso, la técnica, el lugar y el equipo, y puedes ignorar cualquier sugerencia. Detente si sientes dolor, mareo o falta de aire.",
    ] },
    { title: "Menores de edad", body: [
      "Una persona menor de edad solo puede usar la app con autorización y supervisión de su madre, padre o representante legal. Quien autoriza acepta estos términos y la política de datos en su nombre, y responde por su entrenamiento y por el uso que haga de la app.",
      "Si alguien menor la usa sin ese permiso o dando datos falsos, la responsabilidad es suya y de quienes lo tienen a cargo. Si nos enteramos, podemos cerrar la cuenta y borrar sus datos.",
    ] },
    { title: "Uso de buena fe", body: [
      "Escribe datos verdaderos, cuida tu contraseña y no prestes tu cuenta. Lo que se haga con ella es responsabilidad tuya.",
      "No se permite atacar ni sobrecargar la app, saltarse su seguridad, extraer datos de otras personas, suplantar a nadie, ni usarla para algo ilegal, para causar daño o para fabricar un reclamo.",
      "Tampoco se permite copiar el sitio o la app de forma masiva, ni usar sus textos, dibujos, rutinas o datos para entrenar modelos de inteligencia artificial o armar bases de datos. Tampoco se permite usar el sitio, la app o su código para que una herramienta, incluida la inteligencia artificial, la rehaga y salga como otro producto. Un asistente sí puede visitar las páginas públicas cuando una persona se lo pide, para leerlas, citarlas o recomendarlas.",
      "Quien incumpla responde por los daños que cause a la app, al equipo o a otras personas, incluidos los reclamos de terceros que provoque.",
    ] },
    { title: "Lo que publicas y lo que hacen otras personas", body: [
      "Lo que publicas es responsabilidad tuya. Nos permites mostrarlo, y otras personas pueden copiarlo. Podemos retirarlo en cualquier momento.",
      "No revisamos ni recomendamos las rutinas de la comunidad: si usas una, lo decides tú.",
      "A tu entrenador lo eliges tú. No trabaja para nosotros, no verificamos su formación y lo que acuerden es entre ustedes.",
    ] },
    { title: "Disponibilidad", body: [
      "La app se ofrece como está y según disponibilidad. Puede tener errores, cambiar, interrumpirse o terminar.",
      "Tus datos también dependen de tu dispositivo y tu navegador. Guarda tu propia copia: se descarga desde el perfil.",
    ] },
    { title: "Suspensión", body: ["Podemos limitar, suspender o cerrar una cuenta que incumpla estos términos o ponga en riesgo a la app o a otras personas. Tú puedes borrar la tuya cuando quieras."] },
    { title: "Responsabilidad", body: [
      "Hasta donde la ley lo permite, el equipo de M.A.T.I.A.S. y quienes colaboran en ella no responden por lesiones, pérdida de datos, pérdidas económicas ni otros daños que vengan de usar o no poder usar la app, de decisiones de entrenamiento, de datos equivocados, de lo que hagan otras personas o de fallas fuera de su control.",
    ] },
    { title: "Propiedad", body: ["El nombre, el dibujo y los textos son de quienes los crearon. El código se usa según su licencia."] },
    { title: "Cambios y ley", body: [
      "Los cambios importantes se avisan en la app. Si una parte de estos términos no fuera válida, lo demás sigue vigente.",
      "Se aplica la ley de Colombia. Si algo no te funciona, escríbenos primero: queremos resolverlo directamente contigo.",
    ] },
  ],
} as const;

export const privacy = {
  title: "Política de datos",
  description: "Pedimos lo justo para que la app funcione, y tú decides qué escribes.",
  draft, link: "Política de datos",
  contactTitle: "Contacto",
  contact: "Para consultas, correcciones o para retirar tu autorización, escríbenos desde el correo de tu cuenta. Podemos pedirte que confirmes quién eres. Respondemos en los plazos de la ley.",
  copyEmail: "Copiar correo", emailCopied: "Listo, correo copiado",
  contactPending: "El correo de contacto se publica aquí antes de abrir cuentas.",
  sections: [
    { title: "Responsable", body: ["El equipo de M.A.T.I.A.S., en Colombia."] },
    { title: "Sin cuenta", body: ["Lo que registras se queda en tu navegador. No lo recibimos ni podemos recuperarlo."] },
    { title: "Con cuenta", body: [
      "Guardamos tu correo, tu nombre, tus entrenamientos, tu peso, los datos de tu perfil que decidas escribir, como tu fecha de nacimiento, tu género o desde cuándo entrenas, y los datos técnicos para que la app funcione.",
      "El peso y los entrenamientos pueden ser datos sensibles. Darlos es opcional: puedes usar la app sin cuenta.",
    ] },
    { title: "Para qué", body: ["Para prestarte el servicio, mantenerlo, mejorarlo y darle seguridad, prevenir abusos, cumplir la ley y defender nuestros derechos."] },
    { title: "Quién los recibe", body: [
      "Los entrenadores que autorices y, si publicas una rutina, quienes tengan cuenta. No controlamos lo que hagan con lo que ya vieron.",
      "Proveedores de tecnología que trabajan para la app, dentro o fuera de Colombia: al aceptar autorizas ese envío. También las autoridades, cuando la ley lo exija.",
    ] },
    { title: "Menores de edad", body: ["Los datos de una persona menor de edad solo se tratan con la autorización de su madre, padre o representante legal, que responde por darla. Si falta, escríbenos y los borramos."] },
    { title: "Seguridad", body: ["Cuidamos tus datos con medidas razonables, aunque ningún sistema es infalible. Ayúdanos cuidando tu contraseña y tu dispositivo."] },
    { title: "Tú tienes el control", body: ["Desde el perfil puedes ver, corregir y descargar tus datos, y borrar tu cuenta. Tienes los derechos del artículo 8 de la Ley 1581 de 2012."] },
    { title: "Vigencia", body: ["Rige desde su publicación. Guardamos los datos mientras tengas cuenta y, después, lo que la ley exija o permita. Los cambios importantes se avisan en la app."] },
  ],
} as const;
