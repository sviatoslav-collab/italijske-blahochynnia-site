"use strict";

const form = document.querySelector("#story");
const fields = document.querySelector("#fields");
const titleInput = document.querySelector("#headline");
const categoryInput = document.querySelector("#category");
const bodyInput = document.querySelector("#body");
const coverInput = document.querySelector("#cover");
const galleryInput = document.querySelector("#gallery");
const photoList = document.querySelector("#photos");
const titleHeading = document.querySelector("#page-title");
const back = document.querySelector("#back");
const publishButton = document.querySelector("#publish");
const draftButton = document.querySelector("#draft");
const deleteButton = document.querySelector("#delete");
const articleEndpoint = "/api/editor/articles";
const coverPreview = document.querySelector("#cover-preview");
const statusLine = document.querySelector("#status");
const gallery = [];
const uploaded = new WeakMap();
const requestId = crypto.randomUUID();
const maxGallery = 30;
let coverURL;
let submitting = false;
let current = null;
let dirty = false;
const localPreviews = new WeakMap();

function status(message, error = false) {
  statusLine.classList.toggle("error", error);
  statusLine.textContent = message;
}

function sameFile(a, b) {
  return a instanceof File && b instanceof File && a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;
}

function mediaURL(key) {
  return key.startsWith("/novyny/") ? key : "/media/news/" + encodeURIComponent(key);
}

function previewURL(photo) {
  if (typeof photo === "string") return mediaURL(photo);
  if (!localPreviews.has(photo)) localPreviews.set(photo, URL.createObjectURL(photo));
  return localPreviews.get(photo);
}

function removePreview(photo) {
  if (localPreviews.has(photo)) {
    URL.revokeObjectURL(localPreviews.get(photo));
    localPreviews.delete(photo);
  }
}

function renderGallery() {
  photoList.replaceChildren();
  gallery.forEach((file, index) => {
    const item = document.createElement("li");
    const row = document.createElement("div");
    row.className = "photo-row";
    const name = document.createElement("span");
    const labelText = typeof file === "string" ? "Фото " + (index + 1) : file.name;
    name.textContent = labelText;
    const thumbnail = document.createElement("img");
    thumbnail.alt = "";
    thumbnail.className = "thumbnail";
    thumbnail.loading = "lazy";
    thumbnail.src = previewURL(file);
    name.className = "photo-name";
    const actions = document.createElement("div");
    actions.className = "photo-actions";
    for (const [action, label, disabled] of [
      ["up", "Вище", index === 0],
      ["down", "Нижче", index === gallery.length - 1],
      ["remove", "Прибрати", false],
    ]) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.setAttribute("aria-label", label + " — " + labelText);
      button.dataset.action = action;
      button.disabled = disabled;
      actions.append(button);
    }
    row.append(thumbnail, name, actions);
    item.append(row);
    photoList.append(item);
  });
}

photoList.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button || fields.disabled) return;
  const index = [...photoList.children].indexOf(button.closest("li"));
  const [file] = gallery.splice(index, 1);
  const action = button.dataset.action;
  let next = index;
  if (action !== "remove") {
    next += action === "up" ? -1 : 1;
    gallery.splice(next, 0, file);
  } else {
    removePreview(file);
  }
  dirty = true;
  renderGallery();
  const item = photoList.children[Math.min(next, gallery.length - 1)];
  const focus = item?.querySelector('[data-action="' + action + '"]:not(:disabled)') || item?.querySelector("button:not(:disabled)") || galleryInput;
  focus.focus();
});

coverInput.addEventListener("change", () => {
  if (coverURL) URL.revokeObjectURL(coverURL);
  coverPreview.hidden = true;
  coverPreview.removeAttribute("src");
  status("");
  const file = coverInput.files[0];
  if (!file && !current?.cover) return;
  coverURL = file ? URL.createObjectURL(file) : null;
  coverPreview.onload = () => { coverPreview.hidden = false; };
  coverPreview.onerror = () => { coverPreview.hidden = true; };
  coverPreview.src = coverURL || mediaURL(current.cover);
  const duplicate = gallery.findIndex(photo => sameFile(photo, file));
  if (duplicate !== -1) {
    removePreview(gallery[duplicate]);
    gallery.splice(duplicate, 1);
    renderGallery();
  }
});

