/*
 * Perot — busca em tudo: notas, reflexões, colheitas, orações e no texto da Bíblia.
 *
 * - Ignora acentos e maiúsculas ("graca" encontra "Graça").
 * - Todas as palavras digitadas precisam aparecer (busca "videira fruto" = as duas).
 * - Se a busca tiver uma referência ("Rm 8", "jo 15.5"), traz também tudo o que toca aquele trecho.
 */
(function () {
  const R = window.PerotRefs;
  const D = window.PerotDados;
  const T = window.PerotTexto;
  const { porId } = window.PerotLivros;

  /** Texto sem acento e minúsculo, com o mapa de cada posição para o texto original. */
  function normalizarComMapa(s) {
    let norm = "";
    const mapa = [];
    const original = String(s ?? "");
    for (let i = 0; i < original.length; i++) {
      const c = original[i].normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
      for (let k = 0; k < c.length; k++) { norm += c[k]; mapa.push(i); }
    }
    mapa.push(original.length);
    return { norm, mapa };
  }

  const normalizar = (s) => normalizarComMapa(s).norm;

  function palavrasDa(busca) {
    return normalizar(busca).split(/\s+/).filter((p) => p.length >= 2);
  }

  /** Todas as palavras aparecem em algum dos textos? */
  function combina(palavras, ...textos) {
    if (!palavras.length) return false;
    const junto = normalizar(textos.filter(Boolean).join("\n"));
    return palavras.every((p) => junto.includes(p));
  }

  /**
   * Trecho do texto em volta da primeira palavra encontrada, com as palavras marcadas.
   * Devolve HTML seguro (o texto é escapado).
   */
  function trechoMarcado(texto, palavras, tamanho = 160) {
    const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
    const original = String(texto ?? "");
    const { norm, mapa } = normalizarComMapa(original);

    const faixas = [];
    for (const p of palavras) {
      let i = norm.indexOf(p);
      while (i >= 0) { faixas.push([mapa[i], mapa[i + p.length]]); i = norm.indexOf(p, i + p.length); }
    }
    faixas.sort((a, b) => a[0] - b[0]);

    let ini = 0;
    let fim = original.length;
    if (original.length > tamanho) {
      const centro = faixas.length ? faixas[0][0] : 0;
      ini = Math.max(0, centro - Math.floor(tamanho / 3));
      fim = Math.min(original.length, ini + tamanho);
    }

    let html = ini > 0 ? "…" : "";
    let pos = ini;
    for (const [a, b] of faixas) {
      if (b <= pos || a >= fim) continue;
      const a2 = Math.max(a, pos);
      html += esc(original.slice(pos, a2)) + "<mark>" + esc(original.slice(a2, Math.min(b, fim))) + "</mark>";
      pos = Math.min(b, fim);
    }
    html += esc(original.slice(pos, fim)) + (fim < original.length ? "…" : "");
    return html;
  }

  // Índice do texto bíblico normalizado: montado uma vez, na primeira busca.
  let indiceBiblia = null;
  function montarIndice() {
    const t = T.atual();
    if (!t) return [];
    if (indiceBiblia && indiceBiblia.sigla === t.sigla) return indiceBiblia.itens;
    const itens = [];
    for (const [livro, caps] of Object.entries(t.livros))
      caps.forEach((versos, c) =>
        versos.forEach((texto, v) => texto && itens.push({ livro, cap: c + 1, v: v + 1, texto, norm: normalizar(texto) }))
      );
    indiceBiblia = { sigla: t.sigla, itens };
    return itens;
  }

  const LIMITE_BIBLIA = 60;

  /**
   * Busca tudo. Devolve null se a busca for curta demais.
   * { palavras, refs, notas, reflexoes, colheitas, oracoes, ligacoes, biblia: { itens, total } }
   */
  function buscar(consulta) {
    const texto = String(consulta || "").trim();
    if (texto.length < 2) return null;

    const refs = R.extrair(texto);
    // as palavras que fazem parte das referências não contam como texto
    let resto = texto;
    for (const a of R.encontrar(texto)) resto = resto.replace(a.texto, " ");
    const palavras = palavrasDa(resto);

    const tocaAlguma = (lista) => refs.length && lista.some((r) => refs.some((q) => R.sobrepoe(r, q)));
    const dados = D.tudo();

    const notas = D.todas().filter((n) =>
      combina(palavras, n.tema, n.titulo, n.pregador, n.local, n.corpo) || tocaAlguma(n.refs)
    );

    const reflexoes = D.todasReflexoes().filter((r) =>
      combina(palavras, r.texto, r.fruto, (r.frutos || []).map((f) => D.nomeFruto[f]).join(" ")) || tocaAlguma([r.ref])
    );

    const colheitas = D.todasColheitas().filter((c) =>
      combina(palavras, c.titulo, c.descricao) ||
      tocaAlguma([...(c.refs || []), ...c.itens.filter((i) => i.tipo === "versiculo").map((i) => i.ref)])
    );

    const oracoes = D.todasOracoes().filter((o) =>
      combina(palavras, o.texto, o.resposta) || tocaAlguma(D.refsDaOracao(o))
    );

    const ligacoes = refs.length ? dados.ligacoes.filter((l) => tocaAlguma([l.de, l.para])) : [];

    let biblia = { itens: [], total: 0 };
    if (palavras.length) {
      const achados = montarIndice().filter((it) => palavras.every((p) => it.norm.includes(p)));
      biblia = { itens: achados.slice(0, LIMITE_BIBLIA), total: achados.length };
    }

    return { palavras, refs, notas, reflexoes, colheitas, oracoes, ligacoes, biblia, nomeLivro: (id) => porId[id].nome };
  }

  window.PerotBusca = { buscar, trechoMarcado, normalizar, LIMITE_BIBLIA };
})();
