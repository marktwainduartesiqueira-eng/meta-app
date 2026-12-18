import { abrirPlanilha, linhas } from "../_lib/planilha";

const [file, sheet, from, to] = process.argv.slice(2);
const wb = abrirPlanilha(file);
const rows = linhas(wb.Sheets[sheet]) as unknown[][];
console.log("rows:", rows.length);
rows.slice(Number(from), Number(to)).forEach((r, i) =>
  console.log(Number(from) + i + 1, r.slice(0, 10).map((c) => String(c).slice(0, 40)).join(" | ")),
);
