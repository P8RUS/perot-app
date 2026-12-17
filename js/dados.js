/*
 * Perot — armazenamento das notas.
 *
 * Por enquanto tudo fica no próprio navegador (localStorage), então funciona
 * sem internet. A sincronização entre celular e notebook vem na Fase 4.
 *
 * Nota:
 *   { id, tipo: "culto" | "estudo" | "pessoal", titulo, data (AAAA-MM-DD),
 *     pregador, tema, local, corpo, refs: [referências], criadoEm, atualizadoEm }
 *
 * Reflexão ("como isso falou comigo hoje"):
 *   { id, ref: referência (um versículo ou trecho), texto, fruto, data, criadoEm, atualizadoEm }
 *
 * Ligação entre versículos (ramo):
 *   { id, de: referência, para: referência, comentario, criadoEm }
 *
 * Grifo (trecho livre do texto, de qualquer ponto de um versículo a qualquer ponto de outro):
 *   { id, livro, cap, de: [versículo, caractere], ate: [versículo, caractere], cor, em }
 *   As cores e o que cada uma quer dizer ficam em estado.cores.
 *
 * Colheita (um estudo que reúne notas, reflexões e versículos numa ordem própria):
 *   { id, titulo, descricao, refs: [referências citadas na descrição],
 *     itens: [ { tipo: "nota" | "reflexao", id } | { tipo: "versiculo", ref } ],
 *     criadoEm, atualizadoEm }
 */
