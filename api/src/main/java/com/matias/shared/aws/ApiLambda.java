// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.aws;

import com.amazonaws.serverless.exceptions.ContainerInitializationException;
import com.amazonaws.serverless.proxy.model.AwsProxyResponse;
import com.amazonaws.serverless.proxy.model.HttpApiV2ProxyRequest;
import com.amazonaws.serverless.proxy.spring.SpringBootLambdaContainerHandler;
import com.amazonaws.services.lambda.runtime.Context;
import com.amazonaws.services.lambda.runtime.RequestStreamHandler;
import com.matias.ApiApplication;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import org.springframework.context.ApplicationContext;
import org.springframework.web.context.support.WebApplicationContextUtils;

/**
 * Entrada de {@code matias-api} (ADR-015): la Function URL entrega cada petición como evento y aquí
 * pasa por la misma aplicación que corre en local, con los mismos filtros.
 */
public class ApiLambda implements RequestStreamHandler {

  // Arranca al cargar la clase: así SnapStart guarda la aplicación ya iniciada.
  private static final SpringBootLambdaContainerHandler<HttpApiV2ProxyRequest, AwsProxyResponse>
      HANDLER = start();

  private static SpringBootLambdaContainerHandler<HttpApiV2ProxyRequest, AwsProxyResponse> start() {
    try {
      return SpringBootLambdaContainerHandler.getHttpApiV2ProxyHandler(
          ApiApplication.class, "lambda");
    } catch (ContainerInitializationException e) {
      throw new IllegalStateException("The API did not start", e);
    }
  }

  static ApplicationContext context() {
    return WebApplicationContextUtils.getRequiredWebApplicationContext(HANDLER.getServletContext());
  }

  @Override
  public void handleRequest(InputStream input, OutputStream output, Context context)
      throws IOException {
    HANDLER.proxyStream(input, output, context);
  }
}
