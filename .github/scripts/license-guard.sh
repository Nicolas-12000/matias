#!/usr/bin/env bash
# SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
# Copyright (c) 2026 Nicolás Alejandro García Pasmiño
#
# Falla si falta el aviso de autoría, el encabezado SPDX o el crédito en "Acerca de".
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

SPDX_ID="SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution"
AUTHOR="Nicolás Alejandro García Pasmiño"
fail=0
err() { echo "::error::$*"; fail=1; }

grep -q "^Required Notice: Copyright (c) .*${AUTHOR}" LICENSE || err "LICENSE: missing 'Required Notice' line with the author name"
grep -q '^## Additional Terms' LICENSE || err "LICENSE: missing 'Additional Terms' section"

# Own source files only. Generated type declarations (*.d.ts) are skipped.
while IFS= read -r f; do
  head -5 "$f" | grep -qF "$SPDX_ID" || err "Missing SPDX header: $f"
done < <(git ls-files --cached --others --exclude-standard -- '*.java' '*.ts' '*.tsx' '*.sql' '*.tf' '*.sh' | grep -v '\.d\.ts$')

about=frontend/src/components/site/site-chrome.tsx
messages=frontend/packages/i18n/src/es.ts
[ -f "$about" ] || err "Missing About component: $about"
grep -q 'es\.about' "$about" 2>/dev/null || err "$about must render the credit from es.about"
grep -q "$AUTHOR" "$messages" 2>/dev/null || err "$messages: about.credit must contain the author name"

exit "$fail"
