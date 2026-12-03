// Laeuft nur, wenn eine Adresse keine Datei direkt trifft (z. B. "/").
// Verhaelt sich wie GitHub Pages: "/" -> index.html, "/seite" -> seite.html,
// "/ordner" -> Umleitung auf "/ordner/", sonst 404.html mit Status 404.
const NOT_FOUND_PAGE = "/404.html";

async function findAsset(env, baseUrl, path) {
  const response = await env.ASSETS.fetch(new URL(path, baseUrl));
  return response.ok ? response : null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path.endsWith("/")) {
      const index = await findAsset(env, url, path + "index.html");
      if (index) return index;
    } else {
      const page = await findAsset(env, url, path + ".html");
      if (page) return page;
      const folderIndex = await findAsset(env, url, path + "/index.html");
      if (folderIndex) {
        return Response.redirect(url.origin + path + "/" + url.search, 301);
      }
    }

    const notFound = await env.ASSETS.fetch(new URL(NOT_FOUND_PAGE, url));
    return new Response(notFound.ok ? notFound.body : "Not Found", {
      status: 404,
      headers: notFound.ok ? notFound.headers : { "content-type": "text/plain" },
    });
  },
};