galleryInput.addEventListener("change", () => {
  const selected = Array.from(galleryInput.files);
  const additions = selected.filter(file => !sameFile(file, coverInput.files[0]) && !gallery.some(photo => sameFile(photo, file)));
  galleryInput.value = "";
  if (gallery.length + additions.length > maxGallery) {
    status("У галереї може бути до " + maxGallery + " фото. Вибери менше знімків.", true);
    return;
  }
  gallery.push(...additions);
  renderGallery();
  status(selected.length && !additions.length ? "Ці фото вже вибрані." : "");
});

async function jpegFor(file) {
  const objectURL = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error("Браузеру не вдалося відкрити фото «" + file.name + "». Вибери його у форматі JPEG, PNG або WebP."));
      image.src = objectURL;
    });
    const scale = Math.min(1, 1800 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    try {
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Браузер не зміг підготувати фото «" + file.name + "».");
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.85, 0.67, 0.48]) {
        const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", quality));
        if (blob && blob.size <= 3 * 1024 * 1024) return blob;
      }
      throw new Error("Фото «" + file.name + "» завелике. Вибери зменшену копію.");
    } finally {
      canvas.width = canvas.height = 1;
    }
  } finally {
    URL.revokeObjectURL(objectURL);
  }
}

async function send(path, method = "GET", contentType, body) {
  const response = await fetch(path, {
    method,
    credentials: "same-origin",
    headers: contentType ? { "Content-Type": contentType } : {},
    body,
  });
  if (response.redirected || response.status === 401 || response.status === 403) {
    throw new Error("Потрібен вхід із правами редактора. Відкрий адмінпанель у новій вкладці, увійди й повтори спробу тут.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Сайт не зміг виконати запит. Спробуй ще раз.");
  return data;
}

function reportError(error) {
  status(error instanceof TypeError ? "Не вдалося зв’язатися із сайтом. Перевір з’єднання й повтори спробу." : error.message, true);
}

function editURL(slug) {
  return "/admin/?article=" + encodeURIComponent(slug);
}

async function openEditor() {
  const query = new URLSearchParams(location.search);
  const slug = query.get("article");
  if (slug || query.has("new")) {
    document.querySelector("#library").hidden = true;
    back.hidden = false;
    titleHeading.textContent = slug ? "Редагувати новину" : "Створити новину";
    if (!slug) {
      categoryInput.value =
        query.get("category") === "publication"
          ? "publication" : "news";

      titleHeading.textContent =
        categoryInput.value === "publication"
          ? "Створити публікацію" : "Створити новину";
    }

    if (slug) {
      status("Завантажую новину…");
      current = await send(articleEndpoint + "/" + encodeURIComponent(slug));
      titleInput.value = current.title;
      bodyInput.value = current.body;
      categoryInput.value = current.category || "news";
      if (current.cover) {
        coverPreview.src = mediaURL(current.cover);
        coverPreview.hidden = false;
      }
      gallery.push(...current.photos);
      renderGallery();
      deleteButton.hidden = false;
      if (current.status === "published") {
        publishButton.textContent = "Зберегти зміни";
        draftButton.textContent = "Повернути в чернетки";
      }
      status("");
    }
    form.hidden = false;
    return;
  }
  status("Завантажую новини…");
  const { articles } = await send(articleEndpoint);
  const list = document.querySelector("#stories");
  for (const article of articles) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = editURL(article.slug);
    link.textContent = article.title;
    const state = document.createElement("span");
    state.className = "story-state";
    state.textContent = article.status === "draft" ? "Чернетка" : "Опубліковано";
    item.dataset.category = article.category || "news";
    const category = document.createElement("small");
    category.textContent =
      item.dataset.category === "publication"
        ? "Публікація" : "Новина";

    item.append(link, category, state);
    list.append(item);
  }
  status(articles.length ? "" : "Поки немає новин.");
}

function markDirty() {
  dirty = true;
}
form.addEventListener("input", markDirty);
form.addEventListener("change", markDirty);
window.addEventListener("beforeunload", event => {
  if (dirty) {
    event.preventDefault();
    event.returnValue = "";
  }
});

