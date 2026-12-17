/*
 * Perot — liga o trabalhador offline (sw.js). Só entra no site publicado:
 * ferramentas/montar-site.js acrescenta este script ao index.html do site.
 */
(function () {
  if (!("serviceWorker" in navigator)) return;
  const jaTinha = !!navigator.serviceWorker.controller;

  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch((e) => console.warn("Perot: modo offline indisponível.", e));
  });

  // Uma versão nova do Perot assumiu: avisa, sem recarregar sozinho (você pode estar escrevendo).
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!jaTinha) return;
    const aviso = document.createElement("div");
    aviso.className = "toast";
    aviso.setAttribute("role", "status");
    aviso.innerHTML = "<span>O Perot foi atualizado.</span><button>Recarregar</button>";
    aviso.querySelector("button").addEventListener("click", () => location.reload());
    document.body.appendChild(aviso);
  });
})();
