// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import java.security.KeyPairGenerator;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.util.Base64;

/** Genera un par de llaves VAPID: {@code java infra/scripts/GenerateVapidKeys.java}. */
public class GenerateVapidKeys {

  public static void main(String[] args) throws Exception {
    KeyPairGenerator generator = KeyPairGenerator.getInstance("EC");
    generator.initialize(new ECGenParameterSpec("secp256r1"));
    var pair = generator.generateKeyPair();
    var encoder = Base64.getUrlEncoder().withoutPadding();
    ECPublicKey pub = (ECPublicKey) pair.getPublic();
    byte[] point = new byte[65];
    point[0] = 4;
    System.arraycopy(fixed32(pub.getW().getAffineX().toByteArray()), 0, point, 1, 32);
    System.arraycopy(fixed32(pub.getW().getAffineY().toByteArray()), 0, point, 33, 32);
    System.out.println("MATIAS_VAPID_PUBLIC_KEY=" + encoder.encodeToString(point));
    System.out.println(
        "MATIAS_VAPID_PRIVATE_KEY="
            + encoder.encodeToString(fixed32(((ECPrivateKey) pair.getPrivate()).getS().toByteArray())));
  }

  private static byte[] fixed32(byte[] raw) {
    byte[] out = new byte[32];
    int copy = Math.min(raw.length, 32);
    System.arraycopy(raw, raw.length - copy, out, 32 - copy, copy);
    return out;
  }
}
