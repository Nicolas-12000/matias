// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.security;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** Ajustes de la cadena de filtros (prefijo {@code matias.guard}). */
@ConfigurationProperties("matias.guard")
record GuardSettings(
    int maxInFlight,
    long maxBodyBytes,
    String minClientVersion,
    int burstPerTenSeconds,
    int burstPerFiveMinutes,
    int failuresPerMinute) {}
