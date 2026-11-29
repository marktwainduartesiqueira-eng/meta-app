import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Cliente com a chave secreta (SUPABASE_SERVICE_ROLE_KEY): só no servidor, nunca no navegador.
 * Usado apenas pela área do aluno, que não tem conta no Supabase Auth. Neste projeto o papel
 * service_role não lê tabelas diretamente: ele só executa as funções aluno_* do banco, e cada
 * uma filtra pelo aluno da sessão (nunca por id enviado pelo navegador).
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_SERVICE_ROLE_KEY não configurada no servidor.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
