import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { COOKIE_ALUNO, hashHex, tokenPlausivel } from "@/lib/aluno/token";

/**
 * Encerra a sessão do aluno: apaga no banco e remove o cookie.
 * POST = botão "Sair". GET = sessão que deixou de valer (bloqueio, código trocado, acesso vencido).
 */
async function sair(request: NextRequest) {
  const store = await cookies();
  const token = store.get(COOKIE_ALUNO)?.value;
  if (tokenPlausivel(token)) {
    try {
      await createAdminClient().rpc("aluno_sair", { p_token_hash: hashHex(token) });
    } catch {
      // Mesmo se o banco falhar, o cookie sai: o aluno nunca fica preso.
    }
  }
  store.delete(COOKIE_ALUNO);
  const motivo = request.nextUrl.searchParams.get("motivo");
  const destino = new URL("/login", request.url);
  destino.searchParams.set("aluno", motivo === "expirou" ? "expirou" : "saiu");
  return NextResponse.redirect(destino, 303);
}

export const GET = sair;
export const POST = sair;
