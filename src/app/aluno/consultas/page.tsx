import type { Metadata } from "next";
import Link from "next/link";
import { getSessaoAluno } from "@/lib/aluno/sessao";
import { consultasDoAluno } from "@/lib/aluno/dados";
import { MODALIDADE_NOME, nomeEstado } from "@/lib/dominio";
import { fmtNota } from "@/lib/nota";
import { LinkVoltar } from "../partes";

export const metadata: Metadata = { title: "Minhas consultas" };

const quando = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Consultas anteriores do aluno, com data e filtros; cada uma abre o resultado e o PDF. */
export default async function MinhasConsultas() {
  const sessao = (await getSessaoAluno())!;
  const consultas = await consultasDoAluno(sessao.studentId);

  return (
    <div className="grid gap-4">
      <LinkVoltar href="/aluno">Início</LinkVoltar>
      <h1 className="t-headline text-brand-dark">Minhas consultas</h1>
      {consultas.length === 0 ? (
        <p className="rounded-2xl border border-border bg-white p-5 text-muted">Você ainda não fez nenhuma consulta.</p>
      ) : (
        <ul className="stagger grid gap-3">
          {consultas.map((c) => (
            <li key={c.id}>
              <Link
                href={`/aluno/consultas/${c.id}`}
                className="block rounded-2xl border border-border bg-white p-4 transition hover:border-brand"
              >
                <p className="text-xs font-semibold text-muted tabular">{quando(c.createdAt)}</p>
                <p className="mt-1 font-bold text-brand-dark">
                  {nomeEstado(c.uf)} · {MODALIDADE_NOME[c.modalidade] ?? c.modalidade}
                </p>
                <p className="text-sm text-muted">
                  Nota {fmtNota(c.nota)} · {c.faculdades} {c.faculdades === 1 ? "faculdade" : "faculdades"}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
