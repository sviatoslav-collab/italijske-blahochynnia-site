const escapeCharacters = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(value) {
  return String(value).replace(
    /[&<>"']/g,
    (character) => escapeCharacters[character],
  );
}

function newsUrl(slug) {
  return "/novyny/" + encodeURIComponent(slug) + "/";
}

function photoUrl(key) {
  if (key.startsWith("/novyny/")) return key;
  return "/media/news/" + key.split("/").map(encodeURIComponent).join("/");
}

export function addNews(homepageHtml, articles) {
  if (!articles.length) return homepageHtml;

  const slides = articles.map((article, index) => `
    <article data-news-slide ${index ? 'hidden' : ''}>
      <a class="news-slide-link"
         href="${escapeHtml(newsUrl(article.slug))}">
        <img src="${escapeHtml(article.coverUrl)}"
             alt=""
             ${index ? 'loading="lazy"' : 'fetchpriority="high"'}>
        <div class="news-slide-caption">
          <h3>${escapeHtml(article.title)}</h3>
        </div>
      </a>
    </article>
  `);

  const dots = articles.map((article, index) => `
    <button type="button" data-slide="${index}"
      aria-label="Новина ${index + 1}"
      aria-current="${index === 0}">
    </button>
  `).join('');

  const controls = articles.length > 1 ? `
    <div class="slider-controls">
      ${dots}
      <button type="button" data-pause
        aria-label="Призупинити слайдер">Ⅱ</button>
    </div>
  ` : '';

  const slider = `
    <div class="news-slider">
      ${slides.join('')}
      ${controls}
    </div>
  `;

  return homepageHtml.replace('<!-- news-feed -->', () => slider + renderNewsGrid('<!-- news-feed -->', articles));
}


function renderNewsGrid(homepageHtml, articles) {
  if (!articles.length) return homepageHtml;

  const cards = articles
    .map((article) => {
      const date = new Date(article.created_at);
      const formattedDate = Number.isFinite(date.getTime())
        ? date.toLocaleDateString("uk-UA", {
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: "Europe/Rome",
          })
        : "";

      return `
      <article class="news-grid-card">
        <div class="news-grid-meta">
          <span>${escapeHtml(formattedDate)}</span>
          <span class="news-category">НОВИНИ</span>
        </div>

        <a href="${escapeHtml(newsUrl(article.slug))}">
          <img src="${escapeHtml(article.coverUrl)}"
               alt=""
               loading="lazy">
          <h3>${escapeHtml(article.title)}</h3>
        </a>
      </article>
    `;
    })
    .join("");

  const grid = `
    <div class="wrap news-grid">
      ${cards}
    </div>
  `;

  return homepageHtml.replace("<!-- news-feed -->", () => grid);
}

const header = `<a class="skip-link" href="#main-content">Перейти до змісту</a>
<header id="top" class="site-header deanery-header">
      <div class="wrap new-header-top">
        <div class="header-socials">
          <span>СОЦМЕРЕЖІ:</span>

          <a
            href="https://www.facebook.com/profile.php?id=61567816185136"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Facebook"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path
                d="M14 8h3V4h-3c-3 0-5 2-5 5v2H6v4h3v9h4v-9h3l1-4h-4V9c0-1 .4-1 1-1z"
              />
            </svg>
          </a>

          <a
            href="https://www.instagram.com/uoc_in_italy/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Instagram"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <rect x="3" y="3" width="18" height="18" rx="5" />
              <circle cx="12" cy="12" r="4" />
              <circle
                cx="17.5"
                cy="6.5"
                r="1"
                fill="currentColor"
                stroke="none"
              />
            </svg>
          </a>

          <a
            href="https://www.youtube.com/@chiesa_ortodossa_ucraina_in_it"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="YouTube"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect
                x="1"
                y="4"
                width="22"
                height="16"
                rx="5"
                fill="currentColor"
              />
              <path d="M10 8l6 4-6 4z" fill="#88601e" />
            </svg>
          </a>

  <a href="https://t.me/chiesa_ortodossa_ucraina_it"
     target="_blank"
     rel="noopener noreferrer"
     aria-label="Telegram">
    <svg viewBox="0 0 24 24" fill="currentColor"
         aria-hidden="true">
      <path d="M22 3L2 11l5 2 3 7 4-5 5 4z"/>
    </svg>
  </a>
</div>
        <a class="header-brand" href="/">
          <img src="/assets/logo.jpg" alt="Герб благочиння" />

          <div class="header-name">
            <p>УКРАЇНСЬКА ПРАВОСЛАВНА ЦЕРКВА</p>
            <div class="header-site-title">ІТАЛІЙСЬКЕ БЛАГОЧИННЯ</div>
          </div>
        </a>
      </div>

      <div class="header-nav-bar">
        <div class="wrap">
          <nav class="desktop-nav" aria-label="Головна навігація">
            <a href="/#about">Про благочиння</a>
            <a href="/clergy.html">Духовенство</a>
            <a href="/#parishes">Парафії</a>
            <a href="/novyny/">Новини</a>
            <a href="/calendar.html">Календар</a>
            <a href="/#media">Медіа</a>
            <a href="#contacts">Контакти</a>
          </nav>

          <button
            class="menu-button"
            type="button"
            aria-controls="mobile-nav"
            aria-expanded="false"
          >
            ☰ Меню
          </button>

          <nav
            id="mobile-nav"
            class="mobile-nav"
            aria-label="Мобільна навігація"
          >
            <a href="/#about">Про благочиння</a>
            <a href="/clergy.html">Духовенство</a>
            <a href="/#parishes">Парафії</a>
            <a href="/novyny/">Новини</a>
            <a href="/calendar.html">Календар</a>
            <a href="/#media">Медіа</a>
            <a href="#contacts">Контакти</a>
          </nav>
        </div>
      </div>
    </header>`;

const footer = `<footer id="contacts" class="site-footer">
  <div class="wrap footer-grid">
    <address class="footer-contact" aria-label="Контакти">
      <a href="tel:+393517425326">+39 351 742 5326</a>
      <a href="mailto:orthua.it@gmail.com">orthua.it@gmail.com</a>
    </address>
    <nav class="footer-socials" aria-label="Соцмережі благочиння">
      <a href="https://www.facebook.com/profile.php?id=61567816185136" target="_blank" rel="noopener noreferrer">Facebook</a>
      <a href="https://www.instagram.com/uoc_in_italy/" target="_blank" rel="noopener noreferrer">Instagram</a>
      <a href="https://www.youtube.com/@chiesa_ortodossa_ucraina_in_it" target="_blank" rel="noopener noreferrer">YouTube</a>
    </nav>
    <a class="footer-editor" href="/admin/" target="_top">Вхід для редактора</a>
  </div>
</footer>`;

function photograph(key, alt, isCover = false) {
  const url = escapeHtml(photoUrl(key));
  return `<a class="news-photo" href="${url}"><img src="${url}" alt="${escapeHtml(alt)}" ${isCover ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}></a>`;
}

const photoViewer = `<dialog class="photo-viewer" aria-label="Перегляд світлин">
  <div class="photo-viewer-bar"><span class="photo-viewer-count" aria-live="polite"></span>
    <button type="button" data-step="-1" aria-label="Попереднє фото">Попереднє</button>
    <button type="button" data-step="1" aria-label="Наступне фото">Наступне</button>
    <button type="button" data-close autofocus>Закрити</button>
  </div><div class="photo-viewer-image"></div>
</dialog>`;

export function initializeNewsGallery() {
  const share = document.querySelector(".article-share");

  if (share) {
    const url = new URL(location.href);
    url.hash = "";
    const address = encodeURIComponent(url.href);
    const title = encodeURIComponent(
      document.querySelector("#story-title")?.textContent || ""
    );

    share.querySelector(".share-facebook").href =
      "https://www.facebook.com/sharer/sharer.php?u=" + address;

    share.querySelector(".share-telegram").href =
      "https://t.me/share/url?url=" + address + "&text=" + title;

    share.hidden = false;
  }

  const viewer = document.querySelector(".photo-viewer");
  if (viewer && typeof viewer.showModal === "function") {
    const photos = Array.from(document.querySelectorAll(".news-photo"));
    const image = new Image();
    viewer.querySelector(".photo-viewer-image").append(image);
    const count = viewer.querySelector(".photo-viewer-count");
    let current = 0;
    function showPhoto(index) {
      current = (index + photos.length) % photos.length;
      image.alt = photos[current].querySelector("img").alt;
      image.src = photos[current].href;
      count.textContent = current + 1 + " з " + photos.length;
    }
    const thumbnails = photos.filter(
      link => link.closest(".news-gallery")
    );
    const stage = document.querySelector(".gallery-stage");
    let selected = 0;

    function selectPhoto(index) {
      if (!stage || !thumbnails.length) return;

      selected = (index + thumbnails.length) % thumbnails.length;
      const link = thumbnails[selected];
      const img = stage.querySelector("img");

      img.src = link.href;
      img.alt = link.querySelector("img").alt;

      thumbnails.forEach((item, i) => {
        item.classList.toggle("is-active", i === selected);
      });

      const strip = link.parentElement;
      strip.scrollLeft = link.offsetLeft - strip.offsetLeft;
    }

    document.querySelector(".gallery-prev")
      ?.addEventListener("click", () => selectPhoto(selected - 1));

    document.querySelector(".gallery-next")
      ?.addEventListener("click", () => selectPhoto(selected + 1));

    stage?.addEventListener("click", () => {
      if (!thumbnails.length) return;
      showPhoto(photos.indexOf(thumbnails[selected]));
      viewer.showModal();
    });

    selectPhoto(0);

    photos.forEach((link, index) =>
      link.addEventListener("click", (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
          return;
        event.preventDefault();

        if (thumbnails.includes(link)) {
          selectPhoto(thumbnails.indexOf(link));
          return;
        }

        showPhoto(index);
        viewer.showModal();
      }),
    );
    viewer.querySelectorAll("[data-step]").forEach((button) => {
      button.hidden = photos.length === 1;
      button.addEventListener("click", () =>
        showPhoto(current + Number(button.dataset.step)),
      );
    });
    viewer
      .querySelector("[data-close]")
      .addEventListener("click", () => viewer.close());
    viewer.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      showPhoto(current + (event.key === "ArrowRight" ? 1 : -1));
    });
  }
}

