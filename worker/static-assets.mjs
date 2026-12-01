const files = /* @build-public-files */ {};
const editorForm = /* @build-editor-form */ "";

export function readStaticText(path) {
  if (path === "/@editor-form") return editorForm;
  const file = Object.hasOwn(files, path) && files[path];
  return file?.text ?? null;
}

export function serveStatic(request) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  const url = new URL(request.url);
  let path = url.pathname;
  if (path.endsWith("/")) path += "index.html";
  if (!Object.hasOwn(files, path)) {
    if (Object.hasOwn(files, path + "/index.html")) {
      url.pathname += "/";
      return Response.redirect(url.toString(), 308);
    }
    return new Response(request.method === "HEAD" ? null : "Сторінку не знайдено.", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const file = files[path];
  const headers = new Headers({
    "Cache-Control": file.type.startsWith("text/html") ? "no-cache" : "public, max-age=3600",
    "Content-Type": file.type,
    "ETag": file.etag,
    "X-Content-Type-Options": "nosniff",
  });
  const validators = (request.headers.get("If-None-Match") || "").split(",");
  if (validators.some(value => ["*", file.etag].includes(value.trim().replace(/^W\//, "")))) {
    return new Response(null, { status: 304, headers });
  }
  headers.set("Content-Length", String(file.size));
  if (request.method === "HEAD") return new Response(null, { headers });
  // Decode only the requested image, and send text without any conversion.
  const body = file.text ?? Uint8Array.from(atob(file.base64), char => char.charCodeAt(0));
  return new Response(body, { headers });
}
