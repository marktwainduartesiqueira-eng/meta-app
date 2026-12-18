/** Todas as datas do sistema são mostradas no horário de Brasília, em qualquer servidor. */
const FUSO = "America/Sao_Paulo";

type Data = string | Date;
const d = (v: Data) => new Date(v);

/** 31/12/2026 */
export const dataBR = (v: Data) => d(v).toLocaleDateString("pt-BR", { timeZone: FUSO });

/** 31/12/2026, 14:05 */
export const dataHoraBR = (v: Data) =>
  d(v).toLocaleString("pt-BR", { timeZone: FUSO, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** 31 de dezembro de 2026 */
export const dataLongaBR = (v: Data) =>
  d(v).toLocaleDateString("pt-BR", { timeZone: FUSO, day: "2-digit", month: "long", year: "numeric" });

/** AAAA-MM-DD de hoje, para comparar com datas do banco. */
export const hojeISO = () => new Date().toLocaleDateString("en-CA", { timeZone: FUSO });

export const horaAgora = () =>
  Number(new Intl.DateTimeFormat("pt-BR", { hour: "numeric", hour12: false, timeZone: FUSO }).format(new Date()));

export const diaDoMesAgora = () =>
  Number(new Intl.DateTimeFormat("en-CA", { day: "numeric", timeZone: FUSO }).format(new Date()));