const script = `<script>
  const menu = document.getElementById('mobile-nav');
  const menuButton = document.querySelector('.menu-button');
  menuButton.addEventListener('click', () => menuButton.setAttribute('aria-expanded', String(menu.classList.toggle('is-open'))));
  menu.addEventListener('click', () => { menu.classList.remove('is-open'); menuButton.setAttribute('aria-expanded', 'false'); });
  (${initializeNewsGallery.toString()})();
</script>`;

export function renderArticle(article, descriptions = {}) {
  const { title, body, cover, photos } = article;
  const paragraphs = body
    .split(/\r\n|[\r\n]/)
    .map((line) => line.trim())
    .filter(Boolean);
  const safeTitle = escapeHtml(title);
  const otherPhotos = [...new Set(photos)].filter((key) => key !== cover);
  const gallery = otherPhotos.length
    ? `<section class="news-gallery" aria-labelledby="photos-title">
    <h2 id="photos-title">Фотогалерея</h2>
    <button type="button" class="gallery-stage" aria-label="Збільшити фотографію">
      <img src="${escapeHtml(photoUrl(otherPhotos[0]))}" alt="Фотогалерея">
    </button>
    <div class="gallery-navigation">
      <button type="button" class="gallery-prev" aria-label="Попередня фотографія">‹</button>
      <button type="button" class="gallery-next" aria-label="Наступна фотографія">›</button>
    </div>
    <div class="news-photos">${otherPhotos.map((key, index) => photograph(key, descriptions[key] || "Світлина " + (index + 1) + " з галереї")).join("\n")}</div>
  </section>`
    : "";
  return `<!doctype html><html lang="uk"><head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="description" content="${escapeHtml((paragraphs[0] || "").slice(0, 200))}">
    <meta property="og:type" content="article"><meta property="og:title" content="${safeTitle}">
    <title>${safeTitle} — Італійське благочиння</title>
    <link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
    <link rel="stylesheet" href="/styles.css?v=7"><link rel="stylesheet" href="/news-article.css?v=2">
    <style>.news-article { overflow-wrap: anywhere } .news-opening .news-photo img { max-height: 38rem; object-fit: contain } .news-photos img { aspect-ratio: 4 / 3; object-fit: cover }</style>
  </head><body>${header}
    <main id="main-content" class="wrap news-article"><a class="news-back" href="/novyny/">НОВИНИ</a>
      <article class="news-story" aria-labelledby="story-title">
      <header class="news-opening">
        ${photograph(cover, descriptions[cover] || title, true)}
        <h1 id="story-title">${safeTitle}</h1>
        <div class="article-meta">
          <span>${article.created_at ? escapeHtml(new Date(article.created_at).toLocaleDateString("uk-UA")) : ""}</span>
          <span class="news-category">${article.category === "publication" ? "ПУБЛІКАЦІЇ" : "НОВИНИ"}</span>
        </div>
        <p>${escapeHtml(paragraphs[0] || "")}</p>
      </header>
      <div class="news-body">${paragraphs
        .slice(1)
        .map((paragraph) => "<p>" + escapeHtml(paragraph) + "</p>")
        .join("\n")}</div>
      ${gallery}
      <nav class="article-share" aria-label="Поділитися новиною" hidden>
        <span>Поділитися:</span>
        <a class="share-facebook" target="_blank"
           rel="noopener noreferrer" aria-label="Facebook">f</a>
        <a class="share-telegram" target="_blank"
           rel="noopener noreferrer" aria-label="Telegram">➤</a>
      </nav>
      </article>${photoViewer}
    </main>${footer}${script}
  </body></html>`;
}

