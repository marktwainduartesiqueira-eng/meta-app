# STATUS.md — Estado atual do projeto

> Atualizado a cada sessão. A próxima IA começa lendo este arquivo.

**Última atualização:** 29/11/2026
**Fase:** Preparação (pré-execução)
**Prazo de lançamento da v1:** 20/11/2026

---

## Concluído até agora

- [x] Análise do metta-app atual (código, banco, segurança)
- [x] PRD v4.1 escrito e aprovado
- [x] Pasta `materiais-site` criada no computador do Mark
- [x] Decisões: Vercel (hospedagem), Cloudflare (DNS), Supabase Pro
- [x] Escopo da v1 definido: Home, Assessoria, Sobre, Curso,
      Aprovados, Blog, Contato, Privacidade
- [x] ~~Fase 2: área do aluno com pesquisa de 3 dias (jan/2027)~~ — substituída pelo
      `PRD-area-do-aluno.md` (29/11/2026): acesso por código, 1 consulta por dia por 3 meses
- [x] Depoimentos: Layla confirmou autorizações assinadas

### Sessão de 14/11/2026 — design e organização do app interno

- [x] Design do app interno (só visual, sem mudar funções, PDF ou gráficos): paleta e tipografia da landing,
      composição "Folha de atendimento", responsividade, movimento sutil, menu Morphic Navbar (KokonutUI),
      arco graduado no Hero e logo com fundo transparente (`public/brand/logo.png`)
- [x] Organização do projeto: `README.md` real (mapa, assets, como rodar), `scripts/` em `coleta/` e `diagnostico/`
      com `scripts/README.md`, caminhos corrigidos (`.claude/launch.json`, scripts que liam planilhas fora do projeto),
      `.gitignore` para dados e credenciais locais, scripts `npm test` e `npm run typecheck`
- **Atenção:** os commits de design estão só no computador; **nada foi publicado** no Netlify (cada deploy gasta créditos:
  publicar tudo de uma vez quando o Mark autorizar)
- **Decisões em aberto:** publicar os commits; mover `CódigoGihTube/` (códigos de recuperação do GitHub) para um
  gerenciador de senhas; `Claude outputs/` guarda uma cópia idêntica do `PRD.md` e pode ser apagada

### Sessão de 29/11/2026 — Área do Aluno (PRD em `PRD-area-do-aluno.md`, fora do git)

- [x] Etapa 1: branch `feat/area-do-aluno`; backup do banco no schema `backup_20261129` (cópia das 8 tabelas,
      contagens conferidas; não exposto pela API)
- [x] Etapa 2: SQL aprovado pelo Mark e aplicado (migração `area_do_aluno_etapa2` no histórico do Supabase;
      cópia local em `sql/`, fora do git): `profiles.whatsapp`, `students`, `student_queries`, `student_seen`,
      `student_credits`, `student_sessions`, `login_attempts`, RLS, auditoria de alunos sem o código, funções
      `renovar_aluno`, `trocar_codigo_aluno`, `aluno_login`, `aluno_sessao`, `aluno_registrar_consulta`
- [x] Simulação (transação desfeita): consultor cria e vê só os seus; não transfere; admin sem WhatsApp não gera
      código; login grava 3 meses; 2ª consulta do dia recusada; extra liberada funciona; bloquear derruba a sessão;
      código nunca vai para o `audit_log`; sem login nenhuma tabela responde
- [x] WhatsApp gravado nas contas existentes (Gabriel e Mark). Layla, Larissa e Aline: pendente
- **Atenção para a etapa 3:** neste projeto o `service_role` não tem leitura em nenhuma tabela (só nas funções).
  O servidor do aluno vai precisar de funções a mais ou de `grant` mínimo — mostrar o SQL ao Mark antes.
- **Arquivo protegido — autorizado pelo Mark em 29/11/2026:** `src/lib/supabase/` — novo `admin.ts` (cliente de
  servidor com `SUPABASE_SERVICE_ROLE_KEY`, `server-only`) e `whatsapp` no tipo `Profile`
