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
