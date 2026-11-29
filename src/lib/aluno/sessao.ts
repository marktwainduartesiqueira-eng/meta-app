import "server-only";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { COOKIE_ALUNO, hashHex, tokenPlausivel } from "./token";

export interface SessaoAluno {
  studentId: string;
  nome: string;
  expiresAt: string;
  consultantId: string;
}

/**
 * Sessão do aluno da requisição atual, conferida no banco a cada requisição
 * (existe, não bloqueado, dentro da validade). Em cache por requisição.
 */
export const getSessaoAluno = cache(async (): Promise<SessaoAluno | null> => {
  const token = (await cookies()).get(COOKIE_ALUNO)?.value;
  if (!tokenPlausivel(token)) return null;
  const { data, error } = await createAdminClient().rpc("aluno_sessao", { p_token_hash: hashHex(token) });
  if (error || !Array.isArray(data) || data.length === 0) return null;
  const s = data[0] as { student_id: string; nome: string; expires_at: string; consultant_id: string };
  return { studentId: s.student_id, nome: s.nome, expiresAt: s.expires_at, consultantId: s.consultant_id };
});

/** IP do visitante, já em hash (com tempero secreto): o banco nunca recebe o IP puro. */
export async function ipHash(): Promise<string> {
  const h = await headers();
  const ip =
    h.get("x-nf-client-connection-ip") ?? // Netlify
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    h.get("x-real-ip") ??
    "desconhecido";
  return hashHex(ip, process.env.SUPABASE_SERVICE_ROLE_KEY ?? "");
}
