import type { Metadata } from "next";
import { getSessaoAluno } from "@/lib/aluno/sessao";

export const metadata: Metadata = { title: "Área do aluno" };

const dataBR = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "long", year: "numeric" });

/** Tela do aluno. Etapa 3: saudação e validade; a pesquisa entra na etapa 4. */
export default async function AlunoPage() {
  const sessao = (await getSessaoAluno())!; // o layout já garantiu a sessão
  const primeiroNome = sessao.nome.trim().split(/\s+/)[0];

  return (
    <section className="rise rounded-2xl border border-border bg-white p-6">
      <h1 className="t-headline text-brand-dark">Olá, {primeiroNome}!</h1>
      <p className="mt-2 text-muted">
        Seu acesso vale até <strong className="text-foreground">{dataBR(sessao.expiresAt)}</strong>.
      </p>
    </section>
  );
}