async function upload(file) {
  if (typeof file === "string") return file;
  if (uploaded.has(file)) return uploaded.get(file);
  const blob = await jpegFor(file);
  const data = await send("/api/editor/photos", "POST", blob.type, blob);
  if (typeof data.key !== "string" || !data.key) throw new Error("Сайт не підтвердив завантаження фото. Повтори спробу.");
  uploaded.set(file, data.key);
  return data.key;
}

function showResult(heading, slug, isPublic) {
  dirty = false;
  form.hidden = true;
  back.hidden = true;
  titleHeading.textContent = heading;
  const articleLink = document.querySelector("#article-link");
  articleLink.hidden = !isPublic;
  if (isPublic) articleLink.href = "/novyny/" + encodeURIComponent(slug) + "/";
  const editLink = document.querySelector("#edit-link");
  editLink.hidden = !slug;
  if (slug) editLink.href = editURL(slug);
  const result = document.querySelector("#result");
  result.hidden = false;
  status("");
  result.querySelector("a:not([hidden])").focus();
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (submitting) return;
  const state = event.submitter?.value === "draft" ? "draft" : "published";
  const isPublic = state === "published";
  const title = titleInput.value.trim();
  const body = bodyInput.value.trim();
  if (!title || (isPublic && !body)) {
    status(title ? "Введи текст новини перед публікацією." : "Введи заголовок новини.", true);
    (title ? bodyInput : titleInput).focus();
    return;
  }
  const coverFile = coverInput.files[0] || current?.cover || "";
  if (isPublic && !coverFile) {
    status("Вибери фото обкладинки перед публікацією.", true);
    coverInput.focus();
    return;
  }
  if (!isPublic && current?.status === "published" &&
      !window.confirm("Повернути новину в чернетки? Вона зникне з публічної частини сайту.")) return;
  submitting = true;
  fields.disabled = true;
  form.setAttribute("aria-busy", "true");
  try {
    status("Зберігаю новину…");
    const cover = coverFile ? await upload(coverFile) : "";
    const photos = [];
    for (const [index, file] of gallery.entries()) {
      if (typeof file !== "string") status("Завантажую фото " + (index + 1) + " із " + gallery.length + "…");
      const key = await upload(file);
      if (key !== cover && !photos.includes(key)) photos.push(key);
    }
    const payload = { requestId, category: categoryInput.value, title, body, cover, photos, status: state };
    let path = articleEndpoint;
    if (current) {
      path += "/" + encodeURIComponent(current.slug);
      payload.revision = current.revision;
    }
    const data = await send(path, current ? "PUT" : "POST", "application/json", JSON.stringify(payload));
    if (typeof data.slug !== "string" || !data.slug) throw new Error("Сайт не підтвердив збереження новини. Повтори спробу.");
    const heading = isPublic ? (current?.status === "published" ? "Зміни збережено" : "Новину опубліковано") : "Чернетку збережено";
    showResult(heading, data.slug, isPublic);
  } catch (error) {
    reportError(error);
  } finally {
    fields.disabled = false;
    form.removeAttribute("aria-busy");
    submitting = false;
  }
});

deleteButton.addEventListener("click", async () => {
  if (submitting || !current || !window.confirm("Видалити новину «" + current.title + "»? Вона зникне із сайту та редактора.")) return;
  submitting = true;
  fields.disabled = true;
  try {
    status("Видаляю новину…");
    await send(articleEndpoint + "/" + encodeURIComponent(current.slug), "DELETE", "application/json", JSON.stringify({ revision: current.revision }));
    showResult("Новину видалено", null, false);
  } catch (error) {
    reportError(error);
  } finally {
    fields.disabled = false;
    submitting = false;
  }
});

openEditor().catch(reportError);


document.querySelectorAll("[data-filter]").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll("#stories li").forEach(item => {
      item.hidden = button.dataset.filter !== "all" &&
        item.dataset.category !== button.dataset.filter;
    });

    document.querySelectorAll("[data-filter]").forEach(b => {
      b.classList.toggle("active", b === button);
    });
  });
});
