import { readStaticText, serveStatic } from "./static-assets.mjs";
import { addNews, renderPublications, renderArticle, renderNewsArchive } from "./public-news.mjs";
import { savona, savonaPhotoDescriptions } from "./savona.mjs";
import { OWNER_EMAIL_HASH } from "./owner.mjs";

const photoTypes = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const photoKey = /^[0-9a-f]{64}\.(jpg|png|webp)$/;
const noCache = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const pagesBase = "https://sviatoslav-collab.github.io/italijske-blahochynnia-site/";
const publicSections = new Set(["/calendar.html", "/clergy.html", "/meletiy.html", "/onufriy.html", "/veniamin.html"]);

function readerRedirect(url, page, slug) {
  const destination = new URL(page, pagesBase);
  if (slug) destination.searchParams.set("article", slug);
  if (page === "calendar.html" && url.searchParams.get("view") === "embed") destination.searchParams.set("view", "embed");
  return new Response(null, { status: 302, headers: { ...noCache, Location: destination.href } });
}

function json(value, status = 200) {
  return Response.json(value, { status, headers: noCache });
}

function html(content, status = 200) {
  return new Response(content, { status, headers: { ...noCache, "Content-Type": "text/html; charset=utf-8" } });
}

async function sha256(bytes) {
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
}

async function isEditor(request) {
  const id = request.headers.get("oai-authenticated-user-id");
  const email = request.headers.get("oai-authenticated-user-email");
  return !!(id && email) && await sha256(new TextEncoder().encode(email.trim().toLowerCase())) === OWNER_EMAIL_HASH;
}

// Stop consuming streamed requests once the specified limit has been reached.
async function readBytes(request, limit) {
  if (!request.body) return new Uint8Array();
  if (Number(request.headers.get("Content-Length")) > limit) return null;
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const result = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}

function imageMatches(bytes, type) {
  if (bytes.length < 12) return false;
  if (type === "image/jpeg") return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (type === "image/png") return [137, 80, 78, 71, 13, 10, 26, 10].every((n, i) => bytes[i] === n);
  return String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
}

async function uploadPhoto(request, env) {
  const type = request.headers.get("Content-Type")?.split(";")[0].trim();
  if (!Object.hasOwn(photoTypes, type)) return json({ error: "Оберіть зображення JPEG, PNG або WebP." }, 415);
  const bytes = await readBytes(request, 4 * 1024 * 1024);
  if (!bytes) return json({ error: "Фото завелике. Спробуйте меншу копію." }, 413);
  if (!imageMatches(bytes, type)) return json({ error: "Не вдалося прочитати зображення." }, 400);
  const key = (await sha256(bytes)) + "." + photoTypes[type];
  await env.BUCKET.put("news/" + key, bytes, { httpMetadata: { contentType: type } });
  return json({ key }, 201);
}

function storedArticle(row) {
  return { ...row, photos: JSON.parse(row.photos) };
}

const articleFields = "slug, title, body, cover, photos, created_at, status, revision, category";
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const missing = () => json({ error: "Новину не знайдено." }, 404);
const conflict = () => json({ error: "Новина змінилася в іншій вкладці. Скопіюйте свій текст і відкрийте її знову." }, 409);

async function findArticle(db, slug) {
  const row = await db.prepare(`SELECT ${articleFields} FROM articles WHERE slug = ?`).bind(slug).first();
  return row ? storedArticle(row) : slug === savona.slug ? savona : null;
}

// Supply the immutable original only until an editor saves its first change.
// A deleted or unpublished database version must also suppress the static fallback.
async function summaries(db, forEditor = false, limit = -1) {
  const visibility = forEditor ? "status != 'deleted'" : "status = 'published'";
  const { results } = await db.prepare(`
    SELECT slug, title, cover, substr(body, 1, 300) AS excerpt, created_at, status, category
      FROM articles WHERE ${visibility}
    UNION ALL SELECT ?, ?, ?, ?, ?, 'published', 'news'
      WHERE NOT EXISTS (SELECT 1 FROM articles WHERE slug = ?)
    ORDER BY created_at DESC, slug DESC LIMIT ?
  `).bind(savona.slug, savona.title, savona.cover, savona.body.split("\n\n")[1], savona.created_at, savona.slug, limit).all();
  return results.map(row => forEditor ? { slug: row.slug, title: row.title, status: row.status, category: row.category } :
    { ...row, coverUrl: photoKey.test(row.cover) ? "/media/news/" + row.cover : row.cover });
}

