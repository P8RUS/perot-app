/*
 * Perot — a árvore da primeira página.
 *
 * "Eu sou a videira, vós os ramos" (Jo 15.5). "A palavra do nosso Deus permanece para sempre" (Is 40.8).
 *
 * As páginas da Bíblia aberta se soltam e sobem como raízes até formar o tronco; a página do meio
 * sobe pelo tronco com "EU SOU A VIDEIRA". Dos galhos pendem faixas que levam a cada parte do Perot.
 * Na copa, flores viram maçãs conforme a pessoa escreve (cada nota, reflexão, oração ou colheita).
 *
 * Estilo: gravura colorida (traço de nanquim, hachuras, cores de aquarela chapadas).
 * O desenho é gerado aqui com uma semente fixa: sai sempre igual. As cores vêm do tema (css/perot.css).
 */
(function () {
  "use strict";
  const W = 600, H = 800;

  // ---------- ferramentas de desenho ----------
  function semente(s) {
    return () => {
      s |= 0; s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const r1 = (v) => Math.round(v * 10) / 10;
  const pt = (p) => `${r1(p[0])} ${r1(p[1])}`;
  const unit = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
  const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  function bez(c, t) {
    const u = 1 - t;
    return [0, 1].map((k) => u * u * u * c[0][k] + 3 * u * u * t * c[1][k] + 3 * u * t * t * c[2][k] + t * t * t * c[3][k]);
  }
  function bezD(c, t) {
    const u = 1 - t;
    return [0, 1].map((k) => 3 * u * u * (c[1][k] - c[0][k]) + 6 * u * t * (c[2][k] - c[1][k]) + 3 * t * t * (c[3][k] - c[2][k]));
  }
  // curva suave pelos pontos (Catmull-Rom)
  function suave(p, fechado) {
    const n = p.length;
    const get = (i) => (fechado ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]);
    let d = `M${pt(p[0])}`;
    for (let i = 0; i < (fechado ? n : n - 1); i++) {
      const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
      d += `C${pt([p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6])} ${pt([p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6])} ${pt(p2)}`;
    }
    return d + (fechado ? "Z" : "");
  }
  const semM = (d) => d.replace(/^M[^C]+/, "");
  const LUZ = unit([-0.55, -0.85]); // a luz vem de cima, à esquerda

  // ---------- galho com espessura, contorno e hachura de gravura ----------
  // ini: onde o contorno começa (0 a 1). O começo do galho fica escondido dentro do tronco
  // (ou do galho de onde sai); o traço só aparece de onde ele sai para fora, sem emenda.
  function galho(c, w0, w1, al, ini = 0) {
    const n = 24, esq = [], dir = [], amostras = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = bez(c, t), d = unit(bezD(c, t)), nr = [-d[1], d[0]];
      const w = ((w0 + (w1 - w0) * Math.pow(t, 0.8)) * (1 + (al() - 0.5) * 0.1)) / 2;
      esq.push([p[0] + nr[0] * w, p[1] + nr[1] * w]);
      dir.push([p[0] - nr[0] * w, p[1] - nr[1] * w]);
      amostras.push({ p, d, nr, w });
    }
    const fim = amostras[n];
    const bico = [fim.p[0] + fim.d[0] * w1 * 0.5, fim.p[1] + fim.d[1] * w1 * 0.5];
    const forma = `${suave(esq)}L${pt(bico)}L${pt(dir[n])}${semM(suave(dir.slice().reverse()))}Z`;
    const i0 = Math.round(ini * n);
    const lados = `${suave(esq.slice(i0))}L${pt(bico)}L${pt(dir[n])}${semM(suave(dir.slice(i0).reverse()))}`;

    // hachura no lado da sombra, traços inclinados como numa gravura
    let hach = "";
    const comp = Math.hypot(c[3][0] - c[0][0], c[3][1] - c[0][1]);
    const passos = Math.max(6, Math.round(comp / 3.2));
    for (let i = 0; i <= passos; i++) {
      const t = i / passos, p = bez(c, t), d = unit(bezD(c, t));
      let nr = [-d[1], d[0]];
      if (nr[0] * LUZ[0] + nr[1] * LUZ[1] > 0) nr = [-nr[0], -nr[1]];
      const w = (w0 + (w1 - w0) * Math.pow(t, 0.8)) / 2;
      const a = 0.05 + al() * 0.25, b = 0.85 + al() * 0.12;
      const inc = w * 0.35;
      if (t >= ini) hach += `M${pt([p[0] + nr[0] * w * a - d[0] * inc, p[1] + nr[1] * w * a - d[1] * inc])}L${pt([p[0] + nr[0] * w * b, p[1] + nr[1] * w * b])}`;
    }
    // veios da casca ao comprido
    let casca = "";
    if (w0 > 14) {
      for (const f of [-0.6, -0.25, 0.1, 0.42]) {
        const t0 = al() * 0.3, t1 = 0.55 + al() * 0.45, pts = [];
        for (let k = 0; k <= 8; k++) {
          const t = t0 + ((t1 - t0) * k) / 8, p = bez(c, t), d = unit(bezD(c, t)), nr = [-d[1], d[0]];
          const w = (w0 + (w1 - w0) * Math.pow(t, 0.8)) / 2;
          const ff = f + (al() - 0.5) * 0.12;
          pts.push([p[0] + nr[0] * w * ff, p[1] + nr[1] * w * ff]);
        }
        casca += suave(pts);
      }
    }
    // o contorno não fecha na base: o galho sai do tronco sem emenda
    return `<path class="arv-madeira" d="${forma}"/><path class="arv-contorno" d="${lados}"/>`
      + `<path class="arv-hachura" d="${hach}"/>`
      + (casca ? `<path class="arv-casca" d="${casca}"/>` : "");
  }

  // ---------- folha de macieira: oval, ponta fina, borda serrilhada, nervuras ----------
  function folhaBase(curva) {
    const L = 14, n = 24, cima = [], baixo = [];
    const larg = (t) => 4.3 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.75) * (1 - 0.2 * t);
    const meio = (t) => curva * Math.sin(Math.PI * t);
    for (let i = 0; i <= n; i++) {
      const t = i / n, w = larg(t), dente = i % 2 ? 1 : 0.9;
      cima.push([L * t, meio(t) - w * dente]);
      baixo.push([L * t, meio(t) + w * (i % 2 ? 0.9 : 1)]);
    }
    const forma = `${suave(cima)}${semM(suave(baixo.slice().reverse()))}Z`;
    let veias = suave([[0.4, 0], [7, meio(0.5)], [13.3, meio(0.95)]]);
    for (const t of [0.2, 0.33, 0.46, 0.59, 0.72, 0.84]) {
      const x = L * t, y = meio(t), w = larg(t);
      veias += `M${pt([x, y])}Q${pt([x + 1.4, y - w * 0.4])} ${pt([x + 2.6, y - w * 0.78])}`;
      veias += `M${pt([x, y])}Q${pt([x + 1.4, y + w * 0.4])} ${pt([x + 2.6, y + w * 0.78])}`;
    }
    return `<path class="arv-f__forma" d="${forma}"/><path class="arv-f__veia" d="${veias}"/>`;
  }

  // ---------- maçã: corpo com ombros, estrias, pintinhas, brilho, cabo e folhinha ----------
  const MACA_CORPO = "M0 -8.6C-3.3 -12.2 -12.6 -11.7 -12.4 -1.5C-12.2 7.8 -6.5 13.2 -0.2 11.8C6.3 13.2 12.4 7.5 12.4 -1.7C12.4 -11.9 3.4 -12.2 0 -8.6Z";
  const MACA = `
    <g id="arv-maca">
      <path d="${MACA_CORPO}" fill="url(#arv-g-maca)"/>
      <path d="${MACA_CORPO}" fill="url(#arv-g-rubor)"/>
      <path class="arv-maca__estria" d="M-7.6 -8.2C-11 -2 -9.6 6.4 -5.2 10.4M-3.8 -9.2C-6 -3 -5.4 5.4 -2.8 11.2M3.6 -9.3C5.8 -3 5.3 5.4 2.9 11.2M7.8 -8C10.9 -2 9.6 6.4 5.3 10.3M-10.4 -5C-12 0 -10.8 5.2 -8 8.6M10.6 -5C12 0 10.8 5 8 8.6"/>
      <g class="arv-maca__pinta"><circle cx="-6" cy="-3" r=".45"/><circle cx="-3.4" cy="2.6" r=".4"/><circle cx="1.6" cy="-4.4" r=".42"/><circle cx="5.6" cy="1.2" r=".45"/><circle cx="2.4" cy="6.4" r=".4"/><circle cx="-1.2" cy="-1" r=".38"/><circle cx="8" cy="-4.6" r=".4"/><circle cx="-8.6" cy="3.6" r=".4"/></g>
      <path class="arv-maca__sombra" d="M10.6 2.4C9.6 6.6 6.8 9.6 3.4 10.6M11.2 -0.6C10.6 4 8.2 7.4 4.8 9M9 7.2C7.4 9 5.6 10.2 3.6 10.8"/>
      <path class="arv-maca__brilho" d="M-8.4 -5.6C-9.2 -2.6 -8.4 0.8 -6.8 2.8"/>
      <path class="arv-maca__brilho arv-maca__brilho--fino" d="M-5.2 -8.4C-6.6 -7.6 -7.4 -6.8 -7.8 -6"/>
      <path class="arv-maca__contorno" d="${MACA_CORPO}"/>
      <path class="arv-maca__cova" d="M-2.6 -8.9Q0 -6.6 2.7 -8.9"/>
      <path class="arv-maca__cabo" d="M0.1 -8.2C0.4 -11 1.1 -13.6 2.4 -15.6"/>
      <g transform="translate(1.6 -13.2) rotate(-28) scale(0.62)"><use href="#arv-f1" class="arv-f arv-f-1"/></g>
    </g>`;

  // ---------- flor de macieira (o que ainda não virou fruto) ----------
  const FLOR = `
    <g id="arv-flor">
      ${[0, 72, 144, 216, 288].map((g) => `<path class="arv-flor__petala" transform="rotate(${g})" d="M0 0C-3.4 -1.6 -4 -6.8 -0.6 -8.6C1.2 -9.4 3.6 -8 3.6 -5.6C3.6 -2.8 1.6 -0.8 0 0Z"/>`).join("")}
      <circle class="arv-flor__miolo" r="1.7"/>
      ${[0, 60, 120, 180, 240, 300].map((g) => `<circle class="arv-flor__estame" r=".5" transform="rotate(${g}) translate(0 -2.9)"/>`).join("")}
    </g>`;

  // ---------- a Bíblia aberta ----------
  // borda de trás e da frente da página da esquerda (a da direita é o espelho)
  const VERSO_ESQ = [[300, 694], [262, 676], [172, 668], [112, 676]];
  const FRENTE_ESQ = [[300, 742], [254, 718], [158, 714], [88, 724]];
  const espelho = (c) => c.map(([x, y]) => [W - x, y]);
  const naPagina = (lado, u, v) => {
    const tras = lado < 0 ? VERSO_ESQ : espelho(VERSO_ESQ), frente = lado < 0 ? FRENTE_ESQ : espelho(FRENTE_ESQ);
    return lerp(bez(tras, u), bez(frente, u), v);
  };

  function biblia(al) {
    const lado = (s) => {
      const t = s < 0 ? VERSO_ESQ : espelho(VERSO_ESQ), f = s < 0 ? FRENTE_ESQ : espelho(FRENTE_ESQ);
      const X = (x) => (s < 0 ? x : W - x);
      const sup = `M${pt(t[0])}C${pt(t[1])} ${pt(t[2])} ${pt(t[3])}L${pt(f[3])}C${pt(f[2])} ${pt(f[1])} ${pt(f[0])}Z`;
      const desce = (dy) => `M${pt([f[3][0], f[3][1] + dy])}C${pt([f[2][0], f[2][1] + dy])} ${pt([f[1][0], f[1][1] + dy])} ${pt([f[0][0], f[0][1] + dy])}`;
      const bloco = `${desce(0)}L300 764C${X(254)} 740 ${X(158)} 736 ${X(88)} 746Z`;
      const capa = `M300 772C${X(254)} 748 ${X(156)} 742 ${X(74)} 752L${X(74)} 744L${X(80)} 726L${X(88)} 724L${X(88)} 746C${X(158)} 736 ${X(254)} 740 300 764Z`;
      let bordas = "";
      for (let k = 1; k <= 6; k++) bordas += desce(k * 3.1);
      // linhas de texto em duas colunas, com "palavras" de tamanhos variados
      let linhas = "";
      for (let li = 0; li < 9; li++) {
        const v = 0.14 + li * 0.09;
        for (const [u0, u1] of [[0.1, 0.46], [0.54, 0.9]]) {
          const pts = [];
          for (let k = 0; k <= 6; k++) pts.push(naPagina(s, u0 + ((u1 - u0) * k) / 6, v));
          const traco = Array.from({ length: 8 }, () => `${r1(4 + al() * 12)} ${r1(2 + al() * 1.5)}`).join(" ");
          linhas += `<path class="arv-livro__linha" style="stroke-dasharray:${traco}" d="${suave(pts)}"/>`;
        }
      }
      return `<path class="arv-livro__capa" d="${capa}"/>
        <path class="arv-livro__bloco" d="${bloco}"/>
        <path class="arv-livro__bordas" d="${bordas}"/>
        <path class="arv-livro__pagina" d="${sup}"/>
        ${linhas}`;
    };
    return `
      <path class="arv-chao" d="${suave(Array.from({ length: 24 }, (_, i) => {
        const a = (i / 24) * Math.PI * 2;
        return [300 + Math.cos(a) * (250 + al() * 10), 778 + Math.sin(a) * (16 + al() * 3)];
      }), true)}"/>
      ${lado(-1)}${lado(1)}
      <path class="arv-livro__dobra" d="M300 694C295 712 295 730 300 742C305 730 305 712 300 694Z"/>
      <path class="arv-livro__lombada" d="M300 694L300 766"/>
      <path class="arv-livro__marcador" d="M296.5 762C294.5 774 298 786 292.5 799L298.6 794L303 800C305.6 787 303.2 774 304 762Z"/>`;
  }

  // ---------- a Bíblia meio folheada ----------
  // As folhas presas na lombada se abrem em leque para os dois lados, em arco, como um livro
  // folheado: sobem quase em pé e a ponta cai para fora. Perto do tronco o papel vira madeira
  // (gradiente arv-g-folha, centrado na base do tronco): a árvore nasce das próprias folhas.
  const LOMBADA = [300, 741];
  const CENTRO_MADEIRA = [300, 590];
  const R_MADEIRA = 175;
  const atrasDaFolha = (p) => [300 + (p[0] - 300) * 0.89, p[1] - 48]; // a borda de trás da folha (perspectiva)

  function curvaDaFolha(lado, th, ph, L, curva) {
    const n = 44, pts = [LOMBADA.slice()], angs = [];
    let [x, y] = LOMBADA;
    for (let i = 1; i <= n; i++) {
      const t = (i - 0.5) / n;
      const a = ((th + (ph - th) * Math.pow(t, curva)) * Math.PI) / 180;
      x += (lado * Math.cos(a) * L) / n;
      y -= (Math.sin(a) * L) / n;
      pts.push([x, y]);
      angs.push(a);
    }
    angs.push(angs[angs.length - 1]);
    return { pts, angs };
  }

  function folhaDoLeque(lado, th, ph, L, al) {
    const { pts: F, angs } = curvaDaFolha(lado, th, ph, L, 1.55);
    const B = F.map(atrasDaFolha);
    const n = F.length - 1;
    let s = `<path class="arv-leque__folha" d="${suave(F)}L${pt(B[n])}${semM(suave(B.slice().reverse()))}Z"/>`;
    // na parte de papel, linhas de texto ao comprido; onde a folha está de pé quase não se vê a face
    const longe = (p) => Math.hypot(p[0] - CENTRO_MADEIRA[0], p[1] - CENTRO_MADEIRA[1]) / R_MADEIRA;
    const trecho = (v, ok) => {
      let d = "", run = [];
      for (let i = 0; i <= n; i++) {
        const p = lerp(F[i], B[i], v);
        if (ok(i, p)) run.push(p);
        else { if (run.length > 2) d += suave(run); run = []; }
      }
      if (run.length > 2) d += suave(run);
      return d;
    };
    for (let k = 0; k < 6; k++) {
      const v = 0.14 + k * 0.145;
      const traco = Array.from({ length: 6 }, () => `${r1(3 + al() * 9)} ${r1(1.6 + al())}`).join(" ");
      const d = trecho(v, (i, p) => i > 2 && i < n - 1 && Math.abs(Math.cos(angs[i])) > 0.5 && longe(p) > 0.66);
      if (d) s += `<path class="arv-livro__linha" style="stroke-dasharray:${traco}" d="${d}"/>`;
    }
    // na parte de madeira, veios
    let veios = "";
    for (const v of [0.22, 0.5, 0.78]) veios += trecho(v + (al() - 0.5) * 0.1, (i, p) => i > 1 && longe(p) < 0.5);
    if (veios) s += `<path class="arv-veio" d="${veios}"/>`;
    return s;
  }

  // a beira do tronco na altura y (lado -1 esquerda, 1 direita)
  function beiraDoTronco(lado, y, folga = 0.92) {
    let melhor = 0;
    for (let i = 0; i <= 200; i++) if (Math.abs(bez(TRONCO.c, i / 200)[1] - y) < Math.abs(bez(TRONCO.c, melhor)[1] - y)) melhor = i / 200;
    const p = bez(TRONCO.c, melhor), d = unit(bezD(TRONCO.c, melhor)), nr = [-d[1], d[0]];
    const w = ((TRONCO.w0 + (TRONCO.w1 - TRONCO.w0) * Math.pow(melhor, 0.8)) / 2) * folga;
    return [p[0] + nr[0] * w * lado, p[1] + nr[1] * w * lado];
  }

  function leque(al) {
    // ângulo na lombada e ângulo na ponta (graus): das folhas quase deitadas às quase em pé
    const BASE = [[17, -6], [27, -14], [38, -23], [50, -33], [62, -41], [73, -45], [83, -38]];
    // muitas folhas, como num livro de verdade: entre as principais entram outras
    const ANG = [];
    BASE.forEach((p, i) => {
      if (i > 0) ANG.push([(BASE[i - 1][0] + p[0]) / 2, (BASE[i - 1][1] + p[1]) / 2]);
      ANG.push(p);
    });
    let s = "";
    const maisAlta = {};
    ANG.forEach(([th, ph], k) => {
      for (const lado of [-1, 1]) {
        const a = th + (al() - 0.5) * 4, b = ph + (al() - 0.5) * 6, L = 196 + al() * 14;
        s += folhaDoLeque(lado, a, b, L, al);
        if (k === ANG.length - 1) maisAlta[lado] = curvaDaFolha(lado, a, b, L, 1.55).pts.map(atrasDaFolha);
      }
    });
    // o tronco se abre embaixo e escorre pelas duas folhas mais altas: a borda delas é a raiz dele
    for (const lado of [-1, 1]) {
      const B = maisAlta[lado];
      let topo = 0;
      B.forEach((p, i) => { if (p[1] < B[topo][1]) topo = i; });
      const ia = Math.max(4, topo - 2), A = B[ia];
      const E0 = beiraDoTronco(lado, 496), E1 = beiraDoTronco(lado, 524);
      const tg = unit([B[ia + 1][0] - B[ia - 1][0], B[ia + 1][1] - B[ia - 1][1]]);
      const c1 = [E1[0] + lado * 9, E1[1] + 32], c2 = [A[0] - tg[0] * 44, A[1] - tg[1] * 44 - 3];
      const beira = `M${pt(E0)}L${pt(E1)}C${pt(c1)} ${pt(c2)} ${pt(A)}`;
      const volta = B.slice(3, ia + 1).reverse().map(pt).join("L");
      s += `<path class="arv-leque__colo" d="${beira}L${volta}L300 ${r1(B[3][1])}L300 ${r1(E0[1])}Z"/>`;
      s += `<path class="arv-contorno" d="${beira}"/>`;
      // veios da casca descem pelo colo e seguem pela folha
      const curvaColo = [E1, c1, c2, A];
      let veios = "";
      for (const k of [7, 15, 24]) {
        const pts = [];
        for (let u = 0.08; u <= 1.001; u += 0.08) {
          const q = bez(curvaColo, u), qd = unit(bezD(curvaColo, u)), nn = [-qd[1] * lado, qd[0] * lado];
          const kk = k * (0.6 + 0.4 * u) + (al() - 0.5) * 2;
          pts.push([q[0] + nn[0] * kk, q[1] + nn[1] * kk]);
        }
        veios += suave(pts);
      }
      s += `<path class="arv-casca" d="${veios}"/>`;
      // hachura no lado da sombra (a luz vem da esquerda)
      if (lado > 0) {
        let h = "";
        for (let k = 1; k < 12; k++) {
          const u = k / 12, q = bez([E1, c1, c2, A], u), qd = unit(bezD([E1, c1, c2, A], u));
          const nn = [qd[1], -qd[0]]; // para dentro
          const l = 4 + 5 * Math.sin(Math.PI * u);
          h += `M${pt([q[0] - nn[0] * 0.8, q[1] - nn[1] * 0.8])}L${pt([q[0] - nn[0] * l - qd[0] * 2, q[1] - nn[1] * l - qd[1] * 2])}`;
        }
        s += `<path class="arv-hachura" d="${h}"/>`;
      }
    }
    return s;
  }
  // ---------- EU SOU A VIDEIRA entalhado no tronco ----------
  // Letras de talho reto, como feitas a machado ou a faca, num pedaço do tronco sem casca.
  // Cada letra é desenhada em linhas (grade de 0 a 12 de altura) e cada linha vira um sulco em V:
  // um lado pega luz, o outro fica na sombra.
  const LETRAS = {
    E: { w: 6.5, tracos: [[[0, 0], [0, 12]], [[0, 0], [6.5, 0]], [[0, 6], [5, 6]], [[0, 12], [6.5, 12]]] },
    U: { w: 7.5, tracos: [[[0, 0], [0, 8.6], [1.2, 11], [3.75, 12], [6.3, 11], [7.5, 8.6], [7.5, 0]]] },
    S: { w: 7, tracos: [[[6.8, 1.6], [5, 0], [2, 0], [0.3, 1.8], [0.6, 4.6], [3.6, 6], [6.6, 7.4], [7, 10.2], [5.1, 12], [1.9, 12], [0, 10.4]]] },
    O: { w: 8, tracos: [[[4, 0], [1.1, 1.3], [0, 4.6], [0, 7.4], [1.1, 10.7], [4, 12], [6.9, 10.7], [8, 7.4], [8, 4.6], [6.9, 1.3], [4, 0]]] },
    A: { w: 8, tracos: [[[0, 12], [4, 0], [8, 12]], [[1.7, 7.6], [6.3, 7.6]]] },
    V: { w: 8, tracos: [[[0, 0], [4, 12], [8, 0]]] },
    I: { w: 0, tracos: [[[0, 0], [0, 12]]] },
    D: { w: 7.5, tracos: [[[0, 0], [0, 12]], [[0, 0], [3.6, 0], [6.4, 1.8], [7.5, 6], [6.4, 10.2], [3.6, 12], [0, 12]]] },
    R: { w: 7, tracos: [[[0, 0], [0, 12]], [[0, 0], [4.6, 0], [6.8, 1.4], [6.8, 4.6], [4.6, 6], [0, 6]], [[3.4, 6], [7, 12]]] },
  };

  // um sulco em V ao longo dos pontos, com as pontas finas (onde a lâmina entra e sai)
  function talho(pp, meia) {
    const comp = [0];
    for (let i = 1; i < pp.length; i++) comp.push(comp[i - 1] + Math.hypot(pp[i][0] - pp[i - 1][0], pp[i][1] - pp[i - 1][1]));
    const tot = comp[comp.length - 1];
    const w = comp.map((s) => meia * Math.max(0.22, Math.min(1, s / 2.6, (tot - s) / 2.6)));
    let luz = "", sombra = "";
    for (let i = 0; i < pp.length - 1; i++) {
      const A = pp[i], B = pp[i + 1], dd = unit([B[0] - A[0], B[1] - A[1]]), n = [-dd[1], dd[0]];
      const face = (sg) => `M${pt(A)}L${pt(B)}L${pt([B[0] + n[0] * w[i + 1] * sg, B[1] + n[1] * w[i + 1] * sg])}L${pt([A[0] + n[0] * w[i] * sg, A[1] + n[1] * w[i] * sg])}Z`;
      // a face do lado +n desce para o meio do sulco: ela olha para -n
      if (-(n[0] * LUZ[0] + n[1] * LUZ[1]) > 0) { luz += face(1); sombra += face(-1); }
      else { luz += face(-1); sombra += face(1); }
    }
    return { luz, sombra };
  }

  function entalhe(c, yBaixo, yCima, al) {
    // o tronco medido pelo comprimento, para as letras seguirem a curva dele
    const am = [];
    let s = 0, ant = null;
    for (let i = 0; i <= 300; i++) {
      const t = i / 300, p = bez(c, t);
      if (ant) s += Math.hypot(p[0] - ant[0], p[1] - ant[1]);
      am.push({ t, p, s });
      ant = p;
    }
    const naDist = (x) => {
      let i = am.findIndex((q) => q.s >= x);
      if (i < 1) i = 1;
      const a = am[i - 1], b = am[i], t = a.t + (b.t - a.t) * ((x - a.s) / ((b.s - a.s) || 1));
      return { p: bez(c, t), d: unit(bezD(c, t)) };
    };
    const naAltura = (y) => am.reduce((m, q) => (Math.abs(q.p[1] - y) < Math.abs(m.p[1] - y) ? q : m)).s;
    const sA = naAltura(yBaixo), sB = naAltura(yCima);

    // a casca tirada a machado: comprida, pontuda nas pontas, borda em lascas
    const LB = 15.5, passos = 30, esq = [], dir = [], meio = [];
    for (let i = 0; i <= passos; i++) {
      const u = i / passos, { p, d } = naDist(sA + (sB - sA) * u), nr = [-d[1], d[0]];
      const hw = LB * Math.pow(Math.sin(Math.PI * u), 0.3);
      const lasca = () => (i === 0 || i === passos ? 0 : (al() - 0.5) * 2.6 + (i % 2 ? 0.8 : -0.4));
      const a = Math.max(0, hw + lasca()), b = Math.max(0, hw + lasca());
      esq.push([p[0] + nr[0] * a, p[1] + nr[1] * a]);
      dir.push([p[0] - nr[0] * b, p[1] - nr[1] * b]);
      meio.push({ p, nr, hw });
    }
    const forma = `M${esq.map(pt).join("L")}L${dir.slice(0, -1).reverse().map(pt).join("L")}Z`;
    let veios = "";
    for (const f of [-0.66, -0.3, 0.06, 0.4, 0.72]) {
      const pts = meio.filter((_, i) => i > 1 && i < passos - 1).map(({ p, nr, hw }) => {
        const ff = f + (al() - 0.5) * 0.06;
        return [p[0] + nr[0] * hw * ff, p[1] + nr[1] * hw * ff];
      });
      veios += suave(pts);
    }

    // as letras, lidas de baixo para cima, com o topo virado para a esquerda
    const TXT = "EU SOU A VIDEIRA", ESC = 1.15, VAO = 3, ESPACO = 10;
    let tot = -VAO;
    for (const ch of TXT) tot += ch === " " ? ESPACO - VAO : LETRAS[ch].w * ESC + VAO;
    let x = (sA + sB) / 2 - tot / 2, luz = "", sombra = "";
    for (const ch of TXT) {
      if (ch === " ") { x += ESPACO - VAO; continue; }
      const L = LETRAS[ch], larg = L.w * ESC;
      const { p, d } = naDist(x + larg / 2), pe = [-d[1], d[0]];
      const mapa = ([gx, gy]) => [
        p[0] + d[0] * (gx * ESC - larg / 2) + pe[0] * (gy - 6) * ESC,
        p[1] + d[1] * (gx * ESC - larg / 2) + pe[1] * (gy - 6) * ESC,
      ];
      for (const traco of L.tracos) {
        const r = talho(traco.map(mapa), 1.95);
        luz += r.luz;
        sombra += r.sombra;
      }
      x += larg + VAO;
    }
    return `
      <clipPath id="arv-entalhe-recorte"><path d="${forma}"/></clipPath>
      <path class="arv-entalhe__lasca" d="${forma}"/>
      <path class="arv-entalhe__veio" clip-path="url(#arv-entalhe-recorte)" d="${veios}"/>
      <path class="arv-entalhe__borda" d="${forma}"/>
      <path class="arv-talho arv-talho--sombra" d="${sombra}"/>
      <path class="arv-talho arv-talho--luz" d="${luz}"/>`;
  }

  // ---------- a estrutura da árvore ----------
  // o tronco nasce da lombada; as folhas da Bíblia o cobrem embaixo e viram os veios dele
  const TRONCO = { c: [[300, 716], [294, 620], [312, 500], [300, 386]], w0: 70, w1: 46 };
  // os cinco galhos que levam a algum lugar, cada um com seus galhos menores.
  // Notas e Orações saem da beira do tronco (o meio dele fica livre para o entalhe).
  const RAMOS = [
    { id: "notas", c: [[286, 484], [252, 478], [170, 486], [104, 446]], w0: 24, w1: 6, ini: 0.05,
      sub: [[[[182, 482], [166, 460], [158, 434], [160, 404]], 9, 2.5], [[[140, 476], [124, 486], [104, 496], [80, 494]], 7, 2]] },
    { id: "oracoes", c: [[322, 474], [352, 462], [430, 466], [492, 426]], w0: 24, w1: 6, ini: 0.05,
      sub: [[[[420, 464], [434, 442], [442, 414], [440, 384]], 9, 2.5], [[[458, 452], [478, 466], [500, 476], [522, 474]], 7, 2]] },
    { id: "frutos", c: [[296, 410], [262, 374], [196, 314], [128, 250]], w0: 28, w1: 6, ini: 0.12,
      sub: [[[[214, 324], [200, 288], [196, 248], [204, 196]], 12, 3], [[[160, 280], [138, 284], [108, 300], [82, 330]], 9, 2.5], [[[246, 352], [236, 330], [232, 300], [240, 270]], 8, 2]] },
    { id: "colheitas", c: [[304, 406], [344, 368], [412, 308], [472, 242]], w0: 28, w1: 6, ini: 0.12,
      sub: [[[[388, 324], [398, 290], [400, 250], [394, 198]], 12, 3], [[[440, 274], [462, 282], [492, 300], [518, 328]], 9, 2.5], [[[356, 356], [364, 334], [368, 304], [362, 276]], 8, 2]] },
    { id: "mapa", c: [[300, 402], [296, 322], [306, 212], [300, 116]], w0: 30, w1: 6, ini: 0.1,
      sub: [[[[300, 264], [278, 238], [250, 214], [222, 170]], 11, 3], [[[302, 238], [326, 216], [352, 196], [378, 152]], 11, 3],
            [[[300, 170], [288, 152], [276, 134], [262, 114]], 7, 2], [[[300, 162], [312, 146], [326, 130], [340, 112]], 7, 2]] },
  ];
  const ponta = (r) => r.c[3];
  const faixaCentro = (r) => [ponta(r)[0], ponta(r)[1] + 43];

  // galhinhos com folhas, ao longo de um galho
  function brotos(c, inicio, passo, al, lista) {
    let lado = al() < 0.5 ? 1 : -1;
    for (let t = inicio; t <= 1.0001; t += passo * (0.8 + al() * 0.4)) {
      const p = bez(c, Math.min(1, t)), d = unit(bezD(c, Math.min(1, t)));
      lado = -lado;
      let ang = Math.atan2(d[1], d[0]) + lado * (0.6 + al() * 0.6);
      // puxa um pouco para cima e para fora: copa cheia
      const dir = unit([Math.cos(ang) + (p[0] - 300) / 900, Math.sin(ang) - 0.35]);
      ang = Math.atan2(dir[1], dir[0]);
      const comp = 16 + al() * 22;
      const meio = [p[0] + dir[0] * comp * 0.5 - dir[1] * lado * 2, p[1] + dir[1] * comp * 0.5 + dir[0] * lado * 2];
      const fim = [p[0] + dir[0] * comp, p[1] + dir[1] * comp];
      lista.push({ base: p, meio, fim, ang, comp, lado });
    }
  }

  // folha posicionada; o embrulho leva a posição, a folha por dentro pode tremer com o vento
  function folha(x, y, angRad, esc, cor, al, atrasoNasce) {
    const tremula = al() < 0.35;
    const variante = al() < 0.5 ? 1 : 2;
    return `<g class="arv-brota" style="--d:${r1(atrasoNasce)}s" transform="translate(${r1(x)} ${r1(y)}) rotate(${r1((angRad * 180) / Math.PI)}) scale(${r1(esc * 100) / 100})">`
      + `<use href="#arv-f${variante}" class="arv-f arv-f-${cor}${tremula ? " arv-tremula" : ""}"${tremula ? ` style="animation-delay:-${r1(al() * 4)}s"` : ""}/></g>`;
  }

  const CENTRO = [300, 290];
  const corDaFolha = (x, y, al, atras) => {
    if (atras) return al() < 0.5 ? 4 : 3;
    const luz = unit([x - CENTRO[0], y - CENTRO[1]]);
    const k = luz[0] * LUZ[0] + luz[1] * LUZ[1] + (al() - 0.5) * 0.9;
    return k > 0.45 ? 1 : k > -0.2 ? 2 : 3;
  };
  const atrasoPorDistancia = (x, y) => 1.0 + Math.hypot(x - 300, y - 400) / 380;

  const MAX = 14;

  function desenhoCompleto(galhos, qtdFrutos) {
    const al = semente(1531);
    const PORTA = Object.fromEntries(galhos.map((g) => [g.id, g]));

    // copa de fundo: aguada irregular, nada de círculo
    const aguada = (cx, cy, rx, ry, classe) => {
      const fases = [al() * 6, al() * 6, al() * 6];
      const pts = Array.from({ length: 56 }, (_, i) => {
        const a = (i / 56) * Math.PI * 2;
        const r = 1 + 0.07 * Math.sin(3 * a + fases[0]) + 0.05 * Math.sin(5 * a + fases[1]) + 0.035 * Math.sin(11 * a + fases[2]);
        return [cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r];
      });
      return `<path class="${classe}" d="${suave(pts, true)}"/>`;
    };

    // brotos e folhas de cada ramo
    const porRamo = RAMOS.map((r) => {
      const twigs = [];
      brotos(r.c, 0.3, 0.068, al, twigs);
      r.sub.forEach(([c]) => brotos(c, 0.2, 0.12, al, twigs));
      let atras = "", frente = "", ramos = "";
      // o galho principal vai por baixo dos menores, para cada um sair dele sem risco por cima
      const menores = r.sub.map(([c, w0, w1]) => galho(c, w0, w1, al, 0.1)).join("");
      ramos += galho(r.c, r.w0, r.w1, al, r.ini) + menores;
      for (const tw of twigs) {
        ramos += `<path class="arv-broto" d="M${pt(tw.base)}Q${pt(tw.meio)} ${pt(tw.fim)}"/>`;
        const qtd = 3 + Math.floor(al() * 3);
        for (let k = 0; k < qtd; k++) {
          const s = k === qtd - 1 ? 1 : 0.3 + (k / qtd) * 0.7;
          const p = s === 1 ? tw.fim : lerp(lerp(tw.base, tw.meio, s), lerp(tw.meio, tw.fim, s), s);
          const lado = k % 2 ? 1 : -1;
          const ang = tw.ang + (s === 1 ? (al() - 0.5) * 0.4 : lado * (0.45 + al() * 0.55));
          const atrasDele = al() < 0.3;
          const html = folha(p[0], p[1], ang, 1.5 + al() * 0.9, corDaFolha(p[0], p[1], al, atrasDele), al, atrasoPorDistancia(p[0], p[1]));
          if (atrasDele) atras += html; else frente += html;
        }
      }
      return { r, twigs, atras, frente, ramos };
    });

    // lugares para as maçãs: no meio dos galhinhos, espalhados, longe das faixas
    const candidatos = porRamo.flatMap(({ r, twigs }) => twigs.map((tw) => ({ p: tw.meio, ramo: r.id })))
      .filter(({ p }) => p[1] < 470 && RAMOS.every((r) => Math.hypot(p[0] - faixaCentro(r)[0], p[1] - faixaCentro(r)[1]) > 62));
    const escolhidos = [];
    if (candidatos.length) {
      escolhidos.push(candidatos.reduce((m, c) => (Math.hypot(c.p[0] - 300, c.p[1] - 250) < Math.hypot(m.p[0] - 300, m.p[1] - 250) ? c : m)));
      while (escolhidos.length < MAX && escolhidos.length < candidatos.length) {
        let melhor = null, dist = -1;
        for (const c of candidatos) {
          const dmin = Math.min(...escolhidos.map((e) => Math.hypot(e.p[0] - c.p[0], e.p[1] - c.p[1])));
          if (dmin > dist) { dist = dmin; melhor = c; }
        }
        escolhidos.push(melhor);
      }
    }
    const frutosDoRamo = {};
    escolhidos.forEach(({ p, ramo }, i) => {
      const maca = i < qtdFrutos;
      const esc = 1.25 + al() * 0.25;
      const svg = maca
        ? `<g class="arv-brota arv-brota--fruto" style="--d:${r1(2 + i * 0.08)}s" transform="translate(${pt(p)})"><g class="arv-pendulo" style="--atraso:-${r1(al() * 5)}s;--dur:${r1(4 + al() * 2)}s">`
          + `<use href="#arv-maca" transform="scale(${r1(esc * 100) / 100}) translate(-2.4 15.6)"/></g></g>`
        : `<g class="arv-brota" style="--d:${r1(1.8 + i * 0.05)}s" transform="translate(${pt(p)}) rotate(${r1(al() * 70)}) scale(${r1((1 + al() * 0.3) * 100) / 100})"><use href="#arv-flor"/></g>`;
      frutosDoRamo[ramo] = (frutosDoRamo[ramo] || "") + svg;
    });

    // faixas penduradas nas pontas: são os botões
    const faixa = (r) => {
      const g = PORTA[r.id];
      if (!g) return "";
      const nome = g.nome.toUpperCase();
      const w = nome.length * 15.2 + 34, x0 = -w / 2, x1 = w / 2, yt = 28, yb = 58, ym = 43;
      const cauda = (k) => {
        const xa = k < 0 ? x0 : x1;
        return `<path class="arv-faixa__cauda" d="M${r1(xa - k * 8)} ${yt + 7}L${r1(xa + k * 15)} ${yt + 7}L${r1(xa + k * 8)} ${ym + 3.5}L${r1(xa + k * 15)} ${yb + 7}L${r1(xa - k * 8)} ${yb + 7}Z"/>`
          + `<path class="arv-faixa__dobra" d="M${r1(xa)} ${yb}L${r1(xa - k * 8)} ${yb + 7}L${r1(xa - k * 8)} ${yb}Z"/>`;
      };
      return `
        <g transform="translate(${pt(ponta(r))})"><g class="arv-pendulo arv-pendulo--faixa" style="--atraso:-${r1(al() * 5)}s">
          <a href="${g.href}" class="arv-faixa" aria-label="${g.nome}: ${g.dica}"><title>${g.dica}</title>
            <path class="arv-faixa__corda" d="M-1 -2C-4 8 -6 18 ${r1(x0 * 0.45)} ${yt + 1}M1 -2C4 8 6 18 ${r1(x1 * 0.45)} ${yt + 1}"/>
            ${cauda(-1)}${cauda(1)}
            <path class="arv-faixa__fita" d="M${r1(x0)} ${yt}C${r1(x0 + w / 3)} ${yt - 3} ${r1(x0 + (2 * w) / 3)} ${yt + 3} ${r1(x1)} ${yt}L${r1(x1)} ${yb}C${r1(x0 + (2 * w) / 3)} ${yb + 3} ${r1(x0 + w / 3)} ${yb - 3} ${r1(x0)} ${yb}Z"/>
            <path class="arv-faixa__filete" d="M${r1(x0 + 5)} ${yt + 4.5}C${r1(x0 + w / 3)} ${yt + 1.5} ${r1(x0 + (2 * w) / 3)} ${yt + 7.5} ${r1(x1 - 5)} ${yt + 4.5}M${r1(x0 + 5)} ${yb - 4.5}C${r1(x0 + w / 3)} ${yb - 1.5} ${r1(x0 + (2 * w) / 3)} ${yb - 7.5} ${r1(x1 - 5)} ${yb - 4.5}"/>
            <text class="arv-faixa__nome" x="0" y="${ym + 6.5}" text-anchor="middle">${nome}</text>
          </a>
        </g></g>`;
    };

    // cada ramo balança com o vento em torno da sua base
    const vento = (r, i, conteudo) => {
      const [bx, by] = r.c[0];
      return `<g transform="translate(${bx} ${by})"><g class="arv-vento" style="animation-delay:-${r1(i * 1.7)}s;animation-duration:${r1(6 + i * 0.7)}s"><g transform="translate(${-bx} ${-by})">${conteudo}</g></g></g>`;
    };

    return `
    <svg class="arvore__desenho" viewBox="0 0 ${W} ${H}" role="img" aria-label="Uma Bíblia aberta e meio folheada: as folhas se levantam, viram madeira e formam o tronco de uma árvore com folhas e maçãs. No tronco está entalhado: Eu sou a videira.">
      <defs>
        <g id="arv-f1">${folhaBase(0.5)}</g>
        <g id="arv-f2">${folhaBase(-0.9)}</g>
        <radialGradient id="arv-g-maca" cx=".36" cy=".34" r=".78">
          <stop offset="0" stop-color="#e2683f"/><stop offset=".42" stop-color="#bd3a2b"/><stop offset=".8" stop-color="#8e2420"/><stop offset="1" stop-color="#6e1a19"/>
        </radialGradient>
        <linearGradient id="arv-g-rubor" x1="0" y1="0" x2=".9" y2="1">
          <stop offset="0" stop-color="#ecc457" stop-opacity=".6"/><stop offset=".38" stop-color="#ecc457" stop-opacity="0"/>
        </linearGradient>
        ${MACA}${FLOR}
        <radialGradient id="arv-g-folha" gradientUnits="userSpaceOnUse" cx="${CENTRO_MADEIRA[0]}" cy="${CENTRO_MADEIRA[1]}" r="${R_MADEIRA}">
          <stop offset="0" style="stop-color:var(--tronco)"/><stop offset=".38" style="stop-color:var(--tronco)"/>
          <stop offset=".56" style="stop-color:color-mix(in srgb, var(--tronco) 55%, var(--pagina))"/><stop offset=".72" style="stop-color:var(--pagina)"/>
        </radialGradient>
      </defs>

      ${aguada(300, 300, 272, 244, "arv-aguada")}
      ${aguada(262, 250, 190, 160, "arv-aguada arv-aguada--luz")}

      ${porRamo.map(({ r, atras }, i) => vento(r, i, atras)).join("")}

      <a href="#/biblia" class="arv-livro" aria-label="Ler a Bíblia"><title>Ler a Bíblia</title>${biblia(al)}</a>

      <g class="arv-cresce">
        ${galho(TRONCO.c, TRONCO.w0, TRONCO.w1, al)}
        ${leque(al)}
        ${entalhe(TRONCO.c, 624, 418, al)}
      </g>

      ${porRamo.map(({ r, ramos, frente }, i) => vento(r, i,
        `<g class="arv-brota" style="--d:.9s">${ramos}</g>${frente}${frutosDoRamo[r.id] || ""}<g class="arv-brota" style="--d:${r1(1.7 + i * 0.12)}s">${faixa(r)}</g>`)).join("")}
    </svg>`;
  }

  // ---------- a árvore viva ----------
  // Com o mouse por cima da copa, as folhas mexem e algumas caem. Ao tocar numa faixa, a árvore
  // balança, uma maçã daquele galho cai no chão e só então o caminho abre.
  const NS = "http://www.w3.org/2000/svg";
  const sorte = Math.random;

  function interagir(caixa) {
    const svg = caixa && caixa.querySelector(".arvore__desenho");
    if (!svg || !svg.animate) return;
    const camada = document.createElementNS(NS, "g");
    camada.setAttribute("class", "arv-caindo");
    camada.setAttribute("aria-hidden", "true");
    svg.appendChild(camada);
    let caindo = 0;

    const noDesenho = (x, y) => {
      const m = svg.getScreenCTM();
      if (!m) return null;
      const p = new DOMPoint(x, y).matrixTransform(m.inverse());
      return [p.x, p.y];
    };
    const centroDe = (el) => {
      const r = el.getBoundingClientRect();
      return noDesenho(r.left + r.width / 2, r.top + r.height / 2);
    };
    // balanço somado ao do vento (não interrompe o que já está mexendo)
    const balancar = (el, graus, dur) => el.animate(
      [0, 1, -0.65, 0.35, -0.12, 0].map((k) => ({ transform: `rotate(${r1(graus * k)}deg)` })),
      { duration: dur, easing: "ease-in-out", composite: "add" });

    function soltarFolha(x, y, empurrao = 0) {
      if (caindo > 28) return;
      caindo++;
      const fora = document.createElementNS(NS, "g");
      fora.setAttribute("transform", `translate(${r1(x)} ${r1(y)})`);
      const mexe = document.createElementNS(NS, "g");
      const f = document.createElementNS(NS, "use");
      f.setAttribute("href", sorte() < 0.5 ? "#arv-f1" : "#arv-f2");
      f.setAttribute("class", `arv-f arv-f-${1 + Math.floor(sorte() * 3)}`);
      f.setAttribute("transform", `rotate(${Math.round(sorte() * 360)}) scale(${r1(1.5 + sorte() * 0.8)}) translate(-7 0)`);
      mexe.appendChild(f);
      fora.appendChild(mexe);
      camada.appendChild(fora);
      const queda = Math.max(60, 772 + sorte() * 18 - y);
      const lado = sorte() < 0.5 ? -1 : 1, amp = 12 + sorte() * 20, deriva = (sorte() - 0.5) * 50 + empurrao;
      const voltas = 2 + sorte() * 1.5, quadros = [];
      for (let i = 0; i <= 12; i++) {
        const k = i / 12;
        const dx = Math.sin(k * Math.PI * voltas) * amp * lado + deriva * k;
        const dy = queda * (k < 0.15 ? k * k / 0.3 : k - 0.075); // arranca devagar e desce no seu ritmo
        const giro = Math.sin(k * Math.PI * voltas + 0.6) * 55 * lado + k * 80 * lado;
        quadros.push({ transform: `translate(${r1(dx)}px, ${r1(dy)}px) rotate(${r1(giro)}deg)`, opacity: k > 0.85 ? r1((1 - k) / 0.15) : 1 });
      }
      const an = mexe.animate(quadros, { duration: 2400 + queda * 5 + sorte() * 900, easing: "linear" });
      const fim = () => { fora.remove(); caindo--; };
      an.onfinish = fim;
      an.oncancel = fim;
    }

    // ---- mouse passando pela copa ----
    let ultimo = null, quando = 0, folhaUlt = null;
    const ramoMexido = new WeakMap();
    svg.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      const alvo = e.target;
      const ramo = alvo.closest && alvo.closest(".arv-vento");
      if (!ramo) return;
      const faixa = alvo.closest(".arv-pendulo--faixa");
      const agora = performance.now();
      if (faixa) {
        if (agora - (ramoMexido.get(faixa) || 0) > 1600) { ramoMexido.set(faixa, agora); balancar(faixa, 4, 1600); }
        return;
      }
      if (alvo !== folhaUlt) {
        folhaUlt = alvo;
        if (alvo.classList.contains("arv-f")) balancar(alvo, 14, 800);
        const pend = alvo.closest(".arv-pendulo");
        if (pend && agora - (ramoMexido.get(pend) || 0) > 1400) { ramoMexido.set(pend, agora); balancar(pend, 9, 1500); }
      }
      const p = noDesenho(e.clientX, e.clientY);
      if (!p) return;
      const andou = ultimo ? Math.hypot(p[0] - ultimo[0], p[1] - ultimo[1]) : 99;
      if (andou > 18 && agora - quando > 100) {
        ultimo = p;
        quando = agora;
        if (sorte() < 0.7) soltarFolha(p[0], p[1], (e.movementX || 0) * 2);
        if (andou > 45 && sorte() < 0.6) soltarFolha(p[0] + (sorte() - 0.5) * 30, p[1] + (sorte() - 0.5) * 20, (e.movementX || 0) * 2);
        if (agora - (ramoMexido.get(ramo) || 0) > 1300) {
          ramoMexido.set(ramo, agora);
          balancar(ramo, Math.sign(e.movementX || 1) * Math.min(1.4, 0.4 + andou / 50), 1400);
        }
      }
    });
    svg.addEventListener("pointerleave", () => { ultimo = null; folhaUlt = null; });

    // ---- toque (ou clique) na copa: o galho sacode e solta umas folhas ----
    svg.addEventListener("pointerdown", (e) => {
      const alvo = e.target, ramo = alvo.closest && alvo.closest(".arv-vento");
      if (!ramo || alvo.closest(".arv-faixa")) return;
      const p = noDesenho(e.clientX, e.clientY);
      if (!p) return;
      balancar(ramo, sorte() < 0.5 ? -1.8 : 1.8, 1300);
      for (let i = 0; i < 3; i++) setTimeout(() => soltarFolha(p[0] + (sorte() - 0.5) * 50, p[1] + (sorte() - 0.5) * 30), i * 110);
    });

    // ---- escolher um caminho: a árvore balança, a maçã cai, o caminho abre ----
    function derrubar(u) {
      const m = svg.getScreenCTM().inverse().multiply(u.getScreenCTM());
      const b = u.getBBox();
      const cantos = [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]]
        .map(([x, y]) => new DOMPoint(x, y).matrixTransform(m));
      const cx = cantos.reduce((s, p) => s + p.x, 0) / 4, cy = cantos.reduce((s, p) => s + p.y, 0) / 4;
      const baixo = Math.max(...cantos.map((p) => p.y));
      const copia = u.cloneNode(true);
      copia.setAttribute("transform", `matrix(${[m.a, m.b, m.c, m.d, m.e, m.f].map((v) => Math.round(v * 1000) / 1000).join(" ")})`);
      copia.removeAttribute("style");
      const mexe = document.createElementNS(NS, "g");
      mexe.style.transformOrigin = `${r1(cx)}px ${r1(cy)}px`;
      mexe.appendChild(copia);
      camada.appendChild(mexe);
      u.style.opacity = "0";
      const dy = 776 + sorte() * 8 - baixo, dx = (sorte() - 0.5) * 26, giro = (sorte() < 0.5 ? -1 : 1) * (40 + sorte() * 50);
      mexe.animate([
        { offset: 0, transform: "translate(0px, 0px) rotate(0deg)" },
        { offset: 0.1, transform: "translate(0px, 0px) rotate(-10deg)" },
        { offset: 0.2, transform: "translate(0px, 1px) rotate(7deg)", easing: "cubic-bezier(.5, 0, .95, .55)" },
        { offset: 0.7, transform: `translate(${r1(dx)}px, ${r1(dy)}px) rotate(${r1(giro)}deg)`, easing: "cubic-bezier(.2, .7, .4, 1)" },
        { offset: 0.84, transform: `translate(${r1(dx * 1.2)}px, ${r1(dy - 15)}px) rotate(${r1(giro * 1.3)}deg)`, easing: "cubic-bezier(.6, 0, 1, .6)" },
        { offset: 1, transform: `translate(${r1(dx * 1.4)}px, ${r1(dy)}px) rotate(${r1(giro * 1.5)}deg)` },
      ], { duration: 1150, fill: "forwards" });
      return 1250;
    }

    let indo = false;
    svg.addEventListener("click", (e) => {
      const link = e.target.closest && e.target.closest("a.arv-faixa");
      if (!link || e.button > 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (indo) return;
      indo = true;
      const destino = link.getAttribute("href");
      const ramo = link.closest(".arv-vento");
      svg.querySelectorAll(".arv-vento").forEach((v) => balancar(v, (v === ramo ? 3.4 : 1.5) * (sorte() < 0.5 ? -1 : 1), 1100));
      // umas folhas se soltam com o tranco
      const folhas = ramo ? [...ramo.querySelectorAll("use.arv-f")] : [];
      for (let i = 0; i < 6 && folhas.length; i++) {
        const p = centroDe(folhas[Math.floor(sorte() * folhas.length)]);
        if (p) setTimeout(() => soltarFolha(p[0], p[1]), 60 + i * 90);
      }
      const visivel = (u) => u.style.opacity !== "0";
      const doRamo = ramo ? [...ramo.querySelectorAll('use[href="#arv-maca"]')].filter(visivel) : [];
      const todas = [...svg.querySelectorAll('.arv-vento use[href="#arv-maca"]')].filter(visivel);
      const flores = ramo ? [...ramo.querySelectorAll('use[href="#arv-flor"]')].filter(visivel) : [];
      const lista = doRamo.length ? doRamo : todas.length ? todas : flores;
      const espera = lista.length ? derrubar(lista[Math.floor(sorte() * lista.length)]) : 600;
      setTimeout(() => { if (svg.isConnected) location.hash = destino; }, espera);
    });
  }

  const guardado = new Map();
  window.PerotArvore = {
    MAX_FRUTOS: MAX,
    interagir,
    /** galhos: [{ id, nome, href, dica }] — os ids são notas, oracoes, frutos, colheitas, mapa. */
    desenho(qtdFrutos, galhos) {
      const n = Math.max(0, Math.min(MAX, qtdFrutos | 0));
      const chave = n + JSON.stringify(galhos);
      if (!guardado.has(chave)) guardado.set(chave, desenhoCompleto(galhos, n));
      return guardado.get(chave);
    },
  };
})();
