# Bots para o OpenBot

Cinco Bots prontos para o [OpenBot](https://github.com/CopilotKit/OpenBot) da CopilotKit, que
usam o Planejador como fonte e como caderno de anotações. Escritos para o OpenBot 1.2.13.

| Bot | Cuida de | Comandos |
|---|---|---|
| **Dia** | Prioridades, atrasadas, hábitos e a semana | `/manha` `/noite` `/semana` |
| **Cofre** | Anotar gastos e explicar o mês | `/fechar-mes` `/posso-comprar` |
| **Corpo** | Treino com carga progressiva, cardápio e mercado | `/semana-de-treino` `/cardapio` |
| **Tutor** | Faculdade, programação e inglês | `/plano-de-estudo` `/quiz` `/ingles` |
| **Vitrine** | LinkedIn, portfólio e vagas | `/post` `/vaga` |

Um Bot por assunto, porque cada um guarda memória e permissões próprias. As instruções estão em
`bots/` e as skills em `skills/`: dá para ler, mudar e instalar de novo.

## Instalar

### 1. O OpenBot

Baixe o instalador para Windows na [página do projeto](https://github.com/CopilotKit/OpenBot#getting-started)
e siga a tela: conta, instalação, provedor de IA e início. Pelo que diz a documentação deles:

- precisa de cerca de **40 GB** de disco e de um motor com pelo menos **4 GB de memória** só para
  ele. Num computador de 8 GB fica no limite: feche o resto ao usar;
- no Windows ele usa o WSL 2. Se não houver, o instalador pede para ligar, e o computador reinicia;
- você escolhe o provedor de IA e paga o uso a ele.

### 2. A chave do Planejador

No Planejador, em **Ajustes, Assistentes**, crie uma chave chamada OpenBot, com permissão de
anotar. Ela vale para todos os Bots: o que cada um pode usar você escolhe no passo 4.

### 3. Os Bots

No OpenBot, em **Settings, API keys**, crie uma chave. Depois, nesta pasta do projeto, no PowerShell:

```powershell
$env:OPENBOT_API_KEY = "cole a chave aqui"
npm run openbot:install
```

Rodar de novo não duplica nada e não mexe no que você editou lá. Para trocar os textos de lá
pelos daqui, acrescente `-- --update`. Se o OpenBot usar outro endereço, `-- --url http://...`.

Sem o comando, também dá: em **Bots, New Bot**, cole o nome, o subtítulo e o texto de `bots/*.md`.

### 4. A conexão com o Planejador

No OpenBot, em **Connections, Add custom MCP**:

- endereço: `https://planejador-omega.vercel.app/api/mcp`
- chave: a que você criou no passo 2

Depois, na página **Apps** de cada Bot, dê o Planejador a ele. Ferramentas que cada um precisa:

| Bot | Ver | Anotar |
|---|---|---|
| Dia | todas menos dinheiro | `criar_tarefa` `alterar_tarefa` `marcar_item` `anotar_dia` `anotar_recaida` `criar_evento` `criar_lembrete` |
| Cofre | `ver_dinheiro` | `registrar_gasto` `criar_lembrete` |
| Corpo | `ver_treinos` `ver_semana` `ver_compras` | `planejar_treino` `planejar_refeicoes` `adicionar_compras` |
| Tutor | `ver_semana` | `criar_tarefa` `criar_evento` |

### 5. As rotinas

Em **Routines**, cole a frase e envie. As sugestões estão na linha `routine:` de cada Bot, como:

> Todo dia às 7h, @Dia, rode /manha e poste aqui

Comece com uma só. Rotina gasta IA todo dia e só roda com o computador e o OpenBot ligados.

## Segurança

- O que o Bot lê do Planejador vai para o provedor de IA que você escolheu.
- Nenhuma ferramenta do Planejador apaga registros, e o Caderno não aparece para os Bots.
- Deixe ligadas as aprovações do OpenBot para enviar, publicar, pagar e apagar.
- Não guarde chave nestes arquivos: o repositório é público. Vazou? Apague em Ajustes.
- Não ligue dados de clientes ou do trabalho a estes Bots sem autorização de quem é dono deles.
