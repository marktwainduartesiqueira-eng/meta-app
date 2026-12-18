# Decisões estruturais (refatoração `refactor/untangle-metta`, 18/12/2026)

Cada decisão diz o problema, a correção e o que **não** mudou. Comportamento, visual, URLs,
metadados, banco e arquivos protegidos ficaram como estavam. O PDF gerado e o CSS do build foram
comparados antes e depois e são idênticos.

## 1. O vocabulário do FIES ganhou um lugar (`lib/dominio.ts`, `lib/nota.ts`)
- **Problema:** a lista de modalidades existia em `search.ts` e na página do curso; o tipo da linha de
  histórico estava copiado (`H`); a leitura da nota com vírgula estava em dois lugares; `formato.ts`
  importava de `search.ts` só para ter as listas.
- **Correção:** `dominio.ts` (estados, modalidades, nomes, `HistRow`, `HistRowCompleta`) e `nota.ts`
  (`lerNota`, `lerNotaLivre`, `fmtNota`) não importam nada do projeto.
- **Não mudou:** `lerNota` (estrita, do aluno) e `lerNotaLivre` (livre, da equipe) continuam com regras diferentes de propósito.

## 2. `aluno/formato.ts` foi dividido por assunto
`whatsapp.ts` (validação, link, mensagens), `consulta-salva.ts` (pedido e cópia gravada),
`cadastro.ts` (cadastro e situação). Uma mudança no WhatsApp deixou de tocar em cadastro e consulta.
`linkWhatsApp` e `normalizarWhatsapp` agora compartilham o acréscimo do código 55 (antes eram duas cópias).

## 3. Um só gerador de resposta de PDF (`lib/relatorio-pdf.tsx`)
As rotas da equipe e do aluno repetiam logo, QR, mensagem, nome do arquivo e cabeçalhos. Agora só
montam os dados e passam o `Cache-Control` (cada rota mantém o seu). O componente `Relatorio` não foi tocado.

## 4. Datas, classes e selos centralizados (`datas.ts`, `ui.ts`)
O fuso `America/Sao_Paulo` aparecia em 9 lugares com formatos distintos; agora cada formato é uma função.
As classes dos campos de formulário e o selo de chance (que tinha um comentário "mesmas cores" como
única ligação entre duas cópias) viraram constantes. Cada constante repete exatamente as classes de antes;
o CSS gerado pelo build ficou byte a byte equivalente.
**Deixado de propósito:** os botões de `alunos/formularios.tsx` e de `aluno/partes.tsx` diferem em classes
(`disabled:opacity-60`, `gap-2`); unificar mudaria o visual.

## 5. Gráficos em `components/graficos/`
A área do aluno importava o `MiniChart` de dentro da rota da equipe. Os componentes `Tick` e `AlunoLabel`
e a tabela de usuários eram criados dentro da renderização (4 erros de lint); foram para o escopo do módulo.

## 6. Guardas de acesso em `lib/acesso.ts`
`ehAdmin(perfil)` e `perfilAtivo()` substituem comparações espalhadas de `papel`/`ativo`. A segurança de verdade continua
no banco (RLS) e no `proxy.ts`; isto só evita divergência entre as telas. `lib/supabase/*` não foi alterado.
`usuarios/actions.ts` continua sem exigir `ativo` (como antes).

## 7. Scripts, configuração de teste e fixtures
`scripts/_lib/planilha.ts` substitui o bloco de leitura de planilha copiado em 12 scripts.
`vitest.config.ts` virou `.mts` (some o aviso de ESM). As planilhas fictícias dos testes foram para `collect/__fixtures__/`.

## 8. Casos especiais mantidos (são regras do sistema)
- `setTimeout(30)` em `coleta-form.tsx`: deixa a tela respirar durante o processamento.
- `.limit(5000)` em `runSearch`: corta a leitura do histórico sem avisar. **Regra de negócio, não alterada**; vale revisar se a base passar de 5.000 linhas.
- `eslint-disable` do `morphic-navbar` (componente de terceiros) e do `pdf/relatorio` (protegido).

## 9. Comentários e testes
- **Comentários:** saíram 18 que só repetiam o nome da função ou o que o código já diz. Ficaram os que explicam algo de fora do
  código (regra do FIES, do banco ou do PRD, limitação de biblioteca, motivo de uma ordem). Comentários dos arquivos protegidos e do `morphic-navbar` não foram tocados.
- **Testes removidos (testavam a si mesmos ou a detalhes internos):** o do alfabeto do código (comparava a constante com ela mesma)
  e o da mensagem do código (copiava o texto da implementação). `chaveCidade`, `limparCampus`, `palavrasUteis` e `palavrasDeLugar`
  deixaram de ser exportadas; o comportamento delas continua coberto por `cidadeNoCampus`, `pontuacaoCampus` e `casamento.test.ts`
  (conferido quebrando a unificação Z/S de propósito: 4 testes falharam).
- **Testes reescritos:** a mensagem ao consultor confere os fatos (nome, estado, modalidade, nota), não a frase inteira.
- **Testes novos:** `ehAdmin`, datas no horário de Brasília (dia 31/12 às 22h30 mesmo com o servidor em UTC), `lerNotaLivre` e o PDF
  (é PDF de verdade, cabeçalho de cache, nome do arquivo). Total: 119 testes (antes 120).

## 10. Segunda rodada (dois auditores independentes, só leitura)
**Corrigido:** a ordem das chances e o filtro "Alta/Média" ganharam um lugar só (`ORDEM_CHANCE`, `CHANCES_BOAS` em `search.ts`; o sorteio do aluno
deriva deles); `MODALIDADE_PADRAO` em `dominio.ts`; `MODALITY_ORDER` da coleta deriva de `MODALIDADES`; `fmtNota` do gráfico virou `rotuloNota`
(formato de rótulo de gráfico, diferente do `fmtNota` de `nota.ts` de propósito); exports sem uso saíram (`shortName`, limites do casamento,
`PALAVRAS_VAZIAS`, `patchSheetXml`, `parseSharedStrings`); testes da coleta sem o andaime da fase "testes primeiro".
**Deixado de propósito (risco maior que o ganho):**
- `jaccard` e lista de palavras de `tokens()` em `collect/template.ts` vs. Dice em `texto.ts`: unificar mudaria o casamento medido (112/112 e 34 novas).
- `normalizeText` (`collect/status.ts`) vs. `normalizar` (`collect/texto.ts`), `Cell/Rows` e `parseNumber`/`sheetModality` em `lib/import/compilado.ts`: o arquivo é **protegido**.
  Fica como candidato para uma rodada que autorize `lib/import`.
- Classes de pílula/selo de situação em `alunos/` e `coleta-form` (verde de "validado"): uso único por tela; unificar mexe no visual.
- `curso/[id]/page.tsx` usa a primeira modalidade da base como padrão (regra própria da página), não `MODALIDADE_PADRAO`.
