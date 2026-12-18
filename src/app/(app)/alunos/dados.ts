import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Profile } from "@/lib/supabase/server";
import { displayName } from "@/lib/names";
import type { Situacao } from "@/lib/aluno/cadastro";

export interface AlunoRow {
  id: string;
  nome: string;
  whatsapp: string;
  code: string;
  consultant_id: string;
  first_access_at: string | null;
  expires_at: string | null;
  blocked_at: string | null;
  created_at: string;
}

export interface Consultor {
  id: string;
  nome: string;
  temWhatsapp: boolean;
}

export const COLUNAS_ALUNO = "id,nome,whatsapp,code,consultant_id,first_access_at,expires_at,blocked_at,created_at";

/** Consultores que podem ser responsáveis: admin vê a equipe ativa; consultor, só a si mesmo. */
export async function listarConsultores(supabase: SupabaseClient, me: Profile): Promise<Consultor[]> {
  if (me.papel !== "admin") return [{ id: me.id, nome: displayName(me), temWhatsapp: !!me.whatsapp }];
  const { data } = await supabase.from("profiles").select("id,nome,apelido,email,whatsapp").eq("ativo", true).order("nome");
  return ((data ?? []) as { id: string; nome: string; apelido: string | null; email: string | null; whatsapp: string | null }[]).map((p) => ({
    id: p.id,
    nome: displayName(p),
    temWhatsapp: !!p.whatsapp,
  }));
}

export const dataBR = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

export const SELO_SITUACAO: Record<Situacao, string> = {
  "Ainda não acessou": "bg-slate-100 text-slate-700",
  Ativo: "bg-emerald-100 text-emerald-800",
  Vencido: "bg-amber-100 text-amber-800",
  Bloqueado: "bg-red-100 text-red-800",
};
