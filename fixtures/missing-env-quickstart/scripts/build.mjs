import fs from "node:fs";
import path from "node:path";

fs.mkdirSync(path.resolve("dist"), { recursive: true });
fs.writeFileSync(
  path.resolve("dist/manifest.json"),
  JSON.stringify({ app: "acme-edge", builtAt: new Date().toISOString() }, null, 2)
);
console.log("[acme-edge] Build complete -> dist/manifest.json");
