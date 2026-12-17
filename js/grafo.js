/*
 * Perot — mapa em grafo (bolinhas e ligações), no espírito do grafo do Obsidian.
 *
 * Bolinhas (nós):
 *   versículo  cada referência citada em algum lugar
 *   nota       notas de culto, estudo ou pessoais
 *   reflexão   cada "como isso falou comigo hoje"
 *   colheita   cada estudo montado
 *   fruto      cada fruto do Espírito marcado em alguma reflexão (Gl 5.22-23)
 *
 * Linhas (arestas):
 *   nota → versículos que ela cita
 *   reflexão → versículo dela
 *   colheita → notas, reflexões e versículos que ela reúne
 *   versículo ↔ versículo ligados por você (linha mais forte)
 *   versículo ↔ versículo do mesmo trecho (ex.: Jo 15.2 está dentro de Jo 15.1-8; linha fraca)
 *
 * Sem bibliotecas: uma simulação de forças simples desenhada num <canvas>.
 */
(function () {
  const R = window.PerotRefs;
  const D = window.PerotDados;

  // ---------------------------------------------------------------------
  // 1. montar os nós e as arestas a partir dos dados
  // ---------------------------------------------------------------------
  function construir() {
    const dados = D.tudo();
    const nos = new Map();
    const arestas = [];
    const vistas = new Set();

    const no = (id, tipo, rotulo, alvo) => {
      if (!nos.has(id)) nos.set(id, { id, tipo, rotulo, alvo, grau: 0, x: 0, y: 0, vx: 0, vy: 0, fx: null, fy: null });
      return nos.get(id);
    };
    const ligar = (a, b, tipo = "normal") => {
      if (!a || !b || a === b) return;
      const k = a < b ? `${a}|${b}` : `${b}|${a}`;
      if (vistas.has(k)) return;
      vistas.add(k);
      arestas.push({ a, b, tipo });
    };
    const noRef = (r) => no(`r:${R.chave(r)}`, "versiculo", R.rotuloCurto(r), { ref: r }).id;
    const resumo = (s, n = 42) => {
      const t = String(s || "").replace(/\s+/g, " ").trim();
      return t.length > n ? t.slice(0, n - 1) + "…" : t;
    };

    for (const n of dados.notas) {
      const id = no(`n:${n.id}`, "nota", n.tema || n.titulo || "Sem tema", { notaId: n.id }).id;
      n.refs.forEach((r) => ligar(id, noRef(r)));
    }
    for (const r of dados.reflexoes) {
      const id = no(`f:${r.id}`, "reflexao", resumo(r.texto), { reflexaoId: r.id }).id;
      ligar(id, noRef(r.ref));
      // fruto do Espírito marcado: uma bolinha por fruto, ligada às reflexões que o tocam
      (r.frutos || []).forEach((f) => ligar(id, no(`e:${f}`, "fruto", D.nomeFruto[f], { fruto: f }).id));
    }
    for (const l of dados.ligacoes) ligar(noRef(l.de), noRef(l.para), "ligacao");
    for (const c of dados.colheitas) {
      const id = no(`c:${c.id}`, "colheita", c.titulo || "Colheita sem título", { colheitaId: c.id }).id;
      (c.refs || []).forEach((r) => ligar(id, noRef(r)));
      for (const it of c.itens) {
        if (it.tipo === "versiculo") ligar(id, noRef(it.ref));
        else if (nos.has(`${it.tipo === "nota" ? "n" : "f"}:${it.id}`)) ligar(id, `${it.tipo === "nota" ? "n" : "f"}:${it.id}`);
      }
    }

    // versículos do mesmo trecho
    const refs = [...nos.values()].filter((n) => n.tipo === "versiculo");
    for (let i = 0; i < refs.length; i++)
      for (let j = i + 1; j < refs.length; j++)
        if (R.sobrepoe(refs[i].alvo.ref, refs[j].alvo.ref)) ligar(refs[i].id, refs[j].id, "trecho");

    for (const e of arestas) { nos.get(e.a).grau++; nos.get(e.b).grau++; }
    return { nos: [...nos.values()], arestas };
  }

  // ---------------------------------------------------------------------
  // 2. simulação + desenho + toque/mouse
  // ---------------------------------------------------------------------
  const RAIO_BASE = { versiculo: 3.5, nota: 5, reflexao: 4, colheita: 7, fruto: 6 };
  const MOLA = { normal: 55, trecho: 35, ligacao: 70 };

  function lerCores() {
    const css = getComputedStyle(document.documentElement);
    const v = (n) => css.getPropertyValue(n).trim();
    return {
      versiculo: v("--roma"), nota: v("--folha"), reflexao: v("--figo"), colheita: v("--trigo"), fruto: v("--oliva"),
      linha: v("--linha"), linhaForte: v("--tinta-suave"), texto: v("--tinta"), fundo: v("--papel"),
      destaque: v("--roma"),
    };
  }

  /**
   * Monta o mapa num <canvas>.
   * opcoes: { tipos: Set de tipos visíveis, focoId, aoSelecionar(no|null), aoAbrir(no) }
   */
  function montar(canvas, opcoes) {
    const { nos: todosNos, arestas: todasArestas } = construir();
    const porId = new Map(todosNos.map((n) => [n.id, n]));
    const ctx = canvas.getContext("2d");
    let cores = lerCores();

    // posições iniciais: espiral, para começar organizado
    todosNos.forEach((n, i) => {
      const ang = i * 2.39996;
      const raio = 12 * Math.sqrt(i + 1);
      n.x = Math.cos(ang) * raio;
      n.y = Math.sin(ang) * raio;
    });

    let tipos = new Set(opcoes.tipos);
    let nos = [];
    let arestas = [];
    let vizinhos = new Map();
    function filtrar() {
      nos = todosNos.filter((n) => tipos.has(n.tipo));
      const visivel = new Set(nos.map((n) => n.id));
      arestas = todasArestas.filter((e) => visivel.has(e.a) && visivel.has(e.b));
      vizinhos = new Map(nos.map((n) => [n.id, new Set()]));
      arestas.forEach((e) => { vizinhos.get(e.a).add(e.b); vizinhos.get(e.b).add(e.a); });
      if (selecionado && !visivel.has(selecionado.id)) selecionar(null);
    }

    let selecionado = null;
    let sobre = null;
    let zoom = 1;
    let panX = 0;
    let panY = 0;
    let alpha = 1;
    let largura = 0;
    let altura = 0;
    let dpr = 1;
    let quadro = null;
    let ativo = true;

    const raio = (n) => RAIO_BASE[n.tipo] + Math.min(9, Math.sqrt(n.grau) * 1.7);

    function passo() {
      const k = alpha;
      // repulsão entre todas as bolinhas
      for (let i = 0; i < nos.length; i++) {
        const a = nos[i];
        for (let j = i + 1; j < nos.length; j++) {
          const b = nos[j];
          let dx = b.x - a.x;
          let dy = b.y - a.y;
          let d2 = dx * dx + dy * dy;
          if (d2 > 160000) continue;
          if (d2 < 0.01) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d2 = 0.5; }
          const f = (900 * k) / d2;
          const d = Math.sqrt(d2);
          const fx = (dx / d) * f;
          const fy = (dy / d) * f;
          a.vx -= fx; a.vy -= fy;
          b.vx += fx; b.vy += fy;
        }
      }
      // ligações puxam como molas
      for (const e of arestas) {
        const a = porId.get(e.a);
        const b = porId.get(e.b);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
        const f = ((d - MOLA[e.tipo]) / d) * 0.06 * k;
        a.vx += dx * f; a.vy += dy * f;
        b.vx -= dx * f; b.vy -= dy * f;
      }
      // leve puxão para o centro e atrito
      for (const n of nos) {
        n.vx -= n.x * 0.006 * k;
        n.vy -= n.y * 0.006 * k;
        if (n.fx !== null) { n.x = n.fx; n.y = n.fy; n.vx = n.vy = 0; continue; }
        n.vx *= 0.6; n.vy *= 0.6;
        n.x += Math.max(-30, Math.min(30, n.vx));
        n.y += Math.max(-30, Math.min(30, n.vy));
      }
      alpha *= 0.985;
    }

    function desenhar() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, largura, altura);
      ctx.translate(largura / 2 + panX, altura / 2 + panY);
      ctx.scale(zoom, zoom);

      const foco = selecionado || sobre;
      const perto = foco ? vizinhos.get(foco.id) || new Set() : null;

      // arestas
      for (const e of arestas) {
        const a = porId.get(e.a);
        const b = porId.get(e.b);
        const ligadaAoFoco = foco && (e.a === foco.id || e.b === foco.id);
        ctx.globalAlpha = foco && !ligadaAoFoco ? 0.12 : e.tipo === "trecho" ? 0.5 : 1;
        ctx.strokeStyle = ligadaAoFoco ? cores.destaque : e.tipo === "ligacao" ? cores.linhaForte : cores.linha;
        ctx.lineWidth = (ligadaAoFoco ? 1.8 : e.tipo === "ligacao" ? 1.6 : 1) / zoom;
        ctx.setLineDash(e.tipo === "trecho" ? [3 / zoom, 3 / zoom] : []);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // bolinhas
      for (const n of nos) {
        const destacado = !foco || n === foco || perto.has(n.id);
        ctx.globalAlpha = destacado ? 1 : 0.18;
        ctx.fillStyle = cores[n.tipo];
        ctx.beginPath();
        ctx.arc(n.x, n.y, raio(n), 0, Math.PI * 2);
        ctx.fill();
        if (n === selecionado) {
          ctx.lineWidth = 2.5 / zoom;
          ctx.strokeStyle = cores.texto;
          ctx.beginPath();
          ctx.arc(n.x, n.y, raio(n) + 3.5 / zoom, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // nomes: colheitas sempre; o resto com zoom ou perto do foco
      const tam = 12 / zoom;
      ctx.font = `600 ${tam}px Figtree, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (const n of nos) {
        const destacado = !foco || n === foco || perto.has(n.id);
        const mostrar = n === foco || (foco && perto.has(n.id)) || n.tipo === "colheita" || n.tipo === "fruto" || zoom >= 1.4 ||
          (zoom >= 0.9 && n.tipo === "versiculo" && n.grau >= 3);
        if (!mostrar) continue;
        ctx.globalAlpha = destacado ? 1 : 0.25;
        const y = n.y + raio(n) + 3 / zoom;
        ctx.lineWidth = 3 / zoom;
        ctx.strokeStyle = cores.fundo;
        ctx.strokeText(n.rotulo, n.x, y);
        ctx.fillStyle = cores.texto;
        ctx.fillText(n.rotulo, n.x, y);
      }
      ctx.globalAlpha = 1;
    }

    // só redesenha quando algo mudou (economiza bateria no celular)
    let sujo = true;
    function laco() {
      if (!ativo) return;
      if (alpha > 0.004 || arrastando) { passo(); sujo = true; }
      if (seguir && alpha > 0.004) { ({ x: panX, y: panY } = posAlvo(seguir)); sujo = true; }
      if (deslize) {
        const t = Math.min(1, (performance.now() - deslize.t0) / 350);
        const e = 1 - Math.pow(1 - t, 3);
        panX = deslize.de.x + (deslize.para.x - deslize.de.x) * e;
        panY = deslize.de.y + (deslize.para.y - deslize.de.y) * e;
        if (t === 1) deslize = null;
        sujo = true;
      }
      if (sujo) { desenhar(); sujo = false; }
      quadro = requestAnimationFrame(laco);
    }
    ["pointerdown", "pointermove", "pointerup", "wheel"].forEach((ev) =>
      canvas.addEventListener(ev, () => (sujo = true), { passive: true })
    );

    // ---------- tamanho ----------
    function ajustar() {
      const r = canvas.getBoundingClientRect();
      dpr = window.devicePixelRatio || 1;
      largura = r.width;
      altura = r.height;
      canvas.width = Math.round(largura * dpr);
      canvas.height = Math.round(altura * dpr);
      sujo = true;
    }
    const observador = new ResizeObserver(ajustar);
    observador.observe(canvas);
    ajustar();

    // ---------- coordenadas ----------
    function paraMundo(px, py) {
      const r = canvas.getBoundingClientRect();
      return {
        x: (px - r.left - largura / 2 - panX) / zoom,
        y: (py - r.top - altura / 2 - panY) / zoom,
      };
    }
    function acharNo(px, py) {
      const p = paraMundo(px, py);
      let melhor = null;
      let melhorD = Infinity;
      for (const n of nos) {
        const d = Math.hypot(n.x - p.x, n.y - p.y);
        if (d < raio(n) + 8 / zoom && d < melhorD) { melhor = n; melhorD = d; }
      }
      return melhor;
    }
    function zoomEm(px, py, fator) {
      const r = canvas.getBoundingClientRect();
      const cx = px - r.left - largura / 2;
      const cy = py - r.top - altura / 2;
      const novo = Math.max(0.2, Math.min(5, zoom * fator));
      const mx = (cx - panX) / zoom;
      const my = (cy - panY) / zoom;
      zoom = novo;
      panX = cx - mx * zoom;
      panY = cy - my * zoom;
    }

    function selecionar(n) {
      selecionado = n;
      sujo = true;
      opcoes.aoSelecionar && opcoes.aoSelecionar(n);
      if (n) deslizarPara(n);
    }

    // posição em que a bolinha escolhida fica: no alto, acima do cartão de detalhes
    const posAlvo = (n) => ({ x: -n.x * zoom, y: -n.y * zoom - altura * 0.22 });

    function centralizar(n) {
      if (!n) return;
      ({ x: panX, y: panY } = posAlvo(n));
    }

    let deslize = null;
    let seguir = null; // bolinha que a câmera acompanha enquanto o mapa assenta
    function deslizarPara(n) {
      const alvo = posAlvo(n);
      const p = paraTela(n);
      // só move se a bolinha estiver longe do lugar ideal
      if (Math.abs(p.y - (altura / 2 - altura * 0.22)) < altura * 0.12 && Math.abs(p.x - largura / 2) < largura * 0.3) return;
      const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduzir) { panX = alvo.x; panY = alvo.y; sujo = true; return; }
      deslize = { de: { x: panX, y: panY }, para: alvo, t0: performance.now() };
    }
    function paraTela(n) {
      return { x: largura / 2 + panX + n.x * zoom, y: altura / 2 + panY + n.y * zoom };
    }

    // ---------- toque e mouse ----------
    const ponteiros = new Map();
    let arrastando = null;
    let inicio = null;
    let moveu = 0;
    let pinca = null;
    let ultimoClique = { no: null, t: 0 };

    canvas.addEventListener("pointerdown", (e) => {
      canvas.setPointerCapture(e.pointerId);
      ponteiros.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ponteiros.size === 2) {
        const [p1, p2] = [...ponteiros.values()];
        pinca = { d: Math.hypot(p1.x - p2.x, p1.y - p2.y), z: zoom };
        if (arrastando) { arrastando.fx = arrastando.fy = null; arrastando = null; }
        return;
      }
      deslize = null;
      seguir = null;
      inicio = { x: e.clientX, y: e.clientY, panX, panY };
      moveu = 0;
      const n = acharNo(e.clientX, e.clientY);
      if (n) {
        arrastando = n;
        n.fx = n.x;
        n.fy = n.y;
      }
    });

    canvas.addEventListener("pointermove", (e) => {
      if (!ponteiros.has(e.pointerId)) {
        // mouse passando por cima
        const n = acharNo(e.clientX, e.clientY);
        if (n !== sobre) { sobre = n; canvas.style.cursor = n ? "pointer" : "grab"; }
        return;
      }
      ponteiros.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinca && ponteiros.size === 2) {
        const [p1, p2] = [...ponteiros.values()];
        const d = Math.hypot(p1.x - p2.x, p1.y - p2.y);
        zoomEm((p1.x + p2.x) / 2, (p1.y + p2.y) / 2, (pinca.z * (d / pinca.d)) / zoom);
        return;
      }
      if (!inicio) return;
      moveu = Math.max(moveu, Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y));
      if (arrastando) {
        if (moveu > 4) {
          const p = paraMundo(e.clientX, e.clientY);
          arrastando.fx = p.x;
          arrastando.fy = p.y;
          alpha = Math.max(alpha, 0.3);
        }
      } else {
        panX = inicio.panX + (e.clientX - inicio.x);
        panY = inicio.panY + (e.clientY - inicio.y);
        canvas.style.cursor = "grabbing";
      }
    });

    function soltar(e) {
      ponteiros.delete(e.pointerId);
      if (ponteiros.size < 2) pinca = null;
      if (!inicio) return;
      if (moveu < 6) {
        const n = arrastando || acharNo(e.clientX, e.clientY);
        const agora = performance.now();
        if (n && ultimoClique.no === n && agora - ultimoClique.t < 400) opcoes.aoAbrir && opcoes.aoAbrir(n);
        ultimoClique = { no: n, t: agora };
        selecionar(n || null);
      }
      if (arrastando) { arrastando.fx = arrastando.fy = null; arrastando = null; }
      inicio = null;
      canvas.style.cursor = "grab";
    }
    canvas.addEventListener("pointerup", soltar);
    canvas.addEventListener("pointercancel", soltar);
    canvas.addEventListener("pointerleave", () => { if (sobre) { sobre = null; } });

    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      seguir = deslize = null;
      zoomEm(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015));
    }, { passive: false });

    const tema = window.matchMedia("(prefers-color-scheme: dark)");
    const trocarTema = () => { cores = lerCores(); sujo = true; };
    tema.addEventListener("change", trocarTema);

    // ---------- início ----------
    filtrar();
    // deixa a simulação assentar antes de mostrar, para não "explodir" na tela
    for (let i = 0; i < 160; i++) passo();
    if (nos.length > 1) {
      const xs = nos.map((n) => n.x);
      const ys = nos.map((n) => n.y);
      const w = Math.max(...xs) - Math.min(...xs) + 80;
      const h = Math.max(...ys) - Math.min(...ys) + 80;
      zoom = Math.max(0.35, Math.min(1.6, Math.min(largura / w, altura / h)));
      panX = -((Math.max(...xs) + Math.min(...xs)) / 2) * zoom;
      panY = -((Math.max(...ys) + Math.min(...ys)) / 2) * zoom;
    }
    let foco = opcoes.focoId ? porId.get(opcoes.focoId) : null;
    if (!foco && opcoes.focoId && opcoes.focoId.startsWith("r:")) {
      // versículo sem bolinha própria: foca o trecho citado que o contém
      const m = opcoes.focoId.slice(2).match(/^(\w+)\.(\d+)\.(\d*)-(\d+)\.(\d*)$/);
      if (m) {
        const alvo = { livro: m[1], cap: +m[2], v1: m[3] ? +m[3] : null, cap2: +m[4], v2: m[5] ? +m[5] : null };
        foco = nos.find((n) => n.tipo === "versiculo" && R.sobrepoe(n.alvo.ref, alvo)) || null;
      }
    }
    if (foco) {
      const n = foco;
      zoom = Math.max(zoom, 1.2);
      centralizar(n);
      seguir = n;
      queueMicrotask(() => selecionar(n)); // depois que quem chamou recebeu o mapa
    }
    laco();

    return {
      total: () => nos.length,
      contagem: () => {
        const c = { versiculo: 0, nota: 0, reflexao: 0, colheita: 0, fruto: 0 };
        todosNos.forEach((n) => c[n.tipo]++);
        return c;
      },
      mostrarTipos(novos) { tipos = new Set(novos); filtrar(); alpha = Math.max(alpha, 0.4); sujo = true; },
      limparSelecao() { selecionar(null); },
      vizinhosDe: (n) => [...(vizinhos.get(n.id) || [])].map((id) => porId.get(id)),
      reorganizar() { alpha = 1; },
      destruir() {
        ativo = false;
        cancelAnimationFrame(quadro);
        observador.disconnect();
        tema.removeEventListener("change", trocarTema);
      },
    };
  }

  window.PerotGrafo = { construir, montar };
})();
