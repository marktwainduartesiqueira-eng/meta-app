import type { Chance } from "@/lib/chance";
import type { SearchItem } from "@/lib/search";

/** Quantas faculdades cada consulta do aluno mostra. */
export const POR_CONSULTA = 3;

/** Ordem de preferência para completar quando faltar algum grupo. */
const ORDEM: Chance[] = ["Alta", "Média", "Baixa", "Improvável"];

/** Número aleatório em [0, 1). Injetável para os testes. */
export type Rng = () => number;

function tirar<T>(lista: T[], rng: Rng): T {
  const i = Math.floor(rng() * lista.length);
  return lista.splice(i, 1)[0];
}

function embaralhar<T>(lista: T[], rng: Rng): T[] {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Escolhe as faculdades da consulta do aluno (PRD 4.3):
 * - só as que têm alguma nota de referência e ainda não foram mostradas a ele nesta modalidade;
 * - de preferência 1 Alta, 1 Média e 1 Baixa, sorteando dentro de cada grupo;
 * - faltando algum grupo, completa com o que houver: Alta, Média, Baixa e, por último, Improvável;
 * - devolve em ordem misturada; menos de 3 se não houver mais; vazio se esgotou.
 */
export function sortearFaculdades(itens: SearchItem[], vistos: Iterable<number>, rng: Rng = Math.random): SearchItem[] {
  const jaVistos = new Set(vistos);
  const grupos = new Map<Chance, SearchItem[]>(ORDEM.map((c) => [c, []]));
  for (const it of itens) {
    if (jaVistos.has(it.id)) continue;
    if (!it.res.refs.some((r) => r.ref !== null)) continue; // sem nenhuma nota de referência
    grupos.get(it.res.chance)?.push(it);
  }

  const escolhidos: SearchItem[] = [];
  for (const c of ["Alta", "Média", "Baixa"] as Chance[]) {
    const g = grupos.get(c)!;
    if (g.length && escolhidos.length < POR_CONSULTA) escolhidos.push(tirar(g, rng));
  }
  for (const c of ORDEM) {
    const g = grupos.get(c)!;
    while (g.length && escolhidos.length < POR_CONSULTA) escolhidos.push(tirar(g, rng));
  }
  return embaralhar(escolhidos, rng);
}

/** Em quantas edições a estimativa se baseia (edições com nota de referência). */
export function edicoesComNota(it: SearchItem): number {
  return it.res.refs.filter((r) => r.ref !== null).length;
}
