import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderNewsArchive } from '../../worker/public-news.mjs';
import { base, pagesMarkup, site } from './paths.mjs';

const output = process.argv[2];
if (!output) throw new Error('Provide an output directory for the Pages artifact.');
const root = fileURLToPath(new URL('../../', import.meta.url));
const publicDir = join(root, 'public');
const version = createHash('sha256')
  .update(await readFile(join(root, 'worker/public-news.mjs')))
  .update(await readFile(new URL('./reader.js', import.meta.url)))
  .update(await readFile(new URL('./paths.mjs', import.meta.url)))
  .digest('hex').slice(0, 12);

const reader = '<script type="module" src="' + base + 'reader.js?v=' + version + '"></script>';
const status = '<p id="news-status" role="status">Для перегляду актуальних новин увімкніть JavaScript або <a href="' +
  site + '/novyny/?original=1">відкрийте архів на резервній адресі</a>.</p>';

async function writePage(name, html) {
  const target = join(output, name);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, html);
}

await mkdir(output, { recursive: true });
for (const name of await readdir(publicDir)) {
  const source = join(publicDir, name);
  if (name === 'editor-assets') continue;
  if (name.endsWith('.html')) {
    let html = await readFile(source, 'utf8');
    if (name === 'index.html') {
      html = html.replace('<!-- news-feed -->', status);
    }
    html = pagesMarkup(html);
    if (name === 'index.html') html = html.replace('</body>', reader + '</body>');
    await writePage(name, html);
  } else {
    await cp(source, join(output, name), {
      recursive: true,
      // Old static news HTML bypasses editorial changes; its photographs are still public assets.
      filter: file => !basename(file).endsWith('.html'),
    });
  }
}
await cp(join(root, 'worker/public-news.mjs'), join(output, 'news-render.js'));
await cp(new URL('./paths.mjs', import.meta.url), join(output, 'pages-paths.js'));
await writePage('reader.js',
  (await readFile(new URL('./reader.js', import.meta.url), 'utf8'))
    .replace('./news-render.js', './news-render.js?v=' + version)
    .replace('./pages-paths.js', './pages-paths.js?v=' + version)
);

const archive = renderNewsArchive([]).replace('</main>', status + '</main>')
  .replace('</head>', '<link rel="stylesheet" href="/news-article.css?v=2"></head>');
await writePage('novyny/index.html', pagesMarkup(archive).replace('</body>', reader + '</body>'));

function transferPage(title, href, script = '') {
  return '<!doctype html><html lang="uk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>' + title + '</title>' + script + '</head><body><main><h1>' + title + '</h1><p><a href="' + href + '">' +
    (href === site + '/admin/' ? 'Увійти до редактора' : 'Перейти до новин') + '</a></p></main></body></html>';
}

const admin = site + '/admin/';
await writePage('admin/index.html', transferPage('Вхід для редактора', admin, '<meta http-equiv="refresh" content="0;url=' + admin + '">'));
const archivePath = base + 'novyny/';
const legacy = `<script>
  const archive = ${JSON.stringify(archivePath)};
  if (location.pathname.startsWith(archive)) {
    const article = /^([a-z0-9-]+)(?:\\/(?:index\\.html)?)?$/.exec(location.pathname.slice(archive.length));
    if (article) {
      const url = new URL(archive, location.origin);
      url.search = location.search;
      url.searchParams.set('article', article[1]);
      url.hash = location.hash;
      location.replace(url.href);
    }
  }
</script>`;
await writePage('404.html', transferPage('Сторінку не знайдено', archivePath, legacy));
const savona = 'prestolne-sviato-v-savoni';
await writePage('novyny/' + savona + '/index.html', transferPage('Новина із Савони', archivePath + '?article=' + savona, legacy));
