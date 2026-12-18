import { parseCompiladoSheet } from "../../src/lib/import/compilado";
import { abrirPlanilha, linhas } from "../_lib/planilha";
for (const ed of ["25.1", "25.2", "26.1"]) {
  const wb = abrirPlanilha(`Tabelas/Dados Compilados - FIES ${ed}.xlsx`);
  for (const name of wb.SheetNames) {
    const rows = linhas(wb.Sheets[name]) as never;
    const seen = new Map<string, string>();
    for (const r of parseCompiladoSheet(name, rows)) {
      if (seen.has(r.chave)) console.log(ed, name.trim(), "DUP", r.chave, seen.get(r.chave), r.cursoCodigo, r.campus);
      seen.set(r.chave, r.cursoCodigo);
    }
  }
}
