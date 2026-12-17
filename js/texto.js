/*
 * Perot — provedores de texto bíblico.
 *
 * O Perot nunca guarda texto bíblico dentro das notas: só a referência.
 * O texto vem de uma tradução registrada aqui. Cada tradução é um arquivo
 * em js/traducoes/ que chama:
 *
 *   PerotTexto.registrar({
 *     sigla: "NVT", nome: "Nova Versão Transformadora", direitos: "...",
 *     livros: { rm: [ /* cap. 1 *\/ ["v1", "v2", ...], /* cap. 2 *\/ [...] ], ... }
 *   });
 *
 * Enquanto nenhuma tradução estiver carregada, o Perot funciona normalmente:
 * reconhece referências, guarda notas e mostra anotações no leitor.
 */
(function () {
  const traducoes = {};
  let ativa = null;

  function registrar(t) {
    traducoes[t.sigla] = t;
    if (!ativa) ativa = t.sigla;
  }

  function atual() {
    return ativa ? traducoes[ativa] : null;
  }

  /** Lista de versículos do capítulo (índice 0 = versículo 1), ou null. */
  function capitulo(livro, cap) {
    const t = atual();
    return (t && t.livros[livro] && t.livros[livro][cap - 1]) || null;
  }

  function contarVersiculos(livro, cap) {
    const c = capitulo(livro, cap);
    return c ? c.length : null;
  }

  /** Texto de uma referência como lista de { cap, v, texto }, ou null. */
  function trecho(ref) {
    if (!atual()) return null;
    const saida = [];
    for (let c = ref.cap; c <= ref.cap2; c++) {
      const versos = capitulo(ref.livro, c);
      if (!versos) return null;
      const de = ref.v1 === null || c > ref.cap ? 1 : ref.v1;
      const ate = ref.v1 === null || c < ref.cap2 ? versos.length : Math.min(ref.v2, versos.length);
      for (let v = de; v <= ate; v++) saida.push({ cap: c, v, texto: versos[v - 1] });
    }
    return saida;
  }

  window.PerotTexto = { registrar, atual, capitulo, contarVersiculos, trecho, traducoes };
})();
