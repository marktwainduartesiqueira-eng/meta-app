import { readFileSync } from "node:fs";
import XLSX from "xlsx";

/** Abre um .xlsx do disco. */
export const abrirPlanilha = (arquivo: string) => XLSX.read(readFileSync(arquivo), { type: "buffer" });

/** Linhas de uma aba como matriz (células vazias viram ""), o formato que o parser da coleta espera. */
export const linhas = (aba: XLSX.WorkSheet) => XLSX.utils.sheet_to_json(aba, { header: 1, raw: true, defval: "" });
