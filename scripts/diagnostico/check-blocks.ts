import { abrirPlanilha, linhas } from "../_lib/planilha";

const wb = abrirPlanilha(process.argv[2]);
for (const name of wb.SheetNames) {
  const rows = linhas(wb.Sheets[name]) as unknown[][];
  const blocks: string[] = [];
  rows.forEach((r, i) => {
    const a = String(r[0] ?? "").trim().toUpperCase();
    if (a === "CURSO:" || a === "IES:") blocks.push(`${i + 1}:${a}${String(r[1] ?? "").slice(0, 60)}`);
  });
  const cursos = blocks.filter((b) => b.includes(":CURSO:"));
  if (cursos.length !== 1) console.log(name, "blocos de curso:", cursos.length, blocks.slice(0, 6));
}
