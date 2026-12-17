/*
 * Perot — telas e navegação.
 *
 * Rotas (depois do # no endereço):
 *   #/                    notas
 *   #/nota/ID             escrever ou ler uma nota
 *   #/biblia              livros
 *   #/biblia/rm           capítulos de Romanos
 *   #/biblia/rm/8         Romanos 8
 *   #/grifos              versículos grifados (#/grifos/COR filtra por uma cor)
 *   #/frutos              todas as reflexões
 *   #/colheitas           estudos montados
 *   #/colheita/ID         um estudo
 *   #/mapa                mapa em grafo (#/mapa/ID-do-nó abre já focado)
 *   #/busca/termo         busca
 */
(function () {
  const { livros, porId } = window.PerotLivros;
  const R = window.PerotRefs;
  const D = window.PerotDados;
  const T = window.PerotTexto;

  const app = document.getElementById("app");
  const barra = document.getElementById("barra");

  const TIPOS = { culto: "Culto", estudo: "Estudo", pessoal: "Pessoal" };

  // Logo: uma Bíblia aberta de onde nasce uma árvore com folhas e maçãs (Salmo 1.3).
  // O desenho está em js/logo.js; as cores vêm do tema.
  const LOGO = `
    <svg class="logo" viewBox="${window.PerotLogo.VIEWBOX}" role="img" aria-label="Uma Bíblia aberta de onde nasce uma árvore com folhas e maçãs">
      ${window.PerotLogo.DESENHO}
    </svg>`;
  // o botão de voltar para a árvore é a própria logo, pequena
  barra.innerHTML = LOGO.replace('role="img"', 'aria-hidden="true"');
  const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

  // ---------- utilidades ----------
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  function partesData(iso) {
    const [a, m, d] = iso.split("-").map(Number);
    return { dia: d, mes: MESES[m - 1], ano: a };
  }

  function dataPorExtenso(iso) {
    const [a, m, d] = iso.split("-").map(Number);
    return new Date(a, m - 1, d).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  }

  function rotaCapitulo(ref) {
    return `#/biblia/${ref.livro}/${ref.cap}`;
  }

  /** HTML da camada de fundo do campo de escrita, com as referências marcadas. */
  function destacarReferencias(texto) {
    const achados = R.encontrar(texto);
    let html = "";
    let pos = 0;
    for (const a of achados) {
      html += esc(texto.slice(pos, a.inicio));
      html += `<mark class="${a.valido ? "" : "erro"}">${esc(a.texto)}</mark>`;
      pos = a.fim;
    }
    html += esc(texto.slice(pos));
    if (texto.endsWith("\n")) html += " ";
    return { html, achados };
  }

  function ajustarAlturaCampo(campo) {
    campo.style.height = "auto";
    campo.style.height = campo.scrollHeight + "px";
  }

  function resumir(texto, n = 200) {
    const t = String(texto || "").replace(/\s+/g, " ").trim();
    return t.length > n ? t.slice(0, n - 1) + "…" : t;
  }

  /** Abre uma referência: no versículo (com painel) ou no capítulo inteiro. */
  function abrirRef(ref) {
    if (ref.v1 === null) location.hash = rotaCapitulo(ref);
    else irParaVersiculo(ref.livro, ref.cap, ref.v1, ref.cap === ref.cap2 ? ref.v2 : ref.v1);
  }

  // ---------- painel inferior ----------
  /** aoFechar (opcional): chamado quando o painel sai, de qualquer jeito (botão, fundo, Esc, outro painel). */
  function abrirPainel(html, aoMontar, aoFechar) {
    fecharPainel();
    const fundo = document.createElement("div");
    fundo.className = "painel-fundo";
    fundo._aoFechar = aoFechar;
    fundo.innerHTML = `<div class="painel" role="dialog" aria-modal="true">${html}</div>`;
    fundo.addEventListener("click", (e) => {
      if (e.target === fundo || e.target.closest("[data-fechar]")) fecharPainel();
    });
    document.body.appendChild(fundo);
    const painel = fundo.querySelector(".painel");
    painel.setAttribute("tabindex", "-1");
    painel.focus();
    if (aoMontar) aoMontar(painel);
  }

  function fecharPainel() {
    const abertos = [...document.querySelectorAll(".painel-fundo")];
    abertos.forEach((p) => p.remove());
    abertos.forEach((p) => p._aoFechar && p._aoFechar());
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") fecharPainel();
  });

  /** Mostra uma referência: o texto (se houver tradução) e o caminho para o leitor. */
  function mostrarReferencia(ref, erro) {
    if (erro) {
      abrirPainel(`
        <h2 class="painel__titulo">Referência não reconhecida</h2>
        <p class="painel__aviso">${esc(erro)}. Confira o capítulo e o versículo.</p>
        <div class="painel__acoes"><button class="botao" data-fechar>Fechar</button></div>`);
      return;
    }
    const versos = T.trecho(ref);
    const corpo = versos
      ? `<div class="texto-biblico">${versos
          .map((v, i) => {
            const novoCap = i > 0 && v.cap !== versos[i - 1].cap ? `<sup>${v.cap}:</sup>` : "";
            return `<span class="versiculo">${novoCap}<sup>${v.v}</sup>${esc(v.texto)} </span>`;
          })
          .join("")}</div>
         <p class="credito">${esc(T.atual().nome)}</p>`
      : `<p class="painel__aviso">O texto bíblico ainda não está no Perot. A referência já fica guardada nesta nota e aparece no leitor.</p>`;
    const podeRefletir = versos && ref.v1 !== null && ref.cap === ref.cap2;
    abrirPainel(`
      <h2 class="painel__titulo">${esc(R.rotulo(ref))}</h2>
      ${corpo}
      <div class="painel__acoes">
        ${podeRefletir ? `<button class="botao" id="refletir">Registrar como isso falou comigo</button>` : ""}
        <a class="botao" href="${rotaCapitulo(ref)}" data-fechar>Abrir ${esc(porId[ref.livro].nome)} ${ref.cap} no leitor</a>
        <button class="botao botao--texto" data-fechar>Fechar</button>
      </div>`,
      (painel) => {
        const b = painel.querySelector("#refletir");
        if (b) b.addEventListener("click", () => irParaVersiculo(ref.livro, ref.cap, ref.v1, ref.v2));
      });
  }

  // ---------- aviso rápido ----------
  let toastTimer;
  function toast(texto, acao) {
    document.querySelectorAll(".toast").forEach((t) => t.remove());
    clearTimeout(toastTimer);
    const el = document.createElement("div");
    el.className = "toast";
    el.setAttribute("role", "status");
    el.innerHTML = `<span>${esc(texto)}</span>${acao ? `<button>${esc(acao.rotulo)}</button>` : ""}`;
    if (acao) el.querySelector("button").addEventListener("click", () => { el.remove(); acao.fazer(); });
    document.body.appendChild(el);
    toastTimer = setTimeout(() => el.remove(), 6000);
  }

  // ---------- grifos: aparência ----------
  const corValida = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c : "#999999");

  // Cada cor marca do seu jeito (marca-texto, lápis, onda, círculo, margem): js/grifos.js.
  const G = window.PerotGrifos;

  /** Um pedaço de texto marcado só com um grifo (listas de grifos). */
  function grifoSimples(c, texto, id) {
    const g = G.estilo([{ cor: c.cor, traco: c.traco, id, ini: true, fim: true }]);
    return `<span class="grifo"${g.style ? ` style="${g.style}"` : ""}${g.margem.length ? ` data-m="${esc(g.margem.join(" "))}"` : ""}>${esc(texto)}</span>`;
  }

  /**
   * HTML do texto de um versículo com os trechos grifados. O texto é cortado onde cada
   * grifo começa ou acaba; cada pedaço recebe os traços que o cobrem, um sem apagar o outro:
   * o marca-texto por baixo, os sublinhados um sob o outro, o círculo em volta e o colchete na margem.
   */
  function textoGrifado(texto, v, trechos) {
    const L = texto.length;
    const cobre = [];
    for (const t of trechos) {
      if (t.de[0] > v || t.ate[0] < v || (t.ate[0] === v && t.ate[1] === 0)) continue;
      const c = D.obterCor(t.cor);
      const a = t.de[0] < v ? 0 : Math.min(L, t.de[1]);
      const b = t.ate[0] > v ? L : Math.min(L, t.ate[1]);
      if (b > a && c) cobre.push({
        a, b, id: t.id, corId: c.id, cor: c.cor, traco: c.traco, em: t.em || "",
        // o grifo começa / termina neste versículo? (aí o desenho ganha as pontas)
        ini: t.de[0] === v,
        fim: t.ate[0] === v || (t.ate[0] === v + 1 && t.ate[1] === 0),
      });
    }
    if (!cobre.length) return esc(texto);
    cobre.sort((x, y) => (x.em < y.em ? -1 : x.em > y.em ? 1 : 0));
    const cortes = [...new Set([0, L, ...cobre.flatMap((x) => [x.a, x.b])])].sort((x, y) => x - y);
    let html = "";
    for (let i = 0; i < cortes.length - 1; i++) {
      const a = cortes[i];
      const b = cortes[i + 1];
      const camadas = [];
      for (const x of cobre.filter((x) => x.a <= a && x.b >= b)) {
        const ini = x.ini && x.a === a, fim = x.fim && x.b === b;
        const mesma = camadas.find((c) => c.corId === x.corId);
        if (mesma) { mesma.ini ||= ini; mesma.fim ||= fim; } else camadas.push({ ...x, ini, fim });
      }
      const pedaco = esc(texto.slice(a, b));
      if (!camadas.length) { html += pedaco; continue; }
      const g = G.estilo(camadas);
      html += `<span class="grifo"${g.style ? ` style="${g.style}"` : ""}${g.margem.length ? ` data-m="${esc(g.margem.join(" "))}"` : ""}>${pedaco}</span>`;
    }
    return html;
  }

  /** Nome que aparece para uma cor: o significado, se houver, e o jeito de marcar. */
  const rotuloCor = (c) => `${c.significado ? `${c.nome}: ${c.significado}` : c.nome} (${G.nomeTraco(c.traco).toLowerCase()})`;

  /** Botão de cor: um "Aa" marcado do jeito daquela cor. `ativa`: o trecho já tem a cor. */
  function amostra(c, ativa, extra = "") {
    return `<button type="button" class="amostra" style="--c:${corValida(c.cor)}" data-cor="${esc(c.id)}"
      aria-pressed="${ativa === "mixed" ? "mixed" : ativa ? "true" : "false"}" title="${esc(rotuloCor(c))}" ${extra}>${G.previa(c.cor, c.traco)}<span class="oculto">${esc(rotuloCor(c))}</span></button>`;
  }

  /** Lista das cores de um versículo, cada uma com o seu traço e significado. */
  function significadosHtml(cores) {
    const lista = cores.map(D.obterCor).filter(Boolean);
    if (!lista.length) return "";
    return `<ul class="significados">${lista.map((c) => `
      <li>${G.icone(c.cor, c.traco)}${esc(c.nome)}${c.significado ? `<span class="significados__texto">${esc(c.significado)}</span>` : ""}</li>`).join("")}</ul>`;
  }

  // ---------- linha de nota (lista) ----------
  function linhaNota(n, refsMostradas) {
    const { dia, mes } = partesData(n.data);
    const titulo = n.tema || n.titulo;
    const refs = refsMostradas || n.refs;
    const extra = refs.length > 6 ? `<span class="semente semente--pequena">+${refs.length - 6}</span>` : "";
    const info = [n.pregador, n.local].filter(Boolean).map(esc).join(", ");
    return `
      <li>
        <a class="nota-linha" href="#/nota/${n.id}">
          <span class="data"><span class="data__dia">${dia}</span><span class="data__mes">${mes}</span></span>
          <span>
            <p class="nota-linha__titulo ${titulo ? "" : "nota-linha__titulo--vazio"}">${esc(titulo || "Sem tema")}</p>
            <p class="nota-linha__info"><span class="tipo">${TIPOS[n.tipo]}</span>${info}</p>
            ${refs.length ? `<span class="nota-linha__refs">${refs
              .slice(0, 6)
              .map((r) => `<span class="semente semente--pequena">${esc(R.rotuloCurto(r))}</span>`)
              .join("")}${extra}</span>` : ""}
          </span>
        </a>
      </li>`;
  }

  /** As marcas de fruto do Espírito de uma reflexão. */
  function marcasFruto(r) {
    if (!r.frutos || !r.frutos.length) return "";
    return `<p class="marcas-fruto">${r.frutos.map((f) => `<span class="marca-fruto">${esc(D.nomeFruto[f])}</span>`).join("")}</p>`;
  }

  // ---------- linha de reflexão (lista) ----------
  function linhaFruto(r) {
    const { dia, mes, ano } = partesData(r.data);
    const outroAno = ano !== new Date().getFullYear() ? ` ${ano}` : "";
    return `
      <li>
        <a class="nota-linha" href="#/biblia/${r.ref.livro}/${r.ref.cap}" data-fruto="${r.id}">
          <span class="data"><span class="data__dia">${dia}</span><span class="data__mes">${mes}${outroAno}</span></span>
          <div>
            <span class="semente semente--pequena">${esc(R.rotuloCurto(r.ref))}</span>
            <p class="reflexao__texto reflexao__texto--resumo">${esc(r.texto)}</p>
            ${r.fruto ? `<p class="reflexao__fruto"><span>Fruto</span> ${esc(r.fruto)}</p>` : ""}
            ${marcasFruto(r)}
          </div>
        </a>
      </li>`;
  }

  // tocar numa reflexão da lista abre o versículo com a linha do tempo
  document.addEventListener("click", (e) => {
    const a = e.target.closest("[data-fruto]");
    if (!a) return;
    e.preventDefault();
    const r = D.obterReflexao(a.dataset.fruto);
    if (r) irParaVersiculo(r.ref.livro, r.ref.cap, r.ref.v1, r.ref.v2);
  });

  // =====================================================================
  // Tela: frutos (todas as reflexões)
  // =====================================================================
  function telaFrutos(filtro) {
    const todas = D.todasReflexoes();
    if (filtro && !D.nomeFruto[filtro]) filtro = null;
    const lista = filtro ? todas.filter((r) => r.frutos.includes(filtro)) : todas;

    // quantas reflexões tocam cada fruto do Espírito
    const contagem = Object.fromEntries(D.FRUTOS.map(([id]) => [id, 0]));
    todas.forEach((r) => r.frutos.forEach((f) => contagem[f]++));
    const maior = Math.max(1, ...Object.values(contagem));
    const algumMarcado = Object.values(contagem).some(Boolean);
    const quadroFrutos = todas.length ? `
      <section class="quadro-frutos" aria-label="Fruto do Espírito nas suas reflexões">
        <h2>O fruto do Espírito nas suas reflexões</h2>
        ${algumMarcado ? "" : `<p class="quadro-frutos__dica">Ao registrar uma reflexão, marque o fruto que ela toca (amor, alegria, paz…). Aqui você vai ver quais frutos aparecem mais na sua caminhada.</p>`}
        <ul>${D.FRUTOS.map(([id, nome]) => `
          <li><a href="${filtro === id ? "#/frutos" : `#/frutos/${id}`}" class="fruto-barra ${filtro === id ? "fruto-barra--ativo" : ""}" ${filtro === id ? 'aria-current="true"' : ""}>
            <span class="fruto-barra__nome">${esc(nome)}</span>
            <span class="fruto-barra__trilho"><span style="width:${(contagem[id] / maior) * 100}%"></span></span>
            <span class="fruto-barra__n">${contagem[id]}</span>
          </a></li>`).join("")}</ul>
        <p class="quadro-frutos__ref">Gálatas 5.22-23</p>
      </section>` : "";

    if (filtro) {
      app.innerHTML = `
        <div class="tela">
          <header class="leitor-topo"><h1>Frutos</h1>${botaoBuscar()}</header>
          ${quadroFrutos}
          <p class="resumo">${lista.length} ${lista.length === 1 ? "reflexão marcada" : "reflexões marcadas"} com <strong>${esc(D.nomeFruto[filtro].toLowerCase())}</strong>. <a href="#/frutos">Ver todas</a></p>
          <ul class="notas">${lista.map(linhaFruto).join("")}</ul>
        </div>`;
      return;
    }
    const porVersiculo = {};
    lista.forEach((r) => {
      for (let v = r.ref.v1; v <= r.ref.v2; v++) {
        const k = `${r.ref.livro}.${r.ref.cap}.${v}`;
        porVersiculo[k] = (porVersiculo[k] || 0) + 1;
      }
    });
    const repetidos = Object.values(porVersiculo).filter((n) => n > 1).length;
    const resumo = `${lista.length} ${lista.length === 1 ? "reflexão" : "reflexões"}` +
      (repetidos ? `. ${repetidos} ${repetidos === 1 ? "versículo já falou" : "versículos já falaram"} com você mais de uma vez.` : ".");

    app.innerHTML = `
      <div class="tela">
        <header class="leitor-topo"><h1>Frutos</h1>${botaoBuscar()}</header>
        ${lista.length
          ? `${quadroFrutos}<p class="resumo">${resumo}</p><ul class="notas">${lista.map(linhaFruto).join("")}</ul>`
          : `<section class="vazio">
               <h2 class="vazio__titulo">Nenhuma reflexão ainda</h2>
               <p>Na Bíblia, toque num versículo e registre como ele falou com você hoje. Com o tempo, esta tela mostra como a Palavra tem dado fruto na sua vida.</p>
               <a class="botao" href="#/biblia">Abrir a Bíblia</a>
             </section>`}
      </div>`;
  }

  // =====================================================================
  // Primeira página: a árvore
  // A Bíblia é a raiz; cada ponta de galho leva a uma parte do Perot.
  // Pouca coisa escrita de propósito: quem quiser mais, entra nos galhos.
  // =====================================================================
  // cada galho termina numa faixa pendurada que leva a uma parte do Perot (desenho em js/arvore.js)
  const GALHOS = [
    { id: "mapa", nome: "Mapa", dica: "Ver como tudo se liga", href: "#/mapa" },
    { id: "frutos", nome: "Frutos", dica: "Suas reflexões e o fruto do Espírito", href: "#/frutos" },
    { id: "colheitas", nome: "Colheitas", dica: "Estudos que juntam notas e versículos", href: "#/colheitas" },
    { id: "notas", nome: "Notas", dica: "Anotações de cultos e estudos", href: "#/notas" },
    { id: "oracoes", nome: "Orações", dica: "Pedidos e respostas", href: "#/oracoes" },
  ];

  function telaArvore() {
    const d = D.tudo();
    const frutos = d.notas.length + d.reflexoes.length + d.oracoes.length + d.colheitas.length;
    const parei = ondeParei();
    const livro = parei && porId[parei.livro];
    const revisitar = D.paraRevisitar(3).length;
    const dia = D.nesteDia();
    const lembrancas = dia.notas.length + dia.reflexoes.length + dia.oracoes.length;
    // a árvore cresce na primeira vez que aparece nesta visita; depois só balança com o vento
    const nasce = !sessionStorage.getItem("perot.arvoreNasceu");
    sessionStorage.setItem("perot.arvoreNasceu", "1");

    app.innerHTML = `
      <div class="tela tela--arvore">
        <header class="arvore__topo">
          <h1 class="marca__nome">Perot <span class="marca__hebraico" lang="he" dir="rtl">פֵּרוֹת</span></h1>
          <p class="marca__lema">Criado para dar bons frutos.</p>
          ${botaoBuscar()}
        </header>

        <div class="arvore${nasce ? " arvore--nasce" : ""}">
          ${window.PerotArvore.desenho(frutos, GALHOS)}
        </div>

        <div class="arvore__raiz">
          <a class="botao botao--principal arvore__ler" href="#/biblia">Ler a Bíblia</a>
          ${livro ? `<a class="arvore__continuar" href="#/biblia/${parei.livro}/${parei.cap}" data-continuar="${parei.v || 1}">Continuar em ${esc(livro.nome)} ${parei.cap}</a>` : ""}
          ${revisitar || lembrancas
            ? `<a class="arvore__aviso" href="#/notas"><span class="ponto-cor" style="--c:var(--roma)"></span>${
                revisitar ? `${revisitar === 1 ? "Um versículo" : `${revisitar} versículos`} para revisitar` : "Uma lembrança de outro ano"}</a>`
            : ""}
          ${frutos < 3 ? `<p class="arvore__dica">Cada nota, reflexão e oração vira um fruto nesta árvore.</p>` : ""}
        </div>
      </div>`;

    window.PerotArvore.interagir(app.querySelector(".arvore"));
    ligarContinuar();
  }

  // =====================================================================
  // Tela: notas
  // =====================================================================
  function telaNotas() {
    const notas = D.todas();
    app.innerHTML = `
      <div class="tela">
        <header class="leitor-topo"><h1>Notas</h1>${botaoBuscar()}</header>
        ${secaoRevisitar()}
        ${notas.length
          ? `<ul class="notas">${notas.map((n) => linhaNota(n)).join("")}</ul>`
          : `<section class="vazio">
               <h2 class="vazio__titulo">Nenhuma nota ainda</h2>
               <p>Comece no próximo culto: abra uma nota e escreva as referências do jeito que você já escreve, como "rm 8.28" ou "Jo 15.1-8". O Perot reconhece cada uma.</p>
               <button class="botao" id="exemplo">Ver uma nota de exemplo</button>
             </section>`}
        ${secaoCopia()}
      </div>
      <button class="botao botao--principal acao-flutuante" id="nova">Nova nota de culto</button>`;

    app.querySelector("#nova").addEventListener("click", () => {
      const n = D.criar("culto");
      location.hash = `#/nota/${n.id}`;
    });
    const ex = app.querySelector("#exemplo");
    if (ex) ex.addEventListener("click", criarExemplo);
    ligarContinuar();
    ligarRevisitar();
    ligarCopia();
  }

  // ---------- revisitar: versículos que voltam de tempos em tempos ----------
  function haQuanto(dias) {
    if (dias <= 0) return "hoje";
    if (dias === 1) return "ontem";
    if (dias < 14) return `há ${dias} dias`;
    if (dias < 60) return `há ${Math.round(dias / 7)} semanas`;
    if (dias < 365) return `há ${Math.round(dias / 30)} meses`;
    const anos = Math.round(dias / 365);
    return anos === 1 ? "há 1 ano" : `há ${anos} anos`;
  }

  function secaoRevisitar() {
    const itens = D.paraRevisitar(3);
    const dia = D.nesteDia();
    const lembrancas = [
      ...dia.reflexoes.map((r) => ({ data: r.data, html: `<a href="#/biblia/${r.ref.livro}/${r.ref.cap}" data-fruto="${r.id}">uma reflexão sobre <strong>${esc(R.rotuloCurto(r.ref))}</strong></a>` })),
      ...dia.notas.map((n) => ({ data: n.data, html: `<a href="#/nota/${n.id}">a nota <strong>${esc(n.tema || "sem tema")}</strong></a>` })),
      ...dia.oracoes.map((o) => ({ data: o.data, html: `<a href="#/oracoes">uma oração: "${esc(resumir(o.texto, 60))}"</a>` })),
    ];
    if (!itens.length && !lembrancas.length) return "";
    return `
      <section class="revisitar" aria-label="Revisitar">
        <h2>Revisitar</h2>
        ${lembrancas.map((l) => `<p class="neste-dia">Neste dia, em ${l.data.slice(0, 4)}, você escreveu ${l.html}.</p>`).join("")}
        ${itens.map((it) => {
          const versos = T.trecho(it.ref);
          const texto = versos ? resumir(versos.map((x) => x.texto).join(" "), 200) : "";
          return `
            <article class="cartao-revisitar">
              <p class="cartao-revisitar__ref"><span class="semente semente--pequena">${esc(R.rotuloCurto(it.ref))}</span>
                ${it.total > 1 ? `${it.total} reflexões` : "1 reflexão"}, a última ${haQuanto(it.desde)}</p>
              ${texto ? `<p class="cartao-revisitar__texto">${esc(texto)}</p>` : ""}
              <blockquote class="cartao-revisitar__antes">${esc(resumir(it.ultimaReflexao.texto, 180))}</blockquote>
              <div class="cartao-revisitar__acoes">
                <button class="botao" data-revisitar="refletir" data-chave="${esc(it.chave)}">Como fala comigo hoje?</button>
                <button class="botao botao--texto" data-revisitar="reli" data-chave="${esc(it.chave)}">Reli, mostrar depois</button>
                <button class="botao botao--texto" data-revisitar="parar" data-chave="${esc(it.chave)}">Não mostrar mais</button>
              </div>
            </article>`;
        }).join("")}
      </section>`;
  }

  function ligarRevisitar() {
    const itens = new Map(D.paraRevisitar(3).map((it) => [it.chave, it]));
    app.querySelectorAll("[data-revisitar]").forEach((b) =>
      b.addEventListener("click", () => {
        const it = itens.get(b.dataset.chave);
        if (!it) return;
        const acao = b.dataset.revisitar;
        D.marcarRevisita(it.chave, acao === "parar" ? "parar" : "reli");
        if (acao === "refletir") irParaVersiculo(it.ref.livro, it.ref.cap, it.ref.v1, it.ref.v2);
        else {
          desenharRota();
          toast(acao === "parar" ? "Este versículo não volta mais aqui." : "Ele volta mais adiante.");
        }
      }));
  }

  // ---------- cópia de segurança ----------
  function secaoCopia() {
    const ultima = D.ultimaCopia();
    const quando = ultima
      ? new Date(ultima).toLocaleString("pt-BR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })
      : null;
    return `
      <section class="copia" aria-label="Cópia de segurança">
        <h2>Cópia de segurança</h2>
        <p>${!D.copiaAutomatica
          ? `Neste endereço, as notas ficam guardadas só neste aparelho. Até a sincronização ficar pronta, baixe uma cópia de vez em quando para não perder nada.`
          : quando
          ? `A cópia de tudo é guardada sozinha na pasta do Perot (<code>copias/perot-copia.json</code>) a cada mudança. Última: ${esc(quando)}.`
          : `A cópia automática ainda não rodou. Ela só funciona com o Perot aberto pelo servidor (<code>ferramentas\\servidor.ps1</code>). Enquanto isso, baixe uma cópia.`}</p>
        <div class="copia__acoes">
          <button class="botao" id="baixar-copia">Baixar cópia</button>
          <button class="botao botao--texto" id="restaurar-copia">Restaurar de um arquivo</button>
          <input type="file" id="arquivo-copia" accept=".json,application/json" hidden>
        </div>
      </section>`;
  }

  function ligarCopia() {
    const arquivo = app.querySelector("#arquivo-copia");
    app.querySelector("#baixar-copia").addEventListener("click", () => D.baixarCopia());
    app.querySelector("#restaurar-copia").addEventListener("click", () => arquivo.click());
    arquivo.addEventListener("change", async () => {
      const f = arquivo.files[0];
      if (!f) return;
      let lida;
      try { lida = D.lerCopia(await f.text()); }
      catch (e) { toast(e.message.startsWith("Este") ? e.message : "Não consegui ler este arquivo."); return; }
      const r = lida.resumo;
      abrirPainel(`
        <h2 class="painel__titulo">Restaurar esta cópia?</h2>
        <p>${lida.salvoEm ? `Cópia de ${esc(new Date(lida.salvoEm).toLocaleString("pt-BR"))}. ` : ""}Tem ${r.notas} ${r.notas === 1 ? "nota" : "notas"}, ${r.reflexoes} ${r.reflexoes === 1 ? "reflexão" : "reflexões"}, ${r.colheitas} ${r.colheitas === 1 ? "colheita" : "colheitas"} e ${r.oracoes} ${r.oracoes === 1 ? "oração" : "orações"}.</p>
        <p class="painel__aviso">Tudo o que está agora neste navegador será trocado pela cópia. Logo depois, dá para desfazer.</p>
        <div class="painel__acoes">
          <button class="botao botao--principal" id="confirmar-restaurar">Restaurar cópia</button>
          <button class="botao botao--texto" data-fechar>Cancelar</button>
        </div>`,
        (painel) => painel.querySelector("#confirmar-restaurar").addEventListener("click", () => {
          const anterior = D.restaurarCopia(lida.dados);
          desenharRota();
          toast("Cópia restaurada.", { rotulo: "Desfazer", fazer: () => { D.restaurarCopia(anterior); desenharRota(); } });
        }));
      arquivo.value = "";
    });
  }

  function criarExemplo() {
    const n = D.criar("culto");
    n.tema = "Permanecer na videira";
    n.pregador = "Exemplo";
    n.corpo =
      "Texto base: Jo 15.1-8\n\n" +
      "Jesus é a videira, nós somos os ramos. O fruto não vem do esforço do ramo, vem de permanecer.\n\n" +
      "O pregador ligou com Sl 1.3: a árvore plantada junto às águas dá fruto no tempo certo.\n" +
      "E com Gl 5.22-23: o fruto é do Espírito, não meu.\n\n" +
      "Pensar: Rm 8.28 no meio da poda. A poda também é cuidado (Jo 15.2).\n\n" +
      "Para levar comigo: que fruto esta semana deve mostrar que eu permaneço?";
    D.salvar(n);
    location.hash = `#/nota/${n.id}`;
  }

  // =====================================================================
  // Tela: escrever nota
  // =====================================================================
  function telaNota(id) {
    const nota = D.obter(id);
    if (!nota) {
      app.innerHTML = `<div class="tela"><section class="vazio"><h2 class="vazio__titulo">Esta nota não existe mais</h2>
        <p>Ela pode ter sido apagada.</p><a class="botao" href="#/notas">Voltar às notas</a></section></div>`;
      return;
    }

    app.innerHTML = `
      <div class="tela tela--editor">
        <div class="topo-editor">
          <a class="botao botao--texto" href="#/notas">Notas</a>
          <div class="topo-editor__direita">
            <span class="estado-salvo" id="salvo" aria-live="polite">Salvo</span>
            <label class="oculto" for="tipo">Tipo de nota</label>
            <select class="seletor" id="tipo">
              ${Object.entries(TIPOS).map(([v, r]) => `<option value="${v}" ${nota.tipo === v ? "selected" : ""}>${r}</option>`).join("")}
            </select>
            <button class="botao botao--texto" id="mais" aria-haspopup="dialog">Mais</button>
          </div>
        </div>

        <label class="oculto" for="tema">Tema</label>
        <input class="campo-tema" id="tema" placeholder="Tema da mensagem" value="${esc(nota.tema)}" autocomplete="off">

        <div class="metadados">
          <label>Pregador <input class="campo-pequeno" id="pregador" value="${esc(nota.pregador)}" placeholder="Quem pregou" autocomplete="off"></label>
          <label>Data <input class="campo-pequeno" id="data" type="date" value="${esc(nota.data)}"></label>
          <label>Local <input class="campo-pequeno" id="local" value="${esc(nota.local)}" placeholder="Igreja, casa, retiro" autocomplete="off"></label>
        </div>

        <div class="escrita">
          <div class="escrita__fundo" id="fundo" aria-hidden="true"></div>
          <label class="oculto" for="corpo">Anotações</label>
          <textarea id="corpo" placeholder="Escreva livremente. Referências como rm 8.28 ou 1 co 13.4-7 são reconhecidas enquanto você digita." spellcheck="true">${esc(nota.corpo)}</textarea>
        </div>
      </div>

      <div class="faixa" aria-label="Versículos citados nesta nota">
        <div class="faixa__dentro" id="faixa"></div>
      </div>`;

    const $ = (s) => app.querySelector(s);
    const corpo = $("#corpo");
    const fundo = $("#fundo");
    const faixa = $("#faixa");
    const salvo = $("#salvo");
    let timer;

    function atualizarDestaques() {
      const { html, achados } = destacarReferencias(corpo.value);
      fundo.innerHTML = html;

      // faixa: uma semente por referência, sem repetir
      const vistas = new Set();
      const itens = [];
      achados.forEach((a) =>
        a.refs.forEach((r) => {
          const k = R.chave(r);
          if (vistas.has(k)) return;
          vistas.add(k);
          itens.push({ ref: r, erro: r.valida ? null : a.erro });
        })
      );
      faixa.innerHTML = itens.length
        ? itens
            .map((it, i) =>
              `<button class="semente ${it.erro ? "semente--erro" : ""}" data-i="${i}" ${it.erro ? `title="${esc(it.erro)}"` : ""}>${esc(R.rotuloCurto(it.ref))}</button>`
            )
            .join("")
        : `<span class="faixa__vazio">Os versículos que você citar aparecem aqui.</span>`;
      faixa.querySelectorAll("button").forEach((b) =>
        b.addEventListener("click", () => {
          const it = itens[+b.dataset.i];
          mostrarReferencia(it.ref, it.erro);
        })
      );
    }

    function ajustarAltura() {
      corpo.style.height = "auto";
      corpo.style.height = corpo.scrollHeight + "px";
    }

    function agendarSalvar() {
      salvo.textContent = "Salvando…";
      clearTimeout(timer);
      timer = setTimeout(salvarAgora, 400);
    }

    function salvarAgora() {
      clearTimeout(timer);
      nota.tipo = $("#tipo").value;
      nota.tema = $("#tema").value;
      nota.pregador = $("#pregador").value;
      nota.local = $("#local").value;
      nota.data = $("#data").value || nota.data;
      nota.corpo = corpo.value;
      salvo.textContent = D.salvar(nota) ? "Salvo" : "Não foi possível salvar";
    }

    // Escrevendo no fim da nota, a tela acompanha o cursor (acima da faixa de versículos).
    function acompanharCursor() {
      if (corpo.selectionEnd !== corpo.value.length) return;
      const limite = window.innerHeight - app.ownerDocument.querySelector(".faixa").offsetHeight - 16;
      const fundoNota = corpo.getBoundingClientRect().bottom;
      if (fundoNota > limite) window.scrollBy(0, fundoNota - limite);
    }

    corpo.addEventListener("input", () => {
      atualizarDestaques();
      ajustarAltura();
      acompanharCursor();
      agendarSalvar();
    });
    ["#tipo", "#tema", "#pregador", "#local", "#data"].forEach((s) =>
      $(s).addEventListener("input", agendarSalvar)
    );
    $("#tema").addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); corpo.focus(); }
    });

    $("#mais").addEventListener("click", () => {
      salvarAgora();
      const em = D.colheitasCom({ tipo: "nota", id: nota.id });
      abrirPainel(`
        <h2 class="painel__titulo">${esc(nota.tema || "Nota sem tema")}</h2>
        ${em.length ? `<p class="painel__aviso">Está em: ${em.map((c) => esc(c.titulo || "Colheita sem título")).join(", ")}.</p>` : ""}
        <div class="lista-acoes">
          <button class="botao" id="m-colheita">Adicionar a uma colheita</button>
          <button class="botao" id="m-mapa">Ver esta nota no mapa</button>
          <button class="botao botao--perigo" id="m-apagar">Apagar nota</button>
        </div>
        <div class="painel__acoes"><button class="botao botao--texto" data-fechar>Fechar</button></div>`,
        (painel) => {
          painel.querySelector("#m-colheita").addEventListener("click", () =>
            escolherColheita({ tipo: "nota", id: nota.id }, nota.tema || "esta nota"));
          painel.querySelector("#m-mapa").addEventListener("click", () => {
            location.hash = `#/mapa/${encodeURIComponent("n:" + nota.id)}`;
          });
          painel.querySelector("#m-apagar").addEventListener("click", () => {
            const removida = D.apagar(nota.id);
            location.hash = "#/notas";
            toast("Nota apagada.", { rotulo: "Desfazer", fazer: () => { D.restaurar(removida); render(); } });
          });
        });
    });

    // ao sair da tela: salva; se a nota ficou vazia, descarta
    sairDaTela = () => {
      window.removeEventListener("resize", ajustarAltura);
      if (!D.obter(nota.id)) return;
      salvarAgora();
      if (D.vazia(nota)) D.apagar(nota.id);
    };

    atualizarDestaques();
    ajustarAltura();
    window.addEventListener("resize", ajustarAltura);
    if (!nota.corpo && !nota.tema) $("#tema").focus();
  }

  // =====================================================================
  // Tela: Bíblia (livros, capítulos, capítulo)
  // =====================================================================
  function nomeTraducao() {
    const t = T.atual();
    return t ? t.nome : "sem texto carregado";
  }

  /** Crédito exigido pela licença da tradução. */
  function credito() {
    const t = T.atual();
    return t && t.direitos ? `<p class="credito">${esc(t.direitos)}</p>` : "";
  }

  function telaLivros() {
    const contagem = D.contagemPorLivro();
    const grade = (test) =>
      `<div class="grade">${livros
        .filter((l) => l.testamento === test)
        .map((l) =>
          `<a href="#/biblia/${l.id}" class="${contagem[l.id] ? "tem-notas" : ""}" title="${esc(l.nome)}${contagem[l.id] ? `: ${contagem[l.id]} ${contagem[l.id] === 1 ? "nota" : "notas"}` : ""}">${esc(l.abrev)}</a>`
        )
        .join("")}</div>`;
    app.innerHTML = `
      <div class="tela">
        <header class="leitor-topo"><h1>Bíblia</h1><span class="traducao">${esc(nomeTraducao())}</span>
          <span class="leitor-topo__acoes"><a class="botao botao--leve" href="#/grifos">Grifos</a>${botaoBuscar()}</span></header>
        ${cartaoContinuar()}
        <h2 class="testamento">Antigo Testamento</h2>${grade("AT")}
        <h2 class="testamento">Novo Testamento</h2>${grade("NT")}
        ${credito()}
      </div>`;
    ligarContinuar();
  }

  function telaCapitulos(idLivro) {
    const l = porId[idLivro];
    if (!l) return telaLivros();
    const comNotas = D.capitulosMarcados(l.id);
    app.innerHTML = `
      <div class="tela">
        <nav class="migalha"><a href="#/biblia">Bíblia</a></nav>
        <header class="leitor-topo"><h1>${esc(l.nome)}</h1><span class="traducao">${l.caps} ${l.caps === 1 ? "capítulo" : "capítulos"}</span></header>
        <div class="grade grade--capitulos">${Array.from({ length: l.caps }, (_, i) => i + 1)
          .map((c) => `<a href="#/biblia/${l.id}/${c}" class="${comNotas.has(c) ? "tem-notas" : ""}">${c}</a>`)
          .join("")}</div>
      </div>`;
  }

  function telaCapitulo(idLivro, cap) {
    const l = porId[idLivro];
    if (!l || !(cap >= 1 && cap <= l.caps)) return telaCapitulos(idLivro);
    const anot = D.notasDoCapitulo(l.id, cap);
    const versos = T.capitulo(l.id, cap);

    const reflCap = D.reflexoesDoCapitulo(l.id, cap);
    const grifos = D.grifosDoCapitulo(l.id, cap);
    if (modoGrifar && (modoGrifar.livro !== l.id || modoGrifar.cap !== cap || !versos)) modoGrifar = null;

    let texto;
    if (versos) {
      texto = `<div class="texto-biblico texto-leitor">${versos
        .map((t, i) => {
          const v = i + 1;
          const n = anot.filter((a) => a.refs.some((r) => R.inclui(r, l.id, cap, v))).length;
          const rf = reflCap.filter((r) => R.inclui(r.ref, l.id, cap, v)).length;
          const lg = D.ligacoesDoVersiculo(l.id, cap, v).length;
          const g = D.grifosDoVersiculo(l.id, cap, v);
          const dica = [
            n && `${n} ${n === 1 ? "nota" : "notas"}`,
            rf && `${rf} ${rf === 1 ? "reflexão" : "reflexões"}`,
            lg && `${lg} ${lg === 1 ? "ligação" : "ligações"}`,
            g.length && `grifado de ${g.map(D.obterCor).map(rotuloCor).join("; ")}`,
          ].filter(Boolean).join(", ");
          const classes = ["versiculo", n || rf || lg ? "tem-notas" : "", g.length ? "grifado" : "", modoGrifar && modoGrifar.sel.has(v) ? "selecionado" : ""].filter(Boolean).join(" ");
          const marcado = modoGrifar ? ` aria-pressed="${modoGrifar.sel.has(v)}"` : "";
          // o grifo fica no texto (não no número): só no trecho grifado, repetindo em cada linha
          return `<span class="${classes}" id="v${v}" data-v="${v}" tabindex="0" role="button"${marcado}><sup>${v}</sup><span class="versiculo__texto">${textoGrifado(t, v, grifos)}</span>${dica ? `<span class="oculto"> (${dica})</span>` : ""}</span> `;
        })
        .join("")}</div>
        ${legendaGrifos(grifos)}
        <p class="dica-leitor">${modoGrifar
          ? "Toque nos versículos para escolher quais grifar. Depois toque numa cor; tocar de novo na mesma cor tira o grifo."
          : "Para grifar só um pedaço, selecione o texto com o dedo ou o mouse (pode começar no meio de um versículo e terminar no meio de outro). Toque num versículo para grifá-lo inteiro ou registrar como ele falou com você hoje."}</p>`;
    } else {
      texto = `<p class="aviso-texto">O texto de ${esc(l.nome)} ${cap} ainda não está no Perot. As suas anotações sobre este capítulo já aparecem abaixo.</p>`;
    }

    const anotacoes = anot.length
      ? `<section class="anotacoes-cap">
           <h2>${anot.length === 1 ? "1 nota cita" : `${anot.length} notas citam`} este capítulo</h2>
           <ul class="notas">${anot.map((a) => linhaNota(a.nota, a.refs)).join("")}</ul>
         </section>`
      : `<section class="anotacoes-cap"><p class="aviso-texto">Nenhuma nota cita ${esc(l.nome)} ${cap} ainda.</p></section>`;

    const reflexoesSecao = reflCap.length
      ? `<section class="anotacoes-cap">
           <h2>${reflCap.length === 1 ? "1 reflexão" : `${reflCap.length} reflexões`} neste capítulo</h2>
           <ul class="notas">${reflCap.map(linhaFruto).join("")}</ul>
         </section>`
      : "";

    // capítulo anterior e seguinte (passando de um livro para o outro)
    const pos = livros.findIndex((x) => x.id === l.id);
    const livroAnt = livros[pos - 1];
    const livroProx = livros[pos + 1];
    const ant = cap > 1 ? { href: `#/biblia/${l.id}/${cap - 1}`, rotulo: `Capítulo ${cap - 1}` }
      : livroAnt ? { href: `#/biblia/${livroAnt.id}/${livroAnt.caps}`, rotulo: `${livroAnt.nome} ${livroAnt.caps}` } : null;
    const prox = cap < l.caps ? { href: `#/biblia/${l.id}/${cap + 1}`, rotulo: `Capítulo ${cap + 1}` }
      : livroProx ? { href: `#/biblia/${livroProx.id}/1`, rotulo: `${livroProx.nome} 1` } : null;

    app.innerHTML = `
      <div class="tela tela--leitor">
        <nav class="migalha"><a href="#/biblia">Bíblia</a> / <a href="#/biblia/${l.id}">${esc(l.nome)}</a><span class="migalha__traducao">${esc(nomeTraducao())}</span></nav>
        <header class="leitor-barra">
          ${ant ? `<a class="seta" href="${ant.href}" data-cap-anterior aria-label="${esc(ant.rotulo)} (anterior)" title="${esc(ant.rotulo)}">‹</a>` : `<span class="seta seta--vazia"></span>`}
          <h1 class="leitor-barra__h1"><button type="button" class="leitor-barra__titulo" id="escolher-cap" aria-label="${esc(l.nome)} ${cap}. Escolher outro capítulo">${esc(l.nome)} ${cap}<span class="leitor-barra__abrir" aria-hidden="true">▾</span></button></h1>
          ${prox ? `<a class="seta" href="${prox.href}" data-cap-proximo aria-label="${esc(prox.rotulo)} (seguinte)" title="${esc(prox.rotulo)}">›</a>` : `<span class="seta seta--vazia"></span>`}
          <span class="leitor-barra__acoes">
            ${versos ? `<button type="button" class="botao botao--leve" id="grifar" aria-pressed="${!!modoGrifar}">Grifar</button>` : ""}
            <button type="button" class="botao botao--leve botao--aa" id="aa" aria-label="Ajustes de leitura" title="Ajustes de leitura">Aa</button>
          </span>
        </header>
        ${texto}
        ${reflexoesSecao}
        ${anotacoes}
        <nav class="navegar-cap" aria-label="Capítulos">
          ${ant ? `<a class="botao" href="${ant.href}">‹ ${esc(ant.rotulo)}</a>` : "<span></span>"}
          ${prox ? `<a class="botao" href="${prox.href}">${esc(prox.rotulo)} ›</a>` : "<span></span>"}
        </nav>
        ${versos ? credito() : ""}
        ${modoGrifar ? barraGrifoHtml() : ""}
      </div>`;

    let ultimoTocado = null;
    app.querySelectorAll(".versiculo[data-v]").forEach((el) => {
      const v = +el.dataset.v;
      const agir = (e) => {
        // terminou de selecionar um pedaço do texto com o mouse: é para grifar, não para abrir o painel
        if (!modoGrifar && e && e.type === "click" && !window.getSelection().isCollapsed) return;
        if (!modoGrifar) return abrirVersiculo(l.id, cap, v);
        // modo grifar: tocar escolhe/desfaz; com Shift, escolhe o trecho todo desde o último
        if (e && e.shiftKey && ultimoTocado) {
          for (let i = Math.min(ultimoTocado, v); i <= Math.max(ultimoTocado, v); i++) modoGrifar.sel.add(i);
        } else if (modoGrifar.sel.has(v)) modoGrifar.sel.delete(v);
        else modoGrifar.sel.add(v);
        ultimoTocado = v;
        desenharRota();
        const de_novo = app.querySelector(`#v${v}`);
        if (de_novo) de_novo.focus({ preventScroll: true });
      };
      el.addEventListener("click", agir);
      el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); agir(e); } });
    });

    app.querySelector("#escolher-cap").addEventListener("click", () => abrirEscolherCapitulo(l.id, cap));
    app.querySelector("#aa").addEventListener("click", abrirLeitura);
    const bGrifar = app.querySelector("#grifar");
    if (bGrifar) bGrifar.addEventListener("click", () => {
      modoGrifar = modoGrifar ? null : { livro: l.id, cap, sel: new Set() };
      trechoAtual = null;
      window.getSelection().removeAllRanges();
      desenharRota();
    });
    // trecho escolhido antes (por seleção): a barra de cores volta, e a seleção também
    if (trechoAtual && !modoGrifar && versos && trechoAtual.livro === l.id && trechoAtual.cap === cap) {
      mostrarBarraTrecho();
      selecionarTrecho(trechoAtual);
    } else trechoAtual = null;
    if (modoGrifar) ligarBarraGrifo(l.id, cap);
    ligarDeslizar(app.querySelector(".tela"));
    G.margens(app.querySelector(".texto-leitor"));

    // "Continuar lendo": guarda onde você está (a rolagem atualiza o versículo)
    const onde = ondeParei();
    if (!onde || onde.livro !== l.id || onde.cap !== cap) guardarOndeParei(l.id, cap, rolarPara || 1);

    // veio de "Registrar reflexão" (numa nota) ou de um fruto: abre direto no versículo
    if (pendente && pendente.livro === l.id && pendente.cap === cap) {
      const { v1, v2 } = pendente;
      pendente = null;
      rolarPara = null;
      const alvo = app.querySelector(`#v${v1}`);
      if (alvo) alvo.scrollIntoView({ block: "center" });
      if (versos) abrirVersiculo(l.id, cap, v1, { ate: v2 });
    } else if (rolarPara) {
      // veio de "Continuar lendo": volta ao versículo onde parou
      const alvo = app.querySelector(`#v${rolarPara}`);
      rolarPara = null;
      if (alvo) alvo.scrollIntoView({ block: "start" });
    }
  }

  // ---------- leitor: grifar vários versículos ----------
  let modoGrifar = null; // { livro, cap, sel: Set de versículos escolhidos }
  let rolarPara = null;  // versículo para onde rolar ao abrir o capítulo

  /** Cores usadas neste capítulo, com o significado de cada uma. */
  function legendaGrifos(grifos) {
    const usadas = new Set(grifos.map((t) => t.cor));
    const cores = D.todasCores().filter((c) => usadas.has(c.id));
    if (!cores.length) return "";
    return `<nav class="legenda-grifos" aria-label="Cores grifadas neste capítulo">${cores.map((c) => `
      <a class="legenda-grifos__item" href="#/grifos/${encodeURIComponent(c.id)}" title="Ver todos os versículos grifados assim">
        ${G.icone(c.cor, c.traco)}${esc(c.significado || c.nome)}</a>`).join("")}</nav>`;
  }

  function barraGrifoHtml() {
    const { livro, cap } = modoGrifar;
    const sel = [...modoGrifar.sel];
    const n = sel.length;
    const temGrifo = sel.some((v) => D.grifosDoVersiculo(livro, cap, v).length);
    return `
      <div class="barra-grifo" role="region" aria-label="Grifar versículos">
        <div class="barra-grifo__topo">
          <p class="barra-grifo__info" aria-live="polite">${n
            ? `${n} ${n === 1 ? "versículo escolhido" : "versículos escolhidos"}`
            : "Toque nos versículos que quer grifar"}</p>
          <button type="button" class="botao botao--principal botao--pequeno" id="g-pronto">Pronto</button>
        </div>
        <div class="paleta paleta--rolar">${D.todasCores()
          .map((c) => amostra(c, D.versosCobertos(livro, cap, sel, c.id), n ? "" : "disabled"))
          .join("")}</div>
        <div class="barra-grifo__acoes">
          <button type="button" class="botao botao--texto" id="g-cores">Cores e significados</button>
          ${n ? `<button type="button" class="botao botao--texto" id="g-nenhum">Desmarcar</button>` : ""}
          ${temGrifo ? `<button type="button" class="botao botao--texto botao--perigo" id="g-limpar">Tirar os grifos</button>` : ""}
        </div>
      </div>`;
  }

  function ligarBarraGrifo(livro, cap) {
    const barraG = app.querySelector(".barra-grifo");
    if (!barraG) return;
    const escolhidos = () => [...modoGrifar.sel].sort((a, b) => a - b);
    barraG.querySelectorAll("[data-cor]").forEach((b) =>
      b.addEventListener("click", () => {
        const feito = D.alternarGrifo(livro, cap, escolhidos(), b.dataset.cor);
        const c = D.obterCor(b.dataset.cor);
        desenharRota();
        if (feito && c) toast(feito === "grifou" ? `Grifado de ${c.significado || c.nome.toLowerCase()}.` : `Tirado o ${c.significado || c.nome.toLowerCase()}.`);
      }));
    barraG.querySelector("#g-pronto").addEventListener("click", () => { modoGrifar = null; desenharRota(); });
    barraG.querySelector("#g-cores").addEventListener("click", () => abrirCores());
    const nenhum = barraG.querySelector("#g-nenhum");
    if (nenhum) nenhum.addEventListener("click", () => { modoGrifar.sel.clear(); desenharRota(); });
    const limpar = barraG.querySelector("#g-limpar");
    if (limpar) limpar.addEventListener("click", () => {
      const antes = D.limparGrifos(livro, cap, escolhidos());
      desenharRota();
      toast("Grifos tirados.", { rotulo: "Desfazer", fazer: () => { D.restaurarGrifos(antes); desenharRota(); } });
    });
  }

  // ---------- leitor: grifar um trecho livre (o texto que você selecionar) ----------
  // Selecione com o dedo ou o mouse: pode começar no meio de um versículo e acabar no meio de outro.
  let trechoAtual = null; // { livro, cap, de: [v, c], ate: [v, c] }
  const cmpPos = (a, b) => a[0] - b[0] || a[1] - b[1];
  const versosNaTela = () => [...app.querySelectorAll(".texto-leitor .versiculo[data-v]")];

  /** O fim de um versículo vira o começo do seguinte (mesma regra de dados.js). */
  function normalizarPos(livro, cap, [v, c]) {
    const t = (T.capitulo(livro, cap) || [])[v - 1];
    return typeof t === "string" && c >= t.length ? [v + 1, 0] : [v, c];
  }

  /** Ponto da página (nó, deslocamento) → [versículo, caractere]. O número do versículo não conta. */
  function posicaoNoTexto(no, desl) {
    const versos = versosNaTela();
    for (const el of versos) {
      const texto = el.querySelector(".versiculo__texto");
      const faixa = document.createRange();
      faixa.selectNodeContents(texto);
      let lado;
      try { lado = faixa.comparePoint(no, desl); } catch (e) { continue; }
      if (lado < 0) return [+el.dataset.v, 0];
      if (lado === 0) {
        const antes = document.createRange();
        antes.setStart(texto, 0);
        antes.setEnd(no, desl);
        return [+el.dataset.v, antes.toString().length];
      }
    }
    return versos.length ? [+versos[versos.length - 1].dataset.v + 1, 0] : null;
  }

  /** [versículo, caractere] → ponto da página. `fim`: o começo de um versículo vira o fim do anterior. */
  function pontoNaPagina([v, c], fim) {
    if (fim && c === 0 && v > 1) {
      const anterior = app.querySelector(`.texto-leitor .versiculo[data-v="${v - 1}"] .versiculo__texto`);
      if (anterior) return { no: anterior, desl: anterior.childNodes.length };
    }
    const texto = app.querySelector(`.texto-leitor .versiculo[data-v="${v}"] .versiculo__texto`);
    if (!texto) return null;
    const andar = document.createTreeWalker(texto, NodeFilter.SHOW_TEXT);
    let resto = c;
    let no;
    while ((no = andar.nextNode())) {
      if (resto <= no.length) return { no, desl: resto };
      resto -= no.length;
    }
    return { no: texto, desl: texto.childNodes.length };
  }

  function selecionarTrecho({ de, ate }) {
    const a = pontoNaPagina(de, false);
    const b = pontoNaPagina(ate, true);
    if (!a || !b) return;
    const faixa = document.createRange();
    faixa.setStart(a.no, a.desl);
    faixa.setEnd(b.no, b.desl);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(faixa);
  }

  function rotuloTrecho({ livro, cap, de, ate }) {
    const v2 = ate[1] === 0 ? ate[0] - 1 : ate[0];
    return R.rotulo({ livro, cap, v1: de[0], cap2: cap, v2: Math.max(de[0], v2) });
  }

  /** O texto do trecho, com "…" onde ele começa ou acaba no meio de um versículo. */
  function textoDoTrecho({ livro, cap, de, ate }) {
    const versos = T.capitulo(livro, cap) || [];
    const partes = [];
    for (let v = de[0]; v < ate[0] || (v === ate[0] && ate[1] > 0); v++) {
      const t = versos[v - 1];
      if (typeof t !== "string") break;
      const a = v === de[0] ? de[1] : 0;
      const b = v === ate[0] ? ate[1] : t.length;
      partes.push(t.slice(a, b).trim());
    }
    const comeco = de[1] > 0 ? "…" : "";
    const fim = ate[1] > 0 ? "…" : "";
    return comeco + partes.filter(Boolean).join(" ") + fim;
  }

  let timerSelecao;
  document.addEventListener("selectionchange", () => {
    clearTimeout(timerSelecao);
    timerSelecao = setTimeout(lerSelecao, 250);
  });

  function lerSelecao() {
    if (modoGrifar || document.querySelector(".painel-fundo")) return;
    const m = location.hash.match(/^#\/biblia\/([^/]+)\/(\d+)$/);
    const leitor = app.querySelector(".texto-leitor");
    const sel = window.getSelection();
    if (!m || !leitor || !sel || !sel.rangeCount || sel.isCollapsed) return;
    const faixa = sel.getRangeAt(0);
    if (!faixa.intersectsNode(leitor)) return;
    const livro = m[1];
    const cap = +m[2];
    const inicio = posicaoNoTexto(faixa.startContainer, faixa.startOffset);
    const final = posicaoNoTexto(faixa.endContainer, faixa.endOffset);
    if (!inicio || !final) return;
    const de = normalizarPos(livro, cap, inicio);
    const ate = normalizarPos(livro, cap, final);
    if (cmpPos(de, ate) >= 0) return; // só pegou números ou espaços
    if (trechoAtual && trechoAtual.livro === livro && trechoAtual.cap === cap &&
      !cmpPos(trechoAtual.de, de) && !cmpPos(trechoAtual.ate, ate)) return;
    trechoAtual = { livro, cap, de, ate };
    mostrarBarraTrecho();
  }

  function mostrarBarraTrecho() {
    app.querySelectorAll(".barra-trecho").forEach((b) => b.remove());
    const tela = app.querySelector(".tela--leitor");
    if (!trechoAtual || !tela) return;
    const { livro, cap, de, ate } = trechoAtual;
    const temGrifo = D.grifosDoCapitulo(livro, cap).some((t) => cmpPos(t.de, ate) < 0 && cmpPos(t.ate, de) > 0);
    const barraT = document.createElement("div");
    barraT.className = "barra-grifo barra-trecho";
    barraT.setAttribute("role", "region");
    barraT.setAttribute("aria-label", "Grifar o trecho selecionado");
    barraT.innerHTML = `
      <div class="barra-grifo__topo">
        <p class="barra-grifo__info" aria-live="polite">Grifar ${esc(rotuloTrecho(trechoAtual))}</p>
        <button type="button" class="botao botao--principal botao--pequeno" id="t-pronto">Pronto</button>
      </div>
      <p class="barra-trecho__previa">${esc(resumir(textoDoTrecho(trechoAtual), 160))}</p>
      <div class="paleta paleta--rolar">${D.todasCores().map((c) => amostra(c, D.trechoCoberto(livro, cap, de, ate, c.id))).join("")}</div>
      <div class="barra-grifo__acoes">
        <button type="button" class="botao botao--texto" id="t-cores">Cores e significados</button>
        ${temGrifo ? `<button type="button" class="botao botao--texto botao--perigo" id="t-limpar">Tirar os grifos do trecho</button>` : ""}
      </div>`;
    // tocar na barra não pode desfazer a seleção do texto
    barraT.addEventListener("mousedown", (e) => e.preventDefault());
    tela.appendChild(barraT);

    barraT.querySelectorAll("[data-cor]").forEach((b) =>
      b.addEventListener("click", () => {
        const feito = D.alternarTrecho(livro, cap, de, ate, b.dataset.cor);
        const c = D.obterCor(b.dataset.cor);
        desenharRota();
        if (feito && c) toast(feito === "grifou" ? `Grifado de ${c.significado || c.nome.toLowerCase()}.` : `Tirado o ${c.significado || c.nome.toLowerCase()}.`);
      }));
    barraT.querySelector("#t-pronto").addEventListener("click", () => {
      trechoAtual = null;
      window.getSelection().removeAllRanges();
      mostrarBarraTrecho();
    });
    barraT.querySelector("#t-cores").addEventListener("click", () => abrirCores());
    const limpar = barraT.querySelector("#t-limpar");
    if (limpar) limpar.addEventListener("click", () => {
      const antes = D.limparTrecho(livro, cap, de, ate);
      desenharRota();
      toast("Grifos tirados do trecho.", { rotulo: "Desfazer", fazer: () => { D.restaurarGrifos(antes); desenharRota(); } });
    });
  }

  // ---------- leitor: trocar de capítulo deslizando o dedo ou com as setas do teclado ----------
  function ligarDeslizar(tela) {
    let toque = null;
    tela.addEventListener("touchstart", (e) => {
      toque = e.touches.length === 1 && !e.target.closest(".barra-grifo, .legenda-grifos")
        ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() } : null;
    }, { passive: true });
    tela.addEventListener("touchend", (e) => {
      if (!toque) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - toque.x;
      const dy = t.clientY - toque.y;
      const rapido = Date.now() - toque.t < 700;
      toque = null;
      if (!rapido || Math.abs(dx) < 80 || Math.abs(dy) > Math.abs(dx) * 0.5) return;
      if (String(window.getSelection ? window.getSelection() : "")) return; // estava selecionando texto
      const destino = app.querySelector(dx < 0 ? "[data-cap-proximo]" : "[data-cap-anterior]");
      if (destino) location.hash = destino.getAttribute("href");
    }, { passive: true });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (document.querySelector(".painel-fundo")) return;
    if (e.target.closest && e.target.closest("input, textarea, select, [contenteditable]")) return;
    const destino = app.querySelector(e.key === "ArrowLeft" ? "[data-cap-anterior]" : "[data-cap-proximo]");
    if (destino) { e.preventDefault(); location.hash = destino.getAttribute("href"); }
  });

  // ---------- leitor: continuar lendo de onde parou ----------
  const CHAVE_ONDE = "perot.ondeParei";

  function ondeParei() {
    try {
      const o = JSON.parse(localStorage.getItem(CHAVE_ONDE) || "null");
      return o && porId[o.livro] && o.cap >= 1 && o.cap <= porId[o.livro].caps ? o : null;
    } catch (e) {
      return null;
    }
  }

  function guardarOndeParei(livro, cap, v) {
    try { localStorage.setItem(CHAVE_ONDE, JSON.stringify({ livro, cap, v: v || 1, em: new Date().toISOString() })); } catch (e) { /* ignora */ }
  }

  // ao rolar o capítulo, anota o primeiro versículo visível (logo abaixo da barra do topo)
  let rolagemAgendada = false;
  window.addEventListener("scroll", () => {
    if (rolagemAgendada) return;
    rolagemAgendada = true;
    setTimeout(() => {
      rolagemAgendada = false;
      const m = location.hash.match(/^#\/biblia\/([^/]+)\/(\d+)$/);
      if (!m) return;
      const barraTopo = app.querySelector(".leitor-barra");
      const limite = barraTopo ? barraTopo.getBoundingClientRect().bottom + 4 : 0;
      for (const el of app.querySelectorAll(".versiculo[data-v]")) {
        if (el.getBoundingClientRect().bottom > limite) { guardarOndeParei(m[1], +m[2], +el.dataset.v); return; }
      }
    }, 400);
  }, { passive: true });

  function cartaoContinuar() {
    const o = ondeParei();
    if (!o) return "";
    const l = porId[o.livro];
    const texto = (T.capitulo(o.livro, o.cap) || [])[(o.v || 1) - 1];
    return `
      <a class="continuar" href="#/biblia/${o.livro}/${o.cap}" data-continuar="${o.v || 1}">
        <span class="continuar__rotulo">Continuar lendo</span>
        <span class="continuar__ref">${esc(l.nome)} ${o.cap}${o.v > 1 ? `:${o.v}` : ""}</span>
        ${texto ? `<span class="continuar__texto">${esc(resumir(texto, 120))}</span>` : ""}
      </a>`;
  }

  function ligarContinuar() {
    app.querySelectorAll("[data-continuar]").forEach((a) =>
      a.addEventListener("click", () => { rolarPara = +a.dataset.continuar; }));
  }

  // ---------- painel: ir para outro capítulo ----------
  function abrirEscolherCapitulo(idLivro, capAtual) {
    const grade = (id) => {
      const l = porId[id];
      const marcados = D.capitulosMarcados(id);
      return `<div class="grade grade--capitulos">${Array.from({ length: l.caps }, (_, i) => i + 1)
        .map((c) => `<a href="#/biblia/${id}/${c}" data-fechar class="${marcados.has(c) ? "tem-notas" : ""} ${id === idLivro && c === capAtual ? "atual" : ""}"
          ${id === idLivro && c === capAtual ? 'aria-current="page"' : ""}>${c}</a>`)
        .join("")}</div>`;
    };
    const opcoes = (test) => livros.filter((l) => l.testamento === test)
      .map((l) => `<option value="${l.id}" ${l.id === idLivro ? "selected" : ""}>${esc(l.nome)}</option>`).join("");
    abrirPainel(`
      <h2 class="painel__titulo">Ir para</h2>
      <label class="ajuste__rotulo" for="ec-livro">Livro</label>
      <select id="ec-livro" class="seletor seletor--largo">
        <optgroup label="Antigo Testamento">${opcoes("AT")}</optgroup>
        <optgroup label="Novo Testamento">${opcoes("NT")}</optgroup>
      </select>
      <p class="ajuste__rotulo">Capítulo</p>
      <div id="ec-caps">${grade(idLivro)}</div>
      <div class="painel__acoes">
        <a class="botao botao--texto" href="#/biblia" data-fechar>Ver todos os livros</a>
        <button class="botao botao--texto" data-fechar>Fechar</button>
      </div>`,
      (painel) => {
        const sel = painel.querySelector("#ec-livro");
        sel.addEventListener("change", () => { painel.querySelector("#ec-caps").innerHTML = grade(sel.value); });
        const atual = painel.querySelector(".grade a.atual");
        if (atual) atual.scrollIntoView({ block: "nearest" });
      });
  }

  // ---------- painel: ajustes de leitura ("Aa") ----------
  function abrirLeitura() {
    const P = window.PerotPrefs;
    const p = P.obter();
    const grupo = (campo, titulo, opcoes) => `
      <fieldset class="ajuste">
        <legend class="ajuste__rotulo">${titulo}</legend>
        <div class="segmentos">${opcoes.map(([valor, rotulo]) => `
          <label class="segmento"><input type="radio" name="${campo}" value="${valor}" ${p[campo] === valor ? "checked" : ""}><span>${rotulo}</span></label>`).join("")}
        </div>
      </fieldset>`;
    const exemplo = (T.capitulo("sl", 1) || []).slice(0, 2);
    abrirPainel(`
      <h2 class="painel__titulo">Leitura</h2>
      <div class="ajuste">
        <span class="ajuste__rotulo" id="rot-tam">Tamanho da letra</span>
        <div class="tamanho" role="group" aria-labelledby="rot-tam">
          <button type="button" class="botao botao--redondo" id="menor" aria-label="Diminuir a letra">A−</button>
          <output id="tam-valor" aria-live="polite">${p.tamanho}</output>
          <button type="button" class="botao botao--redondo botao--maior" id="maior" aria-label="Aumentar a letra">A+</button>
        </div>
      </div>
      ${exemplo.length ? `<div class="previa-leitura texto-biblico texto-leitor" aria-hidden="true">${exemplo
        .map((t, i) => `<span class="versiculo"><sup>${i + 1}</sup>${esc(t)}</span> `).join("")}</div>` : ""}
      ${grupo("layout", "Versículos", [["paragrafo", "Em parágrafo"], ["linhas", "Um por linha"]])}
      ${grupo("numeros", "Números dos versículos", [["grandes", "Grandes"], ["pequenos", "Pequenos"], ["ocultos", "Escondidos"]])}
      ${grupo("espaco", "Espaço entre as linhas", [["compacto", "Justo"], ["normal", "Normal"], ["amplo", "Amplo"]])}
      ${grupo("letra", "Tipo de letra", [["serifa", "Com serifa"], ["sem", "Sem serifa"]])}
      ${grupo("tema", "Tema", [["auto", "Do aparelho"], ["claro", "Claro"], ["escuro", "Escuro"]])}
      <div class="painel__acoes">
        <button class="botao botao--texto" id="padrao">Voltar ao padrão</button>
        <button class="botao" data-fechar>Pronto</button>
      </div>`,
      (painel) => {
        painel.parentElement.classList.add("painel-fundo--leve");
        const valor = painel.querySelector("#tam-valor");
        const passo = (d) => {
          P.mudar("tamanho", P.obter().tamanho + d);
          const t = P.obter().tamanho;
          valor.textContent = t;
          painel.querySelector("#menor").disabled = t <= P.TAM_MIN;
          painel.querySelector("#maior").disabled = t >= P.TAM_MAX;
        };
        painel.querySelector("#menor").addEventListener("click", () => passo(-1));
        painel.querySelector("#maior").addEventListener("click", () => passo(1));
        painel.querySelectorAll('input[type="radio"]').forEach((r) =>
          r.addEventListener("change", () => P.mudar(r.name, r.value)));
        painel.querySelector("#padrao").addEventListener("click", () => { P.restaurarPadrao(); abrirLeitura(); });
      });
  }

  // ---------- painel: cores e significados ----------
  function abrirCores(aoVoltar) {
    const cont = D.contagemPorCor();
    abrirPainel(`
      <h2 class="painel__titulo">Cores e significados</h2>
      <p class="painel__aviso">Dê a cada cor um sentido e um jeito de marcar. Quando dois grifos caem no mesmo trecho, cada um aparece do seu jeito.</p>
      <ul class="cores-lista">${D.todasCores().map((c) => `
        <li class="cor-linha" style="--c:${corValida(c.cor)}">
          <span class="amostra amostra--fixa" data-previa="${esc(c.id)}">${G.previa(c.cor, c.traco)}</span>
          <span class="cor-linha__campos">
            <label class="cor-linha__nome" for="sig-${esc(c.id)}">${esc(c.nome)}</label>
            <input id="sig-${esc(c.id)}" class="campo-ref campo-sig" data-sig="${esc(c.id)}" value="${esc(c.significado)}" placeholder="O que esta cor quer dizer?" maxlength="120" autocomplete="off">
            <span class="tracos" role="radiogroup" aria-label="Como ${esc(c.nome)} marca o texto">${G.TRACOS.map((t) => `
              <button type="button" class="traco-opcao" role="radio" aria-checked="${G.traco(c.traco) === t.id}" data-traco="${t.id}" data-da-cor="${esc(c.id)}" title="${esc(t.dica)}">
                ${G.icone(c.cor, t.id)}<span>${esc(t.curto)}</span></button>`).join("")}
            </span>
          </span>
          ${cont[c.id]
            ? `<a class="cor-linha__conta" href="#/grifos/${encodeURIComponent(c.id)}" data-fechar>${cont[c.id]} ${cont[c.id] === 1 ? "trecho" : "trechos"}</a>`
            : `<button class="botao botao--texto botao--perigo cor-linha__apagar" data-apagar-cor="${esc(c.id)}" aria-label="Apagar a cor ${esc(c.nome)}">Apagar</button>`}
        </li>`).join("")}</ul>
      <form class="nova-cor" id="nova-cor">
        <label class="ajuste__rotulo" for="nc-sig">Criar outra cor</label>
        <span class="nova-cor__linha">
          <input type="color" id="nc-cor" value="#ff7f50" aria-label="Escolher a cor">
          <input id="nc-sig" class="campo-ref" placeholder="Significado, ex.: aparições de Jesus" maxlength="120" autocomplete="off">
          <button class="botao" type="submit">Criar</button>
        </span>
      </form>
      <div class="painel__acoes">
        ${aoVoltar ? `<button class="botao botao--texto" id="cores-voltar">Voltar</button>` : ""}
        <a class="botao botao--texto" href="#/grifos" data-fechar>Ver todos os grifos</a>
        <button class="botao" data-fechar>Pronto</button>
      </div>`,
      (painel) => {
        painel.querySelectorAll("[data-sig]").forEach((campo) =>
          campo.addEventListener("input", () => D.atualizarCor(campo.dataset.sig, { significado: campo.value })));
        // o jeito de marcar de cada cor: muda na hora a amostra; o texto muda ao fechar o painel
        painel.querySelectorAll("[data-traco]").forEach((b) =>
          b.addEventListener("click", () => {
            const c = D.atualizarCor(b.dataset.daCor, { traco: b.dataset.traco });
            if (!c) return;
            b.parentElement.querySelectorAll("[data-traco]").forEach((x) => x.setAttribute("aria-checked", x === b ? "true" : "false"));
            const previa = painel.querySelector(`[data-previa="${CSS.escape(c.id)}"]`);
            if (previa) previa.innerHTML = G.previa(c.cor, c.traco);
          }));
        painel.querySelectorAll("[data-apagar-cor]").forEach((b) =>
          b.addEventListener("click", () => { D.apagarCor(b.dataset.apagarCor); abrirCores(aoVoltar); }));
        painel.querySelector("#nova-cor").addEventListener("submit", (e) => {
          e.preventDefault();
          const c = D.criarCor(painel.querySelector("#nc-cor").value, painel.querySelector("#nc-sig").value);
          abrirCores(aoVoltar);
          const novo = document.querySelector(`#sig-${CSS.escape(c.id)}`);
          if (novo) novo.scrollIntoView({ block: "center" });
          toast("Cor criada.");
        });
        const voltar = painel.querySelector("#cores-voltar");
        if (voltar) voltar.addEventListener("click", aoVoltar);
      },
      () => desenharRota());
  }

  // =====================================================================
  // Tela: grifos (todos os versículos grifados, por cor)
  // =====================================================================
  function telaGrifos(filtro) {
    const todos = D.todosGrifos();
    const cont = D.contagemPorCor();
    const usadas = D.todasCores().filter((c) => cont[c.id]);
    const corF = filtro ? D.obterCor(filtro) : null;
    const lista = corF ? todos.filter((t) => t.cor === corF.id) : todos;
    app.innerHTML = `
      <div class="tela">
        <nav class="migalha"><a href="#/biblia">Bíblia</a></nav>
        <header class="leitor-topo"><h1>Grifos</h1><span class="traducao">${todos.length} ${todos.length === 1 ? "trecho" : "trechos"}</span>
          <button class="botao botao--buscar" id="cores">Cores</button></header>
        ${usadas.length ? `<nav class="filtro-cores" aria-label="Filtrar por cor">
          <a href="#/grifos" class="chip-cor" ${!corF ? 'aria-current="page"' : ""}>Todas</a>
          ${usadas.map((c) => `<a href="#/grifos/${encodeURIComponent(c.id)}" class="chip-cor" ${corF && corF.id === c.id ? 'aria-current="page"' : ""}>
            ${G.icone(c.cor, c.traco)}${esc(c.significado || c.nome)}<span class="chip-cor__conta">${cont[c.id]}</span></a>`).join("")}
        </nav>` : ""}
        ${lista.length ? `<ul class="lista-grifos">${lista.map((t) => {
          const c = D.obterCor(t.cor);
          const v2 = t.ate[1] === 0 ? t.ate[0] - 1 : t.ate[0];
          const ref = { livro: t.livro, cap: t.cap, v1: t.de[0], cap2: t.cap, v2: Math.max(t.de[0], v2) };
          return `<li><button class="grifo-item" data-ir="${esc(JSON.stringify(ref))}">
            <span class="grifo-item__topo"><span class="grifo-item__ref">${esc(R.rotulo(ref))}</span>
              <span class="grifo-item__cores">${G.icone(c.cor, c.traco)}${esc(c.significado || c.nome)}</span></span>
            <span class="grifo-item__texto">${grifoSimples(c, resumir(textoDoTrecho(t), 260), t.id)}</span>
          </button></li>`;
        }).join("")}</ul>`
        : `<section class="vazio">
            <h2 class="vazio__titulo">${corF ? "Nenhum trecho com esta cor" : "Nada grifado ainda"}</h2>
            <p>No leitor, selecione qualquer pedaço do texto com o dedo ou o mouse e escolha a cor. Para versículos inteiros, toque em <strong>Grifar</strong> ou num versículo. O texto pode ter várias cores, e cada cor pode ter um significado seu.</p>
            <a class="botao" href="#/biblia">Abrir a Bíblia</a>
          </section>`}
      </div>`;
    app.querySelector("#cores").addEventListener("click", () => abrirCores());
    app.querySelectorAll("[data-ir]").forEach((b) => b.addEventListener("click", () => abrirRef(JSON.parse(b.dataset.ir))));
    app.querySelectorAll(".grifo-item__texto").forEach((el) => G.margens(el));
  }

  // ---------- painel de um versículo: reflexão + linha do tempo + notas ----------
  let pendente = null; // { livro, cap, v1, v2 } para abrir ao chegar no capítulo

  function irParaVersiculo(livro, cap, v1, v2) {
    pendente = { livro, cap, v1, v2: v2 || v1 };
    const destino = `#/biblia/${livro}/${cap}`;
    if (location.hash === destino) render();
    else location.hash = destino;
  }

  function dataLonga(iso) {
    const [a, m, d] = iso.split("-").map(Number);
    return new Date(a, m - 1, d).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  }

  function itemLinhaTempo(r, versoAtual) {
    const trecho = r.ref.v1 !== r.ref.v2 || r.ref.v1 !== versoAtual;
    return `
      <li class="reflexao">
        <p class="reflexao__data">${esc(dataLonga(r.data))}${trecho ? ` <span class="semente semente--pequena">${esc(R.rotuloCurto(r.ref))}</span>` : ""}</p>
        <p class="reflexao__texto">${esc(r.texto)}</p>
        ${r.fruto ? `<p class="reflexao__fruto"><span>Fruto</span> ${esc(r.fruto)}</p>` : ""}
        ${marcasFruto(r)}
        <div class="reflexao__acoes">
          <button class="botao botao--texto" data-editar="${r.id}">Editar</button>
          <button class="botao botao--texto" data-colher="${r.id}">Adicionar a uma colheita</button>
          <button class="botao botao--texto botao--perigo" data-apagar="${r.id}">Apagar</button>
        </div>
      </li>`;
  }

  function itemLigacao({ ligacao, outro }) {
    const versos = T.trecho(outro);
    const texto = versos ? resumir(versos.map((x) => x.texto).join(" "), 140) : "";
    return `
      <li class="ligacao">
        <button class="semente" data-ir="${esc(JSON.stringify(outro))}">${esc(R.rotuloCurto(outro))}</button>
        ${ligacao.comentario ? `<p class="ligacao__comentario">${esc(ligacao.comentario)}</p>` : ""}
        ${texto ? `<p class="ligacao__texto">${esc(texto)}</p>` : ""}
        <button class="botao botao--texto botao--perigo ligacao__apagar" data-desligar="${ligacao.id}">Desfazer ligação</button>
      </li>`;
  }

  /** Painel: ligar este versículo a outro. */
  function abrirLigar(livro, cap, v, sugestao) {
    const origem = { livro, cap, v1: v, cap2: cap, v2: v };
    abrirPainel(`
      <h2 class="painel__titulo">Ligar ${esc(R.rotulo(origem))} a…</h2>
      <form class="form-reflexao" id="form-ligar">
        <label for="l-ref">Outro versículo ou trecho</label>
        <input id="l-ref" class="campo-ref" autocomplete="off" placeholder="Ex.: Gl 5.22 ou Sl 1.1-3" required>
        <p class="previa-ref" id="l-previa" aria-live="polite"></p>
        <label for="l-comentario">Por que estes textos se ligam?</label>
        <textarea id="l-comentario" rows="3" placeholder="Opcional"></textarea>
        <div class="form-reflexao__rodape">
          <button type="button" class="botao botao--texto" id="l-voltar">Voltar</button>
          <button type="submit" class="botao botao--principal">Ligar versículos</button>
        </div>
      </form>`,
      (painel) => {
        const campo = painel.querySelector("#l-ref");
        const previa = painel.querySelector("#l-previa");
        let alvo = null;
        campo.focus();
        campo.addEventListener("input", () => {
          const achado = R.encontrar(campo.value)[0];
          alvo = achado && achado.valido ? achado.refs[0] : null;
          if (!campo.value.trim()) previa.innerHTML = "";
          else if (achado && !achado.valido) previa.innerHTML = `<span class="previa-ref__erro">${esc(achado.erro)}</span>`;
          else if (!alvo) previa.innerHTML = `<span class="previa-ref__erro">Escreva uma referência, como Jo 15.5.</span>`;
          else {
            const versos = T.trecho(alvo);
            previa.innerHTML = `<strong>${esc(R.rotulo(alvo))}</strong> ${versos ? esc(resumir(versos.map((x) => x.texto).join(" "), 180)) : ""}`;
          }
        });
        if (sugestao) {
          campo.value = R.rotuloCurto(sugestao);
          campo.dispatchEvent(new Event("input"));
          painel.querySelector("#l-comentario").focus();
        }
        painel.querySelector("#l-voltar").addEventListener("click", () => abrirVersiculo(livro, cap, v));
        painel.querySelector("#form-ligar").addEventListener("submit", (e) => {
          e.preventDefault();
          if (!alvo) { campo.focus(); return; }
          if (R.sobrepoe(alvo, origem)) { previa.innerHTML = `<span class="previa-ref__erro">Escolha um versículo diferente deste.</span>`; return; }
          D.criarLigacao({ de: origem, para: alvo, comentario: painel.querySelector("#l-comentario").value });
          desenharRota();
          abrirVersiculo(livro, cap, v);
          toast(`Ligado a ${R.rotuloCurto(alvo)}.`);
        });
      });
  }

  /**
   * Painel: escolher (ou criar) a colheita onde guardar um item.
   * item: { tipo: "nota" | "reflexao", id } ou { tipo: "versiculo", ref }
   */
  function escolherColheita(item, nomeItem, aoVoltar) {
    const lista = D.todasColheitas();
    const contem = new Set(D.colheitasCom(item).map((c) => c.id));
    abrirPainel(`
      <h2 class="painel__titulo">Adicionar ${esc(nomeItem)} a uma colheita</h2>
      ${lista.length ? `<ul class="escolha-colheita">${lista.map((c) => `
        <li><button class="escolha" data-colheita="${c.id}" ${contem.has(c.id) ? "disabled" : ""}>
          <span class="escolha__titulo">${esc(c.titulo || "Colheita sem título")}</span>
          <span class="escolha__info">${contem.has(c.id) ? "Já está aqui" : `${c.itens.length} ${c.itens.length === 1 ? "item" : "itens"}`}</span>
        </button></li>`).join("")}</ul>` : `<p class="painel__aviso">Você ainda não tem colheitas. Crie a primeira:</p>`}
      <form class="nova-colheita" id="nova-colheita">
        <label class="oculto" for="nc-titulo">Título da nova colheita</label>
        <input id="nc-titulo" class="campo-ref" placeholder="Nova colheita, ex.: O fruto do Espírito" autocomplete="off">
        <button class="botao" type="submit">Criar e adicionar</button>
      </form>
      <div class="painel__acoes">
        ${aoVoltar ? `<button class="botao botao--texto" id="ec-voltar">Voltar</button>` : ""}
        <button class="botao botao--texto" data-fechar>Fechar</button>
      </div>`,
      (painel) => {
        const concluir = (c) => {
          D.adicionarItem(c.id, item);
          if (aoVoltar) aoVoltar(); else fecharPainel();
          toast(`Adicionado a ${c.titulo || "Colheita sem título"}.`, { rotulo: "Abrir", fazer: () => (location.hash = `#/colheita/${c.id}`) });
        };
        painel.querySelectorAll("[data-colheita]").forEach((b) =>
          b.addEventListener("click", () => concluir(D.obterColheita(b.dataset.colheita))));
        painel.querySelector("#nova-colheita").addEventListener("submit", (e) => {
          e.preventDefault();
          const campo = painel.querySelector("#nc-titulo");
          if (!campo.value.trim()) { campo.focus(); return; }
          concluir(D.criarColheita(campo.value));
        });
        const voltar = painel.querySelector("#ec-voltar");
        if (voltar) voltar.addEventListener("click", aoVoltar);
      });
  }

  function abrirVersiculo(livro, cap, v, opcoes = {}) {
    const l = porId[livro];
    const versos = T.capitulo(livro, cap) || [];
    const editando = opcoes.editarId ? D.obterReflexao(opcoes.editarId) : null;
    const inicio = editando ? editando.ref.v1 : v;
    const ate = Math.max(inicio, editando ? editando.ref.v2 : opcoes.ate || v);

    const reflexoes = D.reflexoesDoCapitulo(livro, cap).filter((r) => R.inclui(r.ref, livro, cap, v));
    const notas = D.notasDoCapitulo(livro, cap).filter((a) => a.refs.some((r) => R.inclui(r, livro, cap, v)));
    const ligacoes = D.ligacoesDoVersiculo(livro, cap, v);
    const oracoes = D.oracoesDoVersiculo(livro, cap, v);
    const esteVersiculo = { livro, cap, v1: v, cap2: cap, v2: v };
    const hebraico = l.testamento === "AT";

    const opcoesAte = [];
    for (let i = inicio; i <= versos.length; i++)
      opcoesAte.push(`<option value="${i}" ${i === ate ? "selected" : ""}>${i}</option>`);

    const grifosV = D.grifosDoVersiculo(livro, cap, v);
    let mudouGrifo = false;
    // cor no versículo inteiro = marcada; só num pedaço dele = meio marcada
    const estadoCor = (id, cores) => (D.versosCobertos(livro, cap, [v], id) ? true : cores.includes(id) ? "mixed" : false);

    abrirPainel(`
      <h2 class="painel__titulo">${esc(l.nome)} ${cap}:${v}</h2>
      ${versos[v - 1] ? `<p class="texto-biblico texto-painel"><sup>${v}</sup><span class="grifavel">${textoGrifado(versos[v - 1], v, D.grifosDoCapitulo(livro, cap))}</span></p>

      <section class="grifos-versiculo" aria-labelledby="titulo-grifar">
        <div class="grifos-versiculo__topo">
          <h3 id="titulo-grifar">Grifar</h3>
          <button type="button" class="botao botao--texto" id="a-cores">Cores e significados</button>
        </div>
        <div class="paleta">${D.todasCores().map((c) => amostra(c, estadoCor(c.id, grifosV))).join("")}</div>
        <p class="grifos-versiculo__dica">A cor vale para o versículo inteiro. Para grifar só um pedaço, feche e selecione o texto.</p>
        <div class="grifos-versiculo__sig">${significadosHtml(grifosV)}</div>
      </section>` : ""}

      <div class="acoes-versiculo">
        <button class="botao" id="a-ligar">Ligar a outro versículo</button>
        <button class="botao" id="a-colher">Adicionar a uma colheita</button>
        <button class="botao" id="a-orar">Orar por isto</button>
        <button class="botao" id="a-mapa">Ver no mapa</button>
      </div>

      <details class="original" id="original" ${localStorage.getItem("perot.originalAberto") === "1" ? "open" : ""}>
        <summary>${hebraico ? "Hebraico" : "Grego"} palavra por palavra</summary>
        <div class="original__corpo"></div>
      </details>

      <form class="form-reflexao" id="form-reflexao">
        <label for="r-texto">${editando ? "Editando a reflexão de " + esc(dataLonga(editando.data)) : "Como isso falou comigo hoje?"}</label>
        <textarea id="r-texto" rows="4" required placeholder="O que Deus mostrou neste texto, hoje, na sua vida">${editando ? esc(editando.texto) : ""}</textarea>
        <label for="r-fruto">Que fruto isto deve produzir em mim?</label>
        <textarea id="r-fruto" rows="2" placeholder="Opcional">${editando ? esc(editando.fruto) : ""}</textarea>
        <fieldset class="frutos-escolha">
          <legend>Fruto do Espírito que isto toca <span>(Gl 5.22-23, opcional)</span></legend>
          ${D.FRUTOS.map(([id, nome]) => `
            <label class="chip-fruto"><input type="checkbox" name="r-frutos" value="${id}" ${editando && editando.frutos.includes(id) ? "checked" : ""}><span>${esc(nome)}</span></label>`).join("")}
        </fieldset>
        <div class="form-reflexao__rodape">
          <label class="form-reflexao__ate">Do versículo ${inicio} até o
            <select id="r-ate" class="seletor">${opcoesAte.join("")}</select>
          </label>
          <span class="form-reflexao__botoes">
            ${editando ? `<button type="button" class="botao botao--texto" id="r-cancelar">Cancelar</button>` : ""}
            <button type="submit" class="botao botao--principal">${editando ? "Salvar alterações" : "Guardar reflexão"}</button>
          </span>
        </div>
      </form>

      ${ligacoes.length ? `
        <section class="painel__secao">
          <h3>Ligado a</h3>
          <ul class="ligacoes">${ligacoes.map(itemLigacao).join("")}</ul>
        </section>` : ""}

      ${reflexoes.length ? `
        <section class="painel__secao">
          <h3>Linha do tempo deste versículo</h3>
          <ol class="linha-tempo">${reflexoes.map((r) => itemLinhaTempo(r, v)).join("")}</ol>
        </section>` : ""}

      ${notas.length ? `
        <section class="painel__secao">
          <h3>${notas.length === 1 ? "Nota que cita" : "Notas que citam"} este versículo</h3>
          <ul class="notas">${notas.map((a) => linhaNota(a.nota, a.refs)).join("")}</ul>
        </section>` : ""}

      ${oracoes.length ? `
        <section class="painel__secao">
          <h3>${oracoes.length === 1 ? "Oração" : "Orações"} com este versículo</h3>
          <ul class="oracoes">${oracoes.map(itemOracao).join("")}</ul>
        </section>` : ""}

      <section class="painel__secao" id="relacionados" hidden>
        <h3>Versículos relacionados</h3>
        <ul class="relacionados"></ul>
        <p class="credito">Referências cruzadas do OpenBible.info</p>
      </section>

      <div class="painel__acoes"><button class="botao botao--texto" data-fechar>Fechar</button></div>`,
      (painel) => {
        const reabrir = (extra) => { desenharRota(); abrirVersiculo(livro, cap, v, extra); };

        // grifar: cada toque numa cor põe ou tira aquela cor; várias cores convivem, cada uma com o seu traço
        painel.querySelectorAll(".grifos-versiculo [data-cor]").forEach((b) =>
          b.addEventListener("click", () => {
            D.alternarGrifo(livro, cap, [v], b.dataset.cor);
            mudouGrifo = true;
            const g = D.grifosDoVersiculo(livro, cap, v);
            const trechos = D.grifosDoCapitulo(livro, cap);
            painel.querySelectorAll(".grifos-versiculo [data-cor]").forEach((x) => {
              const e = estadoCor(x.dataset.cor, g);
              x.setAttribute("aria-pressed", e === "mixed" ? "mixed" : e ? "true" : "false");
            });
            painel.querySelector(".grifos-versiculo__sig").innerHTML = significadosHtml(g);
            painel.querySelector(".grifavel").innerHTML = textoGrifado(versos[v - 1], v, trechos);
            // o grifo pode ter se juntado com o do versículo vizinho: redesenha os três
            for (const w of [v - 1, v, v + 1]) {
              const el = app.querySelector(`.versiculo[data-v="${w}"]`);
              if (!el || typeof versos[w - 1] !== "string") continue;
              el.querySelector(".versiculo__texto").innerHTML = textoGrifado(versos[w - 1], w, trechos);
              el.classList.toggle("grifado", D.grifosDoVersiculo(livro, cap, w).length > 0);
            }
            G.margens(painel.querySelector(".texto-painel"));
            G.margens(app.querySelector(".texto-leitor"));
          }));
        G.margens(painel.querySelector(".texto-painel"));
        const bCores = painel.querySelector("#a-cores");
        if (bCores) bCores.addEventListener("click", () => abrirCores(() => abrirVersiculo(livro, cap, v)));

        painel.querySelector("#a-orar").addEventListener("click", () =>
          abrirOracao({ ref: esteVersiculo, aoVoltar: () => abrirVersiculo(livro, cap, v) }));
        ligarOracoes(painel, reabrir);
        mostrarRelacionados(painel, livro, cap, v);
        const original = painel.querySelector("#original");
        const abrirOriginal = () => {
          localStorage.setItem("perot.originalAberto", original.open ? "1" : "0");
          if (original.open) mostrarOriginal(original, livro, cap, v);
        };
        original.addEventListener("toggle", abrirOriginal);
        if (original.open) mostrarOriginal(original, livro, cap, v);
        const textoEl = painel.querySelector("#r-texto");
        if (editando) textoEl.focus();

        painel.querySelector("#form-reflexao").addEventListener("submit", (e) => {
          e.preventDefault();
          const texto = textoEl.value;
          if (!texto.trim()) { textoEl.focus(); return; }
          const ref = { livro, cap, v1: inicio, cap2: cap, v2: +painel.querySelector("#r-ate").value };
          const fruto = painel.querySelector("#r-fruto").value;
          const frutos = [...painel.querySelectorAll('[name="r-frutos"]:checked')].map((c) => c.value);
          if (editando) D.atualizarReflexao(editando.id, { texto, fruto, frutos, ref });
          else D.criarReflexao({ ref, texto, fruto, frutos });
          reabrir();
          toast(editando ? "Reflexão atualizada." : "Reflexão guardada.");
        });

        const cancelar = painel.querySelector("#r-cancelar");
        if (cancelar) cancelar.addEventListener("click", () => abrirVersiculo(livro, cap, v));

        painel.querySelector("#a-ligar").addEventListener("click", () => abrirLigar(livro, cap, v));
        painel.querySelector("#a-colher").addEventListener("click", () =>
          escolherColheita({ tipo: "versiculo", ref: esteVersiculo }, R.rotuloCurto(esteVersiculo), () => abrirVersiculo(livro, cap, v)));
        painel.querySelector("#a-mapa").addEventListener("click", () => {
          location.hash = `#/mapa/${encodeURIComponent("r:" + R.chave(esteVersiculo))}`;
        });

        painel.querySelectorAll("[data-ir]").forEach((b) =>
          b.addEventListener("click", () => abrirRef(JSON.parse(b.dataset.ir))));
        painel.querySelectorAll("[data-desligar]").forEach((b) =>
          b.addEventListener("click", () => {
            const removida = D.apagarLigacao(b.dataset.desligar);
            reabrir();
            toast("Ligação desfeita.", { rotulo: "Refazer", fazer: () => { D.restaurarLigacao(removida); reabrir(); } });
          }));
        painel.querySelectorAll("[data-colher]").forEach((b) =>
          b.addEventListener("click", () =>
            escolherColheita({ tipo: "reflexao", id: b.dataset.colher }, "esta reflexão", () => abrirVersiculo(livro, cap, v))));

        painel.querySelectorAll("[data-editar]").forEach((b) =>
          b.addEventListener("click", () => abrirVersiculo(livro, cap, v, { editarId: b.dataset.editar }))
        );
        painel.querySelectorAll("[data-apagar]").forEach((b) =>
          b.addEventListener("click", () => {
            const removida = D.apagarReflexao(b.dataset.apagar);
            reabrir();
            toast("Reflexão apagada.", {
              rotulo: "Desfazer",
              fazer: () => { D.restaurarReflexao(removida); reabrir(); },
            });
          })
        );
      },
      () => { if (mudouGrifo) desenharRota(); }); // atualiza a legenda de cores do capítulo
  }

  // ---------- versículos relacionados (OpenBible.info) ----------
  function mostrarRelacionados(painel, livro, cap, v) {
    const secao = painel.querySelector("#relacionados");
    const jaLigados = new Set(D.ligacoesDoVersiculo(livro, cap, v).map((x) => R.chave(x.outro)));
    const VISIVEIS = 5;
    window.PerotExtras.relacionados(livro, cap, v).then((lista) => {
      if (!secao.isConnected) return;
      lista = lista.filter((x) => porId[x.ref.livro] && T.trecho(x.ref) && !jaLigados.has(R.chave(x.ref)));
      if (!lista.length) return;
      const ul = secao.querySelector("ul");
      ul.innerHTML = lista.map((x, i) => {
        const texto = resumir(T.trecho(x.ref).map((t) => t.texto).join(" "), 160);
        const ref = esc(JSON.stringify(x.ref));
        return `
          <li class="relacionado" ${i >= VISIVEIS ? "hidden" : ""}>
            <button class="semente" data-ir="${ref}">${esc(R.rotuloCurto(x.ref))}</button>
            <p class="relacionado__texto">${esc(texto)}</p>
            <button class="botao botao--texto relacionado__ligar" data-sugerir="${ref}">Ligar</button>
          </li>`;
      }).join("");
      if (lista.length > VISIVEIS) {
        ul.insertAdjacentHTML("afterend", `<button class="botao botao--texto" id="mais-relacionados">Mostrar mais ${lista.length - VISIVEIS}</button>`);
        const mais = secao.querySelector("#mais-relacionados");
        mais.addEventListener("click", () => { ul.querySelectorAll("[hidden]").forEach((li) => (li.hidden = false)); mais.remove(); });
      }
      ul.querySelectorAll("[data-ir]").forEach((b) => b.addEventListener("click", () => abrirRef(JSON.parse(b.dataset.ir))));
      ul.querySelectorAll("[data-sugerir]").forEach((b) =>
        b.addEventListener("click", () => abrirLigar(livro, cap, v, JSON.parse(b.dataset.sugerir))));
      secao.hidden = false;
    }).catch(() => {}); // sem o arquivo do livro, a seção simplesmente não aparece
  }

  // ---------- hebraico e grego palavra por palavra (STEPBible) ----------
  function mostrarOriginal(detalhes, livro, cap, v) {
    const corpo = detalhes.querySelector(".original__corpo");
    if (corpo.dataset.pronto) return;
    corpo.dataset.pronto = "1";
    corpo.innerHTML = `<p class="original__aviso">Carregando…</p>`;
    window.PerotExtras.original(livro, cap, v).then((o) => {
      if (!corpo.isConnected) return;
      if (!o.palavras) { corpo.innerHTML = `<p class="original__aviso">Não encontrei este versículo no texto original.</p>`; return; }
      const he = o.lingua === "he";
      const lang = he ? "he" : "grc";
      const dir = he ? "rtl" : "ltr";
      corpo.innerHTML = `
        <ol class="palavras" dir="${dir}">${o.palavras.map((p, i) => `
          <li><button class="palavra" data-i="${i}" aria-label="${esc(p.palavra)}, ${esc(p.translit)}: ${esc(he ? p.traducao : p.espanhol || p.traducao)}">
            <span class="palavra__orig" lang="${lang}">${esc(p.palavra)}</span>
            <span class="palavra__translit" dir="ltr">${esc(p.translit)}</span>
            <span class="palavra__gloss" dir="ltr">${esc(he ? p.traducao : p.espanhol || p.traducao)}</span>
          </button></li>`).join("")}</ol>
        <div class="palavra-detalhe" hidden></div>
        ${o.textoRecebido ? `<p class="original__aviso">Este versículo não está nas edições críticas mais usadas; aqui ele segue o Texto Recebido, base da Bíblia Livre.</p>` : ""}
        <p class="original__dica">Toque numa palavra para ver o significado. Os significados estão em ${he ? "inglês" : "espanhol e inglês"}.</p>
        <p class="credito">${he ? "Hebraico" : "Grego"}: STEPBible Data, Tyndale House Cambridge (CC BY 4.0)</p>`;
      const detalhe = corpo.querySelector(".palavra-detalhe");
      corpo.querySelectorAll(".palavra").forEach((b) =>
        b.addEventListener("click", () => {
          const ativa = b.getAttribute("aria-pressed") === "true";
          corpo.querySelectorAll(".palavra").forEach((x) => x.removeAttribute("aria-pressed"));
          if (ativa) { detalhe.hidden = true; return; }
          b.setAttribute("aria-pressed", "true");
          mostrarPalavra(detalhe, o.palavras[+b.dataset.i], { he, lang, livro, cap, v });
        }));
    }).catch(() => {
      corpo.dataset.pronto = "";
      corpo.innerHTML = `<p class="original__aviso">Não consegui carregar o texto original deste livro.</p>`;
    });
  }

  function mostrarPalavra(detalhe, p, { he, lang, livro, cap, v }) {
    const nomeLivro = porId[livro].nome;
    detalhe.innerHTML = `
      <p class="palavra-detalhe__orig" lang="${lang}" dir="${he ? "rtl" : "ltr"}">${esc(p.palavra)}</p>
      <dl class="palavra-detalhe__dados">
        <dt>Pronúncia</dt><dd>${esc(p.translit)}</dd>
        ${p.lema ? `<dt>Forma do dicionário</dt><dd><bdi lang="${lang}">${esc(p.lema)}</bdi>${p.sentido ? `, “${esc(p.sentido)}”` : ""}</dd>` : ""}
        <dt>Neste versículo</dt><dd>${esc(p.traducao)}${p.espanhol ? ` <span class="palavra-detalhe__es">(espanhol: ${esc(p.espanhol)})</span>` : ""}</dd>
        ${p.strong ? `<dt>Número de Strong</dt><dd>${esc(p.strong)}</dd>` : ""}
      </dl>
      <p class="palavra-detalhe__outros" aria-live="polite"></p>`;
    detalhe.hidden = false;
    detalhe.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    if (!p.strong) return;
    window.PerotExtras.ocorrencias(livro, p.strong).then((lista) => {
      const alvo = detalhe.querySelector(".palavra-detalhe__outros");
      if (!alvo) return;
      const outros = lista.filter((k) => k !== `${cap}.${v}`);
      if (!outros.length) { alvo.textContent = `Esta palavra só aparece aqui em ${nomeLivro}.`; return; }
      const MOSTRAR = 12;
      alvo.innerHTML = `Aparece em mais ${outros.length} ${outros.length === 1 ? "versículo" : "versículos"} de ${esc(nomeLivro)}: ` +
        outros.slice(0, MOSTRAR).map((k) => {
          const [c, vv] = k.split(".").map(Number);
          const ref = { livro, cap: c, v1: vv, cap2: c, v2: vv };
          return `<button class="semente semente--pequena" data-ir="${esc(JSON.stringify(ref))}">${esc(R.rotuloCurto(ref))}</button>`;
        }).join(" ") + (outros.length > MOSTRAR ? " …" : "");
      alvo.querySelectorAll("[data-ir]").forEach((b) => b.addEventListener("click", () => abrirRef(JSON.parse(b.dataset.ir))));
    });
  }

  // ---------- orações ----------
  /** Texto com as referências bíblicas como botões que abrem o versículo. */
  function textoComRefs(texto) {
    let html = "";
    let pos = 0;
    for (const a of R.encontrar(texto)) {
      html += esc(texto.slice(pos, a.inicio));
      html += a.valido && a.refs.length
        ? `<button class="ref-link" data-oracao-ir="${esc(JSON.stringify(a.refs[0]))}">${esc(a.texto)}</button>`
        : esc(a.texto);
      pos = a.fim;
    }
    return html + esc(texto.slice(pos));
  }

  function itemOracao(o) {
    return `
      <li class="oracao ${o.respondidaEm ? "oracao--respondida" : ""}">
        <p class="oracao__data">${o.respondidaEm
          ? `Respondida em ${esc(dataPorExtenso(o.respondidaEm))}`
          : `Desde ${esc(dataPorExtenso(o.data))}`}</p>
        <p class="oracao__texto">${textoComRefs(o.texto)}</p>
        ${o.respondidaEm && o.resposta ? `<p class="oracao__resposta"><span>Como Deus respondeu</span>${esc(o.resposta)}</p>` : ""}
        ${o.ref ? `<p class="oracao__refs"><button class="semente semente--pequena" data-oracao-ir="${esc(JSON.stringify(o.ref))}">${esc(R.rotuloCurto(o.ref))}</button></p>` : ""}
        <div class="oracao__acoes">
          ${o.respondidaEm
            ? `<button class="botao botao--texto" data-oracao-reabrir="${o.id}">Ainda esperando</button>`
            : `<button class="botao" data-oracao-responder="${o.id}">Deus respondeu</button>`}
          <button class="botao botao--texto" data-oracao-editar="${o.id}">Editar</button>
          <button class="botao botao--texto botao--perigo" data-oracao-apagar="${o.id}">Apagar</button>
        </div>
      </li>`;
  }

  /** Liga os botões das orações dentro de `raiz`. `aoMudar` redesenha o que estiver aberto. */
  function ligarOracoes(raiz, aoMudar) {
    raiz.querySelectorAll("[data-oracao-ir]").forEach((b) => b.addEventListener("click", () => abrirRef(JSON.parse(b.dataset.oracaoIr))));
    raiz.querySelectorAll("[data-oracao-responder]").forEach((b) =>
      b.addEventListener("click", () => responderOracao(b.dataset.oracaoResponder, aoMudar)));
    raiz.querySelectorAll("[data-oracao-reabrir]").forEach((b) =>
      b.addEventListener("click", () => {
        D.atualizarOracao(b.dataset.oracaoReabrir, { respondida: false });
        aoMudar();
        toast("A oração voltou para a lista de espera.");
      }));
    raiz.querySelectorAll("[data-oracao-editar]").forEach((b) =>
      b.addEventListener("click", () => abrirOracao({ id: b.dataset.oracaoEditar, aoSalvar: aoMudar })));
    raiz.querySelectorAll("[data-oracao-apagar]").forEach((b) =>
      b.addEventListener("click", () => {
        const removida = D.apagarOracao(b.dataset.oracaoApagar);
        aoMudar();
        toast("Oração apagada.", { rotulo: "Desfazer", fazer: () => { D.restaurarOracao(removida); aoMudar(); } });
      }));
  }

  /** Painel: nova oração (opcionalmente ligada a um versículo) ou edição de uma oração. */
  function abrirOracao({ ref, id, aoVoltar, aoSalvar }) {
    const editando = id ? D.obterOracao(id) : null;
    const versiculo = editando ? editando.ref : ref;
    const versos = versiculo ? T.trecho(versiculo) : null;
    abrirPainel(`
      <h2 class="painel__titulo">${editando ? "Editar oração" : versiculo ? `Orar por ${esc(R.rotulo(versiculo))}` : "Nova oração"}</h2>
      ${versos ? `<p class="texto-biblico texto-painel">${esc(resumir(versos.map((x) => x.texto).join(" "), 300))}</p>` : ""}
      <form class="form-reflexao" id="form-oracao">
        <label for="o-texto">Pelo que você está orando?</label>
        <textarea id="o-texto" rows="4" required placeholder="Um pedido, uma promessa para segurar, alguém por quem orar. Se citar um versículo, como Fp 4.6, ele aparece na Bíblia.">${editando ? esc(editando.texto) : ""}</textarea>
        ${editando && editando.respondidaEm ? `
          <label for="o-resposta">Como Deus respondeu?</label>
          <textarea id="o-resposta" rows="3">${esc(editando.resposta)}</textarea>` : ""}
        <div class="form-reflexao__rodape">
          <button type="button" class="botao botao--texto" id="o-voltar">${aoVoltar ? "Voltar" : "Cancelar"}</button>
          <button type="submit" class="botao botao--principal">${editando ? "Salvar alterações" : "Guardar oração"}</button>
        </div>
      </form>`,
      (painel) => {
        const campo = painel.querySelector("#o-texto");
        campo.focus();
        painel.querySelector("#o-voltar").addEventListener("click", () => (aoVoltar ? aoVoltar() : fecharPainel()));
        painel.querySelector("#form-oracao").addEventListener("submit", (e) => {
          e.preventDefault();
          if (!campo.value.trim()) { campo.focus(); return; }
          if (editando) {
            const campos = { texto: campo.value };
            const resposta = painel.querySelector("#o-resposta");
            if (resposta) campos.resposta = resposta.value;
            D.atualizarOracao(editando.id, campos);
          } else D.criarOracao({ texto: campo.value, ref });
          fecharPainel();
          if (aoSalvar) aoSalvar(); else if (aoVoltar) { desenharRota(); aoVoltar(); } else desenharRota();
          toast(editando ? "Oração atualizada." : "Oração guardada.", editando ? undefined : { rotulo: "Ver orações", fazer: () => (location.hash = "#/oracoes") });
        });
      });
  }

  function responderOracao(id, aoMudar) {
    const o = D.obterOracao(id);
    if (!o) return;
    abrirPainel(`
      <h2 class="painel__titulo">Deus respondeu</h2>
      <p class="oracao__texto">${esc(resumir(o.texto, 240))}</p>
      <form class="form-reflexao" id="form-resposta">
        <label for="o-resposta">Como Deus respondeu?</label>
        <textarea id="o-resposta" rows="4" placeholder="Opcional. Anote o que aconteceu, para lembrar depois."></textarea>
        <div class="form-reflexao__rodape">
          <button type="button" class="botao botao--texto" data-fechar>Cancelar</button>
          <button type="submit" class="botao botao--principal">Marcar como respondida</button>
        </div>
      </form>`,
      (painel) => {
        painel.querySelector("#o-resposta").focus();
        painel.querySelector("#form-resposta").addEventListener("submit", (e) => {
          e.preventDefault();
          D.atualizarOracao(id, { respondida: true, resposta: painel.querySelector("#o-resposta").value });
          fecharPainel();
          aoMudar();
          toast("Oração marcada como respondida.");
        });
      });
  }

  // =====================================================================
  // Tela: orações
  // =====================================================================
  function telaOracoes() {
    const todas = D.todasOracoes();
    const abertas = todas.filter((o) => !o.respondidaEm);
    const respondidas = todas.filter((o) => o.respondidaEm);
    app.innerHTML = `
      <div class="tela">
        <header class="leitor-topo"><h1>Orações</h1>${botaoBuscar()}</header>
        ${todas.length ? `
          ${abertas.length ? `
            <section class="lista-oracoes">
              <h2>Esperando resposta (${abertas.length})</h2>
              <ul class="oracoes">${abertas.map(itemOracao).join("")}</ul>
            </section>` : ""}
          ${respondidas.length ? `
            <section class="lista-oracoes">
              <h2>Respondidas (${respondidas.length})</h2>
              <ul class="oracoes">${respondidas.map(itemOracao).join("")}</ul>
            </section>` : ""}`
        : `<section class="vazio">
             <h2 class="vazio__titulo">Nenhuma oração ainda</h2>
             <p>Escreva um pedido de oração. Se citar um versículo, como "Fp 4.6", ele aparece ao lado do texto quando você ler a Bíblia. Também dá para orar a partir de um versículo: toque nele no leitor e escolha "Orar por isto".</p>
             <p>Quando Deus responder, marque como respondida e anote como foi. Com o tempo, esta tela vira um registro da fidelidade dEle.</p>
           </section>`}
      </div>
      <button class="botao botao--principal acao-flutuante" id="nova-oracao">Nova oração</button>`;
    app.querySelector("#nova-oracao").addEventListener("click", () => abrirOracao({}));
    ligarOracoes(app, desenharRota);
  }

  // =====================================================================
  // Tela: busca
  // =====================================================================
  function telaBusca(consultaInicial) {
    const B = window.PerotBusca;
    app.innerHTML = `
      <div class="tela">
        <header class="busca-topo">
          <label class="oculto" for="q">Buscar</label>
          <input id="q" type="search" class="campo-busca" autocomplete="off" enterkeyhint="search"
            placeholder="Palavras, pregador, tema ou referência (Rm 8)" value="${esc(consultaInicial)}">
        </header>
        <div id="resultados" aria-live="polite"></div>
      </div>`;

    const campo = app.querySelector("#q");
    const saida = app.querySelector("#resultados");
    let timer;

    function secao(titulo, conteudo) {
      return `<section class="resultado-secao"><h2>${titulo}</h2>${conteudo}</section>`;
    }

    function mostrar() {
      const q = campo.value;
      history.replaceState(null, "", q.trim() ? `#/busca/${encodeURIComponent(q)}` : "#/busca");
      const r = B.buscar(q);
      if (!r) {
        saida.innerHTML = `<p class="dica-busca">Busque por palavras (videira, graça), por pregador ou tema, ou por uma referência (Rm 8, Jo 15.5). Acentos não importam.</p>`;
        return;
      }
      const p = r.palavras;
      const partes = [];

      if (r.refs.length)
        partes.push(secao("Ir para", `<div class="ir-para">${r.refs
          .map((ref, i) => `<button class="semente" data-ref="${i}">${esc(R.rotulo(ref))}</button>`).join("")}</div>`));

      if (r.notas.length)
        partes.push(secao(`Notas (${r.notas.length})`, `<ul class="resultados">${r.notas.map((n) => `
          <li><a class="resultado" href="#/nota/${n.id}">
            <span class="resultado__titulo">${B.trechoMarcado(n.tema || n.titulo || "Sem tema", p, 120)}</span>
            <span class="resultado__info">${esc(dataPorExtenso(n.data))}${n.pregador ? `, ${B.trechoMarcado(n.pregador, p, 80)}` : ""}</span>
            ${n.corpo ? `<span class="resultado__trecho">${B.trechoMarcado(n.corpo, p)}</span>` : ""}
          </a></li>`).join("")}</ul>`));

      if (r.reflexoes.length)
        partes.push(secao(`Reflexões (${r.reflexoes.length})`, `<ul class="resultados">${r.reflexoes.map((f) => `
          <li><a class="resultado" href="#/biblia/${f.ref.livro}/${f.ref.cap}" data-fruto="${f.id}">
            <span class="resultado__info"><span class="semente semente--pequena">${esc(R.rotuloCurto(f.ref))}</span> ${esc(dataPorExtenso(f.data))}</span>
            <span class="resultado__trecho">${B.trechoMarcado(f.texto, p)}</span>
            ${f.fruto ? `<span class="resultado__trecho"><strong>Fruto</strong> ${B.trechoMarcado(f.fruto, p)}</span>` : ""}
          </a></li>`).join("")}</ul>`));

      if (r.colheitas.length)
        partes.push(secao(`Colheitas (${r.colheitas.length})`, `<ul class="resultados">${r.colheitas.map((c) => `
          <li><a class="resultado" href="#/colheita/${c.id}">
            <span class="resultado__titulo">${B.trechoMarcado(c.titulo || "Colheita sem título", p, 120)}</span>
            <span class="resultado__info">${c.itens.length} ${c.itens.length === 1 ? "item" : "itens"}</span>
            ${c.descricao ? `<span class="resultado__trecho">${B.trechoMarcado(c.descricao, p)}</span>` : ""}
          </a></li>`).join("")}</ul>`));

      if (r.oracoes.length)
        partes.push(secao(`Orações (${r.oracoes.length})`, `<ul class="resultados">${r.oracoes.map((o) => `
          <li><a class="resultado" href="#/oracoes">
            <span class="resultado__info">${o.respondidaEm ? "Respondida" : "Esperando resposta"}, ${esc(dataPorExtenso(o.data))}</span>
            <span class="resultado__trecho">${B.trechoMarcado(o.texto, p)}</span>
            ${o.resposta ? `<span class="resultado__trecho"><strong>Resposta</strong> ${B.trechoMarcado(o.resposta, p)}</span>` : ""}
          </a></li>`).join("")}</ul>`));

      if (r.ligacoes.length)
        partes.push(secao(`Ligações (${r.ligacoes.length})`, `<ul class="resultados">${r.ligacoes.map((l) => `
          <li><button class="resultado" data-ref-json="${esc(JSON.stringify(l.de))}">
            <span class="resultado__info"><span class="semente semente--pequena">${esc(R.rotuloCurto(l.de))}</span> ligado a <span class="semente semente--pequena">${esc(R.rotuloCurto(l.para))}</span></span>
            ${l.comentario ? `<span class="resultado__trecho">${esc(l.comentario)}</span>` : ""}
          </button></li>`).join("")}</ul>`));

      if (r.biblia.total)
        partes.push(secao(
          `Na Bíblia (${r.biblia.total}${r.biblia.total > r.biblia.itens.length ? `, mostrando ${r.biblia.itens.length}` : ""})`,
          `<ul class="resultados">${r.biblia.itens.map((v) => `
            <li><button class="resultado" data-verso="${v.livro}|${v.cap}|${v.v}">
              <span class="resultado__info"><strong>${esc(porId[v.livro].nome)} ${v.cap}:${v.v}</strong></span>
              <span class="resultado__trecho resultado__trecho--biblia">${B.trechoMarcado(v.texto, p, 400)}</span>
            </button></li>`).join("")}</ul>`));

      saida.innerHTML = partes.length
        ? partes.join("")
        : `<p class="dica-busca">Nada encontrado para "${esc(q.trim())}". Tente menos palavras ou outra forma de escrever.</p>`;

      saida.querySelectorAll("[data-ref]").forEach((b) => b.addEventListener("click", () => abrirRef(r.refs[+b.dataset.ref])));
      saida.querySelectorAll("[data-ref-json]").forEach((b) => b.addEventListener("click", () => abrirRef(JSON.parse(b.dataset.refJson))));
      saida.querySelectorAll("[data-verso]").forEach((b) =>
        b.addEventListener("click", () => {
          const [livro, cap, v] = b.dataset.verso.split("|");
          irParaVersiculo(livro, +cap, +v, +v);
        }));
    }

    campo.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(mostrar, 180); });
    campo.addEventListener("keydown", (e) => { if (e.key === "Enter") { clearTimeout(timer); mostrar(); campo.blur(); } });
    mostrar();
    if (!consultaInicial) campo.focus();
  }

  // =====================================================================
  // Telas: colheitas
  // =====================================================================
  function linhaColheita(c) {
    const { dia, mes } = partesData(c.atualizadoEm.slice(0, 10));
    const contagem = { nota: 0, reflexao: 0, versiculo: 0 };
    c.itens.forEach((i) => contagem[i.tipo]++);
    const partes = [
      contagem.versiculo && `${contagem.versiculo} ${contagem.versiculo === 1 ? "versículo" : "versículos"}`,
      contagem.nota && `${contagem.nota} ${contagem.nota === 1 ? "nota" : "notas"}`,
      contagem.reflexao && `${contagem.reflexao} ${contagem.reflexao === 1 ? "reflexão" : "reflexões"}`,
    ].filter(Boolean);
    return `
      <li>
        <a class="nota-linha" href="#/colheita/${c.id}">
          <span class="data"><span class="data__dia">${dia}</span><span class="data__mes">${mes}</span></span>
          <span>
            <p class="nota-linha__titulo ${c.titulo ? "" : "nota-linha__titulo--vazio"}">${esc(c.titulo || "Colheita sem título")}</p>
            <p class="nota-linha__info">${partes.length ? partes.join(", ") : "Vazia"}</p>
            ${c.descricao ? `<p class="nota-linha__info">${esc(resumir(c.descricao, 140))}</p>` : ""}
          </span>
        </a>
      </li>`;
  }

  function telaColheitas() {
    const lista = D.todasColheitas();
    app.innerHTML = `
      <div class="tela">
        <header class="leitor-topo"><h1>Colheitas</h1>${botaoBuscar()}</header>
        ${lista.length
          ? `<p class="resumo">Estudos que reúnem notas, reflexões e versículos na ordem que você escolher.</p>
             <ul class="notas">${lista.map(linhaColheita).join("")}</ul>`
          : `<section class="vazio">
               <h2 class="vazio__titulo">Nenhuma colheita ainda</h2>
               <p>Uma colheita junta o que você plantou: notas de culto, reflexões e versículos sobre um mesmo tema, na ordem que fizer sentido para você. Por exemplo, "O fruto do Espírito" ou "Aparições de Jesus".</p>
             </section>`}
      </div>
      <button class="botao botao--principal acao-flutuante" id="nova-colheita">Nova colheita</button>`;
    app.querySelector("#nova-colheita").addEventListener("click", () => {
      const c = D.criarColheita("");
      location.hash = `#/colheita/${c.id}`;
    });
  }

  function itemColheitaHtml(item, i, total) {
    let corpo;
    if (item.tipo === "versiculo") {
      const versos = T.trecho(item.ref) || [];
      const mostrar = versos.slice(0, 12);
      corpo = `
        <p class="item-colheita__tipo"><button class="semente" data-ir="${esc(JSON.stringify(item.ref))}">${esc(R.rotulo(item.ref))}</button></p>
        ${mostrar.length ? `<p class="texto-biblico item-colheita__texto">${mostrar.map((x) => `<sup>${x.v}</sup>${esc(x.texto)} `).join("")}${versos.length > 12 ? "…" : ""}</p>` : ""}`;
    } else if (item.tipo === "nota") {
      const n = D.obter(item.id);
      if (!n) corpo = `<p class="item-colheita__sumiu">Esta nota foi apagada.</p>`;
      else corpo = `
        <p class="item-colheita__tipo">Nota de ${esc(TIPOS[n.tipo].toLowerCase())}, ${esc(dataPorExtenso(n.data))}${n.pregador ? `, ${esc(n.pregador)}` : ""}</p>
        <a class="item-colheita__titulo" href="#/nota/${n.id}">${esc(n.tema || "Sem tema")}</a>
        ${n.corpo ? `<p class="item-colheita__resumo">${esc(resumir(n.corpo, 260))}</p>` : ""}`;
    } else {
      const f = D.obterReflexao(item.id);
      if (!f) corpo = `<p class="item-colheita__sumiu">Esta reflexão foi apagada.</p>`;
      else corpo = `
        <p class="item-colheita__tipo">Reflexão de ${esc(dataPorExtenso(f.data))} <button class="semente semente--pequena" data-fruto="${f.id}">${esc(R.rotuloCurto(f.ref))}</button></p>
        <p class="reflexao__texto">${esc(f.texto)}</p>
        ${f.fruto ? `<p class="reflexao__fruto"><span>Fruto</span> ${esc(f.fruto)}</p>` : ""}`;
    }
    return `
      <li class="item-colheita item-colheita--${item.tipo}">
        ${corpo}
        <div class="item-colheita__acoes">
          <button class="botao botao--texto" data-mover="${i}|-1" ${i === 0 ? "disabled" : ""}>Subir</button>
          <button class="botao botao--texto" data-mover="${i}|1" ${i === total - 1 ? "disabled" : ""}>Descer</button>
          <button class="botao botao--texto botao--perigo" data-remover="${i}">Tirar da colheita</button>
        </div>
      </li>`;
  }

  function telaColheita(id) {
    const c = D.obterColheita(id);
    if (!c) {
      app.innerHTML = `<div class="tela"><section class="vazio"><h2 class="vazio__titulo">Esta colheita não existe mais</h2>
        <p>Ela pode ter sido apagada.</p><a class="botao" href="#/colheitas">Voltar às colheitas</a></section></div>`;
      return;
    }

    app.innerHTML = `
      <div class="tela tela--colheita">
        <div class="topo-editor">
          <a class="botao botao--texto" href="#/colheitas">Colheitas</a>
          <div class="topo-editor__direita">
            <span class="estado-salvo" id="salvo" aria-live="polite">Salvo</span>
            <button class="botao botao--texto" id="c-mapa">Ver no mapa</button>
            <button class="botao botao--texto botao--perigo" id="c-apagar">Apagar</button>
          </div>
        </div>
        <label class="oculto" for="c-titulo">Título</label>
        <input class="campo-tema" id="c-titulo" placeholder="Título do estudo" value="${esc(c.titulo)}" autocomplete="off">
        <div class="escrita escrita--curta">
          <div class="escrita__fundo" id="c-fundo" aria-hidden="true"></div>
          <label class="oculto" for="c-descricao">Descrição</label>
          <textarea id="c-descricao" placeholder="Do que trata este estudo? Referências como Jo 15.1-8 são reconhecidas.">${esc(c.descricao)}</textarea>
        </div>
        <section class="colheita-itens">
          <ol id="c-itens">${c.itens.map((it, i) => itemColheitaHtml(it, i, c.itens.length)).join("")}</ol>
          ${c.itens.length ? "" : `<p class="dica-busca">Ainda vazia. Adicione notas, reflexões e versículos, aqui ou pelo botão "Adicionar a uma colheita" no leitor e nas notas.</p>`}
          <button class="botao botao--principal" id="c-adicionar">Adicionar nota, reflexão ou versículo</button>
        </section>
      </div>`;

    const $ = (s) => app.querySelector(s);
    const titulo = $("#c-titulo");
    const descricao = $("#c-descricao");
    const fundo = $("#c-fundo");
    const salvo = $("#salvo");
    let timer;

    const atualizarFundo = () => { fundo.innerHTML = destacarReferencias(descricao.value).html; ajustarAlturaCampo(descricao); };
    function salvarAgora() {
      clearTimeout(timer);
      c.titulo = titulo.value;
      c.descricao = descricao.value;
      salvo.textContent = D.salvarColheita(c) ? "Salvo" : "Não foi possível salvar";
    }
    const agendar = () => { salvo.textContent = "Salvando…"; clearTimeout(timer); timer = setTimeout(salvarAgora, 400); };

    titulo.addEventListener("input", agendar);
    descricao.addEventListener("input", () => { atualizarFundo(); agendar(); });
    atualizarFundo();
    if (!c.titulo && !c.itens.length) titulo.focus();

    const redesenhar = () => { salvarAgora(); const y = window.scrollY; desenharRota(); window.scrollTo(0, y); };

    app.querySelectorAll("[data-mover]").forEach((b) => b.addEventListener("click", () => {
      const [i, passo] = b.dataset.mover.split("|").map(Number);
      D.moverItem(c.id, i, passo);
      redesenhar();
    }));
    app.querySelectorAll("[data-remover]").forEach((b) => b.addEventListener("click", () => {
      const i = +b.dataset.remover;
      const item = c.itens[i];
      D.removerItem(c.id, i);
      redesenhar();
      toast("Tirado da colheita.", { rotulo: "Desfazer", fazer: () => { c.itens.splice(i, 0, item); D.salvarColheita(c); redesenhar(); } });
    }));
    app.querySelectorAll("[data-ir]").forEach((b) => b.addEventListener("click", () => abrirRef(JSON.parse(b.dataset.ir))));

    $("#c-adicionar").addEventListener("click", () => { salvarAgora(); adicionarNaColheita(c, redesenhar); });
    $("#c-mapa").addEventListener("click", () => { salvarAgora(); location.hash = `#/mapa/${encodeURIComponent("c:" + c.id)}`; });
    $("#c-apagar").addEventListener("click", () => {
      const removida = D.apagarColheita(c.id);
      location.hash = "#/colheitas";
      toast("Colheita apagada.", { rotulo: "Desfazer", fazer: () => { D.restaurarColheita(removida); render(); } });
    });

    sairDaTela = () => {
      if (!D.obterColheita(c.id)) return;
      salvarAgora();
      if (!c.titulo.trim() && !c.descricao.trim() && !c.itens.length) D.apagarColheita(c.id);
    };
  }

  /** Painel para escolher o que entra na colheita: busca em notas e reflexões, ou uma referência. */
  function adicionarNaColheita(c, aoMudar) {
    abrirPainel(`
      <h2 class="painel__titulo">Adicionar a ${esc(c.titulo || "esta colheita")}</h2>
      <label class="oculto" for="ad-q">Buscar</label>
      <input id="ad-q" class="campo-ref" type="search" autocomplete="off" placeholder="Busque uma nota, uma reflexão ou escreva um versículo (Jo 15.5)">
      <div id="ad-lista" class="ad-lista"></div>
      <div class="painel__acoes"><button class="botao botao--texto" data-fechar>Concluir</button></div>`,
      (painel) => {
        const campo = painel.querySelector("#ad-q");
        const lista = painel.querySelector("#ad-lista");
        const B = window.PerotBusca;

        function desenhar() {
          const q = campo.value;
          const r = B.buscar(q);
          const notas = r ? r.notas : D.todas().slice(0, 8);
          const reflexoes = r ? r.reflexoes : D.todasReflexoes().slice(0, 8);
          const refs = r ? r.refs : [];
          const tem = (item) => D.colheitasCom(item).some((x) => x.id === c.id);
          const botao = (item, titulo, info) => {
            const ja = tem(item);
            return `<li><button class="escolha" data-item="${esc(JSON.stringify(item))}" ${ja ? "disabled" : ""}>
              <span class="escolha__titulo">${titulo}</span>
              <span class="escolha__info">${ja ? "Já está na colheita" : info}</span></button></li>`;
          };
          const blocos = [];
          if (refs.length) blocos.push(`<h3>Versículos</h3><ul class="escolha-colheita">${refs.map((ref) =>
            botao({ tipo: "versiculo", ref }, esc(R.rotulo(ref)), "Adicionar o texto bíblico")).join("")}</ul>`);
          if (notas.length) blocos.push(`<h3>${r ? "Notas encontradas" : "Notas recentes"}</h3><ul class="escolha-colheita">${notas.map((n) =>
            botao({ tipo: "nota", id: n.id }, esc(n.tema || "Sem tema"), esc(dataPorExtenso(n.data) + (n.pregador ? ", " + n.pregador : "")))).join("")}</ul>`);
          if (reflexoes.length) blocos.push(`<h3>${r ? "Reflexões encontradas" : "Reflexões recentes"}</h3><ul class="escolha-colheita">${reflexoes.map((f) =>
            botao({ tipo: "reflexao", id: f.id }, esc(resumir(f.texto, 90)), esc(R.rotuloCurto(f.ref) + ", " + dataPorExtenso(f.data)))).join("")}</ul>`);
          lista.innerHTML = blocos.length ? blocos.join("") : `<p class="painel__aviso">${r ? "Nada encontrado." : "Você ainda não tem notas nem reflexões. Escreva um versículo acima para adicioná-lo."}</p>`;
          lista.querySelectorAll("[data-item]").forEach((b) => b.addEventListener("click", () => {
            D.adicionarItem(c.id, JSON.parse(b.dataset.item));
            aoMudar();
            adicionarNaColheita(c, aoMudar);
            const novo = document.querySelector("#ad-q");
            novo.value = q;
            novo.dispatchEvent(new Event("input"));
            toast("Adicionado.");
          }));
        }

        let timer;
        campo.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(desenhar, 150); });
        desenhar();
        campo.focus();
      });
  }

  // =====================================================================
  // Tela: mapa (grafo)
  // =====================================================================
  const TIPOS_MAPA = [
    ["versiculo", "Versículos", "Versículo"],
    ["nota", "Notas", "Nota"],
    ["reflexao", "Reflexões", "Reflexão"],
    ["colheita", "Colheitas", "Colheita"],
    ["fruto", "Frutos", "Fruto do Espírito"],
  ];
  let tiposMapa = new Set(TIPOS_MAPA.map(([t]) => t)); // lembra os filtros enquanto o app está aberto

  function telaMapa(focoId) {
    app.innerHTML = `
      <div class="mapa">
        <div class="mapa__topo">
          <h1>Mapa</h1>
          <div class="mapa__filtros" role="group" aria-label="Mostrar no mapa">
            ${TIPOS_MAPA.map(([t, nome]) => `
              <button class="filtro filtro--${t}" data-tipo="${t}" aria-pressed="${tiposMapa.has(t)}">
                <span class="filtro__ponto"></span>${nome} <span class="filtro__n" data-n="${t}"></span>
              </button>`).join("")}
          </div>
        </div>
        <canvas class="mapa__tela" aria-label="Mapa de notas, reflexões, colheitas e versículos ligados entre si"></canvas>
        <div class="mapa__cartao" id="cartao" hidden></div>
        <p class="mapa__dica" id="dica">Arraste para mover, use dois dedos ou a roda do mouse para aproximar. Toque numa bolinha para ver as ligações.</p>
      </div>`;

    const canvas = app.querySelector(".mapa__tela");
    const cartao = app.querySelector("#cartao");

    function descrever(no) {
      const vizinhos = grafo.vizinhosDe(no);
      const ligados = vizinhos.slice(0, 8).map((v) => `<span class="mini mini--${v.tipo}">${esc(v.rotulo)}</span>`).join("") +
        (vizinhos.length > 8 ? `<span class="mini">+${vizinhos.length - 8}</span>` : "");
      let titulo = esc(no.rotulo);
      let info = "";
      let abrir = "Abrir";
      if (no.tipo === "versiculo") {
        const versos = T.trecho(no.alvo.ref);
        titulo = esc(R.rotulo(no.alvo.ref));
        info = versos ? esc(resumir(versos.map((x) => x.texto).join(" "), 180)) : "";
        abrir = "Abrir no leitor";
      } else if (no.tipo === "nota") {
        const n = D.obter(no.alvo.notaId);
        info = n ? esc(`${TIPOS[n.tipo]}, ${dataPorExtenso(n.data)}${n.pregador ? ", " + n.pregador : ""}`) : "";
        abrir = "Abrir nota";
      } else if (no.tipo === "reflexao") {
        const f = D.obterReflexao(no.alvo.reflexaoId);
        if (f) { titulo = esc(R.rotulo(f.ref)); info = esc(`${dataPorExtenso(f.data)}: ${resumir(f.texto, 160)}`); }
        abrir = "Abrir no versículo";
      } else if (no.tipo === "fruto") {
        const n = D.todasReflexoes().filter((r) => r.frutos.includes(no.alvo.fruto)).length;
        info = `Fruto do Espírito (Gl 5.22-23), marcado em ${n} ${n === 1 ? "reflexão" : "reflexões"}.`;
        abrir = "Ver reflexões";
      } else {
        const c = D.obterColheita(no.alvo.colheitaId);
        info = c ? `${c.itens.length} ${c.itens.length === 1 ? "item" : "itens"}` : "";
        abrir = "Abrir colheita";
      }
      return `
        <p class="mapa__cartao-tipo"><span class="filtro__ponto filtro--${no.tipo}"></span>${TIPOS_MAPA.find(([t]) => t === no.tipo)[2]}</p>
        <h2>${titulo}</h2>
        ${info ? `<p class="mapa__cartao-info">${info}</p>` : ""}
        ${vizinhos.length ? `<p class="mapa__cartao-ligados">${vizinhos.length} ${vizinhos.length === 1 ? "ligação" : "ligações"}:</p><div class="minis">${ligados}</div>` : `<p class="mapa__cartao-info">Ainda sem ligações.</p>`}
        <div class="painel__acoes">
          <button class="botao botao--principal" id="cartao-abrir">${abrir}</button>
          <button class="botao botao--texto" id="cartao-fechar">Fechar</button>
        </div>`;
    }

    function abrirNo(no) {
      if (no.tipo === "versiculo") abrirRef(no.alvo.ref);
      else if (no.tipo === "nota") location.hash = `#/nota/${no.alvo.notaId}`;
      else if (no.tipo === "reflexao") {
        const f = D.obterReflexao(no.alvo.reflexaoId);
        if (f) irParaVersiculo(f.ref.livro, f.ref.cap, f.ref.v1, f.ref.v2);
      } else if (no.tipo === "fruto") location.hash = `#/frutos/${no.alvo.fruto}`;
      else location.hash = `#/colheita/${no.alvo.colheitaId}`;
    }

    const grafo = window.PerotGrafo.montar(canvas, {
      tipos: tiposMapa,
      focoId,
      aoSelecionar(no) {
        if (!no) { cartao.hidden = true; return; }
        cartao.innerHTML = descrever(no);
        cartao.hidden = false;
        app.querySelector("#dica").hidden = true;
        cartao.querySelector("#cartao-abrir").addEventListener("click", () => abrirNo(no));
        cartao.querySelector("#cartao-fechar").addEventListener("click", () => grafo.limparSelecao());
      },
      aoAbrir: abrirNo,
    });

    const contagem = grafo.contagem();
    app.querySelectorAll("[data-n]").forEach((s) => (s.textContent = contagem[s.dataset.n]));
    app.querySelectorAll(".filtro").forEach((b) => b.addEventListener("click", () => {
      const t = b.dataset.tipo;
      if (tiposMapa.has(t)) tiposMapa.delete(t); else tiposMapa.add(t);
      b.setAttribute("aria-pressed", tiposMapa.has(t));
      grafo.mostrarTipos(tiposMapa);
    }));

    if (!Object.values(contagem).some(Boolean)) {
      cartao.hidden = false;
      cartao.innerHTML = `<h2>O mapa ainda está vazio</h2>
        <p class="mapa__cartao-info">Cada nota, reflexão, colheita e versículo citado vira uma bolinha aqui, e as linhas mostram como eles se ligam. Comece escrevendo uma nota com algumas referências.</p>
        <div class="painel__acoes"><a class="botao botao--principal" href="#/notas">Ir para as notas</a></div>`;
      app.querySelector("#dica").hidden = true;
    }

    sairDaTela = () => grafo.destruir();
  }

  function botaoBuscar() {
    return `<a class="botao botao--buscar" href="#/busca" aria-label="Buscar em tudo">Buscar</a>`;
  }

  // =====================================================================
  // Navegação
  // =====================================================================
  let sairDaTela = null;

  /** Troca de tela (mudou o endereço). */
  function render() {
    if (sairDaTela) { sairDaTela(); sairDaTela = null; }
    trechoAtual = null; // trocou de tela: o trecho selecionado não vale mais
    window.scrollTo(0, 0);
    desenharRota();
  }

  /** Desenha a tela do endereço atual (também usado para atualizar sem rolar). */
  function desenharRota() {
    fecharPainel();
    const partes = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
    const [secao, a, b] = partes;

    // o botão da arvorezinha volta para a árvore; some na própria árvore e no editor (que tem o seu "voltar")
    barra.hidden = !secao || secao === "nota";
    document.body.classList.toggle("no-mapa", secao === "mapa");

    const resto = (i) => decodeURIComponent(partes.slice(i).join("/"));

    if (secao === "nota" && a) telaNota(a);
    else if (secao === "biblia" && a && b) telaCapitulo(a, +b);
    else if (secao === "biblia" && a) telaCapitulos(a);
    else if (secao === "biblia") telaLivros();
    else if (secao === "grifos") telaGrifos(a ? resto(1) : null);
    else if (secao === "frutos") telaFrutos(a);
    else if (secao === "colheitas") telaColheitas();
    else if (secao === "colheita" && a) telaColheita(a);
    else if (secao === "oracoes") telaOracoes();
    else if (secao === "mapa") telaMapa(a ? resto(1) : null);
    else if (secao === "busca") telaBusca(a ? resto(1) : "");
    else if (secao === "notas") telaNotas();
    else telaArvore();
  }

  window.addEventListener("hashchange", render);
  window.addEventListener("pagehide", () => sairDaTela && sairDaTela());
  render();
})();
