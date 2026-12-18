/**
 * Avisos da tela de coleta antes e depois do download (PRD "Casamento de faculdades na coleta", seção 5).
 * Funções puras: o diagnóstico da base, a contagem de células por modalidade e os textos de resumo.
 * Nada aqui escreve na planilha.
 */
import type { Rows } from "../import/compilado";
import type { FillItem } from "./fill-template";
import { indexTemplate, type TemplateEntry, type TemplateIndex } from "./template";
import { normalizar } from "./texto";
import { MODALITY_ORDER, type ModalityCode } from "./types";

/** Colunas de coleta que a planilha-base precisa ter, com título, em cada aba. */
const COLUNAS_DE_COLETA = ["inscritos", "pre", "postergados", "desistentes", "reprovados", "pos", "nota"] as const;

export interface DiagnosticoBase {
  /** Faculdades da base (somadas as abas) com o código do curso mas sem o da IES. */
  semCodigoIes: number;
  /** Com o código da IES mas sem o do curso. */
  semCodigoCurso: number;
  /** Sem nenhum dos dois códigos. */
  semNenhumCodigo: number;
  /** Mesma IES, mesmo curso e mesmo campus em mais de uma linha da mesma aba (a base tem linha repetida). */
  duplicadas: { modalidade: ModalityCode; iesCodigo: string; cursoCodigo: string; campus: string; linhas: number }[];
  /** Abas cujas colunas de coleta (F:M) não têm título: nada seria gravado nelas, sem erro na tela. */
  abasSemTitulos: ModalityCode[];
}

/** Lê a planilha-base e aponta o que costuma passar em silêncio: linhas sem código, repetidas e abas sem título. */
export function diagnosticarBase(sheets: { name: string; rows: Rows }[]): DiagnosticoBase {
  const index = indexTemplate(sheets);
  const d: DiagnosticoBase = { semCodigoIes: 0, semCodigoCurso: 0, semNenhumCodigo: 0, duplicadas: [], abasSemTitulos: [] };

  const grupos = new Map<string, TemplateEntry[]>();
  for (const e of index.entries) {
    if (!e.iesCodigo && !e.cursoCodigo) d.semNenhumCodigo++;
    else if (!e.iesCodigo) d.semCodigoIes++;
    else if (!e.cursoCodigo) d.semCodigoCurso++;
    else {
      const k = `${e.modality}|${e.iesCodigo}|${e.cursoCodigo}|${normalizar(e.campus)}`;
      grupos.set(k, [...(grupos.get(k) ?? []), e]);
    }
  }
  for (const g of grupos.values()) {
    if (g.length > 1) {
      d.duplicadas.push({ modalidade: g[0].modality, iesCodigo: g[0].iesCodigo, cursoCodigo: g[0].cursoCodigo, campus: g[0].campus, linhas: g.length });
    }
  }

  for (const [modalidade, cols] of Object.entries(index.columns) as [ModalityCode, Record<string, number>][]) {
    if (COLUNAS_DE_COLETA.some((c) => cols[c] === undefined)) d.abasSemTitulos.push(modalidade);
  }
  return d;
}

/** Quantas faculdades e quantas células cada modalidade receberia (ou recebeu): só conta o que tem coluna e valor. */
export function celulasPrevistas(index: TemplateIndex, items: FillItem[]): Record<string, { faculdades: number; celulas: number }> {
  const out: Record<string, { faculdades: number; celulas: number }> = {};
  const colunaDe: Record<keyof FillItem["values"], string> = {
    inscritos: "inscritos",
    preSelecionados: "pre",
    postergados: "postergados",
    desistentes: "desistentes",
    reprovados: "reprovados",
    posicaoUltimoChamado: "pos",
    notaUltimoAprovado: "nota",
  };
  for (const item of items) {
    const m = item.entry.modality;
    const cols = index.columns[m] ?? {};
    const atual = (out[m] ??= { faculdades: 0, celulas: 0 });
    atual.faculdades++;
    for (const [campo, coluna] of Object.entries(colunaDe)) {
      const v = item.values[campo as keyof FillItem["values"]];
      if (cols[coluna] !== undefined && v !== null && v !== undefined && Number.isFinite(v)) atual.celulas++;
    }
  }
  return out;
}

export interface ResumoModalidade {
  modality: ModalityCode;
  faculdades: number;
  celulas: number;
  /** Havia faculdades aprovadas para esta aba, mas nenhuma célula foi gravada. */
  alerta: boolean;
}

/** Uma linha por aba oficial, na ordem de sempre, mesmo as que não receberam nada. */
export function resumirPorModalidade(porModalidade: Record<string, { faculdades: number; celulas: number }>): ResumoModalidade[] {
  return MODALITY_ORDER.map((modality) => {
    const { faculdades, celulas } = porModalidade[modality] ?? { faculdades: 0, celulas: 0 };
    return { modality, faculdades, celulas, alerta: faculdades > 0 && celulas === 0 };
  });
}

const milhar = (n: number) => String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const plural = (n: number, um: string, varios: string) => `${milhar(n)} ${n === 1 ? um : varios}`;

/** Mensagem depois do download: faculdades e células são contagens diferentes e vêm com rótulos claros. */
export function mensagemDownload(r: { faculdades: number; celulas: number; formulasPreservadas: number; alturasAjustadas: number }): string {
  const partes = [`Planilha gerada: ${plural(r.faculdades, "faculdade", "faculdades")}, ${plural(r.celulas, "célula preenchida", "células preenchidas")}`];
  if (r.formulasPreservadas) partes.push(`${plural(r.formulasPreservadas, "célula com fórmula foi preservada", "células com fórmula foram preservadas")}`);
  if (r.alturasAjustadas) partes.push(`altura aumentada em ${plural(r.alturasAjustadas, "linha", "linhas")} para o texto caber`);
  return `${partes.join("; ")}. Para completar outras modalidades depois, use este arquivo como planilha-base no próximo envio.`;
}