const archiveDateFormat = new Intl.DateTimeFormat("uk-UA", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Europe/Rome",
});

function archiveDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  const parts = Object.fromEntries(
    archiveDateFormat
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  return `<time class="archive-date" datetime="${date.toISOString()}" aria-label="Опубліковано ${escapeHtml(archiveDateFormat.format(date))}">
    <span class="archive-day">${parts.day}</span><span class="archive-month">${escapeHtml(parts.month)} ${parts.year}</span>
  </time>`;
}

function archiveStory(article, index) {
  const title = escapeHtml(article.title);
  const headingId = "archive-story-" + index;
  const firstParagraph = article.excerpt
    .trim()
    .split(/[\r\n]+/, 1)[0]
    .trim();
  const excerpt =
    firstParagraph.length <= 220
      ? firstParagraph
      : firstParagraph
          .slice(0, 219)
          .replace(/\s+\S*$/, "")
          .trimEnd() + "…";
  return `<article class="archive-story">
    <a class="archive-link" href="${escapeHtml(newsUrl(article.slug))}" aria-labelledby="${headingId}">
      <div class="archive-photo">
        <img src="${escapeHtml(article.coverUrl)}" alt="" ${index === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">
        ${archiveDate(article.created_at)}
      </div>
      <div class="archive-copy">
        <h2 id="${headingId}">${title}</h2>
        ${excerpt ? "<p>" + escapeHtml(excerpt) + "</p>" : ""}
        <span class="archive-read">Детальніше</span>
      </div>
    </a>
  </article>`;
}

