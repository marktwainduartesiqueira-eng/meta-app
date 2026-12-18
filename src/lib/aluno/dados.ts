import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { HistRow } from "@/lib/dominio";
import type { ResultadoSalvo } from "./consulta-salva";

/*
 * Leituras da área do aluno. Todas recebem o id do aluno vindo da SESSÃO (getSessaoAluno),
 * nunca de algo enviado pelo navegador. As funções do banco filtram por esse id.
 */

export interface ContextoAluno {
  consultorNome: string;
  consultorWhatsapp: string | null;
  consultaDisponivel: boolean;
  consultaHoje: string | null;
  ultima: { nota: number; modalidade: string; uf: string } | null;
}

export async function contextoAluno(studentId: string): Promise<ContextoAluno | null> {
  const { data, error } = await createAdminClient().rpc("aluno_contexto", { p_student_id: studentId });
  const c = Array.isArray(data) ? data[0] : null;
  if (error || !c) return null;
  return {
    consultorNome: c.consultor_nome,
    consultorWhatsapp: c.consultor_whatsapp,
    consultaDisponivel: c.consulta_disponivel,
    consultaHoje: c.consulta_hoje,
    ultima: c.ult_nota === null ? null : { nota: Number(c.ult_nota), modalidade: c.ult_modalidade, uf: c.ult_uf },
  };
}

export async function historicoDoEstado(modalidade: string, uf: string): Promise<HistRow[] | null> {
  const { data, error } = await createAdminClient().rpc("aluno_historico", { p_modalidade: modalidade, p_uf: uf });
  return error ? null : ((data ?? []) as HistRow[]);
}

export async function cursosVistos(studentId: string, modalidade: string): Promise<number[] | null> {
  const { data, error } = await createAdminClient().rpc("aluno_vistos", { p_student_id: studentId, p_modalidade: modalidade });
  return error ? null : ((data ?? []) as number[]);
}

export interface ConsultaResumo {
  id: string;
  createdAt: string;
  nota: number;
  modalidade: string;
  uf: string;
  faculdades: number;
}

export async function consultasDoAluno(studentId: string): Promise<ConsultaResumo[]> {
  const { data } = await createAdminClient().rpc("aluno_consultas", { p_student_id: studentId });
  return ((data ?? []) as { id: string; created_at: string; nota: number; modalidade: string; uf: string; faculdades: number }[]).map(
    (q) => ({ id: q.id, createdAt: q.created_at, nota: Number(q.nota), modalidade: q.modalidade, uf: q.uf, faculdades: q.faculdades }),
  );
}

export interface ConsultaCompleta extends Omit<ConsultaResumo, "faculdades"> {
  resultado: ResultadoSalvo;
}

/** Uma consulta DESTE aluno (o banco filtra por aluno e por id). */
export async function consultaDoAluno(studentId: string, queryId: string): Promise<ConsultaCompleta | null> {
  if (!/^[0-9a-f-]{36}$/i.test(queryId)) return null;
  const { data } = await createAdminClient().rpc("aluno_consulta", { p_student_id: studentId, p_query_id: queryId });
  const q = Array.isArray(data) ? data[0] : null;
  if (!q) return null;
  return { id: q.id, createdAt: q.created_at, nota: Number(q.nota), modalidade: q.modalidade, uf: q.uf, resultado: q.results };
}
