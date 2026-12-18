/** Classes Tailwind compartilhadas por vários formulários. Cada constante repete exatamente o visual que já existia. */

const CAMPO_BASE = "rounded-xl border border-border bg-white px-3.5 py-2.5 text-base";
const CAMPO_FOCO = "outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

/** Campo de formulário (login da equipe). */
export const campoSimples = `w-full ${CAMPO_BASE} ${CAMPO_FOCO}`;

/** Campo de formulário com rótulo acima. */
export const campoComRotulo = `mt-1 w-full ${CAMPO_BASE} ${CAMPO_FOCO}`;

/** Campo de formulário com altura mínima de toque (telas de aluno e de cadastro). */
export const campo = `mt-1 min-h-11 w-full ${CAMPO_BASE} ${CAMPO_FOCO}`;

/** Campo sem foco destacado (filtros da pesquisa e importação). */
export const campoFiltro = `w-full ${CAMPO_BASE}`;
export const campoFiltroComRotulo = `mt-1 w-full ${CAMPO_BASE}`;

/** Selos de chance de aprovação, iguais na pesquisa da equipe e na área do aluno. */
export const seloChance = {
  Alta: "bg-emerald-100 text-emerald-800",
  Média: "bg-amber-100 text-amber-800",
  Baixa: "bg-orange-100 text-orange-800",
  Improvável: "bg-red-100 text-red-800",
  "Sem histórico": "bg-slate-100 text-slate-600",
} as const;
