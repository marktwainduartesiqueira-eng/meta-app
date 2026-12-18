import XLSX from "xlsx";
import { abrirPlanilha, linhas } from "../_lib/planilha";

const [file, sheet] = process.argv.slice(2);
const wb = abrirPlanilha(file);
const name = sheet ?? wb.SheetNames[0];
const rows = linhas(wb.Sheets[name]) as unknown[][];
console.log(file.split("\\").pop(), name, "rows", rows.length);
for (let i = 0; i < 4; i++) {
  console.log(
    "H" + i,
    rows[i].map((c, j) => (String(c).trim() ? `${XLSX.utils.encode_col(j)}=${String(c).replace(/\s+/g, " ").slice(0, 38)}` : "")).filter(Boolean).join(" ; "),
  );
}
let data = 0;
const sample: string[] = [];
for (const r of rows) {
  if (/\(\d+\)/.test(String(r[1])) && /\d/.test(String(r[2]))) {
    data++;
    if (sample.length < 2) sample.push(r.map((c, j) => `${XLSX.utils.encode_col(j)}=${String(c).slice(0, 30)}`).join(" ; "));
  }
}
console.log("data rows:", data);
console.log(sample);