async function publicArticles(db, slug) {
  const headers = { ...noCache, "Access-Control-Allow-Origin": "https://sviatoslav-collab.github.io" };
  if (!slug) {
    const articles = await summaries(db);
    const feed = articles.map(({ slug, title, excerpt, coverUrl, created_at, category }) =>
      ({ slug, title, excerpt, coverUrl, created_at, category }));
    return Response.json(feed, { headers });
  }
  const row = await findArticle(db, slug);
  if (row?.status !== "published") {
    return Response.json({ error: "Новину не знайдено." }, { status: 404, headers });
  }
  const { title, body, cover, photos, created_at, category = "news" } = row;
  const descriptions = Object.fromEntries([cover, ...photos]
    .filter(key => Object.hasOwn(savonaPhotoDescriptions, key))
    .map(key => [key, savonaPhotoDescriptions[key]]));
  return Response.json({ article: { slug, title, body, cover, photos, created_at, category }, descriptions }, { headers });
}

async function parseForm(request) {
  if (request.headers.get("Content-Type")?.split(";")[0] !== "application/json") {
    return json({ error: "Потрібні дані з форми новини." }, 415);
  }
  const bytes = await readBytes(request, 256 * 1024);
  if (!bytes) return json({ error: "Текст надто довгий." }, 413);
  try {
    const data = JSON.parse(new TextDecoder().decode(bytes));
    if (data && typeof data === "object" && !Array.isArray(data)) return data;
  } catch { /* Invalid JSON uses the same form error as an invalid payload. */ }
  return json({ error: "Перевірте дані форми." }, 400);
}

function savedArticle(slug, status, code = 200) {
  const url = status === "published" ? "/novyny/" + encodeURIComponent(slug) + "/" : null;
  return json({ slug, status, url }, code);
}

// The original Savona article has revision zero until a successful editor mutation.
// Concurrent first edits compete on the unique slug like updates compete on revision.
async function saveExisting(db, previous, next) {
  const { slug, revision } = previous;
  const { title, body, cover, photos, created_at, status, category = "news" } = next;
  const fields = [title, body, cover, JSON.stringify(photos), created_at, status, category];
  const query = revision === 0 ?
    db.prepare(`INSERT INTO articles (title, body, cover, photos, created_at, status, category, slug, request_id, revision)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1) ON CONFLICT(slug) DO NOTHING`).bind(...fields, slug, slug) :
    db.prepare(`UPDATE articles SET title = ?, body = ?, cover = ?, photos = ?, created_at = ?, status = ?, category = ?, revision = revision + 1
                WHERE slug = ? AND revision = ? AND status != 'deleted'`).bind(...fields, slug, revision);
  const result = await query.run();
  return result.meta.changes ? savedArticle(slug, status) : conflict();
}

async function writeArticle(input, env, previous) {
  const { cover = "", photos, status = "published" } = input;
  const category = input.category ?? previous?.category ?? "news";
  if (!["news", "publication"].includes(category)) {
    return json({ error: "Невідома категорія." }, 400);
  }
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const body = typeof input.body === "string" ? input.body.trim() : "";
  if (!title || title.length > 250 || body.length > 50000 || !["draft", "published"].includes(status) ||
      (status === "published" && (!body || !cover)) || typeof cover !== "string" ||
      !Array.isArray(photos) || photos.length > 30 || (!previous && (typeof input.requestId !== "string" || !uuid.test(input.requestId)))) {
    return json({ error: "Перевірте заголовок, текст та вибрані фотографії." }, 400);
  }
  const keys = [...new Set(cover ? [cover, ...photos] : photos)];
  if (keys.some(key => typeof key !== "string" || !(photoKey.test(key) ||
      (previous?.slug === savona.slug && Object.hasOwn(savonaPhotoDescriptions, key))))) {
    return json({ error: "Перевірте вибрані фотографії." }, 400);
  }
  const gallery = keys.filter(key => key !== cover);
  const id = previous ? null : input.requestId.toLowerCase();
  const slug = previous?.slug ?? ("n-" + id);
  if (!previous) {
    const found = await findArticle(env.DB, slug);
    if (found) return found.status === "deleted" ? conflict() : savedArticle(slug, found.status);
  }
  const objects = await Promise.all(keys.filter(key => photoKey.test(key)).map(key => env.BUCKET.head("news/" + key)));
  if (objects.some(object => !object)) return json({ error: "Дочекайтеся завантаження всіх фотографій." }, 400);
  const date = previous?.created_at || (status === "published" ? new Date().toISOString() : "");
  if (previous) return saveExisting(env.DB, previous, { title, body, cover, photos: gallery, created_at: date, status, category });
  const result = await env.DB.prepare(`INSERT INTO articles (slug, title, body, cover, photos, created_at, request_id, status, category)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(request_id) DO NOTHING`)
    .bind(slug, title, body, cover, JSON.stringify(gallery), date, id, status, category).run();
  if (result.meta.changes) return savedArticle(slug, status, 201);
  const winner = await findArticle(env.DB, slug);
  return winner && winner.status !== "deleted" ? savedArticle(slug, winner.status) : conflict();
}