- [x] Etapa 3 (código): `src/lib/aluno/` (código, token, sessão, com testes), login "Sou aluno" (`/login`), saída
      (`/api/aluno/sair`), `/aluno` (saudação e validade), regras de rota no `src/proxy.ts` e no layout da equipe
- [x] SQL da etapa 3 aprovado e aplicado (migração `area_do_aluno_etapa3`): modalidades no formato do banco
      ("AC - PPIQ") e função `aluno_sair` (só service_role)
- [x] Etapa 3 testada de ponta a ponta com aluno fictício (apagado depois): login com código em minúsculas e sem
      hífens, validade de 3 meses gravada, cookie HttpOnly, rotas da equipe voltam para /aluno, bloqueio derruba a
      sessão e impede novo login, Sair apaga a sessão, 6ª tentativa errada recebe "aguarde 15 minutos"
- [x] Etapa 4 (código): `agruparCursos` em `src/lib/search.ts` (lista completa; pesquisa da equipe igual, com teste),
      sorteio (`src/lib/aluno/sorteio.ts`), validação Zod e WhatsApp (`formato.ts`), leituras (`dados.ts`), tela
      `/aluno` com confirmação, `/aluno/consultas`, `/aluno/consultas/[id]`, PDF `/api/aluno/relatorio/[id]`
- [x] SQL da etapa 4 aprovado e aplicado (migração `area_do_aluno_etapa4`: `aluno_historico`, `aluno_contexto`,
      `aluno_vistos`, `aluno_consultas`, `aluno_consulta`; só service_role)
- [x] Etapa 4 testada com 2 alunos fictícios (apagados depois): confirmação antes de gastar, 1 Alta + 1 Média + 1 Baixa
      em ordem misturada, consulta extra sem repetir faculdade, limite diário (3 chamadas simultâneas → 1 aceita),
      Minhas consultas, PDF (1 página, total = itens, nome do cadastro), WhatsApp do consultor (e após transferência),
      aluno não abre consulta/PDF de outro (404), funções novas negadas sem login
- [x] Etapa 5 (código): campo WhatsApp em Meu perfil (server action + Zod), aba `/alunos` (novo aluno, lista com
      situação, transferir todos para admin) e ficha `/alunos/[id]` (código, enviar pelo WhatsApp, renovar, bloquear,
      trocar código, consulta extra, corrigir dados, transferir, histórico); link "Alunos" no menu
- [x] Etapa 5 testada com login do Mark (admin) e aluno fictício (apagado): WhatsApp inválido recusado no perfil;
      cadastro gera código e abre a ficha; mensagem do WhatsApp igual ao PRD; Renovar desativado antes do 1º acesso e,
      vencido, renova a partir de hoje; consulta extra, trocar código, bloquear/desbloquear e transferir (um e todos)
      funcionam; auditoria registra o autor sem o código; botões de 44px e sem rolagem lateral no celular;
      pesquisa e PDF da equipe iguais ("5 melhores de 51")
- [x] `SUPABASE_SERVICE_ROLE_KEY` cadastrada no Netlify pelo Mark (marcada como segredo)
- [x] Etapa 7: `README.md`, `CLAUDE.md`, `PRODUCT.md` e este arquivo atualizados
- [x] Publicado em 29/11/2026 com autorização do Mark ("pode publicar"): `feat/area-do-aluno` juntada na `main` e
      enviada (`4416e86`). Conferido em produção com aluno fictício (apagado): login por código, consulta, PDF e
      bloqueio das rotas da equipe
- **Próxima tarefa:** resolver os pontos "antes de abrir para alunos reais" abaixo, com autorização do Mark
- **Antes de abrir para alunos reais (PRD §8, não feito):** notas suspeitas na base (ex.: Anhembi Morumbi AC 2024.2 =
  176), estimativas com só 1–2 edições, e o PDF (nome longo, linha vermelha sobre valores) — cada um só com autorização.
