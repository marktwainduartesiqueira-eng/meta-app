import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_ALUNO } from "@/lib/aluno/token";

/**
 * Renova a sessão do Supabase e separa as duas entradas:
 * - equipe (Supabase Auth): todas as rotas, exceto /aluno;
 * - aluno (cookie próprio, conferido no banco pelo layout de /aluno): só /aluno.
 * Sessão de aluno em rota da equipe volta para /aluno. Sem nenhuma das duas, vai para /login.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(list) {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // getClaims valida o JWT localmente (sem rede) e só renova o token quando expira.
  const { data } = await supabase.auth.getClaims();
  const logged = !!data?.claims;
  const path = request.nextUrl.pathname;
  const isLogin = path.startsWith("/login");
  const isAluno = path === "/aluno" || path.startsWith("/aluno/");
  const isAlunoApi = path.startsWith("/api/aluno/");
  const temSessaoAluno = !!request.cookies.get(COOKIE_ALUNO)?.value;

  // Rotas de API do aluno conferem a sessão elas mesmas (e "sair" precisa funcionar sempre).
  if (isAlunoApi) return response;

  if (logged) {
    // Equipe: a área do aluno não é dela.
    if (isLogin || isAluno) return NextResponse.redirect(new URL("/", request.url));
    return response;
  }
  if (temSessaoAluno) {
    // Aluno: só /aluno. Qualquer rota da equipe (inclusive /login e /api/relatorio) volta para /aluno.
    if (isAluno) return response;
    return NextResponse.redirect(new URL("/aluno", request.url));
  }
  if (!isLogin) return NextResponse.redirect(new URL("/login", request.url));
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
