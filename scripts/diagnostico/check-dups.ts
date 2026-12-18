import { parseCandidates } from "../../src/lib/collect/sheet";
import { abrirPlanilha, linhas } from "../_lib/planilha";

const wb = abrirPlanilha(process.argv[2]);
for (const name of wb.SheetNames) {
  const rows = linhas(wb.Sheets[name]);
  const { candidates } = parseCandidates(rows as never);
  const by = new Map<string, typeof candidates>();
  for (const c of candidates) by.set(c.inscription, [...(by.get(c.inscription) ?? []), c]);
  for (const [k, v] of by) {
    if (k && v.length > 1) console.log(name, k, v.map((c) => `${c.rank}:${c.name}:${c.score}:${c.statusRaw}`));
  }
}
