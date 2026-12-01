import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const output = process.argv[2];
if (!output) throw new Error("Provide an output directory for the Pages artifact.");

const site = "https://upc-italian-deanery.reflectivebay5.chatgpt.site";
const prefix = "/italijske-blahochynnia-site/";
const pages = [
  ["index.html", "/"],
  ["calendar.html", "/calendar.html"],
  ["clergy.html", "/clergy.html"],
  ["meletiy.html", "/meletiy.html"],
  ["onufriy.html", "/onufriy.html"],
  ["veniamin.html", "/veniamin.html"],
  ["admin/index.html", "/admin/"],
  ["novyny/index.html", "/novyny/"],
  ["novyny/prestolne-sviato-v-savoni/index.html", "/novyny/prestolne-sviato-v-savoni/"],
  ["404.html", "/"],
];

for (const [file, fallback] of pages) {
  const href = site + fallback;
  const html = `<!doctype html>
<html lang="uk"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Перехід на сайт Італійського благочиння</title>
<script>
  const destination = new URL(${JSON.stringify(href)});
  const prefix = ${JSON.stringify(prefix)};
  if (location.pathname.startsWith(prefix)) {
    const path = location.pathname.slice(prefix.length).replace(/(^|\\/)index\\.html$/, "$1");
    destination.pathname = "/" + path;
  }
  destination.search = location.search;
  destination.hash = location.hash;
  location.replace(destination.href);
</script>
<noscript><meta http-equiv="refresh" content="0;url=${href}"></noscript>
</head><body>
<p><a href="${href}">Перейти на сайт Італійського благочиння</a></p>
</body></html>
`;
  const target = join(output, file);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, html);
}
