// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias;

import org.springframework.boot.SpringApplication;

public class TestApiApplication {

  public static void main(String[] args) {
    SpringApplication.from(ApiApplication::main).with(TestcontainersConfiguration.class).run(args);
  }
}
