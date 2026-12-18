/**
 * Preparação de textos para o casamento de faculdades (PRD "Casamento de faculdades na coleta", seção 4.1).
 * Funções puras, sem dependência da planilha.
 */

/** Palavras sem valor para comparar nomes de IES, de campus e de cidade. */
export const PALAVRAS_VAZIAS = new Set(["DE", "DA", "DO", "DAS", "DOS", "E", "CAMPUS", "UNIDADE", "SEDE", "POLO"]);

/** Tira acentos, pontuação e excesso de espaços; maiúsculas. "São Luíz-MA" → "SAO LUIZ MA". */
export function normalizar(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();
}

/** Palavras que carregam significado (sem "de", "da", "campus", "unidade", "sede", "polo"...). */
export function palavrasUteis(s: string): string[] {
  return normalizar(s)
    .split(" ")
    .filter((p) => p && !PALAVRAS_VAZIAS.has(p));
}

/**
 * Chave de uma cidade, para comparar grafias diferentes: sem acento e sem palavras pequenas,
 * e com Z e S unificados ("São Luíz" = "São Luís"; "Lauro Freitas" = "Lauro de Freitas").
 */
export function chaveCidade(s: string): string {
  return palavrasUteis(s)
    .map((p) => p.replace(/Z/g, "S"))
    .join(" ");
}

/**
 * Deixa só o texto do campus: sem códigos entre parênteses, sem CEP e sem o que vem depois de "|".
 * ("CAMPUS TURU (SEDE): São Luíz-MA | CEP 65056470" → "CAMPUS TURU : São Luíz-MA")
 */
export function limparCampus(campus: string): string {
  return campus
    .split("|")[0]
    .replace(/\(\s*\d+\s*\)/g, " ") // códigos: (1108141)
    .replace(/\bCEP\b[\s:]*\d[\d.\-]*/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * A cidade aparece NO TEXTO DO CAMPUS (e só nele)? Compara por palavras inteiras e em sequência, ignorando
 * acento, palavras pequenas, "z/s" e o estado ("/RJ", "- SP"). Nunca olha o nome da IES: quando o nome da IES
 * contém a cidade (Mineiros, Ribeirão Preto), isso gerava empate falso entre campi.
 */
export function cidadeNoCampus(cidade: string, campus: string): boolean {
  const alvo = chaveCidade(cidade).split(" ").filter(Boolean);
  if (alvo.length === 0) return false;
  const texto = chaveCidade(limparCampus(campus)).split(" ").filter(Boolean);
  for (let i = 0; i + alvo.length <= texto.length; i++) {
    if (alvo.every((p, k) => texto[i + k] === p)) return true;
  }
  return false;
}

/**
 * Dica de campus vinda da lista do MEC: o trecho depois do " - " no rótulo do campus
 * ("UNIVERSIDADE ESTÁCIO DE SÁ - CITTÁ" → "CITTÁ"). Vazio quando não há.
 */
export function dicaDeCampus(campusMec: string): string {
  const i = campusMec.indexOf(" - ");
  return i < 0 ? "" : limparCampus(campusMec.slice(i + 3));
}

// --- Casamento por nome e desempate por campus (PRD seções 4.2 e 4.3) ---

/** Palavras do campus (ou de qualquer texto de lugar) com Z/S unificados, para comparar grafias. */
export function palavrasDeLugar(s: string): string[] {
  return palavrasUteis(limparCampus(s)).map((p) => p.replace(/Z/g, "S"));
}

/** Variações de um nome de IES: a base escreve "Nome // Novo nome: Outro - SIGLA"; a lista do MEC, "Nome - CIDADE". */
function variacoesDeNome(s: string): string[][] {
  const partes = s
    .replace(/\bnovo nome\s*:/gi, "//")
    .replace(/\([^)]*\)/g, " ") // (códigos) e (siglas) entre parênteses
    .split(/\/\/|\s-\s|\s\/\s/)
    .map((p) => palavrasUteis(p))
    .filter((p) => p.length > 0);
  const todas = palavrasUteis(s.replace(/\([^)]*\)/g, " "));
  return todas.length ? [todas, ...partes] : partes;
}

/**
 * Parecença entre dois nomes de IES, de 0 a 1 (coeficiente de Dice sobre as palavras úteis), pegando
 * a melhor combinação entre as variações de cada lado ("Nome - SIGLA", "// Novo nome: ...").
 */
export function similaridadeNomes(a: string, b: string): number {
  let melhor = 0;
  for (const x of variacoesDeNome(a)) {
    const conj = new Set(x);
    for (const y of variacoesDeNome(b)) {
      const outro = new Set(y);
      let inter = 0;
      conj.forEach((p) => outro.has(p) && inter++);
      melhor = Math.max(melhor, (2 * inter) / (conj.size + outro.size));
    }
  }
  return melhor;
}

/** Palavras da dica de campus que ajudam a distinguir campi (sem repetir o nome da IES nem a cidade). */
export function palavrasDistintivas(dica: string, iesNomeMec: string, cidadeMec: string): string[] {
  const ignorar = new Set([...palavrasDeLugar(iesNomeMec), ...palavrasDeLugar(cidadeMec)]);
  return palavrasDeLugar(dica).filter((p) => !ignorar.has(p));
}

/**
 * O quanto o campus da base combina com a dica de campus da lista do MEC (0 a 1), ou null se a lista não deu
 * dica útil. Palavras que só repetem o nome da IES ou a cidade não ajudam a distinguir campi e são ignoradas.
 */
export function pontuacaoCampus(dica: string, campusBase: string, iesNomeMec: string, cidadeMec: string): number | null {
  const alvo = palavrasDistintivas(dica, iesNomeMec, cidadeMec);
  if (alvo.length === 0) return null;
  const base = new Set(palavrasDeLugar(campusBase));
  return alvo.filter((p) => base.has(p)).length / alvo.length;
}
