import { getCurrentProfile, type Profile } from "@/lib/supabase/server";

/** O papel "admin" decide o que a equipe vê e faz. Uma pergunta, uma resposta, em todo o sistema. */
export const ehAdmin = (p: Profile | null | undefined): p is Profile & { papel: "admin" } => p?.papel === "admin";

/** Perfil de quem está logado e já foi aprovado (ativo); null para visitante, pendente ou desativado. */
export async function perfilAtivo(): Promise<Profile | null> {
  const me = await getCurrentProfile();
  return me?.ativo ? me : null;
}