(function () {
  const CHAVE = "perot.v1";

  function completar(dados) {
    for (const lista of ["notas", "reflexoes", "ligacoes", "colheitas", "oracoes"])
      if (!Array.isArray(dados[lista])) dados[lista] = [];
    if (!dados.revisitas || typeof dados.revisitas !== "object") dados.revisitas = {};
    dados.reflexoes.forEach((r) => { if (!Array.isArray(r.frutos)) r.frutos = []; });
    if (!Array.isArray(dados.cores) || !dados.cores.length) dados.cores = CORES_PADRAO.map((c) => ({ ...c, significado: "" }));
    // cada cor ganha um traço (versões antigas não tinham)
    dados.cores.forEach((c) => {
      if (!TRACOS.includes(c.traco)) c.traco = (CORES_PADRAO.find((p) => p.id === c.id) || {}).traco || "marca";
    });
    if (!Array.isArray(dados.trechos)) dados.trechos = [];
    // versão anterior guardava versículos inteiros: { "jo.15.5": ["amarelo", …] } → vira trechos
    if (dados.grifos && typeof dados.grifos === "object" && !Array.isArray(dados.grifos)) {
      let ordem = 0;
      for (const [k, cores] of Object.entries(dados.grifos)) {
        const partes = k.split(".");
        const v = +partes.pop();
        const cap = +partes.pop();
        (Array.isArray(cores) ? cores : []).forEach((cor) => dados.trechos.push({
          id: novoId(), livro: partes.join("."), cap, de: [v, 0], ate: [v + 1, 0], cor,
          em: new Date(Date.UTC(2000, 0, 1, 0, 0, ordem++)).toISOString(),
        }));
      }
    }
    delete dados.grifos;
    return dados;
  }

  /**
   * Cores para grifar. O significado de cada uma ("promessas", "pecado"…) é o usuário quem dá.
   * O traço é o jeito de marcar (veja js/grifos.js): cada significado pode ter o seu.
   */
  const TRACOS = ["marca", "lapis", "onda", "circulo", "margem"];
  const CORES_PADRAO = [
    { id: "amarelo", nome: "Amarelo", cor: "#f2c81b", traco: "marca" },
    { id: "laranja", nome: "Laranja", cor: "#f28c28", traco: "marca" },
    { id: "vermelho", nome: "Vermelho", cor: "#e5484d", traco: "onda" },
    { id: "rosa", nome: "Rosa", cor: "#ec6fa8", traco: "marca" },
    { id: "vinho", nome: "Vinho", cor: "#9e2b4a", traco: "lapis" },
    { id: "roxo", nome: "Roxo", cor: "#8e5bd6", traco: "circulo" },
    { id: "lilas", nome: "Lilás", cor: "#c3a3f0", traco: "marca" },
    { id: "azul", nome: "Azul", cor: "#3e8ee8", traco: "lapis" },
    { id: "celeste", nome: "Azul-claro", cor: "#6cc8f0", traco: "marca" },
    { id: "turquesa", nome: "Turquesa", cor: "#22b8a8", traco: "circulo" },
    { id: "verde", nome: "Verde", cor: "#45b35a", traco: "margem" },
    { id: "limao", nome: "Verde-limão", cor: "#a8d63f", traco: "marca" },
    { id: "oliva", nome: "Oliva", cor: "#8d8f2a", traco: "onda" },
    { id: "marrom", nome: "Marrom", cor: "#a0714f", traco: "lapis" },
    { id: "areia", nome: "Areia", cor: "#d8bc8a", traco: "marca" },
    { id: "cinza", nome: "Cinza", cor: "#9aa0a6", traco: "margem" },
  ];

  function ler() {
    try {
      const bruto = localStorage.getItem(CHAVE);
      const dados = bruto ? JSON.parse(bruto) : null;
      if (dados && Array.isArray(dados.notas)) return completar(dados);
    } catch (e) {
      console.warn("Perot: não consegui ler os dados salvos.", e);
    }
    return completar({ versao: 1 });
  }

  let estado = ler();

  function gravar() {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(estado));
      agendarCopia();
      return true;
    } catch (e) {
      console.error("Perot: não consegui salvar.", e);
      return false;
    }
  }

  // ---------- cópia de segurança ----------
  // A cada mudança, o Perot manda uma cópia de tudo para o servidor local, que a grava em
  // copias/perot-copia.json, dentro da pasta do projeto (no OneDrive, e no GitHub a cada envio).
  const CHAVE_COPIA = "perot.ultimaCopia";
  // Só existe quem grave a cópia quando o Perot roda pelo servidor local (ferramentas/servidor.ps1).
  // No site publicado, a cópia é pelo botão "Baixar cópia" (e, depois, pela sincronização).
  const copiaAutomatica = ["127.0.0.1", "localhost"].includes(location.hostname) && !location.pathname.startsWith("/site/");
  let timerCopia;

  function conteudoCopia() {
    return JSON.stringify({ app: "Perot", formato: 1, salvoEm: new Date().toISOString(), dados: estado }, null, 1);
  }

  function agendarCopia() {
    // "perot.copiaDesligada" = "1" desliga a cópia automática neste navegador (usado em testes)
    if (!copiaAutomatica || localStorage.getItem("perot.copiaDesligada") === "1") return;
    clearTimeout(timerCopia);
    timerCopia = setTimeout(enviarCopia, 2000);
  }

  async function enviarCopia() {
    clearTimeout(timerCopia);
    try {
      const r = await fetch("copia", { method: "POST", headers: { "Content-Type": "application/json", "X-Perot": "1" }, body: conteudoCopia() });
      if (!r.ok) throw new Error(r.status);
      localStorage.setItem(CHAVE_COPIA, new Date().toISOString());
      return true;
    } catch (e) {
      return false; // servidor desligado ou aberto de outro jeito: tenta de novo na próxima mudança
    }
  }

  const ultimaCopia = () => localStorage.getItem(CHAVE_COPIA);

  /** Baixa a cópia como arquivo (para guardar onde quiser). */
  function baixarCopia() {
    const blob = new Blob([conteudoCopia()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `perot-copia-${hoje()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /** Lê uma cópia (texto JSON). Devolve um resumo, ou lança erro se não for uma cópia do Perot. */
  function lerCopia(texto) {
    const c = JSON.parse(texto);
    const dados = c && c.app === "Perot" ? c.dados : c;
    if (!dados || !Array.isArray(dados.notas)) throw new Error("Este arquivo não é uma cópia do Perot.");
    completar(dados);
    return {
      dados,
      salvoEm: c.salvoEm || null,
      resumo: { notas: dados.notas.length, reflexoes: dados.reflexoes.length, colheitas: dados.colheitas.length, oracoes: (dados.oracoes || []).length },
    };
  }

  /** Troca tudo pelos dados da cópia. Devolve o estado anterior, para desfazer. */
  function restaurarCopia(dados) {
    const anterior = estado;
    estado = completar(dados);
    gravar();
    return anterior;
  }

  function novoId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function hoje() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  function criar(tipo) {
    const agora = new Date().toISOString();
    const nota = {
      id: novoId(), tipo, titulo: "", data: hoje(), pregador: "", tema: "", local: "",
      corpo: "", refs: [], criadoEm: agora, atualizadoEm: agora,
    };
    estado.notas.unshift(nota);
    gravar();
    return nota;
  }

  function obter(id) {
    return estado.notas.find((n) => n.id === id) || null;
  }

  function salvar(nota) {
    nota.refs = window.PerotRefs.extrair(nota.corpo);
    nota.atualizadoEm = new Date().toISOString();
    return gravar();
  }

  function apagar(id) {
    const i = estado.notas.findIndex((n) => n.id === id);
    if (i < 0) return null;
    const [removida] = estado.notas.splice(i, 1);
    gravar();
    return { nota: removida, posicao: i };
  }

  function restaurar({ nota, posicao }) {
    estado.notas.splice(posicao, 0, nota);
    gravar();
  }

  /** Notas em ordem: data mais recente primeiro. */
  function todas() {
    return [...estado.notas].sort(
      (a, b) => b.data.localeCompare(a.data) || b.criadoEm.localeCompare(a.criadoEm)
    );
  }

  function vazia(n) {
    return !n.corpo.trim() && !n.titulo.trim() && !n.tema.trim() && !n.pregador.trim();
  }

  /** Notas que citam algo deste capítulo, com as referências que o tocam. */
  function notasDoCapitulo(livro, cap) {
    const R = window.PerotRefs;
    return todas()
      .map((n) => ({ nota: n, refs: n.refs.filter((r) => R.tocaCapitulo(r, livro, cap)) }))
      .filter((x) => x.refs.length);
  }

  // ---------- reflexões ----------

  /** O fruto do Espírito (Gálatas 5.22-23), na ordem do texto. */
  const FRUTOS = [
    ["amor", "Amor"], ["alegria", "Alegria"], ["paz", "Paz"], ["paciencia", "Paciência"],
    ["benignidade", "Benignidade"], ["bondade", "Bondade"], ["fidelidade", "Fidelidade"],
    ["mansidao", "Mansidão"], ["dominio", "Domínio próprio"],
  ];
  const nomeFruto = Object.fromEntries(FRUTOS);
  const limparFrutos = (lista) => FRUTOS.map(([id]) => id).filter((id) => (lista || []).includes(id));

  function criarReflexao({ ref, texto, fruto, frutos }) {
    const agora = new Date().toISOString();
    const r = {
      id: novoId(), ref: { livro: ref.livro, cap: ref.cap, v1: ref.v1, cap2: ref.cap2, v2: ref.v2 },
      texto: texto.trim(), fruto: (fruto || "").trim(), frutos: limparFrutos(frutos),
      data: hoje(), criadoEm: agora, atualizadoEm: agora,
    };
    estado.reflexoes.push(r);
    gravar();
    return r;
  }

  function atualizarReflexao(id, { texto, fruto, frutos, ref }) {
    const r = estado.reflexoes.find((x) => x.id === id);
    if (!r) return null;
    r.texto = texto.trim();
    r.fruto = (fruto || "").trim();
    r.frutos = limparFrutos(frutos);
    if (ref) r.ref = { livro: ref.livro, cap: ref.cap, v1: ref.v1, cap2: ref.cap2, v2: ref.v2 };
    r.atualizadoEm = new Date().toISOString();
    gravar();
    return r;
  }

  function obterReflexao(id) {
    return estado.reflexoes.find((x) => x.id === id) || null;
  }

  function apagarReflexao(id) {
    const i = estado.reflexoes.findIndex((x) => x.id === id);
    if (i < 0) return null;
    const [item] = estado.reflexoes.splice(i, 1);
    gravar();
    return { item, posicao: i };
  }

  function restaurarReflexao({ item, posicao }) {
    estado.reflexoes.splice(posicao, 0, item);
    gravar();
  }

  /** Todas as reflexões: a mais recente primeiro. */
  function todasReflexoes() {
    return [...estado.reflexoes].sort(
      (a, b) => b.data.localeCompare(a.data) || b.criadoEm.localeCompare(a.criadoEm)
    );
  }

  function reflexoesDoCapitulo(livro, cap) {
    return todasReflexoes().filter((r) => window.PerotRefs.tocaCapitulo(r.ref, livro, cap));
  }

  // ---------- ligações entre versículos ----------

  const copiarRef = (r) => ({ livro: r.livro, cap: r.cap, v1: r.v1, cap2: r.cap2, v2: r.v2 });

  function criarLigacao({ de, para, comentario }) {
    const l = { id: novoId(), de: copiarRef(de), para: copiarRef(para), comentario: (comentario || "").trim(), criadoEm: new Date().toISOString() };
    estado.ligacoes.push(l);
    gravar();
    return l;
  }

  function apagarLigacao(id) {
    const i = estado.ligacoes.findIndex((x) => x.id === id);
    if (i < 0) return null;
    const [item] = estado.ligacoes.splice(i, 1);
    gravar();
    return { item, posicao: i };
  }

  function restaurarLigacao({ item, posicao }) {
    estado.ligacoes.splice(posicao, 0, item);
    gravar();
  }

  const todasLigacoes = () => [...estado.ligacoes];

  /** Ligações que tocam este versículo, já apontando para "o outro lado". */
  function ligacoesDoVersiculo(livro, cap, v) {
    const R = window.PerotRefs;
    const saida = [];
    for (const l of estado.ligacoes) {
      if (R.inclui(l.de, livro, cap, v)) saida.push({ ligacao: l, outro: l.para });
      else if (R.inclui(l.para, livro, cap, v)) saida.push({ ligacao: l, outro: l.de });
    }
    return saida;
  }

  // ---------- colheitas ----------

  function criarColheita(titulo) {
    const agora = new Date().toISOString();
    const c = { id: novoId(), titulo: (titulo || "").trim(), descricao: "", refs: [], itens: [], criadoEm: agora, atualizadoEm: agora };
    estado.colheitas.unshift(c);
    gravar();
    return c;
  }

  const obterColheita = (id) => estado.colheitas.find((c) => c.id === id) || null;

  function salvarColheita(c) {
    c.refs = window.PerotRefs.extrair(c.descricao || "");
    c.atualizadoEm = new Date().toISOString();
    return gravar();
  }

  function apagarColheita(id) {
    const i = estado.colheitas.findIndex((c) => c.id === id);
    if (i < 0) return null;
    const [item] = estado.colheitas.splice(i, 1);
    gravar();
    return { item, posicao: i };
  }

  function restaurarColheita({ item, posicao }) {
    estado.colheitas.splice(posicao, 0, item);
    gravar();
  }

  function todasColheitas() {
    return [...estado.colheitas].sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm));
  }

  function mesmoItem(a, b) {
    if (a.tipo !== b.tipo) return false;
    return a.tipo === "versiculo" ? window.PerotRefs.chave(a.ref) === window.PerotRefs.chave(b.ref) : a.id === b.id;
  }

  /** Adiciona um item à colheita. Devolve false se ele já estava lá. */
  function adicionarItem(colheitaId, item) {
    const c = obterColheita(colheitaId);
    if (!c) return false;
    const novo = item.tipo === "versiculo" ? { tipo: "versiculo", ref: copiarRef(item.ref) } : { tipo: item.tipo, id: item.id };
    if (c.itens.some((x) => mesmoItem(x, novo))) return false;
    c.itens.push(novo);
    salvarColheita(c);
    return true;
  }

  function removerItem(colheitaId, indice) {
    const c = obterColheita(colheitaId);
    if (!c) return;
    c.itens.splice(indice, 1);
    salvarColheita(c);
  }

  function moverItem(colheitaId, indice, passo) {
    const c = obterColheita(colheitaId);
    const destino = indice + passo;
    if (!c || destino < 0 || destino >= c.itens.length) return;
    [c.itens[indice], c.itens[destino]] = [c.itens[destino], c.itens[indice]];
    salvarColheita(c);
  }

  /** Colheitas que já contêm este item. */
  function colheitasCom(item) {
    return estado.colheitas.filter((c) => c.itens.some((x) => mesmoItem(x, item)));
  }

  // ---------- orações ----------
  // { id, texto, refs (citadas no texto), ref (versículo onde foi feita, opcional),
  //   data, respondidaEm, resposta, criadoEm, atualizadoEm }

  function criarOracao({ texto, ref }) {
    const agora = new Date().toISOString();
    const o = {
      id: novoId(), texto: texto.trim(), refs: window.PerotRefs.extrair(texto),
      ref: ref ? copiarRef(ref) : null, data: hoje(), respondidaEm: null, resposta: "",
      criadoEm: agora, atualizadoEm: agora,
    };
    estado.oracoes.unshift(o);
    gravar();
    return o;
  }

  const obterOracao = (id) => estado.oracoes.find((o) => o.id === id) || null;

  function atualizarOracao(id, campos) {
    const o = obterOracao(id);
    if (!o) return null;
    if ("texto" in campos) { o.texto = campos.texto.trim(); o.refs = window.PerotRefs.extrair(o.texto); }
    if ("resposta" in campos) o.resposta = (campos.resposta || "").trim();
    if ("respondida" in campos) o.respondidaEm = campos.respondida ? o.respondidaEm || hoje() : null;
    o.atualizadoEm = new Date().toISOString();
    gravar();
    return o;
  }

  function apagarOracao(id) {
    const i = estado.oracoes.findIndex((o) => o.id === id);
    if (i < 0) return null;
    const [item] = estado.oracoes.splice(i, 1);
    gravar();
    return { item, posicao: i };
  }

  function restaurarOracao({ item, posicao }) {
    estado.oracoes.splice(posicao, 0, item);
    gravar();
  }

  /** Orações: primeiro as que esperam resposta (mais novas antes), depois as respondidas. */
  function todasOracoes() {
    const abertas = estado.oracoes.filter((o) => !o.respondidaEm).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
    const respondidas = estado.oracoes.filter((o) => o.respondidaEm).sort((a, b) => b.respondidaEm.localeCompare(a.respondidaEm));
    return [...abertas, ...respondidas];
  }

  const refsDaOracao = (o) => (o.ref ? [o.ref, ...o.refs] : o.refs);

  function oracoesDoVersiculo(livro, cap, v) {
    const R = window.PerotRefs;
    return todasOracoes().filter((o) => refsDaOracao(o).some((r) => R.inclui(r, livro, cap, v)));
  }

  // ---------- revisitar ----------
  // Cada versículo com reflexão volta de tempos em tempos (repetição espaçada):
  // 3 dias, 1 semana, 3 semanas, 2 meses, 5 meses, 1 ano depois da última vez.
  // estado.revisitas[chave] = { nivel, ultima: "AAAA-MM-DD", parado }

  const INTERVALOS = [3, 7, 21, 60, 150, 365];
  const diasEntre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
  const somarDias = (iso, n) => {
    const d = new Date(iso + "T12:00:00");
    d.setDate(d.getDate() + n);
    return d.toISOString().slice(0, 10);
  };

  /** Versículos que já é hora de revisitar (no máximo `limite`), os mais atrasados primeiro. */
  function paraRevisitar(limite = 3, dia = hoje()) {
    const R = window.PerotRefs;
    const porVersiculo = new Map();
    for (const r of estado.reflexoes) {
      const k = R.chave(r.ref);
      const atual = porVersiculo.get(k);
      if (!atual || r.data > atual.ultimaReflexao.data) porVersiculo.set(k, { chave: k, ref: r.ref, ultimaReflexao: r, total: (atual?.total || 0) + 1 });
      else atual.total++;
    }
    const saida = [];
    for (const item of porVersiculo.values()) {
      const rev = estado.revisitas[item.chave] || { nivel: 0, ultima: null, parado: false };
      if (rev.parado) continue;
      const ultima = rev.ultima && rev.ultima > item.ultimaReflexao.data ? rev.ultima : item.ultimaReflexao.data;
      const quando = somarDias(ultima, INTERVALOS[Math.min(rev.nivel, INTERVALOS.length - 1)]);
      if (quando <= dia) saida.push({ ...item, atraso: diasEntre(quando, dia), desde: diasEntre(item.ultimaReflexao.data, dia) });
    }
    return saida.sort((a, b) => b.atraso - a.atraso).slice(0, limite);
  }

  /** Marca a revisita: "reli" (avança o intervalo) ou "parar" (não volta mais). */
  function marcarRevisita(chave, acao) {
    const rev = estado.revisitas[chave] || { nivel: 0, ultima: null, parado: false };
    if (acao === "parar") rev.parado = true;
    else { rev.nivel++; rev.ultima = hoje(); }
    estado.revisitas[chave] = rev;
    gravar();
  }

  /** "Neste dia": reflexões, notas e orações de anos anteriores na mesma data. */
  function nesteDia(dia = hoje()) {
    const md = dia.slice(5);
    const ano = dia.slice(0, 4);
    const igual = (d) => d && d.slice(5) === md && d.slice(0, 4) < ano;
    return {
      reflexoes: estado.reflexoes.filter((r) => igual(r.data)),
      notas: estado.notas.filter((n) => igual(n.data)),
      oracoes: estado.oracoes.filter((o) => igual(o.data)),
    };
  }

  // ---------- grifos ----------
  // estado.cores   = [ { id, nome, cor: "#rrggbb", significado } ]
  // estado.trechos = [ { id, livro, cap, de: [v, c], ate: [v, c], cor, em } ]
  //
  // Um grifo é um trecho livre do texto: começa no caractere c do versículo v e vai até
  // (sem incluir) o ponto "ate". Pode começar no meio de um versículo e acabar no meio de outro.
  // O fim de um versículo é guardado como o começo do seguinte ([v + 1, 0]), para que cada
  // trecho tenha um jeito só de ser escrito. Trechos da mesma cor que se tocam viram um só;
  // trechos de cores diferentes podem se sobrepor (as cores aparecem uma sobre a outra).

  const todasCores = () => estado.cores;
  const obterCor = (id) => estado.cores.find((c) => c.id === id) || null;
  const cmpPos = (a, b) => a[0] - b[0] || a[1] - b[1];
  const minPos = (a, b) => (cmpPos(a, b) <= 0 ? a : b);
  const maxPos = (a, b) => (cmpPos(a, b) >= 0 ? a : b);

  function tamanhoVerso(livro, cap, v) {
    const t = window.PerotTexto && window.PerotTexto.capitulo(livro, cap);
    return t && typeof t[v - 1] === "string" ? t[v - 1].length : null;
  }

  /** Põe a posição no jeito único de escrever: o fim de um versículo vira [v + 1, 0]. */
  function normalizar(livro, cap, pos) {
    let [v, c] = [Math.max(1, Math.floor(pos[0])), Math.max(0, Math.floor(pos[1]))];
    const n = tamanhoVerso(livro, cap, v);
    if (n !== null && c >= n) { v += 1; c = 0; }
    return [v, c];
  }

  const doCapitulo = (livro, cap) => (t) => t.livro === livro && t.cap === cap;
  const sobrepoe = (t, de, ate) => cmpPos(t.de, ate) < 0 && cmpPos(t.ate, de) > 0;

  /** Trechos grifados de um capítulo (só os de cores que ainda existem). */
  function grifosDoCapitulo(livro, cap) {
    return estado.trechos.filter((t) => t.livro === livro && t.cap === cap && obterCor(t.cor));
  }

  /** Este trecho está todo grifado desta cor? */
  function trechoCoberto(livro, cap, de, ate, cor) {
    de = normalizar(livro, cap, de);
    ate = normalizar(livro, cap, ate);
    return estado.trechos.some((t) => t.livro === livro && t.cap === cap && t.cor === cor &&
      cmpPos(t.de, de) <= 0 && cmpPos(t.ate, ate) >= 0);
  }

  function somar(livro, cap, de, ate, cor) {
    let novo = { id: novoId(), livro, cap, de, ate, cor, em: new Date().toISOString() };
    estado.trechos = estado.trechos.filter((t) => {
      // mesma cor encostando ou sobrepondo: junta tudo num trecho só
      if (t.livro !== livro || t.cap !== cap || t.cor !== cor) return true;
      if (cmpPos(t.de, novo.ate) > 0 || cmpPos(t.ate, novo.de) < 0) return true;
      novo = { ...novo, de: minPos(t.de, novo.de), ate: maxPos(t.ate, novo.ate), em: t.em < novo.em ? t.em : novo.em };
      return false;
    });
    estado.trechos.push(novo);
  }

  /** Tira o grifo de [de, ate). cor = null tira todas as cores. */
  function subtrair(livro, cap, de, ate, cor) {
    const saida = [];
    for (const t of estado.trechos) {
      if (t.livro !== livro || t.cap !== cap || (cor && t.cor !== cor) || !sobrepoe(t, de, ate)) { saida.push(t); continue; }
      if (cmpPos(t.de, de) < 0) saida.push({ ...t, id: novoId(), ate: de });
      if (cmpPos(t.ate, ate) > 0) saida.push({ ...t, id: novoId(), de: ate });
    }
    estado.trechos = saida;
  }

  /**
   * Grifa um trecho livre (ou tira o grifo, se ele já está todo desta cor).
   * Devolve "grifou", "tirou" ou null (trecho vazio).
   */
  function alternarTrecho(livro, cap, de, ate, cor) {
    if (!obterCor(cor)) return null;
    de = normalizar(livro, cap, de);
    ate = normalizar(livro, cap, ate);
    if (cmpPos(de, ate) >= 0) return null;
    const coberto = trechoCoberto(livro, cap, de, ate, cor);
    if (coberto) subtrair(livro, cap, de, ate, cor);
    else somar(livro, cap, de, ate, cor);
    gravar();
    return coberto ? "tirou" : "grifou";
  }

  /** Versículos inteiros como trechos: [1, 2, 3, 7] → [1:0–4:0] e [7:0–8:0]. */
  function trechosDeVersos(versos) {
    const ordem = [...new Set(versos)].sort((a, b) => a - b);
    const grupos = [];
    for (const v of ordem) {
      const ultimo = grupos[grupos.length - 1];
      if (ultimo && ultimo.ate[0] === v) ultimo.ate = [v + 1, 0];
      else grupos.push({ de: [v, 0], ate: [v + 1, 0] });
    }
    return grupos;
  }

  /** Grifa (ou tira) uma cor de versículos inteiros. Se todos já têm a cor, ela sai de todos. */
  function alternarGrifo(livro, cap, versos, cor) {
    if (!obterCor(cor) || !versos.length) return null;
    const grupos = trechosDeVersos(versos);
    const todosTem = grupos.every((g) => trechoCoberto(livro, cap, g.de, g.ate, cor));
    for (const g of grupos) {
      if (todosTem) subtrair(livro, cap, g.de, g.ate, cor);
      else somar(livro, cap, g.de, g.ate, cor);
    }
    gravar();
    return todosTem ? "tirou" : "grifou";
  }

  /** Estes versículos estão todos inteiros desta cor? */
  function versosCobertos(livro, cap, versos, cor) {
    return versos.length > 0 && trechosDeVersos(versos).every((g) => trechoCoberto(livro, cap, g.de, g.ate, cor));
  }

  /** Cores que tocam um versículo (mesmo que só um pedaço dele), na ordem em que foram grifadas. */
  function grifosDoVersiculo(livro, cap, v) {
    const lista = grifosDoCapitulo(livro, cap)
      .filter((t) => sobrepoe(t, [v, 0], [v + 1, 0]))
      .sort((a, b) => (a.em < b.em ? -1 : a.em > b.em ? 1 : 0));
    return [...new Set(lista.map((t) => t.cor))];
  }

  const copiaTrechos = () => estado.trechos.map((t) => ({ ...t, de: [...t.de], ate: [...t.ate] }));

  /** Tira todos os grifos destes versículos. Devolve o que havia, para desfazer. */
  function limparGrifos(livro, cap, versos) {
    const antes = copiaTrechos();
    trechosDeVersos(versos).forEach((g) => subtrair(livro, cap, g.de, g.ate, null));
    gravar();
    return antes;
  }

  /** Tira todos os grifos de um trecho livre. Devolve o que havia, para desfazer. */
  function limparTrecho(livro, cap, de, ate) {
    const antes = copiaTrechos();
    subtrair(livro, cap, normalizar(livro, cap, de), normalizar(livro, cap, ate), null);
    gravar();
    return antes;
  }

  function restaurarGrifos(antes) {
    estado.trechos = antes;
    gravar();
  }

  /** Todos os trechos grifados, na ordem da Bíblia. */
  function todosGrifos() {
    const ordem = Object.fromEntries(window.PerotLivros.livros.map((l, i) => [l.id, i]));
    return estado.trechos
      .filter((t) => obterCor(t.cor) && t.livro in ordem)
      .sort((a, b) => ordem[a.livro] - ordem[b.livro] || a.cap - b.cap || cmpPos(a.de, b.de) || cmpPos(a.ate, b.ate));
  }

  /** Quantos trechos usam cada cor. */
  function contagemPorCor() {
    const c = {};
    for (const t of estado.trechos) c[t.cor] = (c[t.cor] || 0) + 1;
    return c;
  }

  function atualizarCor(id, campos) {
    const c = obterCor(id);
    if (!c) return null;
    if ("significado" in campos) c.significado = String(campos.significado || "").slice(0, 120);
    if ("traco" in campos && TRACOS.includes(campos.traco)) c.traco = campos.traco;
    if ("nome" in campos && String(campos.nome).trim()) c.nome = String(campos.nome).trim().slice(0, 40);
    gravar();
    return c;
  }

  function criarCor(cor, significado, traco) {
    const c = { id: "c" + novoId(), nome: "Cor " + (estado.cores.length + 1), cor, traco: TRACOS.includes(traco) ? traco : "marca", significado: String(significado || "").trim().slice(0, 120) };
    estado.cores.push(c);
    gravar();
    return c;
  }

  /** Só apaga uma cor que não grifa nenhum trecho. */
  function apagarCor(id) {
    if (contagemPorCor()[id]) return false;
    const i = estado.cores.findIndex((c) => c.id === id);
    if (i < 0) return false;
    estado.cores.splice(i, 1);
    gravar();
    return true;
  }

  // ---------- marcações do leitor ----------

  /** Todas as referências guardadas no Perot, de qualquer origem. */
  function todasAsRefs() {
    const refs = [];
    estado.notas.forEach((n) => refs.push(...n.refs));
    estado.reflexoes.forEach((r) => refs.push(r.ref));
    estado.ligacoes.forEach((l) => refs.push(l.de, l.para));
    estado.oracoes.forEach((o) => refs.push(...refsDaOracao(o)));
    estado.colheitas.forEach((c) => {
      refs.push(...(c.refs || []));
      c.itens.forEach((i) => i.tipo === "versiculo" && refs.push(i.ref));
    });
    return refs;
  }

  /** Quantas marcações tocam cada livro (para marcar o índice do leitor). */
  function contagemPorLivro() {
    const c = {};
    todasAsRefs().forEach((r) => (c[r.livro] = (c[r.livro] || 0) + 1));
    return c;
  }

  /** Capítulos de um livro que têm alguma marcação. */
  function capitulosMarcados(livro) {
    const caps = new Set();
    todasAsRefs().forEach((r) => {
      if (r.livro === livro) for (let c = r.cap; c <= r.cap2; c++) caps.add(c);
    });
    return caps;
  }

  /** Tudo, só para leitura (usado pela busca e pelo mapa). */
  const tudo = () => estado;

  window.PerotDados = {
    criar, obter, salvar, apagar, restaurar, todas, vazia, notasDoCapitulo,
    criarReflexao, atualizarReflexao, obterReflexao, apagarReflexao, restaurarReflexao,
    todasReflexoes, reflexoesDoCapitulo,
    criarLigacao, apagarLigacao, restaurarLigacao, todasLigacoes, ligacoesDoVersiculo,
    criarColheita, obterColheita, salvarColheita, apagarColheita, restaurarColheita, todasColheitas,
    adicionarItem, removerItem, moverItem, colheitasCom,
    contagemPorLivro, capitulosMarcados, tudo, FRUTOS, nomeFruto,
    criarOracao, obterOracao, atualizarOracao, apagarOracao, restaurarOracao, todasOracoes,
    oracoesDoVersiculo, refsDaOracao,
    paraRevisitar, marcarRevisita, nesteDia,
    todasCores, obterCor, grifosDoVersiculo, grifosDoCapitulo, alternarGrifo, versosCobertos,
    alternarTrecho, trechoCoberto, limparGrifos, limparTrecho, restaurarGrifos,
    todosGrifos, contagemPorCor, atualizarCor, criarCor, apagarCor,
    enviarCopia, ultimaCopia, baixarCopia, lerCopia, restaurarCopia, copiaAutomatica,
  };
})();
