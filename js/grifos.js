/*
 * Perot — como os grifos aparecem no texto.
 *
 * Cada cor tem um significado e um traço: marca-texto, lápis, onda, círculo ou um colchete na margem.
 * Quando dois grifos caem no mesmo trecho, eles não viram faixas empilhadas: o marca-texto fica por
 * baixo, os sublinhados um sob o outro, o círculo em volta e o colchete na margem. Assim dá para
 * ler os dois significados ao mesmo tempo, como numa Bíblia de estudo marcada à mão.
 *
 * Os traços são pequenos desenhos (SVG) usados como fundo do trecho. O colchete da margem é
 * desenhado depois, medindo onde o trecho ficou na tela (margens()).
 */
(function () {
  "use strict";

  const TRACOS = [
    { id: "marca", nome: "Marca-texto", curto: "Marca", dica: "Pinta o fundo, como um marca-texto" },
    { id: "lapis", nome: "Lápis", curto: "Lápis", dica: "Sublinha a lápis de cor" },
    { id: "onda", nome: "Ondulado", curto: "Onda", dica: "Sublinha com uma onda" },
    { id: "circulo", nome: "Círculo", curto: "Círculo", dica: "Faz um círculo em volta" },
    { id: "margem", nome: "Na margem", curto: "Margem", dica: "Marca com um colchete na margem" },
  ];
  const IDS = TRACOS.map((t) => t.id);
  const traco = (t) => (IDS.includes(t) ? t : "marca");
  const cor = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c : "#999999");
  const nomeTraco = (t) => TRACOS.find((x) => x.id === traco(t)).nome;

  // ---------- os desenhos ----------
  const guardado = new Map();
  function imagem(chave, fazer) {
    if (!guardado.has(chave)) {
      const svg = fazer().replace(/\s+/g, " ");
      const dado = encodeURIComponent(svg).replace(/'/g, "%27").replace(/\(/g, "%28").replace(/\)/g, "%29");
      guardado.set(chave, `url('data:image/svg+xml,${dado}')`);
    }
    return guardado.get(chave);
  }
  const svg = (vb, corpo) => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='${vb}' preserveAspectRatio='none'>${corpo}</svg>`;
  const LINHA = "vector-effect='non-scaling-stroke' fill='none' stroke-linecap='round' stroke-linejoin='round'";

  // marca-texto: borda de cima e de baixo irregular, tinta mais forte nas beiradas (onde a tinta acumula)
  const BORDA_CIMA = "0 4 15 3.2 30 4.6 45 3.6 60 4.3 75 3.1 90 4.4 105 3.7 120 4";
  const BORDA_BAIXO = "120 36 105 36.9 90 35.6 75 36.5 60 35.8 45 36.8 30 35.5 15 36.6 0 36";
  const corpoMarca = (c) => imagem(`m|${c}`, () => svg("0 0 120 40", `
    <path d='M${BORDA_CIMA} L${BORDA_BAIXO}Z' fill='${c}' fill-opacity='.38'/>
    <path d='M${BORDA_CIMA.replace(/(\d+(?:\.\d+)?) (\d+(?:\.\d+)?)/g, (_, x, y) => `${x} ${+y + 1.6}`)}' fill='none' stroke='${c}' stroke-opacity='.22' stroke-width='3'/>
    <path d='M${BORDA_BAIXO.replace(/(\d+(?:\.\d+)?) (\d+(?:\.\d+)?)/g, (_, x, y) => `${x} ${+y - 1.6}`)}' fill='none' stroke='${c}' stroke-opacity='.22' stroke-width='3'/>`));
  const pontaMarca = (c, lado) => imagem(`mp|${c}|${lado}`, () => svg("0 0 10 40", lado < 0
    ? `<path d='M10 4C4.5 4.2 1.6 7.5 1.8 13L0.6 29C0.6 34 4 36.2 10 36Z' fill='${c}' fill-opacity='.38'/>`
    : `<path d='M0 4C6 3.8 9.4 7.6 9 13.5L9.6 30C9.4 34.6 6 36.1 0 36Z' fill='${c}' fill-opacity='.38'/>`));

  // lápis de cor: um traço com grão de papel, passado duas vezes
  const lapis = (c) => imagem(`l|${c}`, () => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 8' preserveAspectRatio='none'>
    <filter id='g' filterUnits='userSpaceOnUse' x='0' y='0' width='80' height='8'>
      <feTurbulence type='fractalNoise' baseFrequency='1.1 0.7' numOctaves='2' seed='4' stitchTiles='stitch' result='n'/>
      <feColorMatrix in='n' type='matrix' values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 2.8 -0.3' result='a'/>
      <feComposite in='SourceGraphic' in2='a' operator='in'/>
    </filter>
    <g filter='url(#g)' fill='none' stroke='${c}' stroke-linecap='round'>
      <path d='M0 4C13 3.3 27 4.7 40 4S67 4.7 80 4' stroke-width='3.4'/>
      <path d='M0 5.6C16 5.1 30 6.1 46 5.5S70 6 80 5.6' stroke-width='1.6' stroke-opacity='.75'/>
    </g></svg>`);

  // onda feita à mão
  const onda = (c) => imagem(`o|${c}`, () => svg("0 0 20 8",
    `<path d='M0 4C2.6 1.1 7.4 1.1 10 4S17.4 6.9 20 4' fill='none' stroke='${c}' stroke-width='1.5' stroke-linecap='round'/>`));

  // círculo: as duas pontas curvas e as linhas de cima e de baixo (que esticam com o trecho)
  const circuloLinhas = (c, n) => imagem(`cl|${c}|${n}`, () => svg("0 0 100 40", n % 2
    ? `<path d='M0 6.2C24 0.6 72 1.2 100 5.8M0 34C30 39.6 74 39 100 34.4' ${LINHA} stroke='${c}' stroke-width='1.7'/>`
    : `<path d='M0 5.6C28 0.8 70 0.6 100 5.6M0 34.6C26 39.4 70 39.6 100 34.6' ${LINHA} stroke='${c}' stroke-width='1.7'/>`));
  const circuloPonta = (c, lado, n) => imagem(`cp|${c}|${lado}|${n}`, () => {
    const y0 = n % 2 ? 6.2 : 5.6, y1 = n % 2 ? 34 : 34.6; // as pontas encontram as linhas de cima e de baixo
    return svg("0 0 10 40", lado < 0
      ? `<path d='M10 ${y0}C2.6 ${y0 + 1.2} 0.4 11 0.5 20.5C0.6 30 3.4 ${y1 - 0.4} 10 ${y1}' ${LINHA} stroke='${c}' stroke-width='1.7'/>`
      // a caneta volta um pouco além de onde começou, como quem circula à mão
      : `<path d='M0 ${y1}C6.8 ${y1 - 0.6} 9.6 30 9.5 20C9.4 10.5 6.6 ${y0 - 0.6} 0 ${y0}C-1.8 ${y0 + 0.1} -3 ${y0 + 0.9} -3.6 ${y0 + 2}' ${LINHA} stroke='${c}' stroke-width='1.7'/>`);
  });

  // colchete da margem
  const COLCHETE = "M9 2C5 2.2 3.2 3 3.2 7L3 93C3 97 4.8 97.8 9 98";
  const colchete = (c) => imagem(`k|${c}`, () => svg("0 0 10 100", `<path d='${COLCHETE}' ${LINHA} stroke='${c}' stroke-width='2'/>`));

  /**
   * Estilo de um pedaço de texto coberto por um ou mais grifos.
   * camadas: [{ cor, traco, id, ini, fim }] do mais antigo para o mais novo;
   * ini/fim dizem se o grifo começa/termina neste pedaço (aí ganha as pontas).
   * Devolve { style, margem: ["id:cor", …] }.
   */
  function estilo(camadas) {
    const marcas = camadas.filter((c) => traco(c.traco) === "marca");
    const subl = camadas.filter((c) => ["lapis", "onda"].includes(traco(c.traco)));
    const circ = camadas.filter((c) => traco(c.traco) === "circulo");
    const margem = camadas.filter((c) => traco(c.traco) === "margem").map((c) => `${c.id}:${cor(c.cor)}`);

    const PC = 0.44, PM = 0.16; // largura das pontas do círculo e do marca-texto (em)
    const PL = circ.some((c) => c.ini) ? PC : marcas.some((c) => c.ini) ? PM : 0;
    const PR = circ.some((c) => c.fim) ? PC : marcas.some((c) => c.fim) ? PM : 0;
    const PT = circ.length ? 0.1 : 0;
    const PB = (subl.length ? (subl.length - 1) * 0.24 + 0.06 : 0) + (circ.length ? 0.08 : 0);

    // a primeira camada da lista fica por cima: círculo, sublinhados, marca-texto
    const L = [];
    const camada = (img, pos, tam, rep = "no-repeat", origem = "padding-box", corte = "padding-box") => L.push({ img, pos, tam, rep, origem, corte });
    const f = (n) => `${Math.round(n * 1000) / 1000}em`;

    circ.forEach((c, n) => {
      const k = cor(c.cor);
      const e = c.ini ? PL : 0, d = c.fim ? PR : 0;
      camada(circuloLinhas(k, n), `${f(e)} 0`, `calc(100% - ${f(e + d)}) 100%`);
      if (c.ini) camada(circuloPonta(k, -1, n), `${f(PL - PC)} 0`, `${f(PC)} 100%`);
      if (c.fim) camada(circuloPonta(k, 1, n), `calc(100% - ${f(PR - PC)}) 0`, `${f(PC)} 100%`);
    });
    subl.forEach((c, i) => {
      const k = cor(c.cor);
      const baixo = PB + 0.1 - i * 0.24 - 0.16; // distância do fim da imagem até o pé da caixa
      if (traco(c.traco) === "lapis") camada(lapis(k), `0 calc(100% - ${f(baixo)})`, `3.2em .32em`, "repeat-x");
      else camada(onda(k), `0 calc(100% - ${f(baixo)})`, `.8em .32em`, "repeat-x");
    });
    marcas.forEach((c) => {
      const k = cor(c.cor);
      camada(corpoMarca(k), "0 0", "3em 100%", "repeat-x", "content-box", "content-box");
      const alt = `calc(100% - ${f(PT + PB)})`;
      if (c.ini) camada(pontaMarca(k, -1), `${f(PL - PM)} ${f(PT)}`, `${f(PM)} ${alt}`);
      if (c.fim) camada(pontaMarca(k, 1), `calc(100% - ${f(PR - PM)}) ${f(PT)}`, `${f(PM)} ${alt}`);
    });

    if (!L.length) return { style: "", margem };
    const lista = (campo) => L.map((x) => x[campo]).join(",");
    const style = [
      `padding:${f(PT)} ${f(PR)} ${f(PB)} ${f(PL)}`,
      PL || PR ? `margin:0 ${f(-PR)} 0 ${f(-PL)}` : "",
      `background-image:${lista("img")}`,
      `background-position:${lista("pos")}`,
      `background-size:${lista("tam")}`,
      `background-repeat:${lista("rep")}`,
      `background-origin:${lista("origem")}`,
      `background-clip:${lista("corte")}`,
    ].filter(Boolean).join(";");
    return { style, margem };
  }

  /** "Aa" marcado com o traço da cor: a amostra que aparece nos botões de cor. */
  function previa(c, t) {
    if (traco(t) === "margem")
      return `<span class="previa-traco previa-traco--margem" aria-hidden="true" style="background-image:${colchete(cor(c))}">Aa</span>`;
    return `<span class="previa-traco" aria-hidden="true" style="${estilo([{ cor: c, traco: t, ini: true, fim: true }]).style}">Aa</span>`;
  }

  /** Ícone pequeno do traço, na cor (para legendas e listas). As linhas de texto seguem a cor do tema. */
  function icone(c, t) {
    const k = cor(c);
    const texto = (d) => `<path d="${d}" stroke="currentColor" stroke-opacity=".45" stroke-width="1.6" stroke-linecap="round" fill="none"/>`;
    const tinta = (d, w = 2) => `<path d="${d}" stroke="${k}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
    const desenho = {
      marca: `<path d="M3.4 7.4 20.7 6.7 20.6 13 3.3 13.6Z" fill="${k}" fill-opacity=".62"/>${texto("M5 10.2h14M5 17h9")}`,
      lapis: `${texto("M5 9h14")}${tinta("M4 13.4c5-.9 11-.6 16 .2", 2.4)}${texto("M5 18h8")}`,
      onda: `${texto("M5 9h14")}${tinta("M4 13.6q2-2.6 4 0t4 0 4 0 4 0", 1.8)}${texto("M5 18.4h8")}`,
      circulo: `${texto("M7.5 12h9")}${tinta("M12.4 6.6c5.4 0 8.4 2.4 8.2 5.6-.2 3.1-3.8 5.3-8.6 5.3s-8.3-2.2-8.3-5.4c0-3 3.4-5.3 9.2-5.2", 1.8)}`,
      margem: `${tinta("M7 5.2c-1.6.1-2.4.7-2.4 2.1v9.4c0 1.4.8 2 2.4 2.1", 2.1)}${texto("M9.5 8h10M9.5 12h10M9.5 16h7")}`,
    }[traco(t)];
    return `<svg class="traco-icone" viewBox="0 0 24 24" aria-hidden="true">${desenho}</svg>`;
  }

  /**
   * Desenha os colchetes da margem dos trechos marcados "na margem" dentro de `cont`.
   * Mede as linhas que o trecho ocupa; se dois colchetes se sobrepõem, um fica mais para fora.
   * Refaz sozinho quando o texto muda de largura (girar o celular, mudar a letra).
   */
  function margens(cont) {
    if (!cont) return;
    const desenhar = () => {
      if (!cont.isConnected) return;
      cont.querySelectorAll(":scope > .margem-grifo").forEach((e) => e.remove());
      const pedacos = cont.querySelectorAll("[data-m]");
      cont.classList.toggle("com-margem", pedacos.length > 0);
      if (!pedacos.length) return;
      const base = cont.getBoundingClientRect();
      const porId = new Map();
      pedacos.forEach((p) => {
        const rets = [...p.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
        if (!rets.length) return;
        const topo = Math.min(...rets.map((r) => r.top)) - base.top;
        const pe = Math.max(...rets.map((r) => r.bottom)) - base.top;
        for (const par of p.dataset.m.split(" ")) {
          const [id, k] = par.split(":");
          const m = porId.get(id) || { topo, pe, cor: cor(k) };
          m.topo = Math.min(m.topo, topo);
          m.pe = Math.max(m.pe, pe);
          porId.set(id, m);
        }
      });
      const lista = [...porId.values()].sort((a, b) => a.topo - b.topo);
      const fins = [];
      for (const m of lista) {
        let k = fins.findIndex((fim) => fim < m.topo - 2);
        if (k < 0) { k = fins.length; fins.push(0); }
        fins[k] = m.pe;
        m.k = Math.min(k, 2);
      }
      cont.insertAdjacentHTML("beforeend", lista.map((m) =>
        `<span class="margem-grifo" aria-hidden="true" style="--c:${m.cor};--k:${m.k};top:${Math.round(m.topo)}px;height:${Math.round(m.pe - m.topo)}px">`
        + `<svg viewBox="0 0 10 100" preserveAspectRatio="none"><path d="${COLCHETE}"/></svg></span>`).join(""));
    };
    desenhar();
    if (!cont._margens && "ResizeObserver" in window) {
      let pedido = 0;
      cont._margens = new ResizeObserver(() => { cancelAnimationFrame(pedido); pedido = requestAnimationFrame(desenhar); });
      cont._margens.observe(cont);
      if (document.fonts) document.fonts.ready.then(desenhar);
    }
  }

  window.PerotGrifos = { TRACOS, traco, nomeTraco, estilo, previa, icone, margens };
})();
