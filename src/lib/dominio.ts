/** Vocabulário do FIES usado por pesquisa, relatório e área do aluno. Só dados; não importa nada do projeto. */

export const ESTADOS: [string, string][] = [
  ["AC", "Acre"], ["AL", "Alagoas"], ["AP", "Amapá"], ["AM", "Amazonas"], ["BA", "Bahia"], ["CE", "Ceará"],
  ["DF", "Distrito Federal"], ["ES", "Espírito Santo"], ["GO", "Goiás"], ["MA", "Maranhão"], ["MT", "Mato Grosso"],
  ["MS", "Mato Grosso do Sul"], ["MG", "Minas Gerais"], ["PA", "Pará"], ["PB", "Paraíba"], ["PR", "Paraná"],
  ["PE", "Pernambuco"], ["PI", "Piauí"], ["RJ", "Rio de Janeiro"], ["RN", "Rio Grande do Norte"],
  ["RS", "Rio Grande do Sul"], ["RO", "Rondônia"], ["RR", "Roraima"], ["SC", "Santa Catarina"],
  ["SP", "São Paulo"], ["SE", "Sergipe"], ["TO", "Tocantins"],
];

export const nomeEstado = (uf: string) => ESTADOS.find(([u]) => u === uf)?.[1] ?? uf;

export const MODALIDADES = ["AC", "AC - PPIQ", "AC - PcD", "CAD", "CAD - PPIQ", "CAD - PcD"];

/** Modalidade escolhida quando a pessoa ainda não escolheu nenhuma. */
export const MODALIDADE_PADRAO = "AC";

/** Nomes das modalidades para leigos. */
export const MODALIDADE_NOME: Record<string, string> = {
  AC: "Ampla concorrência",
  "AC - PPIQ": "Ampla concorrência · PPIQ",
  "AC - PcD": "Ampla concorrência · PcD",
  CAD: "FIES Social (CadÚnico)",
  "CAD - PPIQ": "FIES Social · PPIQ",
  "CAD - PcD": "FIES Social · PcD",
};

/** Uma linha de `v_historico`: um curso em uma edição e modalidade (colunas usadas pela pesquisa). */
export interface HistRow {
  course_id: number;
  ies_codigo: string;
  ies_nome: string;
  campus: string | null;
  municipio: string | null;
  uf: string;
  regiao: string;
  edicao: string;
  nota_corte: number | null;
  nota_ultimo_aprovado: number | null;
  vagas: number | null;
  pos_ultimo_chamado: number | null;
}

/** Linha completa de `v_historico`, como a página do curso a lê. */
export interface HistRowCompleta extends HistRow {
  modalidade: string;
  inscritos: number | null;
  pre_selecionados: number | null;
  postergados: number | null;
  desistentes: number | null;
  reprovados: number | null;
}