- **Pendências de cadastro:** Layla sem WhatsApp no perfil; Larissa e Aline ainda sem conta no app.
- **Fora do escopo, sugerido:** atualizar o Next.js (16.4.3 tem falhas moderadas; corrigidas a partir da 16.4.5) e
  revogar `TRUNCATE`/`TRIGGER` do papel anônimo nas tabelas antigas.

### Sessão de 18/12/2026 — Casamento de faculdades na coleta (PRD "Casamento de faculdades na coleta")

- **Arquivo protegido — autorizado pelo Mark em 18/12/2026 (no PRD):** `src/lib/collect/**`. Nenhum outro arquivo
  protegido (`chance.ts`, `import/**`, `pdf/**`, `supabase/**`) pode ser alterado nesta entrega. A parte B da memória
  (banco) está **fora**: só propor o desenho e parar.
- **Objetivo:** das 46 pendências da lista AC 2026.2 (112 de 158 casam hoje), no máximo 9 continuam em revisar, sem
  mudar nenhuma das 112 já casadas e sem criar, mover ou apagar linhas da base.
- [x] Etapa 1 (testes primeiro), branch `feat/coleta-casamento`: `src/lib/collect/test-fixtures.ts` (base e
      faculdades inventadas), `casamento.test.ts` e `avisos.test.ts`. **17 testes novos falham de propósito**
      (cada um pela causa certa); os de regressão e de segurança passam. Script
      `scripts/coleta/medir-casamento.ts` (só lê) com `--salvar` e `--comparar`; linha de base das 112 casadas em
      `Tabelas/baseline-casamento-AC-26.2.json` (fora do git)
