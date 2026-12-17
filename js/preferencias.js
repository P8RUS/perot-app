/*
 * Perot — preferências de leitura (botão "Aa" no leitor).
 *
 * Ficam só neste aparelho (localStorage), porque o tamanho de letra ideal no
 * celular não é o mesmo do notebook. Carregado no <head>, antes de a página
 * aparecer, para o tema e o tamanho já virem certos (sem piscar).
 */
(function () {
  const CHAVE = "perot.leitura";
  const PADRAO = {
    tamanho: 19,          // px do texto bíblico
    espaco: "normal",     // compacto | normal | amplo
    letra: "serifa",      // serifa | sem
    layout: "paragrafo",  // paragrafo | linhas (um versículo por linha)
    numeros: "grandes",   // grandes | pequenos | ocultos
    tema: "auto",         // auto | claro | escuro
  };
  const TAM_MIN = 14;
  const TAM_MAX = 32;
  const ALTURA_LINHA = { compacto: 1.55, normal: 1.85, amplo: 2.25 };
  const COR_TOPO = { claro: "#f5f0e8", escuro: "#12201a" };

  function ler() {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE) || "{}");
      return { ...PADRAO, ...(salvo && typeof salvo === "object" ? salvo : {}) };
    } catch (e) {
      return { ...PADRAO };
    }
  }

  let prefs = ler();

  function aplicar() {
    const raiz = document.documentElement;
    if (prefs.tema === "claro" || prefs.tema === "escuro") raiz.dataset.tema = prefs.tema;
    else delete raiz.dataset.tema;
    raiz.style.setProperty("--leitura-tam", prefs.tamanho / 16 + "rem");
    raiz.style.setProperty("--leitura-linha", ALTURA_LINHA[prefs.espaco] || ALTURA_LINHA.normal);
    raiz.style.setProperty("--leitura-fonte", prefs.letra === "sem" ? "var(--sans)" : "var(--serif)");
    raiz.dataset.layout = prefs.layout;
    raiz.dataset.numeros = prefs.numeros;

    // cor da barra do navegador no celular
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
      if (!m.dataset.original) m.dataset.original = m.content;
      m.content = COR_TOPO[prefs.tema] || m.dataset.original;
    });
  }

  function mudar(campo, valor) {
    if (!(campo in PADRAO)) return;
    if (campo === "tamanho") valor = Math.min(TAM_MAX, Math.max(TAM_MIN, Math.round(valor)));
    prefs[campo] = valor;
    try { localStorage.setItem(CHAVE, JSON.stringify(prefs)); } catch (e) { /* sem espaço: vale só nesta visita */ }
    aplicar();
  }

  function restaurarPadrao() {
    prefs = { ...PADRAO };
    try { localStorage.removeItem(CHAVE); } catch (e) { /* ignora */ }
    aplicar();
  }

  aplicar();

  window.PerotPrefs = { obter: () => ({ ...prefs }), mudar, restaurarPadrao, PADRAO, TAM_MIN, TAM_MAX };
})();
