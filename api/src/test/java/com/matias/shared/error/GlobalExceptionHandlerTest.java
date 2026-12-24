// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.error;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.matchesPattern;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import org.junit.jupiter.api.Test;
import org.springframework.dao.QueryTimeoutException;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.validation.beanvalidation.LocalValidatorFactoryBean;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

class GlobalExceptionHandlerTest {

  private static final String ERROR_ID = "^MAT-[0-9A-HJKMNP-TV-Z]{6}$";

  @RestController
  static class ThrowingController {

    record Body(@Min(1) int sets) {}

    @GetMapping("/missing-routine")
    void missingRoutine() {
      throw new NotFoundException(
          ErrorCode.ROUTINE_NOT_FOUND, "Routine 42 is not public or does not exist");
    }

    @GetMapping("/forbidden")
    void forbidden() {
      throw new RuleViolationException(
          ErrorCode.AUTH_FORBIDDEN, "Role USER cannot archive global exercises");
    }

    @GetMapping("/denied")
    void denied() {
      throw new AccessDeniedException("method security says no");
    }

    @GetMapping("/unauthenticated")
    void unauthenticated() {
      throw new BadCredentialsException("bad token");
    }

    @GetMapping("/bad-query")
    void badQuery() {
      throw new org.apache.tomcat.util.http.InvalidParameterException("bad chunk");
    }

    @GetMapping("/boom")
    void boom() {
      throw new IllegalStateException("SELECT * FROM secret_table failed");
    }

    @GetMapping("/slow-database")
    void slowDatabase() {
      throw new QueryTimeoutException("SELECT * FROM secret_table took too long");
    }

    @PostMapping("/validate")
    void validate(@Valid @RequestBody Body body) {}
  }

  private final MockMvc mvc = standalone();

  private static MockMvc standalone() {
    LocalValidatorFactoryBean validator = new LocalValidatorFactoryBean();
    validator.afterPropertiesSet();
    return MockMvcBuilders.standaloneSetup(new ThrowingController())
        .setControllerAdvice(new GlobalExceptionHandler())
        .setValidator(validator)
        .build();
  }

  @Test
  void businessNotFoundUsesCodeAndHidesTechnicalDetail() throws Exception {
    mvc.perform(get("/missing-routine"))
        .andExpect(status().isNotFound())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value("ROUTINE_NOT_FOUND"))
        .andExpect(jsonPath("$.status").value(404))
        .andExpect(jsonPath("$.errorId").value(matchesPattern(ERROR_ID)))
        .andExpect(jsonPath("$.type").value("https://matias.app/errors/routine-not-found"))
        .andExpect(jsonPath("$.detail").doesNotExist())
        .andExpect(content().string(not(containsString("Routine 42"))));
  }

  @Test
  void ruleViolationUsesItsCatalogStatus() throws Exception {
    mvc.perform(get("/forbidden"))
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("AUTH_FORBIDDEN"));
  }

  @Test
  void unexpectedErrorBecomesInternalErrorWithoutLeaks() throws Exception {
    mvc.perform(get("/boom"))
        .andExpect(status().isInternalServerError())
        .andExpect(jsonPath("$.code").value("INTERNAL_ERROR"))
        .andExpect(jsonPath("$.errorId").value(matchesPattern(ERROR_ID)))
        .andExpect(content().string(not(containsString("secret_table"))));
  }

  @Test
  void slowDatabaseAsksToRetryWithoutLeaks() throws Exception {
    mvc.perform(get("/slow-database"))
        .andExpect(status().isServiceUnavailable())
        .andExpect(jsonPath("$.code").value("SERVICE_UNAVAILABLE"))
        .andExpect(content().string(not(containsString("secret_table"))));
  }

  @Test
  void invalidBodyReturnsFieldErrors() throws Exception {
    mvc.perform(post("/validate").contentType(MediaType.APPLICATION_JSON).content("{\"sets\":0}"))
        .andExpect(status().isUnprocessableContent())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.fieldErrors[0].field").value("sets"))
        .andExpect(jsonPath("$.fieldErrors[0].code").value("MIN"));
  }

  @Test
  void malformedJsonIsAValidationFailure() throws Exception {
    mvc.perform(post("/validate").contentType(MediaType.APPLICATION_JSON).content("{not json"))
        .andExpect(status().isUnprocessableContent())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.detail").doesNotExist());
  }

  @Test
  void unknownRouteIsResourceNotFound() throws Exception {
    mvc.perform(get("/nope"))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("RESOURCE_NOT_FOUND"))
        .andExpect(jsonPath("$.detail").doesNotExist());
  }

  @Test
  void securityExceptionsKeepTheirStatus() throws Exception {
    mvc.perform(get("/denied"))
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("AUTH_FORBIDDEN"));
    mvc.perform(get("/unauthenticated"))
        .andExpect(status().isUnauthorized())
        .andExpect(jsonPath("$.code").value("AUTH_TOKEN_EXPIRED"));
  }

  @Test
  void malformedQueryStringIsAValidationError() throws Exception {
    mvc.perform(get("/bad-query"))
        .andExpect(status().isUnprocessableContent())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
  }
}
