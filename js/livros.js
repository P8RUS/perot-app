/*
 * Perot — os 66 livros da Bíblia.
 *
 * Cada livro tem:
 *   id        identificador curto e estável (usado nas referências salvas)
 *   nome      nome por extenso
 *   abrev     abreviação usada para exibir
 *   caps      número de capítulos
 *   apelidos  formas que a pessoa pode digitar (sem acento, minúsculas, sem espaços/pontos)
 *
 * Apelidos que também são palavras comuns em português ("os", "na", "ex", "ap")
 * ficam em AMBIGUOS: só valem com versículo ("os 6.3") ou com maiúscula ("Os 6").
 */
(function () {
  const AT = [
    ["gn", "Gênesis", "Gn", 50, ["genesis", "gen", "gn"]],
    ["ex", "Êxodo", "Êx", 40, ["exodo", "exo", "ex"]],
    ["lv", "Levítico", "Lv", 27, ["levitico", "lev", "lv"]],
    ["nm", "Números", "Nm", 36, ["numeros", "nm"]],
    ["dt", "Deuteronômio", "Dt", 34, ["deuteronomio", "deut", "dt"]],
    ["js", "Josué", "Js", 24, ["josue", "jos", "js"]],
    ["jz", "Juízes", "Jz", 21, ["juizes", "jz"]],
    ["rt", "Rute", "Rt", 4, ["rute", "rt"]],
    ["1sm", "1 Samuel", "1Sm", 31, ["1samuel", "1sam", "1sm"]],
    ["2sm", "2 Samuel", "2Sm", 24, ["2samuel", "2sam", "2sm"]],
    ["1rs", "1 Reis", "1Rs", 22, ["1reis", "1rs"]],
    ["2rs", "2 Reis", "2Rs", 25, ["2reis", "2rs"]],
    ["1cr", "1 Crônicas", "1Cr", 29, ["1cronicas", "1cron", "1cr"]],
    ["2cr", "2 Crônicas", "2Cr", 36, ["2cronicas", "2cron", "2cr"]],
    ["ed", "Esdras", "Ed", 10, ["esdras", "esd", "ed"]],
    ["ne", "Neemias", "Ne", 13, ["neemias", "nee", "ne"]],
    ["et", "Ester", "Et", 10, ["ester", "est", "et"]],
    ["job", "Jó", "Jó", 42, ["job"]], // "jó" com acento é tratado à parte
    ["sl", "Salmos", "Sl", 150, ["salmos", "salmo", "sl"]],
    ["pv", "Provérbios", "Pv", 31, ["proverbios", "prov", "pv"]],
    ["ec", "Eclesiastes", "Ec", 12, ["eclesiastes", "ecl", "ec"]],
    ["ct", "Cânticos", "Ct", 8, ["canticos", "cantico", "cantares", "ct", "cnt"]],
    ["is", "Isaías", "Is", 66, ["isaias", "isa", "is"]],
    ["jr", "Jeremias", "Jr", 52, ["jeremias", "jer", "jr"]],
    ["lm", "Lamentações", "Lm", 5, ["lamentacoes", "lam", "lm"]],
    ["ez", "Ezequiel", "Ez", 48, ["ezequiel", "eze", "ez"]],
    ["dn", "Daniel", "Dn", 12, ["daniel", "dan", "dn"]],
    ["os", "Oseias", "Os", 14, ["oseias", "os"]],
    ["jl", "Joel", "Jl", 3, ["joel", "jl"]],
    ["am", "Amós", "Am", 9, ["amos", "am"]],
    ["ob", "Obadias", "Ob", 1, ["obadias", "obd", "ob"]],
    ["jn", "Jonas", "Jn", 4, ["jonas", "jn"]],
    ["mq", "Miqueias", "Mq", 7, ["miqueias", "miq", "mq"]],
    ["na", "Naum", "Na", 3, ["naum", "na"]],
    ["hc", "Habacuque", "Hc", 3, ["habacuque", "hab", "hc"]],
    ["sf", "Sofonias", "Sf", 3, ["sofonias", "sof", "sf"]],
    ["ag", "Ageu", "Ag", 2, ["ageu", "ag"]],
    ["zc", "Zacarias", "Zc", 14, ["zacarias", "zac", "zc"]],
    ["ml", "Malaquias", "Ml", 4, ["malaquias", "ml"]],
  ];

  const NT = [
    ["mt", "Mateus", "Mt", 28, ["mateus", "mat", "mt"]],
    ["mc", "Marcos", "Mc", 16, ["marcos", "mc"]],
    ["lc", "Lucas", "Lc", 24, ["lucas", "luc", "lc"]],
    ["jo", "João", "Jo", 21, ["joao", "jo"]],
    ["at", "Atos", "At", 28, ["atos", "at"]],
    ["rm", "Romanos", "Rm", 16, ["romanos", "rom", "rm"]],
    ["1co", "1 Coríntios", "1Co", 16, ["1corintios", "1cor", "1co"]],
    ["2co", "2 Coríntios", "2Co", 13, ["2corintios", "2cor", "2co"]],
    ["gl", "Gálatas", "Gl", 6, ["galatas", "gal", "gl"]],
    ["ef", "Efésios", "Ef", 6, ["efesios", "ef"]],
    ["fp", "Filipenses", "Fp", 4, ["filipenses", "fil", "fp", "fl"]],
    ["cl", "Colossenses", "Cl", 4, ["colossenses", "col", "cl"]],
    ["1ts", "1 Tessalonicenses", "1Ts", 5, ["1tessalonicenses", "1tes", "1ts"]],
    ["2ts", "2 Tessalonicenses", "2Ts", 3, ["2tessalonicenses", "2tes", "2ts"]],
    ["1tm", "1 Timóteo", "1Tm", 6, ["1timoteo", "1tim", "1tm"]],
    ["2tm", "2 Timóteo", "2Tm", 4, ["2timoteo", "2tim", "2tm"]],
    ["tt", "Tito", "Tt", 3, ["tito", "tt"]],
    ["fm", "Filemom", "Fm", 1, ["filemom", "filemon", "fm"]],
    ["hb", "Hebreus", "Hb", 13, ["hebreus", "heb", "hb"]],
    ["tg", "Tiago", "Tg", 5, ["tiago", "tg"]],
    ["1pe", "1 Pedro", "1Pe", 5, ["1pedro", "1pe", "1pd"]],
    ["2pe", "2 Pedro", "2Pe", 3, ["2pedro", "2pe", "2pd"]],
    ["1jo", "1 João", "1Jo", 5, ["1joao", "1jo"]],
    ["2jo", "2 João", "2Jo", 1, ["2joao", "2jo"]],
    ["3jo", "3 João", "3Jo", 1, ["3joao", "3jo"]],
    ["jd", "Judas", "Jd", 1, ["judas", "jd"]],
    ["ap", "Apocalipse", "Ap", 22, ["apocalipse", "apoc", "ap"]],
  ];

  const AMBIGUOS = new Set(["os", "na", "ex", "ap"]);

  function montar(lista, testamento) {
    return lista.map(([id, nome, abrev, caps, apelidos]) => ({
      id, nome, abrev, caps, apelidos, testamento,
    }));
  }

  const livros = [...montar(AT, "AT"), ...montar(NT, "NT")];
  const porId = Object.fromEntries(livros.map((l) => [l.id, l]));
  const porApelido = {};
  livros.forEach((l) => l.apelidos.forEach((a) => (porApelido[a] = l)));

  window.PerotLivros = {
    livros,
    porId,
    porApelido,
    AMBIGUOS,
    ordem: Object.fromEntries(livros.map((l, i) => [l.id, i])),
  };
})();
