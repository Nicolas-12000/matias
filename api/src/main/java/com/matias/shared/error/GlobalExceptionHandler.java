// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.error;

import java.sql.SQLException;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.QueryTimeoutException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.transaction.CannotCreateTransactionException;
import org.springframework.transaction.TransactionTimedOutException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/**
 * Convierte todo error en un ProblemDetail (RFC 9457) con `code` y `errorId`. Nunca lleva `detail`:
 * el texto técnico va solo al log.
 */
@RestControllerAdvice
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {

  private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

  record FieldErrorBody(String field, String code) {}

  @ExceptionHandler(MatiasException.class)
  ResponseEntity<Object> handleBusiness(MatiasException ex) {
    return respond(ex.code(), ex.code().status(), List.of(), ex, HttpHeaders.EMPTY);
  }

  // Seguridad lanzada dentro de un controlador (p. ej. @PreAuthorize): sin esto caería como 500.
  @ExceptionHandler(AccessDeniedException.class)
  ResponseEntity<Object> handleDenied(AccessDeniedException ex) {
    return respond(
        ErrorCode.AUTH_FORBIDDEN,
        ErrorCode.AUTH_FORBIDDEN.status(),
        List.of(),
        ex,
        HttpHeaders.EMPTY);
  }

  @ExceptionHandler(AuthenticationException.class)
  ResponseEntity<Object> handleUnauthenticated(AuthenticationException ex) {
    return respond(
        ErrorCode.AUTH_TOKEN_EXPIRED,
        ErrorCode.AUTH_TOKEN_EXPIRED.status(),
        List.of(),
        ex,
        HttpHeaders.EMPTY);
  }

  // Tomcat lanza esto al leer un query string mal formado (por ejemplo "?=x"); no es un error del
  // servidor.
  @ExceptionHandler(org.apache.tomcat.util.http.InvalidParameterException.class)
  ResponseEntity<Object> handleBadQuery(Exception ex) {
    return respond(
        ErrorCode.VALIDATION_FAILED,
        ErrorCode.VALIDATION_FAILED.status(),
        List.of(),
        ex,
        HttpHeaders.EMPTY);
  }

  // La base no puede guardar el dato (SQLSTATE 22: por ejemplo, un carácter nulo en un texto): lo
  // mandó
  // mal quien llama. Cualquier otra restricción rota que llegue hasta aquí es un error nuestro.
  @ExceptionHandler(DataIntegrityViolationException.class)
  ResponseEntity<Object> handleUnstorableData(DataIntegrityViolationException ex) {
    boolean badInput =
        ex.getMostSpecificCause() instanceof SQLException sql
            && sql.getSQLState() != null
            && sql.getSQLState().startsWith("22");
    ErrorCode code = badInput ? ErrorCode.VALIDATION_FAILED : ErrorCode.INTERNAL_ERROR;
    return respond(code, code.status(), List.of(), ex, HttpHeaders.EMPTY);
  }

  // Base caída, lenta o sin conexiones libres: es pasajero, así que la app debe reintentar.
  @ExceptionHandler({
    QueryTimeoutException.class,
    DataAccessResourceFailureException.class,
    CannotCreateTransactionException.class,
    TransactionTimedOutException.class
  })
  ResponseEntity<Object> handleDatabaseUnavailable(Exception ex) {
    return respond(
        ErrorCode.SERVICE_UNAVAILABLE,
        ErrorCode.SERVICE_UNAVAILABLE.status(),
        List.of(),
        ex,
        HttpHeaders.EMPTY);
  }

  @ExceptionHandler(Exception.class)
  ResponseEntity<Object> handleUnexpected(Exception ex) {
    return respond(
        ErrorCode.INTERNAL_ERROR,
        ErrorCode.INTERNAL_ERROR.status(),
        List.of(),
        ex,
        HttpHeaders.EMPTY);
  }

  @Override
  protected ResponseEntity<Object> handleMethodArgumentNotValid(
      MethodArgumentNotValidException ex,
      HttpHeaders headers,
      HttpStatusCode status,
      WebRequest request) {
    List<FieldErrorBody> fields =
        ex.getBindingResult().getFieldErrors().stream()
            .map(fe -> new FieldErrorBody(fe.getField(), toConstant(fe.getCode())))
            .toList();
    ErrorCode code = ErrorCode.VALIDATION_FAILED;
    return respond(code, code.status(), fields, ex, headers);
  }

  @Override
  protected ResponseEntity<Object> handleExceptionInternal(
      Exception ex, Object body, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
    // 400 genérico del framework (JSON mal formado, parámetros inválidos) es una validación
    // fallida.
    ErrorCode code =
        status.value() == 400 ? ErrorCode.VALIDATION_FAILED : ErrorCode.forStatus(status);
    HttpStatusCode out = status.value() == 400 ? code.status() : status;
    return respond(code, out, List.of(), ex, headers);
  }

  private ResponseEntity<Object> respond(
      ErrorCode code,
      HttpStatusCode status,
      List<FieldErrorBody> fields,
      Exception ex,
      HttpHeaders headers) {
    String errorId = ErrorId.next();
    try (MDC.MDCCloseable ignored = MDC.putCloseable("errorId", errorId)) {
      if (status.is5xxServerError()) {
        log.error("code={} status={} message={}", code, status.value(), ex.getMessage(), ex);
      } else {
        log.warn("code={} status={} message={}", code, status.value(), ex.getMessage());
      }
    }
    ProblemDetail problem = ProblemDetail.forStatus(status);
    problem.setType(code.type());
    problem.setTitle(code.title());
    problem.setProperty("code", code.name());
    problem.setProperty("errorId", errorId);
    if (!fields.isEmpty()) {
      problem.setProperty("fieldErrors", fields);
    }
    return ResponseEntity.status(status).headers(headers).body(problem);
  }

  // "NotNull" -> "NOT_NULL"
  private static String toConstant(String constraint) {
    return constraint == null
        ? "INVALID"
        : constraint.replaceAll("([a-z0-9])([A-Z])", "$1_$2").toUpperCase();
  }
}