export function renderNewsArchive(articles) {
  return `<!doctype html>
<html lang="uk"><head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Усі новини — Італійське благочиння</title>
  <link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/styles.css?v=7"><link rel="stylesheet" href="/news-archive.css">
</head><body>${header}
  <main id="main-content" class="wrap news-archive">
    <h1>Усі новини</h1>
    ${articles.filter(item => item.category !== "publication").map(archiveStory).join("\n")}
  </main>${footer}${script}
</body></html>`;
}

export function renderPublications(articles) {
  const publications = articles
    .filter(article => article.category === "publication")
    .slice(0, 3);

  if (!publications.length) {
    return "<p>Публікації готуються.</p>";
  }

  return publications.map(article => `
    <article class="publication-card">
      <a href="${escapeHtml(newsUrl(article.slug))}">
        <img src="${escapeHtml(article.coverUrl)}"
             alt="" loading="lazy">
        <h3>${escapeHtml(article.title)}</h3>
      </a>
      <span class="publication-date">
        ${escapeHtml(new Date(article.created_at).toLocaleDateString("uk-UA"))}
      </span>
      <p>${escapeHtml(article.excerpt || "")}</p>
      <a href="${escapeHtml(newsUrl(article.slug))}">
        Читати далі →
      </a>
    </article>
  `).join("");
}

export function renderRelatedNews(articles, currentSlug) {
  const related = articles
    .filter(item => item.slug !== currentSlug &&
                    item.category !== "publication")
    .slice(0, 3);

  if (!related.length) return "";

  return `<section class="related-news">
    <h2>Читайте також</h2>
    <div class="related-grid">
      ${related.map(item => `
        <article class="related-card">
          <div class="related-date">
            ${archiveDate(item.created_at)}
          </div>
          <a href="${escapeHtml(newsUrl(item.slug))}">
            <img src="${escapeHtml(item.coverUrl)}"
                 alt="" loading="lazy">
            <h3>${escapeHtml(item.title)}</h3>
          </a>
        </article>
      `).join("")}
    </div>
    <a class="related-more" href="/novyny/">Усі новини →</a>
  </section>`;
}
