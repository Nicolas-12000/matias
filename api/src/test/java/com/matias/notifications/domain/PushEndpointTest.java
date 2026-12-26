// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.notifications.domain;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.matias.shared.error.RuleViolationException;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** REQ-PUSH-3: las direcciones que entregan los navegadores de verdad, y ninguna otra. */
class PushEndpointTest {

  @ParameterizedTest
  @ValueSource(
      strings = {
        "https://fcm.googleapis.com/fcm/send/eeT:APA91b-x_y",
        "https://jmt17.google.com/fcm/send/eeT:APA91b-x_y",
        "https://wns2-bn3p.notify.windows.com/w/?token=BQYAAAD%2b%3d",
        "https://updates.push.services.mozilla.com/wpush/v2/gAAAA",
        "https://web.push.apple.com/QGuQ"
      })
  void acceptsTheAddressesBrowsersGive(String endpoint) {
    assertThatCode(() -> PushEndpoint.validate(endpoint)).doesNotThrowAnyException();
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "https://google.com/x",
        "https://evil.google.com/x",
        "https://eviljmt17.google.com/x",
        "https://jmt17.google.com.attacker.io/x",
        "https://jmt17.google.com:8443/x",
        "https://user@jmt17.google.com/x",
        "http://jmt17.google.com/x"
      })
  void refusesEverythingElse(String endpoint) {
    assertThatThrownBy(() -> PushEndpoint.validate(endpoint))
        .isInstanceOf(RuleViolationException.class);
  }
}
