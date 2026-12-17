#!/usr/bin/env sh
# Atajo desde la raíz: usa el Maven Wrapper de api/, que fija la versión de Maven en api/.mvn/wrapper.
# Entra a api/ para que los archivos generados (p. ej. Modulith) queden ahí y no en la raíz.
cd "$(dirname "$0")/api" && exec ./mvnw "$@"
