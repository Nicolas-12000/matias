// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.application;

import com.matias.routines.domain.RoutineCursor;
import com.matias.routines.domain.RoutinePage;
import com.matias.routines.domain.RoutineSummary;
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ListPublicRoutines {

  static final int DEFAULT_LIMIT = 50;
  static final int MAX_LIMIT = 200;

  private final RoutineRepository repository;

  ListPublicRoutines(RoutineRepository repository) {
    this.repository = repository;
  }

  @Transactional(readOnly = true)
  public RoutinePage execute(String cursor, Integer limit) {
    int size = limit == null ? DEFAULT_LIMIT : limit;
    if (size < 1 || size > MAX_LIMIT) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "limit must be between 1 and " + MAX_LIMIT);
    }
    RoutineCursor after = cursor == null ? null : RoutineCursor.decode(cursor);
    // Se pide uno de más para saber si hay otra página sin hacer un count.
    List<RoutineSummary> rows = repository.findPublicPage(after, size + 1);
    if (rows.size() <= size) {
      return new RoutinePage(rows, null);
    }
    List<RoutineSummary> items = rows.subList(0, size);
    RoutineSummary last = items.get(size - 1);
    return new RoutinePage(items, new RoutineCursor(last.updatedAt(), last.id()).encode());
  }
}
