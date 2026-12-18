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
const VERSAO = "46fd7d81e7bc";
const ESSENCIAIS = [
 "./",
 "css/perot.css",
 "img/icone-180.png",
 "img/icone-192.png",
 "img/icone-512.png",
 "img/icone-app.svg",
 "img/icone.svg",
 "img/logo.svg",
 "index.html",
 "js/app.js",
 "js/arvore.js",
 "js/busca.js",
 "js/dados.js",
 "js/extras.js",
 "js/grafo.js",
 "js/grifos.js",
 "js/instalar.js",
 "js/livros.js",
 "js/logo.js",
 "js/preferencias.js",
 "js/referencias.js",
 "js/relacionados/1co.js",
 "js/relacionados/1cr.js",
 "js/relacionados/1jo.js",
 "js/relacionados/1pe.js",
 "js/relacionados/1rs.js",
 "js/relacionados/1sm.js",
 "js/relacionados/1tm.js",
 "js/relacionados/1ts.js",
 "js/relacionados/2co.js",
 "js/relacionados/2cr.js",
 "js/relacionados/2jo.js",
 "js/relacionados/2pe.js",
 "js/relacionados/2rs.js",
 "js/relacionados/2sm.js",
 "js/relacionados/2tm.js",
 "js/relacionados/2ts.js",
 "js/relacionados/3jo.js",
 "js/relacionados/ag.js",
 "js/relacionados/am.js",
 "js/relacionados/ap.js",
 "js/relacionados/at.js",
 "js/relacionados/cl.js",
 "js/relacionados/ct.js",
 "js/relacionados/dn.js",
 "js/relacionados/dt.js",
 "js/relacionados/ec.js",
 "js/relacionados/ed.js",
 "js/relacionados/ef.js",
 "js/relacionados/et.js",
 "js/relacionados/ex.js",
 "js/relacionados/ez.js",
 "js/relacionados/fm.js",
 "js/relacionados/fp.js",
 "js/relacionados/gl.js",
 "js/relacionados/gn.js",
 "js/relacionados/hb.js",
 "js/relacionados/hc.js",
 "js/relacionados/is.js",
 "js/relacionados/jd.js",
 "js/relacionados/jl.js",
 "js/relacionados/jn.js",
 "js/relacionados/jo.js",
 "js/relacionados/job.js",
 "js/relacionados/jr.js",
 "js/relacionados/js.js",
 "js/relacionados/jz.js",
 "js/relacionados/lc.js",
 "js/relacionados/lm.js",
 "js/relacionados/lv.js",
 "js/relacionados/mc.js",
 "js/relacionados/ml.js",
 "js/relacionados/mq.js",
 "js/relacionados/mt.js",
 "js/relacionados/na.js",
 "js/relacionados/ne.js",
 "js/relacionados/nm.js",
 "js/relacionados/ob.js",
 "js/relacionados/os.js",
 "js/relacionados/pv.js",
 "js/relacionados/rm.js",
 "js/relacionados/rt.js",
 "js/relacionados/sf.js",
 "js/relacionados/sl.js",
 "js/relacionados/tg.js",
 "js/relacionados/tt.js",
 "js/relacionados/zc.js",
 "js/texto.js",
 "js/traducoes/blivre.js",
 "manifest.webmanifest"
];
const CACHE = `perot-${VERSAO}`;
const FONTES = "perot-fontes";

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    // cache: "reload" pula o cache do navegador: a versão nova guarda os arquivos novos, não os de minutos atrás.
    caches.open(CACHE)
      .then((c) => c.addAll(ESSENCIAIS.map((a) => new Request(a, { cache: "reload" }))))
      .then(() => self.skipWaiting())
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
