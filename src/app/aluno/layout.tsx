import Image from "next/image";
import { redirect } from "next/navigation";
import { getSessaoAluno } from "@/lib/aluno/sessao";

/**
 * Área do aluno: fora do layout da equipe (sem menu). A sessão é conferida no banco a cada
 * requisição; se deixou de valer (bloqueio, código trocado, acesso vencido), limpa o cookie e volta ao login.
 */
export default async function AlunoLayout({ children }: { children: React.ReactNode }) {
  const sessao = await getSessaoAluno();
  if (!sessao) redirect("/api/aluno/sair?motivo=expirou");

  return (
    <div className="min-h-dvh">
      <header className="bg-brand-dark">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <Image src="/brand/logo.png" alt="Metta Estudantil" width={603} height={300} className="h-10 w-auto" priority />
          <form action="/api/aluno/sair" method="post">
            <button className="min-h-11 rounded-full px-4 text-sm font-semibold text-white/85 transition hover:bg-white/10 hover:text-white">
              Sair
            </button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
    </div>
  );
}
