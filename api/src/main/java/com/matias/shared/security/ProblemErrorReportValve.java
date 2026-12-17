// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.security;

import com.matias.shared.error.ErrorCode;
import java.io.IOException;
import org.apache.catalina.connector.Request;
import org.apache.catalina.connector.Response;
import org.apache.catalina.valves.ErrorReportValve;
import org.springframework.http.HttpStatusCode;

/**
 * Errores que Tomcat produce antes de que la petición llegue a Spring (cabeceras o rutas mal
 * formadas). Sustituye su página HTML por el problema JSON de AGENTS.md §8, sin dejar ver el
 * servidor, y con las mismas cabeceras de seguridad que el resto de las respuestas. Tomcat la crea
 * por nombre de clase, por eso es pública.
 */
public class ProblemErrorReportValve extends ErrorReportValve {

  @Override
  protected void report(Request request, Response response, Throwable throwable) {
    int status = response.getStatus();
    // Mismas guardas que la válvula original: nada que reportar o ya se escribió un cuerpo.
    if (status < 400 || response.getContentWritten() > 0 || !response.setErrorReported()) {
      return;
    }
    response.setHeader("Content-Security-Policy", SecurityConfig.CONTENT_SECURITY_POLICY);
    response.setHeader("Permissions-Policy", SecurityConfig.PERMISSIONS_POLICY);
    response.setHeader("Cache-Control", "no-store");
    try {
      ProblemResponses.write(
          response, ErrorCode.forStatus(HttpStatusCode.valueOf(status)), status, "container error");
      response.finishResponse();
    } catch (IOException ex) {
      // El cliente ya cerró la conexión: no hay a quién responder.
    }
  }
}
