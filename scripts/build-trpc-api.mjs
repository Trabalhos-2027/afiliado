import * as esbuild from "esbuild";
import path from "path";
import { fileURLToPath } from "url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

const shared = {
  bundle: true,
  platform: "node",
  target: "node20",
  format: "cjs",
  logLevel: "info",
  external: [
    "postgres",
    "drizzle-orm",
    "drizzle-orm/*",
    "@supabase/supabase-js",
    "jose",
    "stripe",
    "@vercel/node",
  ],
};

await esbuild.build({
  ...shared,
  entryPoints: [path.join(root, "api/trpc/handler.ts")],
  outfile: path.join(root, "api/trpc/[...trpc].js"),
});

console.log("[build-trpc-api] api/trpc/[...trpc].js gerado");
