/*
 * Perot — reconhecimento de referências bíblicas em texto livre.
 *
 * Entende o jeito que a gente escreve no culto:
 *   "rm 8.28"  "Rm 8:28-30"  "1 co 13.4-7"  "Romanos 8"  "Rm 8-9"
 *   "Jo 3.16; 5.24"  "Rm 8.1,4"  "Rm 8.28-9.2"  "jó 1.21" (Jó)  "jo 3.16" (João)
 *
 * Uma referência é guardada assim (nunca o texto bíblico, só o endereço):
 *   { livro: "rm", cap: 8, v1: 28, cap2: 8, v2: 30 }
 *   v1 = null significa capítulo(s) inteiro(s): de cap até cap2.
 */
(function () {
  const { porId, porApelido, AMBIGUOS } = window.PerotLivros;

  // ---------- expressão regular ----------
  const N = "\\d{1,3}";
  const SEP_V = "\\s?[.:]\\s?"; // separador capítulo/versículo
  const HIFEN = "\\s?[-–]\\s?";
  const ITEM = `${N}(?:${HIFEN}${N}(?:${SEP_V}${N})?)?`; // 28 | 28-30 | 28-9.2
  const VERSOS = `${SEP_V}${ITEM}(?:\\s?,\\s?${ITEM})*`;
  const PRIMEIRO = `${N}(?:${VERSOS}|${HIFEN}${N}(?![.:]))?`;
  const SEGUINTE = `\\s?;\\s?${N}${VERSOS}`;
  const LIVRO = "((?:[123]\\s?º?\\s?)?\\p{L}+)(\\.?)";
  const RE = new RegExp(
    `(?<![\\p{L}\\d])${LIVRO}\\s?(${PRIMEIRO}(?:${SEGUINTE})*)(?![\\p{L}\\d])`,
    "gu"
  );

  function semAcento(s) {
    return s.normalize("NFD").replace(/[̀-ͯ]/g, "");
  }

  function acharLivro(tokenBruto) {
    const compacto = tokenBruto.toLowerCase().replace(/[\s.º]/g, "");
    if (compacto === "jó") return porId.job;
    return porApelido[semAcento(compacto)] || null;
  }

  // ---------- interpretar o "corpo" (tudo depois do nome do livro) ----------
  function interpretarCorpo(corpo, livro) {
    const refs = [];
    const limpo = corpo.replace(/\s/g, "").replace(/–/g, "-").replace(/:/g, ".");
    for (const seg of limpo.split(";")) {
      if (!seg.includes(".")) {
        const m = seg.match(/^(\d+)(?:-(\d+))?$/);
        if (!m) continue;
        const c1 = +m[1];
        refs.push({ livro, cap: c1, v1: null, cap2: m[2] ? +m[2] : c1, v2: null });
        continue;
      }
      const ponto = seg.indexOf(".");
      const cap = +seg.slice(0, ponto);
      for (const item of seg.slice(ponto + 1).split(",")) {
        const m = item.match(/^(\d+)(?:-(\d+)(?:\.(\d+))?)?$/);
        if (!m) continue;
        const v1 = +m[1];
        if (m[3]) refs.push({ livro, cap, v1, cap2: +m[2], v2: +m[3] });
        else refs.push({ livro, cap, v1, cap2: cap, v2: m[2] ? +m[2] : v1 });
      }
    }
    return refs;
  }

  // ---------- validar contra a estrutura da Bíblia ----------
  function validar(ref) {
    const l = porId[ref.livro];
    if (!l) return "Livro desconhecido";
    if (ref.cap < 1 || ref.cap > l.caps)
      return `${l.nome} tem ${l.caps} ${l.caps === 1 ? "capítulo" : "capítulos"}`;
    if (ref.cap2 < ref.cap || ref.cap2 > l.caps) return "Intervalo de capítulos inválido";
    if (ref.v1 !== null) {
      if (ref.v1 < 1 || ref.v2 < 1) return "Versículo inválido";
      if (ref.cap2 === ref.cap && ref.v2 < ref.v1) return "Intervalo de versículos invertido";
      const texto = window.PerotTexto;
      const total = texto && texto.contarVersiculos(ref.livro, ref.cap);
      if (total && ref.v1 > total) return `${l.nome} ${ref.cap} tem ${total} versículos`;
      const total2 = texto && texto.contarVersiculos(ref.livro, ref.cap2);
      if (total2 && ref.v2 > total2) return `${l.nome} ${ref.cap2} tem ${total2} versículos`;
    }
    return null;
  }

  /**
   * Procura referências num texto.
   * Devolve trechos: { inicio, fim, texto, refs: [...], valido, erro }
   */
  function encontrar(texto) {
    const achados = [];
    RE.lastIndex = 0;
    let m;
    while ((m = RE.exec(texto))) {
      const [inteiro, tokenLivro, , corpo] = m;
      const livro = acharLivro(tokenLivro);
      // Se este trecho não for referência, volta a procurar logo depois do seu início:
      // em "também 1 co 13.4" ou "versículo 2 Rm 8" a referência começa no número.
      const pular = () => (RE.lastIndex = m.index + 1);

      if (!livro) { pular(); continue; }

      const apelido = semAcento(tokenLivro.toLowerCase().replace(/[\s.º]/g, ""));
      if (AMBIGUOS.has(apelido)) {
        const temVersiculo = /[.:]/.test(corpo);
        const maiuscula = /^\p{Lu}/u.test(tokenLivro);
        if (!temVersiculo && !maiuscula) { pular(); continue; } // "os 3 irmãos" não é Oseias 3
      }

      const refs = interpretarCorpo(corpo, livro.id);
      if (!refs.length) { pular(); continue; }
      const erros = refs.map(validar).filter(Boolean);

      // "capítulo 3 Jo 3.16": "3 Jo 3" seria 3 João (inválido); sem o número vira João 3.16.
      const pref = tokenLivro.match(/^[123]\s?º?\s?/);
      if (erros.length && pref && acharLivro(tokenLivro.slice(pref[0].length))) {
        RE.lastIndex = m.index + pref[0].length;
        continue;
      }
      refs.forEach((r) => (r.valida = !validar(r)));

      achados.push({
        inicio: m.index,
        fim: m.index + inteiro.length,
        texto: inteiro,
        refs,
        valido: erros.length === 0,
        erro: erros[0] || null,
      });
    }
    return achados;
  }

  /** Só as referências válidas de um texto, sem repetição. */
  function extrair(texto) {
    const vistas = new Set();
    const saida = [];
    for (const a of encontrar(texto))
      for (const r of a.refs)
        if (r.valida && !vistas.has(chave(r))) {
          vistas.add(chave(r));
          saida.push(limpar(r));
        }
    return saida;
  }

  function limpar(r) {
    return { livro: r.livro, cap: r.cap, v1: r.v1, cap2: r.cap2, v2: r.v2 };
  }

  function chave(r) {
    return `${r.livro}.${r.cap}.${r.v1 ?? ""}-${r.cap2}.${r.v2 ?? ""}`;
  }

  // ---------- exibir ----------
  function formatar(r, nomeLivro, sepV) {
    if (r.v1 === null)
      return r.cap2 !== r.cap ? `${nomeLivro} ${r.cap}–${r.cap2}` : `${nomeLivro} ${r.cap}`;
    if (r.cap2 !== r.cap) return `${nomeLivro} ${r.cap}${sepV}${r.v1}–${r.cap2}${sepV}${r.v2}`;
    if (r.v2 !== r.v1) return `${nomeLivro} ${r.cap}${sepV}${r.v1}-${r.v2}`;
    return `${nomeLivro} ${r.cap}${sepV}${r.v1}`;
  }
  const rotulo = (r) => formatar(r, porId[r.livro].nome, ":");
  const rotuloCurto = (r) => formatar(r, porId[r.livro].abrev, ".");

  // ---------- perguntas usadas pelo leitor ----------
  /** A referência toca este capítulo? */
  function tocaCapitulo(r, livro, cap) {
    return r.livro === livro && cap >= r.cap && cap <= r.cap2;
  }

  /** A referência inclui este versículo? (capítulo inteiro inclui todos) */
  function inclui(r, livro, cap, v) {
    if (!tocaCapitulo(r, livro, cap)) return false;
    if (r.v1 === null) return true;
    const depoisDoInicio = cap > r.cap || v >= r.v1;
    const antesDoFim = cap < r.cap2 || v <= r.v2;
    return depoisDoInicio && antesDoFim;
  }

  /** Duas referências têm algum versículo em comum? (capítulo inteiro cobre tudo) */
  function sobrepoe(a, b) {
    if (a.livro !== b.livro) return false;
    const ini = (r) => r.cap * 1000 + (r.v1 ?? 0);
    const fim = (r) => r.cap2 * 1000 + (r.v1 === null ? 999 : r.v2);
    return ini(a) <= fim(b) && ini(b) <= fim(a);
  }

  window.PerotRefs = { encontrar, extrair, rotulo, rotuloCurto, chave, tocaCapitulo, inclui, sobrepoe };
})();
