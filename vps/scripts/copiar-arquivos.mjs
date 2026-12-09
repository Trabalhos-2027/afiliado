// Migração, passo 3: baixa os arquivos públicos da Supabase (fotos, capas, materiais) para o disco da VPS.
// Uso: OLD_SUPABASE_URL=https://<projeto>.supabase.co UPLOADS_DIR=/data/uploads node copiar-arquivos.mjs storage_objects.csv
// Pode rodar de novo: pula o que já foi baixado com o mesmo tamanho.
import fs from "node:fs";
import path from "node:path";

const csvFile = process.argv[2] ?? "/migracao/storage_objects.csv";
const base = (process.env.OLD_SUPABASE_URL ?? "").replace(/\/$/, "");
const root = path.resolve(process.env.UPLOADS_DIR || "uploads");
const CONCURRENCY = 6;
if (!/^https?:\/\//.test(base)) {
  console.error("defina OLD_SUPABASE_URL");
  process.exit(1);
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else if (ch !== "\r") field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [header, ...data] = rows;
  return data.map(values => Object.fromEntries(header.map((key, i) => [key, values[i] ?? ""])));
}

function target(bucket, name) {
  if (!/^[a-z0-9][a-z0-9_-]*$/.test(bucket)) return null;
  if (name.split("/").some(part => part === "" || part === "." || part === "..") || name.includes("\\")) return null;
  const dir = path.join(root, bucket);
  const file = path.resolve(dir, name);
  return file.startsWith(dir + path.sep) ? file : null;
}

async function download(item) {
  const file = target(item.bucket, item.name);
  if (!file) return { status: "falha", item, erro: "nome inválido" };
  const size = Number(item.size || 0);
  if (size > 0 && fs.existsSync(file) && fs.statSync(file).size === size) return { status: "pulado" };
  const url = `${base}/storage/v1/object/public/${item.bucket}/${item.name.split("/").map(encodeURIComponent).join("/")}`;
  let erro = "";
  for (let tentativa = 1; tentativa <= 3; tentativa++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const bytes = Buffer.from(await res.arrayBuffer());
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const temp = `${file}.${process.pid}.tmp`;
      fs.writeFileSync(temp, bytes);
      fs.renameSync(temp, file);
      return { status: "ok", bytes: bytes.length };
    } catch (error) {
      erro = error instanceof Error ? error.message : String(error);
      await new Promise(resolve => setTimeout(resolve, 1000 * tentativa));
    }
  }
  return { status: "falha", item, erro };
}

const items = parseCsv(fs.readFileSync(csvFile, "utf8")).filter(item => item.bucket && item.name);
const results = [];
let next = 0;
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    while (next < items.length) {
      const item = items[next++];
      results.push(await download(item));
      if (results.length % 50 === 0) console.log(`[arquivos] ${results.length}/${items.length}`);
    }
  })
);
const count = status => results.filter(result => result.status === status).length;
const bytes = results.reduce((sum, result) => sum + (result.bytes ?? 0), 0);
console.log(`[arquivos] ${count("ok")} baixados (${(bytes / 1048576).toFixed(1)} MB), ${count("pulado")} já estavam, ${count("falha")} falharam`);
for (const failure of results.filter(result => result.status === "falha").slice(0, 20)) {
  console.log(`  falhou: ${failure.item.bucket}/${failure.item.name} (${failure.erro})`);
}
process.exit(count("falha") ? 1 : 0);
