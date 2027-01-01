// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { toKg, type WeightUnit } from "@matias/engine";

const LARGEST_KG = 25;
/** Con este exponente cada disco baja un escalón parecido: 20 mide el 94 % del de 25, 10 el 76 % y 2,5 el 50 %. */
const STEP = 0.3;

/**
 * Tamaño de un disco comparado con el de 25, alto y ancho por igual. Nada pasa del de 25, por más que pese (REQ-GYM-14).
 * Con tres decimales: una potencia puede variar en el último dígito entre Node y el navegador, y React avisa que no coinciden.
 */
export const plateScale = (plate: number, unit: WeightUnit): number => Math.round(Math.min(1, toKg(plate, unit) / LARGEST_KG) ** STEP * 1000) / 1000;
