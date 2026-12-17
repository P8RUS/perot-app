/*
 * Perot — a logo: uma Bíblia aberta de onde nasce uma árvore, com folhas e maçãs.
 * "Será como a árvore plantada junto a ribeiros de águas, que dá o seu fruto no seu tempo" (Salmo 1.3).
 *
 * O desenho é um só, usado em dois lugares:
 *  - no app (tela inicial), com as cores do tema claro ou escuro (classes lg-* em css/perot.css);
 *  - nos arquivos de img/ (logo, ícone da aba e do aplicativo), montados por ferramentas/gerar-logo.js.
 * Para mudar a logo, mude só aqui e rode ferramentas/gerar-icones.ps1.
 */
(function (raiz) {
  const VIEWBOX = "0 -4 120 120";

  // folhas soltas na borda da copa: [x, y, giro em graus, variante clara?]
  const FOLHAS = [
    [26, 45, 160, 0], [30, 29, -150, 1], [44, 17, -118, 0], [60, 8, -90, 1], [76, 17, -62, 0],
    [90, 29, -30, 1], [93, 46, 18, 0], [82, 58, 52, 1], [38, 58, 128, 1], [52, 9, -104, 0], [68, 9, -76, 0],
  ];
  // maçãs dentro da copa: [x, y, tamanho]
  const MACAS = [
    [45, 37, 1.05], [66, 27, 1], [56, 47, 1.1], [77, 43, 1], [53, 21, 0.9], [39, 51, 0.95], [71, 56, 1], [84, 31, 0.85],
  ];

  const DESENHO = `
  <defs>
    <g id="perot-folha">
      <path d="M0 0 C2.5 -3.2 7 -3.2 9.5 0 C7 3.2 2.5 3.2 0 0 Z"/>
      <path class="lg-nervura" d="M1 0 L8.4 0"/>
    </g>
    <g id="perot-maca">
      <path class="lg-maca" d="M0 -2.2 C-1.4 -3.6 -4 -3.2 -4 -0.2 C-4 3 -1.8 4.4 0 3.6 C1.8 4.4 4 3 4 -0.2 C4 -3.2 1.4 -3.6 0 -2.2 Z"/>
      <path class="lg-cabo" d="M0 -2.2 Q0.2 -4 1.2 -4.8"/>
      <path class="lg-folhinha" d="M0.7 -3.7 C1.9 -5.3 3.7 -5.1 4.1 -4.5 C3.1 -3.5 1.7 -3.3 0.7 -3.7 Z"/>
      <path class="lg-luz" d="M-2.5 -0.6 C-2.6 -1.7 -1.9 -2.4 -1.1 -2.5"/>
    </g>
  </defs>

  <!-- a Bíblia aberta: capa, folhas de baixo, folhas de cima, linhas de texto e a fita -->
  <path class="lg-capa" d="M60 87 C50 81 26 79 9 85 L9 103 C26 97 50 99 60 105 C70 99 94 97 111 103 L111 85 C94 79 70 81 60 87 Z"/>
  <path class="lg-pagina lg-borda" d="M60 86 C50 80 28 78 12 84 L12 100 C28 94 50 96 60 102 Z"/>
  <path class="lg-pagina lg-borda" d="M60 86 C70 80 92 78 108 84 L108 100 C92 94 70 96 60 102 Z"/>
  <path class="lg-pagina lg-borda" d="M60 84 C50 78 28 76 14 82 L14 97 C28 91 50 93 60 99 Z"/>
  <path class="lg-pagina lg-borda" d="M60 84 C70 78 92 76 106 82 L106 97 C92 91 70 93 60 99 Z"/>
  <path class="lg-texto" d="M22 84.5 C32 81 46 81.5 54 85.5 M22 88.5 C32 85 46 85.5 54 89.5 M22 92.5 C32 89 46 89.5 54 93.5"/>
  <path class="lg-texto" d="M98 84.5 C88 81 74 81.5 66 85.5 M98 88.5 C88 85 74 85.5 66 89.5 M98 92.5 C88 89 74 89.5 66 93.5"/>
  <path class="lg-borda" fill="none" d="M60 84 L60 99"/>
  <path class="lg-fita" d="M61.2 99 L61.2 112 L63.6 109.6 L66 112 L66 98.2 Z"/>

  <!-- a árvore nasce do meio do livro -->
  <path class="lg-raiz" d="M57 86.5 C53 84.5 48 85 43 87 M63 86.5 C67 84.5 72 85 77 87 M58.5 88 C56.5 89.5 53.5 90.3 50.5 90.8"/>
  <path class="lg-tronco" d="M55 89 C56.8 80 57.4 70 56.6 56 L63.4 56 C62.6 70 63.2 80 65 89 C62 87.6 58 87.6 55 89 Z"/>
  <path class="lg-casca" d="M59 85 C59.6 77 60 69 59.5 61 M61.6 80 C61.9 75 62 71 61.7 66"/>
  <path class="lg-galho" d="M58 68 C53 64 48 61.5 42 60 M62 64 C67 60 72 58 79 57.5 M60 58 L60 44"/>

  <!-- copa -->
  <g class="lg-copa">
    <circle cx="60" cy="40" r="22"/><circle cx="40" cy="47" r="14"/><circle cx="80" cy="47" r="14"/>
    <circle cx="44" cy="30" r="14"/><circle cx="76" cy="30" r="14"/><circle cx="60" cy="22" r="15"/>
  </g>
  <g class="lg-brilho">
    <circle cx="49" cy="25" r="7"/><circle cx="71" cy="21" r="6"/><circle cx="37" cy="43" r="5"/><circle cx="83" cy="40" r="5.5"/>
  </g>
  ${FOLHAS.map(([x, y, g, clara]) => `<use href="#perot-folha" class="${clara ? "lg-folha2" : "lg-folha"}" transform="translate(${x} ${y}) rotate(${g})"/>`).join("")}

  <!-- maçãs -->
  ${MACAS.map(([x, y, s]) => `<use href="#perot-maca" transform="translate(${x} ${y}) scale(${s})"/>`).join("")}
  `;

  raiz.PerotLogo = { VIEWBOX, DESENHO };
  if (typeof module !== "undefined" && module.exports) module.exports = raiz.PerotLogo;
})(typeof window !== "undefined" ? window : globalThis);
