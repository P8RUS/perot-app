/*
 * Perot — dados extras, carregados um livro de cada vez, só quando você abre aquele livro.
 *
 *   relacionados  referências cruzadas do OpenBible.info (CC BY), em js/relacionados/<livro>.js
 *   original      hebraico e grego palavra por palavra do STEPBible Data (CC BY 4.0, Tyndale House),
 *                 em js/original/<livro>.js
 *
 * Os arquivos são gerados pelos conversores em ferramentas/.
 */
(function () {
  const dados = { relacionados: {}, original: {} };
  const carregando = {};

  function registrar(tipo, livro, conteudo) {
    dados[tipo][livro] = conteudo;
  }

  /** Carrega o arquivo de um livro (funciona também abrindo o index.html direto, sem servidor). */
  function carregar(tipo, livro) {
    if (dados[tipo][livro]) return Promise.resolve(dados[tipo][livro]);
    const chave = `${tipo}/${livro}`;
    if (!carregando[chave])
      carregando[chave] = new Promise((ok, falha) => {
        const s = document.createElement("script");
        s.src = `js/${tipo}/${livro}.js`;
        s.onload = () => (dados[tipo][livro] ? ok(dados[tipo][livro]) : falha(new Error("arquivo vazio")));
        s.onerror = () => {
          delete carregando[chave];
          s.remove();
          falha(new Error(`não encontrei js/${chave}.js`));
        };
        document.head.appendChild(s);
      });
    return carregando[chave];
  }

  // "pv.8.22-31" → Pv 8.22-31;  "hb.1.2-2.3" → Hb 1.2-2.3;  "gn.1.1" → Gn 1.1
  function lerAlvo(alvo) {
    const [inicio, fim] = alvo.split("-");
    const [livro, c, v] = inicio.split(".");
    let cap2 = +c, v2 = +v;
    if (fim) {
      const p = fim.split(".");
      if (p.length === 2) { cap2 = +p[0]; v2 = +p[1]; } else v2 = +p[0];
    }
    return { livro, cap: +c, v1: +v, cap2, v2 };
  }

  /** Versículos relacionados a um versículo, dos mais votados aos menos: [{ ref, votos }]. */
  async function relacionados(livro, cap, v) {
    const d = await carregar("relacionados", livro);
    const s = d[`${cap}.${v}`];
    if (!s) return [];
    return s.split(" ").map((item) => {
      const [alvo, votos] = item.split(":");
      return { ref: lerAlvo(alvo), votos: +votos };
    });
  }

  /**
   * Palavras do versículo no original: { lingua: "he" | "grc", textoRecebido, palavras } ou palavras = null.
   * Cada palavra: { palavra, translit, traducao, strong, lema, sentido, espanhol }.
   */
  async function original(livro, cap, v) {
    const d = await carregar("original", livro);
    const chave = `${cap}.${v}`;
    const lista = d.versos[chave];
    return {
      lingua: d.lingua,
      textoRecebido: (d.tr || []).includes(chave),
      palavras: lista
        ? lista.map(([palavra, translit, traducao, strong, lema, sentido, espanhol]) =>
            ({ palavra, translit, traducao, strong, lema, sentido, espanhol: espanhol || "" }))
        : null,
    };
  }

  /** Versículos do mesmo livro em que aparece a mesma palavra (pelo número de Strong): ["cap.v", ...]. */
  async function ocorrencias(livro, strong) {
    const d = await carregar("original", livro);
    return Object.keys(d.versos).filter((k) => d.versos[k].some((p) => p[3] === strong));
  }

  window.PerotExtras = { registrar, carregar, relacionados, original, ocorrencias };
})();
