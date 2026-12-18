import Link from "next/link";
import { referenceScore, type Chance } from "@/lib/chance";
import type { SearchItem } from "@/lib/search";
import { edicoesComNota } from "@/lib/aluno/sorteio";
import { linkWhatsApp, mensagemConsultor } from "@/lib/aluno/whatsapp";
import type { ContextoAluno } from "@/lib/aluno/dados";
import MiniChart from "@/app/(app)/pesquisa/mini-chart";

/** Mesmas cores do selo de chance da pesquisa da equipe. */
const SELO: Record<Chance, string> = {
  Alta: "bg-emerald-100 text-emerald-800",
  Média: "bg-amber-100 text-amber-800",
  Baixa: "bg-orange-100 text-orange-800",
  Improvável: "bg-red-100 text-red-800",
  "Sem histórico": "bg-slate-100 text-slate-600",
};

export const botao =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-bold transition";
export const botaoSecundario = `${botao} border border-border-strong bg-white text-brand hover:bg-brand/5`;

/** "Falar com meu consultor": abre o WhatsApp do consultor responsável com a mensagem pronta. */
export function BotaoConsultor({ ctx, aluno }: { ctx: ContextoAluno; aluno: string }) {
  if (!ctx.consultorWhatsapp) return null;
  const href = linkWhatsApp(ctx.consultorWhatsapp, mensagemConsultor(ctx.consultorNome, aluno, ctx.ultima));
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={`${botao} bg-[#1f9d55] text-white hover:bg-[#188a49]`}>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-current">
        <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3.9 2.5 1.1 2.7.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.6-.3Z" />
      </svg>
      Falar com {ctx.consultorNome}
    </a>
  );
}

export function AvisoEstimativa() {
  return (
    <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <strong>Importante:</strong> a chance é uma estimativa feita só com o histórico das edições anteriores do FIES.
      Ela não garante aprovação.
    </p>
  );
}

/** Explicação curta, para leigos, das modalidades e do que significa a chance. */
export function Explicacoes() {
  return (
    <details className="group rounded-2xl border border-border bg-white px-5 py-4 text-sm">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-semibold text-brand-dark">
        O que significam as siglas e a chance?
        <span aria-hidden="true" className="text-muted transition group-open:rotate-180">⌄</span>
      </summary>
      <dl className="mt-2 grid gap-2 text-muted">
        <div><dt className="inline font-semibold text-foreground">AC (ampla concorrência):</dt> <dd className="inline">vagas do FIES abertas a todos.</dd></div>
        <div><dt className="inline font-semibold text-foreground">CAD (FIES Social):</dt> <dd className="inline">vagas para quem está inscrito no CadÚnico, com renda familiar mais baixa.</dd></div>
        <div><dt className="inline font-semibold text-foreground">PPIQ:</dt> <dd className="inline">vagas reservadas a pessoas pretas, pardas, indígenas e quilombolas.</dd></div>
        <div><dt className="inline font-semibold text-foreground">PcD:</dt> <dd className="inline">vagas reservadas a pessoas com deficiência.</dd></div>
      </dl>
      <p className="mt-3 text-muted">
        <span className="font-semibold text-foreground">Chance:</span> comparamos sua nota com a nota do último aprovado
        (ou a nota de corte) de cada edição. <b className="text-emerald-700">Alta</b>: sua nota alcança a maior delas.{" "}
        <b className="text-amber-700">Média</b>: alcança a média. <b className="text-orange-700">Baixa</b>: alcança só a
        menor. <b className="text-red-700">Improvável</b>: fica abaixo de todas.
      </p>
    </details>
  );
}

/** As faculdades de uma consulta: nome (sem link), cidade, estado, chance, base da estimativa e gráfico. */
export function ResultadoLista({ items, editions, nota }: { items: SearchItem[]; editions: string[]; nota: number }) {
  return (
    <ul className="stagger grid gap-4">
      {items.map((it) => {
        const n = edicoesComNota(it);
        // Cidade e campus muitas vezes vêm iguais na planilha ("Guarujá · Guarujá"): mostra uma vez só.
        const local = [...new Set([it.info.municipio, it.info.campus].map((v) => v?.trim()).filter(Boolean))].join(" · ");
        const nome = it.info.ies_nome.replace(/\s*-\s*$/, ""); // tira o hífen solto no fim de alguns nomes
        return (
          <li key={it.id} className="rounded-2xl border border-border bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="t-item text-brand-dark">{nome}</h3>
                <p className="text-sm text-muted">
                  {local ? `${local} · ` : ""}
                  {it.info.uf}
                </p>
              </div>
              <span className={`pop rounded-full px-3 py-1 text-sm font-bold ${SELO[it.res.chance]}`}>Chance {it.res.chance}</span>
            </div>
            <p className="mt-1 text-xs text-muted">
              Estimativa baseada em {n} {n === 1 ? "edição" : "edições"}
            </p>
            <div className="mt-3">
              <MiniChart
                data={editions.map((e) => {
                  const r = it.byEd.get(e);
                  return { edicao: e, ref: r ? referenceScore(r) : null, pos: r?.pos_ultimo_chamado ?? null };
                })}
                aluno={nota}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function LinkVoltar({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:underline">
      ← {children}
    </Link>
  );
}