- **Medido antes de mudar (AC 2026.2):** 158 registros, 112 automáticos, 46 pendentes (40 "faculdade não
  correspondida" + 6 "várias linhas com a mesma IES e município")
- [x] Etapa 2 (textos e cidade), branch `feat/coleta-texto-cidade`: `src/lib/collect/texto.ts` (normalização, "São Luíz" =
      "São Luís", "Lauro Freitas" = "Lauro de Freitas", cidade lida só no texto do campus) e `cityMatches` em
      `template.ts` passou a usar o campus. **Parada de regressão relatada ao Mark:** a regra à risca derrubava 5 das 112
      já casadas (a cidade só aparecia no nome da IES da base: Itabuna, Lorena, Teresina, Unigranrio, Garanhuns).
      **Ajuste aprovado pelo Mark (18/12/2026):** o nome da IES entra só como último recurso, quando nenhum campus cita
      a cidade e sobra um único candidato da mesma IES e estado; com dois ou mais, vai para revisar.
- **Medido após a etapa 2 (AC 2026.2):** 112 de 112 seguem na mesma linha; 5 casamentos novos conferidos à mão (Dom Bosco
  e Ceuma em São Luís, Mineiros, UNIME em Lauro de Freitas, UNAERP em Ribeirão Preto); pendências 46 → 41
- **Atenção para a etapa 4:** esses casamentos que dependem do nome da IES (e os 5 novos) devem aparecer na lista
  "casadas por nome ou cidade" para o Mark conferir antes de baixar
- [x] Etapa 3 (linhas sem código e desempate), branch `feat/coleta-linhas-sem-codigo`: `indexTemplate` passou a indexar
      as linhas da base sem código (só faculdades: estado válido, fora as linhas "Estado:", "Mesorregião:", "TOTAL");
      `matchToTemplate` ganhou desempate pelo campus, casamento por nome, nível "provável", campo `method` (como casou)
      e `matchAllToTemplate` (uma linha da base nunca recebe duas faculdades). Parâmetros nomeados em `template.ts`
      (`SIMILARIDADE_*`, `MARGEM_*`, `PONTUACAO_*`). Casamento "provável" pelo campus (IES com outro código) foi
      acrescentado para a meta; ele nunca é automático.
- **Medido após a etapa 3 (AC 2026.2):** 112 de 112 seguem na mesma linha; 146 automáticas (34 novas, todas conferidas
  à mão), 3 prováveis (um clique) e **9 em revisar** (meta do PRD: no máximo 9, antes 46). Em revisar: PUC-PR Toledo,
  INTA Tianguá, Qualin Penedo, Moinhos de Vento, Sete Lagoas, Rio Preto (sem linha equivalente na base), Estácio
  Quixadá (linha duplicada na base: limpar à mão), Anísio Teixeira e Norte de Minas (base com outro código de IES)
- **Atenção para a etapa 4:** a tela precisa listar tudo que não casou por código (`method` ≠ "codigo") e pedir o clique
  dos "prováveis"; `coleta-form.tsx` ainda usa `matchToTemplate` por faculdade e só pré-seleciona `status === "auto"`
- [x] Etapa 4 (avisos na tela), branch `feat/coleta-avisos`: `src/lib/collect/avisos.ts` (`diagnosticarBase`,
      `celulasPrevistas`, `resumirPorModalidade`, `mensagemDownload`) e `coleta-form.tsx` (arquivo não protegido) passou a
      usar `matchAllToTemplate`; mostra o diagnóstico da base ao carregar (linhas sem código, repetidas, abas sem título),
      a lista "casadas por nome, cidade ou campus" (de maior risco para o menor), o botão "Confirmar esta linha" dos
      prováveis (só entram na planilha depois do clique ou de "Aprovar mesmo assim"), o resumo por modalidade depois do
      download (alerta quando uma aba grava 0 células) e a mensagem "N faculdades, M células preenchidas"
- **Verificado de ponta a ponta com a lista AC e a base reais (script, sem a tela):** 149 faculdades em 149 linhas
  diferentes (nenhuma linha recebe duas), 1.037 células previstas = gravadas, base 6.000 → 6.000 linhas e 0 células
  alteradas fora das colunas de coleta F:M. **A tela em si não foi vista no navegador** (o navegador embutido não
  devolveu respostas e a rota pede login): conferir com o Mark antes de publicar
- **Atenção:** a lista "casadas por nome, cidade ou campus" tem ~135 linhas na AC (130 casam por IES + cidade, porque o
  código do curso muda a cada edição; só 14 casam por código). Fica fechada quando nada aguarda confirmação
- [x] Etapa 5 (memória, parte A), branch `feat/coleta-memoria`: `src/lib/collect/memoria.ts` (com testes) grava e lê no
      navegador, com a mesma chave por edição dos valores à mão (`metta-coleta-manual:<edição>`), também as aprovações
      ("Aprovar mesmo assim") e as linhas confirmadas ou trocadas; formato antigo continua valendo e JSON quebrado é
      ignorado; `coleta-form.tsx` usa essas funções e restaura a aprovação ao reprocessar
- **Não implementado de propósito (parte B, exige nova autorização do Mark):** guardar no banco qual faculdade foi ligada
  a qual linha, para a próxima edição já vir preenchida. Precisaria de tabela nova, RLS, migração e mudança em
  `src/lib/supabase/**` (protegido). Desenho proposto a seguir, sem nada aplicado
- [x] Etapa 6 (fechamento), branch `feat/coleta-fechamento`: verificação final e desenho da parte B em
      `PROPOSTA-memoria-coleta-banco.md` (**só proposta; nada implementado nem aplicado**)
- **RESULTADO FINAL MEDIDO (lista AC 2026.2 e a base real):** das 46 pendências, **restam 9 em revisar** (meta: no máximo
  9; estimativa do PRD: ~3) + 3 "prováveis" que pedem um clique; 146 casam sozinhas (eram 112). **As 112 que já casavam
  seguem na mesma linha (112 de 112).** Os 34 casamentos novos foram conferidos à mão. Linhas da base criadas, movidas ou
  apagadas: nenhuma (6.000 → 6.000 linhas; 0 células alteradas fora das colunas de coleta F:M)
- **Restam em revisar (9):** PUC-PR Toledo, INTA Tianguá, Qualin Penedo, Moinhos de Vento, Sete Lagoas e Rio Preto (sem
  linha equivalente na base: o Mark adiciona), Estácio Quixadá (linha duplicada na base: limpar à mão), Anísio Teixeira
  e Norte de Minas (a base tem outro código de IES). Observação: há uma linha "Faculdade UNINTA Tianguá" (IES 20548) na
  base, que não foi casada por segurança com o INTA Tianguá (IES 2111)
- **Verificação final:** 120 testes, tipos e build passam; lint sem erros novos (os 4 de antes: `mini-chart.tsx` e
  `usuarios`); nenhum arquivo protegido fora de `src/lib/collect/**` foi alterado
- **Limites e pendências para o Mark:** (1) só a lista AC foi medida: AC-PPIQ, AC-PcD, CAD, CAD-PPIQ e CAD-PcD precisam
  ser enviadas para o mesmo teste; (2) a tela de Coleta foi conferida pelo Mark, mas conferir de novo com uma lista real
  antes de publicar; (3) a parte B (banco) espera decisão e nova autorização; (4) **branches empilhadas**: a mais nova,
  `feat/coleta-fechamento`, contém todas as etapas (`feat/coleta-casamento` → `-texto-cidade` → `-linhas-sem-codigo` →
  `-avisos` → `-memoria` → `-fechamento`); juntar só essa na `main` e **publicar só com o "pode publicar" do Mark**
- **Próxima tarefa:** o Mark revisa; depois juntar `feat/coleta-fechamento` na `main` e, só com autorização, publicar
- **Limite:** só a lista AC está no computador; AC-PPIQ, AC-PcD, CAD, CAD-PPIQ e CAD-PcD ainda não foram medidas

---

## Em andamento

- [ ] **Aguardando recuperação da senha do Registro.br** (Mark + Layla)
- [ ] Mark coletando materiais com a Layla (fotos, textos, credenciais)

---

## Próxima tarefa (PRONTO PARA EXECUTAR)

### Etapa 1 do PRD: Blindagem do banco

**Pré-requisitos:**
- Acesso ao painel Supabase confirmado ✅

**Tarefas:**
1. Fazer backup manual do banco (snapshot no painel Supabase)
2. Criar tag `v1-before-public-site` no git
3. Upgrade do Supabase para o plano Pro
4. Rodar script SQL para revogar execução anônima das funções
   `SECURITY DEFINER`:
   - `notificar_novo_cadastro`
   - `ping`
   - `rls_auto_enable`
5. Rodar script SQL para criar tabela `public_leads` com RLS
6. Ativar proteção contra senhas vazadas no Supabase Auth
7. Validar: zero alertas críticos no advisor do Supabase

**Comando sugerido para abrir a próxima sessão:**
> "Vamos executar a Etapa 1 do PRD. Leia AGENTS.md, CLAUDE.md,
> PRD.md seção 7.1, e me mostre o script SQL completo antes de
> rodar qualquer coisa."

---

## Decisões em aberto

1. **Senha Registro.br** — bloqueador para Etapa 5. Não bloqueia
   Etapa 1 a 4. Resolver em paralelo.
2. ~~Algoritmo de 3 por dia~~ — decidido no PRD da área do aluno: sorteio de 1 Alta, 1 Média
   e 1 Baixa (completa com o que houver), sem repetir faculdade na mesma modalidade.

---

## Arquivos criados nesta sessão

- `AGENTS.md` (raiz)
- `CLAUDE.md` (raiz)
- `STATUS.md` (raiz)
- `PRD.md` (raiz) — versão 4.1
- Estrutura `materiais-site/` fora do repositório

---

## Lembretes operacionais

- **Prazo apertado.** Avisar o Mark se qualquer etapa estiver
  atrasando antes de ela virar bloqueador.
- **Arquivos protegidos em `src/lib/`** — não alterar sem
  autorização em `STATUS.md`.
- **Testar `npm run build` antes de cada PR.**

