import { addNews, renderRelatedNews, renderPublications, initializeNewsGallery, renderArticle, renderNewsArchive } from './news-render.js';
import { base, pagesMarkup, site } from './pages-paths.js';

const status = document.getElementById('news-status');
const home = Boolean(document.getElementById('news-title'));
const slug = home ? null : new URLSearchParams(location.search).get('article');

function missingArticle() {
  document.title = 'Новину не знайдено — Італійське благочиння';
  const heading = document.querySelector('#main-content h1');
  heading.textContent = 'Новину не знайдено';
  const archive = document.createElement('a');
  archive.href = base + 'novyny/';
  archive.textContent = 'Перейти до всіх новин';
  status.replaceChildren(archive);
}


function assignCategory(article) {
  return [
    "n-6ce215c2-88e0-4f3f-8baa-18f9bad4a08a",
    "n-c0c1291f-5f86-40ee-a8b8-df805bda14d6"
  ].includes(article.slug)
    ? { ...article, category: "publication" }
    : article;
}

async function loadNews() {
  status.textContent = 'Завантажуємо новини…';
  try {
    if (slug !== null && !/^[a-z0-9-]+$/.test(slug)) return missingArticle();
    const url = site + '/api/public/articles' + (slug ? '/' + slug : '');
    const response = await fetch(url, {
      credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(15000),
    });
    if (slug && response.status === 404) return missingArticle();
    if (!response.ok) throw new Error('News unavailable');
    let data = await response.json();
    if (Array.isArray(data)) {
      data = data.map(assignCategory);
    } else if (data.article) {
      data.article = assignCategory(data.article);
    }

    if (home) {
      const publications = document.querySelector(".publications-feed");

      if (publications) {
        publications.innerHTML = pagesMarkup(renderPublications(data));
      }

      const news = data.filter(article => article.category !== "publication");

      if (!news.length) {
        status.textContent = 'Опублікованих новин поки немає.';
        return;
      }
      status.insertAdjacentHTML('beforebegin', pagesMarkup(addNews('<!-- news-feed -->', news.slice(0, 6))));
      status.remove();
      return;
    }
    const html = slug ? renderArticle(data.article, data.descriptions) : renderNewsArchive(data);
    const page = new DOMParser().parseFromString(pagesMarkup(html), 'text/html');
    document.title = page.title;
    document.head.append(...page.head.querySelectorAll('style, meta[name="description"], meta[property]'));
    const main = page.querySelector('main');
    if (!slug && !data.length) main.append('Опублікованих новин поки немає.');
    document.querySelector('main').replaceWith(main);
    if (slug) {
      initializeNewsGallery();

      fetch(site + "/api/public/articles", {
        credentials: "omit",
        signal: AbortSignal.timeout(15000)
      })
        .then(response => response.ok ? response.json() : [])
        .then(articles => {
          if (!Array.isArray(articles)) return;
          main.querySelector(".news-story")
            ?.insertAdjacentHTML(
              "afterend",
              pagesMarkup(renderRelatedNews(articles.map(assignCategory), slug))
            );
        })
        .catch(() => {});
    }
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  } catch {
    status.textContent = 'Не вдалося завантажити новини. ';
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = 'Спробувати ще раз';
    retry.addEventListener('click', loadNews, { once: true });
    const fallback = document.createElement('a');
    fallback.href = site + (slug ? '/novyny/' + slug + '/' : '/novyny/') + '?original=1';
    fallback.textContent = 'Відкрити на резервній адресі';
    status.append(retry, ' · ', fallback);
  }
}

loadNews();
