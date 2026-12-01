import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const publicDir = join(root, "public");
const modulesDir = join(root, "worker");
const out = join(root, "dist");
const types = {
  ".css": ["text/css; charset=utf-8", true],
  ".html": ["text/html; charset=utf-8", true],
  ".js": ["text/javascript; charset=utf-8", true],
  ".json": ["application/json; charset=utf-8", true],
  ".svg": ["image/svg+xml; charset=utf-8", true],
  ".jpg": ["image/jpeg", false],
  ".jpeg": ["image/jpeg", false],
  ".png": ["image/png", false],
  ".webp": ["image/webp", false],
  ".ico": ["image/x-icon", false],
};

const files = Object.create(null);
async function addFiles(relative = "") {
  const entries = (await readdir(join(publicDir, relative), { withFileTypes: true }))
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const name = join(relative, entry.name);
    if (entry.isDirectory()) {
      await addFiles(name);
      continue;
    }
    if (!entry.isFile()) throw new Error("Expected a regular public file: " + name);
    const bytes = await readFile(join(publicDir, name));
    const [type, isText] = types[extname(name).toLowerCase()] ?? ["application/octet-stream", false];
    const etag = '"' + createHash("sha256").update(bytes).digest("hex") + '"';
    const path = "/" + name.split(/[\\/]/).map(encodeURIComponent).join("/");
    files[path] = { type, etag, size: bytes.byteLength, ...(
      isText ? { text: bytes.toString("utf8") } : { base64: bytes.toString("base64") }
    ) };
  }
}
await addFiles();
const editorForm = await readFile(join(root, "private", "editor.html"), "utf8");

// Sites expects a single ESM entrypoint. Each of our helper modules
// exposes named declarations and has no imports; keep their scopes separate.
const helpers = new Map();
const bundle = [];
for (const [filename, variable] of [
  ["static-assets.mjs", "staticAssets"],
  ["public-news.mjs", "publicNews"],
  ["owner.mjs", "siteOwner"],
  ["savona.mjs", "originalSavona"],
]) {
  let source = await readFile(join(modulesDir, filename), "utf8");
  const exportedNames = [];
  source = source.replace(/^export (?=(?:async )?(?:function|const|let|class) (\w+))/gm, (_, name) => {
    exportedNames.push(name);
    return "";
  });
  if (/^(?:import|export)\s/m.test(source) || !exportedNames.length) {
    throw new Error("Expected standalone named helper declarations in " + filename);
  }
  if (filename === "static-assets.mjs") {
    source = source
      .replace("/* @build-public-files */ {}", () => JSON.stringify(files))
      .replace('/* @build-editor-form */ ""', () => JSON.stringify(editorForm));
  }
  bundle.push("const " + variable + " = (() => {\n" + source + "\nreturn { " +
    exportedNames.join(", ") + " };\n})();\n");
  helpers.set("./" + filename, { variable, exportedNames });
}

let handler = await readFile(join(modulesDir, "handler.mjs"), "utf8");
const namedImport = /^import\s*\{([^}]+)\}\s*from\s*["']([^"']+)["'];?\s*$/gm;
handler = handler.replace(namedImport, (match, bindings, filename) => {
  const mod = helpers.get(filename);
  if (!mod) throw new Error("Unrecognized Worker import: " + filename);
  const names = bindings.split(",").map(value => value.trim()).filter(Boolean);
  const declarations = names.map(binding => {
    const [name, alias] = binding.split(/\s+as\s+/);
    if (!mod.exportedNames.includes(name)) throw new Error(filename + " does not export " + name);
    return alias ? name + ": " + alias : name;
  });
  return "const { " + declarations.join(", ") + " } = " + mod.variable + ";\n";
});
if (/^import\s/m.test(handler) || !/^export default\s/m.test(handler)) {
  throw new Error("Expected named helper imports and a default Worker export");
}
bundle.push(handler);

await mkdir(join(out, "server"), { recursive: true });
await mkdir(join(out, ".openai"), { recursive: true });
await writeFile(join(out, "server", "index.js"), bundle.join("\n"));
await copyFile(join(root, ".openai", "hosting.json"), join(out, ".openai", "hosting.json"));
