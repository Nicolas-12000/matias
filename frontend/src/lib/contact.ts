// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

/**
 * El correo viaja al revés y en base64: ni el HTML ni los scripts tienen algo con forma de correo para los robots que los
 * recogen. No es un secreto: quien quiere escribir lo copia con un toque (REQ-CONSENT-6).
 */
export const hideEmail = (email: string): string => btoa([...email].reverse().join(""));
export const showEmail = (hidden: string): string => [...atob(hidden)].reverse().join("");
