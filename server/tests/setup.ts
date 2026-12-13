import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

process.env.JWT_SECRET ??= "unit-test-jwt-secret";
process.env.DATABASE_URL ??= "postgresql://test:test@localhost:5432/test";

// Web compilada falsa (en producción es client/dist): la app la sirve y devuelve su index.html en las rutas de la web
const clientDist = join(process.env.TMPDIR ?? "/tmp", `jable-test-client-${process.pid}`);
mkdirSync(join(clientDist, "assets"), { recursive: true });
writeFileSync(join(clientDist, "index.html"), "<!doctype html><title>Jable</title>");
writeFileSync(join(clientDist, "assets", "app.js"), "console.log('jable');");
process.env.CLIENT_DIST = clientDist;
