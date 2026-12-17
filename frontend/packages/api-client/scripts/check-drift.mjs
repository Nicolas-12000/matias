// Regenera los tipos en un archivo temporal y falla si difieren de los versionados:
// el contrato y el cliente no pueden desalinearse sin que CI lo note.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "api-client-"));
const generated = join(dir, "schema.d.ts");
try {
  execFileSync("pnpm", ["exec", "openapi-typescript", "../../../contracts/openapi.yaml", "-o", generated], {
    stdio: "ignore",
  });
  if (readFileSync(generated, "utf8") !== readFileSync("src/schema.d.ts", "utf8")) {
    console.error("src/schema.d.ts is out of date with contracts/openapi.yaml. Run: pnpm --filter @matias/api-client generate");
    process.exit(1);
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
