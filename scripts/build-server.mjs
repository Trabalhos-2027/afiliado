/**
 * Servidor completo num arquivo só (API + site), para rodar fora da Vercel (VPS).
 * Gera build/server.mjs; o site sai do `npm run build` em dist/public.
 * Os pacotes do node_modules ficam de fora do arquivo e são lidos na hora.
 */
import * as esbuild from "esbuild";
import path from "path";
import { fileURLToPath } from "url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

await esbuild.build({
  entryPoints: [path.join(root, "server/index.ts")],
  outfile: path.join(root, "build/server.mjs"),
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  packages: "external",
  sourcemap: true,
  logLevel: "info",
  // código ESM empacotado ainda pode usar require() de pacotes CommonJS
  banner: { js: "import { createRequire as __cr } from 'module'; const require = __cr(import.meta.url);" },
});

console.log("[build-server] build/server.mjs gerado");
