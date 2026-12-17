/*
 * Perot — trabalhador offline (service worker), usado só no site publicado.
 *
 * Guarda o app no aparelho para ele abrir sem internet (no culto, sem sinal).
 * ferramentas/montar-site.js troca VERSAO e a lista ESSENCIAIS ao montar o site;
 * quando a versão muda, o aparelho baixa a nova e apaga a antiga.
 *
 * - Arquivos essenciais (app, Bíblia Livre, versículos relacionados): guardados na instalação.
 * - Hebraico e grego (js/original/): guardados à medida que você abre cada livro.
 * - Fontes do Google: guardadas na primeira visita.
 */
const VERSAO = "__VERSAO__";
const ESSENCIAIS = /*__ARQUIVOS__*/ [];
const CACHE = `perot-${VERSAO}`;
const FONTES = "perot-fontes";

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ESSENCIAIS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(
        nomes.filter((n) => n.startsWith("perot-") && n !== CACHE && n !== FONTES).map((n) => caches.delete(n))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (evento) => {
  const pedido = evento.request;
  if (pedido.method !== "GET") return;
  const url = new URL(pedido.url);

  if (url.origin === self.location.origin) {
    // O app tem uma página só (as telas são #/rotas): qualquer navegação abre o index.html.
    if (pedido.mode === "navigate") {
      evento.respondWith(caches.match("index.html").then((r) => r || fetch(pedido)));
      return;
    }
    evento.respondWith(
      caches.match(pedido, { ignoreSearch: true }).then((guardado) => {
        if (guardado) return guardado;
        return fetch(pedido).then((resposta) => {
          if (resposta.ok && url.pathname.includes("/js/original/")) {
            const copia = resposta.clone();
            caches.open(CACHE).then((c) => c.put(pedido, copia));
          }
          return resposta;
        });
      })
    );
    return;
  }

  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    evento.respondWith(
      caches.open(FONTES).then((c) =>
        c.match(pedido).then((guardado) => {
          const daRede = fetch(pedido).then((resposta) => {
            if (resposta.ok) c.put(pedido, resposta.clone());
            return resposta;
          }).catch(() => guardado);
          return guardado || daRede;
        })
      )
    );
  }
});
