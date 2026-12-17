// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { buildContentSecurityPolicy, inlineScriptHashes, writeHeaderFiles } from "./security-headers.mjs";

const sha = (text) => `'sha256-${createHash("sha256").update(text).digest("base64")}'`;

function fixture() {
  const out = mkdtempSync(join(tmpdir(), "headers-"));
  mkdirSync(join(out, "guides"));
  writeFileSync(join(out, "index.html"), '<html><script>self.a=1</script><script src="/x.js"></script></html>');
  writeFileSync(join(out, "guides", "a.html"), "<html><script>self.a=1</script><script>self.b=2</script></html>");
  return out;
}

test("hashes every inline script once, ignoring external ones", () => {
  const hashes = inlineScriptHashes(fixture());
  assert.deepEqual([...hashes].sort(), [sha("self.a=1"), sha("self.b=2")].sort());
});

test("the policy is strict: no unsafe-inline for scripts, no eval, no framing", () => {
  const csp = buildContentSecurityPolicy([sha("x")], { connect: ["https://api.example.org"] });
  assert.match(csp, /script-src 'self' 'sha256-/);
  assert.doesNotMatch(csp, /script-src[^;]*unsafe-(inline|eval)/);
  assert.match(csp, /connect-src 'self' https:\/\/api\.example\.org/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /object-src 'none'/);
});

test("writes the Amplify and the _headers files with the same policy", () => {
  const out = fixture();
  writeHeaderFiles(out, { connect: [] });
  const amplify = readFileSync(join(out, "customHttp.yml"), "utf8");
  const plain = readFileSync(join(out, "_headers"), "utf8");
  assert.match(amplify, /customHeaders:/);
  assert.match(amplify, /Content-Security-Policy/);
  assert.match(plain, /Content-Security-Policy/);
  assert.match(plain, /\/_next\/static\/\*\n {2}Cache-Control: public, max-age=31536000, immutable/);
});
