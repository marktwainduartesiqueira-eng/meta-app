import { NextResponse, type NextRequest } from "next/server";
import { getCurrentProfile, createClient } from "@/lib/supabase/server";
import { respostaRelatorioPdf } from "@/lib/relatorio-pdf";
import { parseUfQuotas, runSearch } from "@/lib/search";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile || !profile.ativo) return new NextResponse("Não autorizado", { status: 401 });

  const sp = Object.fromEntries(request.nextUrl.searchParams.entries());
  const supabase = await createClient();
  const out = await runSearch(supabase, sp);
  if (out.error) return new NextResponse(`Erro na consulta: ${out.error}`, { status: 500 });

  const filtros = [
    sp.uf && `estados ${[...parseUfQuotas(sp.uf)].map(([u, n]) => `${u} (${n})`).join(", ")}`,
    sp.q && `busca “${sp.q}”`,
    sp.so_chances && "só chance Alta/Média",
  ]
    .filter(Boolean)
    .join(" · ");

  const aluno = (sp.nome ?? "").trim().slice(0, 80);
  return respostaRelatorioPdf(
    { aluno, nota: out.nota, modalidade: out.modalidade, filtros, editions: out.editions, items: out.list, total: out.total, data: new Date() },
    "no-store",
  );
}
