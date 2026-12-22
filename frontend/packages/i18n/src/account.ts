// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

/** Iniciar sesión y estado de la sincronización (DESIGN.md §6.4.1). */
export const account = {
  title: "Tu cuenta",
  signIn: "Iniciar sesión",
  signInDetail: "Guarda tus entrenos y ábrelos en otro dispositivo",
  expired: "Tu sesión expiró. Lo que registraste sigue guardado aquí.",
  forgot: "¿Olvidaste tu contraseña?",
  byInvitation: "El acceso es por invitación.",
  backToSignIn: "Volver a iniciar sesión",
  newCode: "Pedir otro código",
  recovered: "Listo, tu contraseña cambió. Ya puedes entrar.",
  keepApart: "Empezar sin ellos",
  accept: "Leí y acepto el tratamiento de mis datos",
  passwordHint: "Mínimo 8 caracteres, con mayúscula, minúscula, número y símbolo.",
  dataDetail: "Tus datos están en tu cuenta y en este dispositivo.",
  fields: { email: "Correo", password: "Contraseña", newPassword: "Contraseña nueva", code: "Código" },
  steps: {
    credentials: { title: "Iniciar sesión", body: "Tus entrenos, en todos tus dispositivos.", submit: "Iniciar sesión" },
    firstPassword: { title: "Elige tu contraseña", body: "La que te llegó por correo era temporal. Esta solo la sabrás tú.", submit: "Guardar y entrar" },
    recover: { title: "Recuperar contraseña", body: "Te enviamos un código al correo de tu cuenta.", submit: "Enviar código" },
    code: { title: "Revisa tu correo", body: "Si {email} tiene cuenta, el código llega en unos minutos.", submit: "Cambiar contraseña" },
    consent: { title: "Tus datos", body: "Antes de empezar, esto es lo que guardamos.", submit: "Aceptar y entrar" },
    move: { title: "Ya entrenabas aquí", body: "Este navegador tiene rutinas o entrenos de antes de iniciar sesión.", submit: "Pasarlos a mi cuenta" },
  },
  // shortcut: resumen de hechos, no la política. Falta el texto legal del dueño antes de abrir cuentas reales.
  policy: [
    "Tu correo y tu nombre, para entrar.",
    "Tus rutinas, series y peso corporal, para calcular tu progreso.",
    "Quien administra la app no ve tus entrenos ni tu peso.",
    "Puedes descargar o borrar todo cuando quieras.",
  ],
  unavailable: { title: "Todavía no hay cuentas", body: "Puedes usar la app completa sin cuenta. Tus datos se quedan en este navegador.", action: "Abrir la app" },
  sync: {
    idle: "Todo sincronizado",
    syncing: "Sincronizando",
    pendingOne: "1 cambio pendiente de sincronizar",
    pending: "{n} cambios pendientes de sincronizar",
    auth: "Inicia sesión para sincronizar",
    update: "Actualiza la app para seguir sincronizando",
    error: "No pudimos sincronizar. Tus registros siguen guardados aquí.",
  },
  signOut: {
    title: "Cerrar sesión",
    action: "Cerrar sesión",
    body: "Tus datos quedan en tu cuenta y se borran de este dispositivo.",
    pending: "Hay cambios sin sincronizar ({n}). Si cierras sesión ahora, se pierden.",
    syncFirst: "Sincronizar antes",
    lose: "Cerrar sesión y perderlos",
  },
  errors: {
    WRONG_CREDENTIALS: "El correo o la contraseña no coinciden.",
    DISABLED: "Tu cuenta está desactivada. Habla con quien administra la app.",
    INVITATION_EXPIRED: "Tu contraseña temporal venció. Pide que te reenvíen la invitación.",
    WEAK_PASSWORD: "Esa contraseña no cumple los requisitos. Prueba con una más larga.",
    WRONG_CODE: "Ese código no sirve o ya venció. Pide uno nuevo.",
    SESSION_EXPIRED: "Pasó mucho tiempo. Inicia sesión otra vez.",
    TOO_MANY: "Demasiados intentos. Espera unos minutos y vuelve a probar.",
    OFFLINE: "No pudimos conectar. Revisa tu conexión y vuelve a intentarlo.",
    UNKNOWN: "Algo salió mal de nuestro lado. Vuelve a intentarlo.",
  },
} as const;
