// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync.api;

import java.util.List;

/** Página del pull, tal como viaja al cliente. */
public record SyncPage(List<SyncChange> changes, String nextCursor, boolean hasMore) {}
