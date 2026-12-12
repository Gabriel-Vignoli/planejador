# Plano e decisões

## O que é

Um planejador para uma pessoa só, inspirado num vídeo de um planejador pessoal. A ideia
central: abrir de manhã, ver o dia inteiro numa tela e marcar o que foi feito.

## Abas

| Aba | O que resolve |
|---|---|
| Hoje | O dia inteiro: rotina, tarefas, cuidados, água, humor, sono, hábitos, refeições, lembretes |
| Hábitos | Para construir (sequência e histórico) e para largar (dias sem, gatilho, troca, recaídas) |
| Tarefas | Dia, semana, atrasadas, próximos 7 dias e sem data |
| Calendário | Mês com eventos, tarefas e destaques |
| Comida | Refeições da semana e listas de compras |
| Cuidados | Blocos de passos por dia da semana e produtos para comprar |
| Treino | Meta semanal, registro, exercícios com última carga, peso |
| Dinheiro | Sobra do mês, gastos, contas, entradas, categorias com limite, saldos e metas |
| Caderno | Páginas com texto formatado e desenho por cima |
| Regras | Decisões já tomadas |

## Arquitetura

- As páginas são estáticas e não contêm dados. Tudo vem de `/api/data`, que confere a
  sessão em cada pedido.
- `lib/resources.ts` é a lista fechada do que a API lê e grava, com a validação de cada
  campo. `lib/store.ts` é a única porta para o banco e filtra sempre pelo dono.
- `lib/client/data.ts` junta as leituras do mesmo instante num pedido só e grava de forma
  otimista, em fila: a tela muda na hora e volta atrás se o servidor recusar.
- `components/editor/config.ts` descreve os formulários. Um campo novo é uma linha ali,
  uma no esquema do banco e uma na validação.
- `lib/client/note-saver.ts` cuida do caderno: guarda o rascunho fora da tela, tenta de
  novo quando falha e pergunta quando a página mudou em outro aparelho.
- As contas (progresso do dia, sequências, dias sem recaída, sobra do mês) são funções
  puras em `lib/domain`, com testes.

## Convenções de dados

- Dinheiro em centavos; peso em gramas; distância em metros.
- Dias em texto `AAAA-MM-DD`, no fuso do aparelho. Semana começa na segunda (ISO).
- Itens recorrentes (rotina, hábitos, cuidados, acompanhamentos) vivem em `items`, e cada
  marcação em `checks`. Encerrar um item preenche `ends_on` e guarda o passado.

## Segurança

- Senha com scrypt; sessão com token aleatório, guardado no banco só como hash, em cookie
  `httpOnly`. Sem cadastro público.
- Oito tentativas de login por IP a cada 15 minutos.
- Gravações exigem a mesma origem, além do `SameSite`.
- Trocar a senha derruba as outras sessões.

## Assistentes (MCP)

- `POST /api/mcp` fala o Model Context Protocol. Entra só com uma chave criada em Ajustes,
  que pode ser de leitura ou de leitura e escrita; no banco fica apenas o hash.
- As ferramentas estão em `lib/mcp/tools.ts` e passam por `lib/store.ts`, com a mesma
  validação e o mesmo filtro de dono das telas. Nenhuma apaga registros nem lê o Caderno.
- O servidor calcula "hoje" em `America/Sao_Paulo` (`PLANEJADOR_TIME_ZONE` muda isso).

## Publicação

- Push na `main` publica na Vercel. `DATABASE_URL` existe só no ambiente de produção; as
  prévias sobem sem banco, de propósito.
- Migração: `ENV_FILE=.env.neon.local npm run db:migrate`, antes do push que depende dela.

## Ideias para depois

- Lembretes por notificação no celular.
- Guardar o desenho do caderno por partes, se as páginas ficarem muito grandes.
