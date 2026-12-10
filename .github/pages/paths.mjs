export const site = 'https://upc-italian-deanery.reflectivebay5.chatgpt.site';
export const base = '/italijske-blahochynnia-site/';

// Pages hosts the public assets under the repository name. Media uploaded by
// the editor remains in the Site's object store, even for newly posted stories.
export function pagesMarkup(html) {
  return html.replace(/\b(href|src)="(\/(?!\/)[^"]*)"/g, (_, attribute, path) => {
    const article = /^\/novyny\/([a-z0-9-]+)\/$/.exec(path);
    let url = base + path.slice(1);
    if (path === '/admin/' || path.startsWith('/media/news/')) url = site + path;
    if (article) url = base + 'novyny/?article=' + article[1];
    return attribute + '="' + url + '"';
  });
}
