# Planejador

Um planejador pessoal: hábitos para construir e para largar, rotina do dia, tarefas,
calendário, comida, cuidados, treino, dinheiro, caderno e regras, num lugar só.

No ar em https://planejador-omega.vercel.app (uso pessoal, sem cadastro público).

![Tela Hoje](docs/img/hoje.webp)

<details>
<summary>Mais telas</summary>

![Dinheiro](docs/img/dinheiro.webp)
![Treino](docs/img/treino.webp)
![Hoje no tema escuro](docs/img/hoje-dark.webp)

</details>

Os dados das imagens são fictícios.

Next.js 16, React 19, TypeScript, Tailwind CSS 4, Drizzle, Postgres (Neon) e Vercel.

## Rodar no computador

```bash
npm install
cp .env.example .env.local     # já aponta para o banco local
npm run db:local               # Postgres local (PGlite), deixe aberto
npm run db:migrate             # noutro terminal
npm run db:seed                # conta e dados fictícios
npm run dev
```

Entre com `dev@planejador.local` e a senha `planejador-dev`, que só existem no banco local.

## Comandos

| Comando | O que faz |
|---|---|
| `npm test` | Testes de regras e de banco (PGlite em memória) |
| `npm run e2e` | Testes no navegador, com banco local |
| `npm run typecheck` e `npm run lint` | Tipos e estilo |
| `npm run db:generate` | Cria a migração depois de mudar `lib/db/schema.ts` |
| `npm run user:create -- email "Nome"` | Cria a conta ou redefine a senha |
| `npm run shots -- hoje treino --phone` | Captura telas em `.shots/` |

Não há cadastro público: a conta nasce pelo comando `user:create`.

Assistentes podem usar o planejador por MCP, com uma chave criada em Ajustes. Há cinco Bots prontos
para o OpenBot em [openbot/](openbot/README.md).

A arquitetura e as decisões estão em [docs/plan.md](docs/plan.md).