async function editorApi(request, env, url) {
  if (!await isEditor(request)) return json({ error: "Увійдіть під обліковим записом власника сайту." }, 403);
  const method = request.method;
  if (method !== "GET" && request.headers.get("Origin") !== url.origin) {
    return json({ error: "Відкрийте форму на сайті благочиння." }, 403);
  }
  if (url.pathname === "/api/editor/photos" && method === "POST") return uploadPhoto(request, env);
  const route = /^\/api\/editor\/articles(?:\/([a-z0-9-]+))?$/.exec(url.pathname);
  if (!route) return missing();
  const slug = route[1];
  if (method === "GET" && !slug) return json({ articles: await summaries(env.DB, true) });
  const previous = slug ? await findArticle(env.DB, slug) : null;
  if (slug && (!previous || previous.status === "deleted")) return missing();
  if (method === "GET") return json(previous);
  if (slug ? !["PUT", "DELETE"].includes(method) : method !== "POST") return json({ error: "Метод не підтримується." }, 405);
  const input = await parseForm(request);
  if (input instanceof Response) return input;
  if (previous && input.revision !== previous.revision) return conflict();
  if (method === "DELETE") return saveExisting(env.DB, previous, { ...previous, status: "deleted" });
  return writeArticle(input, env, previous);
}

async function handleRequest(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  const usePages = url.hostname === "upc-italian-deanery.reflectivebay5.chatgpt.site" && url.searchParams.get("original") !== "1";
  if (path.startsWith("/api/editor/")) return editorApi(request, env, url);
  if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  const publicRoute = /^\/api\/public\/articles(?:\/([a-z0-9-]+))?$/.exec(path);
  if (publicRoute) return publicArticles(env.DB, publicRoute[1]);
  if (path === "/admin" || path === "/admin/") {
    if (!request.headers.get("oai-authenticated-user-id")) {
      return new Response(null, { status: 302, headers: { ...noCache, Location: "/signin-with-chatgpt?return_to=%2Fadmin%2F" } });
    }
    if (!await isEditor(request)) {
      return html('<!doctype html><html lang="uk"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Вхід редактора</title><main><h1>Вхід редактора</h1><p>Цей кабінет доступний власнику сайту.</p><a href="/signout-with-chatgpt?return_to=%2Fadmin%2F" target="_top">Увійти під іншим обліковим записом</a></main></html>', 403);
    }
    return html(readStaticText("/@editor-form"));
  }
  if (path === "/" || path === "/index.html") {
    if (usePages) return readerRedirect(url, "");
    const articles = await summaries(env.DB);
    const news = articles.filter(article => article.category !== "publication");
    const homepage = addNews(readStaticText("/index.html"), news.slice(0, 6));
    return html(homepage.replace(
      /<!-- publications-feed -->\s*<p>Публікації готуються\.<\/p>/,
      () => renderPublications(articles)
    ));
  }
  if (path === "/novyny" || path === "/novyny/" || path === "/novyny/index.html") {
    if (usePages) return readerRedirect(url, "novyny/");
    const archive = renderNewsArchive(await summaries(env.DB));
    const backup = url.searchParams.get("original") === "1";
    return html(backup ? archive.replace(/href="(\/novyny\/[a-z0-9-]+\/)"/g, 'href="$1?original=1"') : archive);
  }
  const article = /^\/novyny\/([a-z0-9-]+)(?:\/(?:index\.html)?)?$/.exec(path);
  if (article) {
    const row = await findArticle(env.DB, article[1]);
    if (!row || row.status !== "published") return new Response("Новину не знайдено.", { status: 404, headers: noCache });
    if (usePages) return readerRedirect(url, "novyny/", article[1]);
    if (row === savona) return serveStatic(request);
    return html(renderArticle(row, savonaPhotoDescriptions));
  }
  if (path.startsWith("/media/news/")) {
    const key = path.slice("/media/news/".length);
    if (!photoKey.test(key)) return new Response(null, { status: 404 });
    const object = request.method === "HEAD" ? await env.BUCKET.head("news/" + key) : await env.BUCKET.get("news/" + key);
    if (!object) return new Response(null, { status: 404 });
    return new Response(object.body ?? null, { headers: {
      "Content-Type": object.httpMetadata.contentType, "Content-Length": String(object.size),
      "Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff",
    } });
  }
  if (usePages && publicSections.has(path)) return readerRedirect(url, path.slice(1));
  return serveStatic(request);
}

export default {
  async fetch(request, env) {
    try {
      const response = await handleRequest(request, env);
      return request.method === "HEAD" ? new Response(null, response) : response;
    } catch (error) {
      console.error("News request failed", error?.name);
      return json({ error: "Не вдалося виконати запит. Спробуйте ще раз." }, 500);
    }
  }
};
