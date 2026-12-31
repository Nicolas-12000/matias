-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

-- El motivo de una pausa ya no se pregunta ni se guarda (REQ-PROGRESS-6): podía ser un dato de salud.
-- Con `updated_at` nuevo, cada celular también cambia su copia al sincronizar. Repetirla no cambia nada.
UPDATE training_pause_periods SET reason = 'OTHER', updated_at = now() WHERE reason <> 'OTHER';
