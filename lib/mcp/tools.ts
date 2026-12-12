import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { Db } from "@/lib/db";
import {
  addDays,
  endOfMonth,
  startOfMonth,
  weekOf,
  weekdayName,
} from "@/lib/dates";
import {
  AREAS,
  byTime,
  cleanDays,
  dayProgress,
  indexChecks,
  isActive,
  isDoneBy,
  isScheduled,
  statusOf,
  streak,
  tasksOn,
} from "@/lib/domain/day";
import { billsInMonth, byCategory, summarize } from "@/lib/domain/money";
import { StoreError, create, list, update } from "@/lib/store";
import type { Item, ResourceName, Rows } from "@/lib/types";

// Ferramentas para assistentes (OpenBot, Claude e outros). Nenhuma apaga nada, e o
// caderno fica de fora: quem quiser apagar ou mexer em anotações abre o planejador.

type Context = { db: Db; userId: string; today: string; canWrite: boolean };

const day = z.iso.date().describe("Dia no formato AAAA-MM-DD");
const optionalDay = day.optional().describe("AAAA-MM-DD. Vazio é hoje");
const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
  .describe("HH:MM em 24 horas");
const id = z.uuid();
const text = z.string().trim().min(1).max(200);

const AREA = {
  trabalho: "work",
  estudo: "study",
  pessoal: "personal",
} as const;
const PRIORITY = { nenhuma: 0, baixa: 1, media: 2, alta: 3 } as const;
const SLOT = {
  cafe_da_manha: "breakfast",
  almoco: "lunch",
  lanche: "snack",
  jantar: "dinner",
} as const;

const STATUS = { done: "feito", skip: "pulado", open: "aberto" };

const keys = <T extends Record<string, unknown>>(map: T) =>
  Object.keys(map) as [keyof T & string, ...(keyof T & string)[]];
const nameOf = (map: Record<string, unknown>, value: unknown) =>
  Object.keys(map).find((key) => map[key] === value);

const reais = (cents: number) => cents / 100;
const normalize = (value: string) =>
  value.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();

/** Tira o que está vazio: menos texto para o modelo ler. */
const compact = <T extends object>(value: T) =>
  Object.fromEntries(
    Object.entries(value).filter(([, v]) => v !== null && v !== undefined),
  );

export function createPlannerServer({ db, userId, today, canWrite }: Context) {
  const server = new McpServer(
    { name: "planejador", title: "Planejador", version: "1.0.0" },
    {
      instructions: `Planejador pessoal: rotina, hábitos, tarefas, comida, cuidados, treino e dinheiro de uma pessoa. Hoje é ${today} (${weekdayName(today)}). Valores de dinheiro em reais. Leia antes de escrever: os ids vêm das ferramentas ver_*. Nada aqui apaga registros.`,
    },
  );

  const rows = async <K extends ResourceName>(
    resource: K,
    filter: { from?: string; to?: string; kind?: "habit" } = {},
  ) =>
    (await list(db, userId, { resource, ...filter })) as unknown as Rows[K][];
  const add = <K extends ResourceName>(resource: K, row: object | object[]) =>
    create(db, userId, resource, row);

  /** Registra a ferramenta e transforma erro de validação em resposta legível. */
  function tool<T extends z.ZodObject>(
    name: string,
    config: {
      title: string;
      description: string;
      input: T;
      writes?: boolean;
    },
    run: (input: z.output<T>) => Promise<unknown>,
  ) {
    if (config.writes && !canWrite) return;
    server.registerTool(
      name,
      {
        title: config.title,
        description: config.description,
        // O genérico se perde na assinatura do SDK; quem valida é o próprio esquema.
        inputSchema: config.input as z.ZodObject,
        annotations: {
          readOnlyHint: !config.writes,
          destructiveHint: false,
          openWorldHint: false,
        },
      },
      async (input) => {
        try {
          const result = await run(input as z.output<T>);
          return { content: [{ type: "text", text: JSON.stringify(result) }] };
        } catch (error) {
          if (!(error instanceof StoreError)) throw error;
          return {
            isError: true,
            content: [{ type: "text", text: error.message }],
          };
        }
      },
    );
  }

  const describeTask = (task: Rows["tasks"], on: string) =>
    compact({
      id: task.id,
      titulo: task.title,
      dia: task.day,
      horario: task.time,
      area: nameOf(AREA, task.area),
      prioridade: task.priority ? nameOf(PRIORITY, task.priority) : null,
      observacao: task.note,
      feita: isDoneBy(task, on),
    });

  // Leitura

  tool(
    "ver_dia",
    {
      title: "Ver o dia",
      description:
        "Tudo de um dia: rotina, hábitos, cuidados, tarefas (e as atrasadas, se for hoje), treino, refeições, eventos, lembretes, água, humor, energia, sono e o progresso.",
      input: z.object({ dia: optionalDay }),
    },
    async ({ dia = today }) => {
      const one = { from: dia, to: dia };
      const [items, checkRows, tasks, workouts, types, meals] =
        await Promise.all([
          rows("items"),
          rows("checks", one),
          rows("tasks", one),
          rows("workouts", one),
          rows("workoutTypes"),
          rows("meals", one),
        ]);
      const [events, reminders, logs] = await Promise.all([
        rows("events", one),
        rows("reminders", one),
        rows("dayLogs", one),
      ]);
      const checks = indexChecks(checkRows);
      const marked = (...kinds: Item["kind"][]) =>
        items
          .filter((item) => kinds.includes(item.kind) && isScheduled(item, dia))
          .sort(byTime)
          .map((item) =>
            compact({
              id: item.id,
              titulo: item.title,
              horario: item.time,
              gatilho: item.cue,
              observacao: item.note,
              situacao: STATUS[statusOf(checks, item.id, dia) ?? "open"],
            }),
          );
      const progress = dayProgress({ items, checks, tasks, workouts }, dia);
      const log = logs[0];
      return {
        dia,
        dia_da_semana: weekdayName(dia),
        nome_do_dia: log?.label ?? undefined,
        progresso: Object.fromEntries(
          AREAS.map(({ key, label }) => [
            label,
            `${progress[key].done}/${progress[key].total}`,
          ]),
        ),
        rotina: marked("routine"),
        habitos: marked("habit"),
        cuidados: marked("care"),
        acompanhar: marked("tracker"),
        tarefas: tasksOn(tasks, dia).map((task) => describeTask(task, dia)),
        tarefas_atrasadas:
          dia === today
            ? tasks
                .filter((task) => !task.doneOn && task.day && task.day < today)
                .map((task) => describeTask(task, dia))
            : undefined,
        treinos: workouts.map((workout) =>
          compact({
            id: workout.id,
            tipo: types.find((type) => type.id === workout.typeId)?.name,
            descricao: workout.title,
            horario: workout.time,
            minutos: workout.minutes,
            feito: workout.done,
          }),
        ),
        refeicoes: meals.map((meal) => ({
          refeicao: nameOf(SLOT, meal.slot),
          prato: meal.title,
          comeu: meal.eaten,
        })),
        eventos: events.map((event) =>
          compact({
            titulo: event.title,
            horario: event.time,
            observacao: event.note,
          }),
        ),
        lembretes: reminders
          .filter((row) => !row.doneOn && (!row.day || row.day <= dia))
          .map((row) => row.title),
        registro: log
          ? compact({
              agua_copos: log.water,
              humor_1a5: log.mood,
              energia_1a5: log.energy,
              sono_horas: log.sleepMinutes && log.sleepMinutes / 60,
              peso_kg: log.weightGrams && log.weightGrams / 1000,
            })
          : null,
      };
    },
  );

  tool(
    "ver_semana",
    {
      title: "Ver a semana",
      description:
        "Visão dos 7 dias, de segunda a domingo: progresso, tarefas, eventos, treinos e refeições planejadas de cada dia, e as tarefas sem data.",
      input: z.object({ dia: optionalDay.describe("Qualquer dia da semana") }),
    },
    async ({ dia = today }) => {
      const week = weekOf(dia);
      const period = { from: week[0], to: week[6] };
      const [items, checkRows, tasks, workouts, types, meals, events] =
        await Promise.all([
          rows("items"),
          rows("checks", period),
          rows("tasks", period),
          rows("workouts", period),
          rows("workoutTypes"),
          rows("meals", period),
          rows("events", period),
        ]);
      const checks = indexChecks(checkRows);
      return {
        dias: week.map((date) => {
          const parts = Object.values(
            dayProgress({ items, checks, tasks, workouts }, date),
          );
          const done = parts.reduce((sum, part) => sum + part.done, 0);
          const total = parts.reduce((sum, part) => sum + part.total, 0);
          return {
            dia: date,
            dia_da_semana: weekdayName(date),
            feitos: `${done}/${total}`,
            tarefas: tasksOn(tasks, date).map((task) =>
              describeTask(task, date),
            ),
            eventos: events
              .filter((event) => event.day === date)
              .map((event) =>
                [event.time, event.title].filter(Boolean).join(" "),
              ),
            treinos: workouts
              .filter((workout) => workout.day === date)
              .map(
                (workout) =>
                  `${workout.title ?? types.find((type) => type.id === workout.typeId)?.name ?? "Treino"}${workout.done ? " (feito)" : ""}`,
              ),
            refeicoes: meals
              .filter((meal) => meal.day === date)
              .map((meal) => `${nameOf(SLOT, meal.slot)}: ${meal.title}`),
          };
        }),
        tarefas_sem_data: tasks
          .filter((task) => !task.doneOn && !task.day)
          .map((task) => describeTask(task, today)),
      };
    },
  );

  tool(
    "ver_habitos",
    {
      title: "Ver hábitos",
      description:
        "Hábitos a construir (sequência e quantos dias feitos nos últimos 30) e hábitos a largar (dias sem, melhor período, gatilho, o que fazer no lugar e últimas recaídas).",
      input: z.object({}),
    },
    async () => {
      const [items, checkRows, slips] = await Promise.all([
        rows("items"),
        rows("checks", {
          from: addDays(today, -370),
          to: today,
          kind: "habit",
        }),
        rows("slips"),
      ]);
      const checks = indexChecks(checkRows);
      const active = items.filter((item) => isActive(item, today));
      return {
        construir: active
          .filter((item) => item.kind === "habit")
          .map((item) => {
            const recent = Array.from({ length: 30 }, (_, n) =>
              addDays(today, -n),
            ).filter((date) => isScheduled(item, date));
            return compact({
              id: item.id,
              titulo: item.title,
              gatilho: item.cue,
              sequencia_dias: streak(item, checks, today),
              feitos_30_dias: `${recent.filter((date) => statusOf(checks, item.id, date) === "done").length}/${recent.length}`,
              feito_hoje: statusOf(checks, item.id, today) === "done",
            });
          }),
        largar: active
          .filter((item) => item.kind === "quit")
          .map((item) => {
            const own = slips.filter((slip) => slip.itemId === item.id);
            const { current, best } = cleanDays(item, own, today);
            return compact({
              id: item.id,
              titulo: item.title,
              quando_acontece: item.cue,
              no_lugar: item.swap,
              dias_sem: current,
              melhor_periodo: best,
              ultimas_recaidas: own
                .slice(-5)
                .map((slip) => compact({ dia: slip.day, motivo: slip.note })),
            });
          }),
      };
    },
  );

  tool(
    "ver_dinheiro",
    {
      title: "Ver o dinheiro do mês",
      description:
        "Um mês em reais: entradas, gastos, contas (pagas e a vencer), sobra prevista, total por categoria com limite, saldos e metas.",
      input: z.object({
        mes: z
          .string()
          .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
          .optional()
          .describe("AAAA-MM. Vazio é o mês atual"),
      }),
    },
    async ({ mes }) => {
      const first = mes ? `${mes}-01` : startOfMonth(today);
      const period = { from: first, to: endOfMonth(first) };
      const [expenses, incomes, categories, bills, payments, accounts, goals] =
        await Promise.all([
          rows("expenses", period),
          rows("incomes", period),
          rows("categories"),
          rows("bills"),
          rows("billPayments", { from: first, to: first }),
          rows("accounts"),
          rows("goals"),
        ]);
      const due = billsInMonth(bills, payments, first);
      const sum = summarize(incomes, expenses, due);
      return {
        mes: first.slice(0, 7),
        entradas: reais(sum.income),
        ja_recebido: reais(sum.received),
        gastos: reais(sum.spent),
        contas: reais(sum.billed),
        sobra_prevista: reais(sum.left),
        por_categoria: byCategory(categories, expenses, due).map((row) =>
          compact({
            categoria: row.name,
            total: reais(row.cents),
            limite: row.budgetCents === null ? null : reais(row.budgetCents),
          }),
        ),
        categorias: categories.map((row) => row.name),
        contas_do_mes: due.map((row) => ({
          conta: row.bill.name,
          valor: reais(row.amountCents),
          vence: row.due,
          paga: !!row.payment,
        })),
        ultimos_gastos: expenses.slice(-30).map((row) =>
          compact({
            dia: row.day,
            valor: reais(row.amountCents),
            descricao: row.description,
            categoria: categories.find((c) => c.id === row.categoryId)?.name,
          }),
        ),
        saldos: accounts.map((row) => ({
          onde: row.name,
          saldo: reais(row.balanceCents),
          conferido_em: row.updatedOn,
        })),
        metas: goals.map((row) =>
          compact({
            meta: row.name,
            guardado: reais(row.savedCents),
            precisa: reais(row.targetCents),
            ate: row.dueOn,
          }),
        ),
      };
    },
  );

  tool(
    "ver_treinos",
    {
      title: "Ver treinos",
      description:
        "Treinos das últimas semanas e os já planejados, com exercícios e cargas, e o peso anotado no período.",
      input: z.object({
        semanas: z
          .int()
          .min(1)
          .max(26)
          .optional()
          .describe("Quantas semanas para trás. Vazio são 4"),
      }),
    },
    async ({ semanas = 4 }) => {
      const period = {
        from: addDays(weekOf(today)[0], -7 * semanas),
        to: addDays(today, 14),
      };
      const [workouts, types, exercises, logs] = await Promise.all([
        rows("workouts", period),
        rows("workoutTypes"),
        rows("exercises"),
        rows("dayLogs", period),
      ]);
      return {
        tipos: types.map((type) => type.name),
        treinos: workouts.map((workout) =>
          compact({
            id: workout.id,
            dia: workout.day,
            tipo: types.find((type) => type.id === workout.typeId)?.name,
            descricao: workout.title,
            minutos: workout.minutes,
            distancia_km:
              workout.distanceMeters && workout.distanceMeters / 1000,
            feito: workout.done,
            exercicios: exercises
              .filter((row) => row.workoutId === workout.id)
              .map((row) =>
                compact({
                  nome: row.name,
                  series: row.sets,
                  repeticoes: row.reps,
                  carga_kg:
                    row.weightGrams === null ? null : row.weightGrams / 1000,
                }),
              ),
          }),
        ),
        peso: logs
          .filter((row) => row.weightGrams !== null)
          .map((row) => ({ dia: row.day, kg: row.weightGrams! / 1000 })),
      };
    },
  );

  tool(
    "ver_compras",
    {
      title: "Ver listas de compras",
      description:
        "Itens que faltam comprar em cada lista e produtos de cuidado marcados para comprar.",
      input: z.object({}),
    },
    async () => {
      const [lists, items, products] = await Promise.all([
        rows("lists"),
        rows("listItems"),
        rows("products"),
      ]);
      return {
        listas: lists.map((row) =>
          compact({
            lista: row.name,
            dia: row.day,
            faltam: items
              .filter((item) => item.listId === row.id && !item.done)
              .map((item) =>
                [item.name, item.quantity].filter(Boolean).join(", "),
              ),
          }),
        ),
        produtos_para_comprar: products
          .filter((row) => row.toBuy)
          .map((row) => row.name),
      };
    },
  );

  // Escrita

  tool(
    "criar_tarefa",
    {
      title: "Criar tarefa",
      description: "Cria uma tarefa. Sem dia, ela fica na lista Sem data.",
      writes: true,
      input: z.object({
        titulo: text,
        dia: day.optional(),
        horario: time.optional(),
        area: z.enum(keys(AREA)).optional(),
        prioridade: z.enum(keys(PRIORITY)).optional(),
        observacao: z.string().max(2000).optional(),
      }),
    },
    async (input) => {
      const [row] = await add("tasks", {
        title: input.titulo,
        day: input.dia ?? null,
        time: input.horario ?? null,
        area: AREA[input.area ?? "pessoal"],
        priority: PRIORITY[input.prioridade ?? "nenhuma"],
        note: input.observacao ?? null,
      });
      return { criada: row.id };
    },
  );

  tool(
    "alterar_tarefa",
    {
      title: "Concluir, reabrir ou mudar o dia de uma tarefa",
      description:
        "Marca como feita, reabre ou muda o dia e o horário de uma tarefa que já existe.",
      writes: true,
      input: z.object({
        id,
        feita: z.boolean().optional(),
        dia: day.optional(),
        horario: time.optional(),
      }),
    },
    async ({ id: taskId, feita, dia, horario }) => {
      const row = await update(db, userId, "tasks", taskId, {
        ...(feita === undefined ? {} : { doneOn: feita ? today : null }),
        ...(dia && { day: dia }),
        ...(horario && { time: horario }),
      });
      return { alterada: row.title };
    },
  );

  tool(
    "marcar_item",
    {
      title: "Marcar rotina, hábito ou cuidado",
      description:
        "Marca um item do dia como feito ou pulado. O id vem de ver_dia. Não serve para hábitos a largar.",
      writes: true,
      input: z.object({
        id,
        dia: optionalDay,
        situacao: z.enum(["feito", "pulado"]).optional(),
      }),
    },
    async ({ id: itemId, dia = today, situacao = "feito" }) => {
      if (dia > today) throw new StoreError(400, "Esse dia ainda não chegou");
      const item = (await rows("items")).find((row) => row.id === itemId);
      if (!item || item.kind === "quit")
        throw new StoreError(404, "Item não encontrado. Use um id de ver_dia");
      if (!isScheduled(item, dia))
        throw new StoreError(400, "Esse item não está marcado para esse dia");
      await add("checks", {
        itemId,
        day: dia,
        status: situacao === "feito" ? "done" : "skip",
      });
      return { item: item.title, dia, situacao };
    },
  );

  tool(
    "anotar_recaida",
    {
      title: "Anotar recaída",
      description:
        "Registra uma recaída num hábito que a pessoa quer largar. Use só quando ela contar que aconteceu. O id vem de ver_habitos.",
      writes: true,
      input: z.object({
        id,
        dia: optionalDay,
        motivo: z.string().max(2000).optional(),
      }),
    },
    async ({ id: itemId, dia = today, motivo }) => {
      const item = (await rows("items")).find((row) => row.id === itemId);
      if (item?.kind !== "quit")
        throw new StoreError(404, "Hábito não encontrado. Use ver_habitos");
      if (dia > today || dia < item.startsOn)
        throw new StoreError(
          400,
          `Use um dia entre ${item.startsOn} e ${today}`,
        );
      await add("slips", { itemId, day: dia, note: motivo ?? null });
      return { anotada: item.title, dia };
    },
  );

  tool(
    "anotar_dia",
    {
      title: "Anotar água, humor, sono e peso",
      description:
        "Atualiza o registro do dia. Só muda os campos enviados. Água é o total de copos do dia, e não o que somar.",
      writes: true,
      input: z.object({
        dia: optionalDay,
        agua_copos: z.int().min(0).max(40).optional(),
        humor_1a5: z.int().min(1).max(5).optional(),
        energia_1a5: z.int().min(1).max(5).optional(),
        sono_horas: z.number().min(0).max(24).optional(),
        peso_kg: z.number().min(20).max(400).optional(),
      }),
    },
    async (input) => {
      const patch = compact({
        water: input.agua_copos,
        mood: input.humor_1a5,
        energy: input.energia_1a5,
        sleepMinutes:
          input.sono_horas === undefined
            ? undefined
            : Math.round(input.sono_horas * 60),
        weightGrams:
          input.peso_kg === undefined
            ? undefined
            : Math.round(input.peso_kg * 1000),
      });
      if (!Object.keys(patch).length)
        throw new StoreError(400, "Envie pelo menos um campo");
      await add("dayLogs", { ...patch, day: input.dia ?? today });
      return { anotado: input.dia ?? today };
    },
  );

  tool(
    "registrar_gasto",
    {
      title: "Registrar gasto",
      description:
        "Lança um gasto em reais. A categoria precisa ser uma das que já existem (ver_dinheiro lista); sem ela, fica sem categoria.",
      writes: true,
      input: z.object({
        valor: z.number().positive().max(1_000_000).describe("Em reais"),
        descricao: text.optional(),
        categoria: text.optional(),
        dia: optionalDay,
      }),
    },
    async ({ valor, descricao, categoria, dia = today }) => {
      const categories = await rows("categories");
      const category =
        categoria &&
        categories.find((row) => normalize(row.name) === normalize(categoria));
      if (categoria && !category)
        throw new StoreError(
          400,
          `Categoria "${categoria}" não existe. Existem: ${categories.map((row) => row.name).join(", ") || "nenhuma"}`,
        );
      const [row] = await add("expenses", {
        day: dia,
        amountCents: Math.round(valor * 100),
        description: descricao ?? null,
        categoryId: category ? category.id : null,
      });
      return { registrado: row.id, valor, dia };
    },
  );

  tool(
    "planejar_refeicoes",
    {
      title: "Planejar refeições",
      description:
        "Adiciona refeições ao planejamento. Não troca as que já existem: confira antes em ver_semana.",
      writes: true,
      input: z.object({
        refeicoes: z
          .array(
            z.object({
              dia: day,
              refeicao: z.enum(keys(SLOT)),
              prato: text,
              observacao: z.string().max(2000).optional(),
            }),
          )
          .min(1)
          .max(60),
      }),
    },
    async ({ refeicoes }) => {
      const days = refeicoes.map((meal) => meal.dia).sort();
      const planned = await rows("meals", {
        from: days[0],
        to: days[days.length - 1],
      });
      const taken = refeicoes.filter((meal) =>
        planned.some(
          (row) => row.day === meal.dia && row.slot === SLOT[meal.refeicao],
        ),
      );
      if (taken.length)
        throw new StoreError(
          409,
          `Já há refeição planejada em: ${taken.map((meal) => `${meal.dia} ${meal.refeicao}`).join(", ")}. Nada foi gravado`,
        );
      const saved = await add(
        "meals",
        refeicoes.map((meal) => ({
          day: meal.dia,
          slot: SLOT[meal.refeicao],
          title: meal.prato,
          note: meal.observacao ?? null,
        })),
      );
      return { planejadas: saved.length };
    },
  );

  tool(
    "adicionar_compras",
    {
      title: "Adicionar à lista de compras",
      description:
        "Põe itens numa lista pelo nome dela; se a lista não existir, cria. Itens que já estão em aberto na lista não repetem.",
      writes: true,
      input: z.object({
        lista: text,
        itens: z
          .array(
            z.object({ nome: text, quantidade: z.string().max(40).optional() }),
          )
          .min(1)
          .max(100),
      }),
    },
    async ({ lista, itens }) => {
      const lists = await rows("lists");
      const found = lists.find(
        (row) => normalize(row.name) === normalize(lista),
      );
      const listId = found?.id ?? (await add("lists", { name: lista }))[0].id;
      const open = (await rows("listItems")).filter(
        (item) => item.listId === listId && !item.done,
      );
      const fresh = itens.filter(
        (item) =>
          !open.some((row) => normalize(row.name) === normalize(item.nome)),
      );
      if (fresh.length)
        await add(
          "listItems",
          fresh.map((item) => ({
            listId,
            name: item.nome,
            quantity: item.quantidade ?? null,
          })),
        );
      return {
        lista: found?.name ?? lista,
        adicionados: fresh.length,
        ja_estavam: itens.length - fresh.length,
      };
    },
  );

  tool(
    "planejar_treino",
    {
      title: "Planejar ou registrar treino",
      description:
        "Cria um treino num dia, com exercícios se houver. Use feito: true só para treino que já aconteceu.",
      writes: true,
      input: z.object({
        dia: day,
        tipo: text.optional().describe("Um dos tipos de ver_treinos"),
        descricao: text.optional(),
        horario: time.optional(),
        minutos: z.int().min(1).max(1440).optional(),
        distancia_km: z.number().positive().max(1000).optional(),
        feito: z.boolean().optional(),
        exercicios: z
          .array(
            z.object({
              nome: text,
              series: z.int().min(1).max(100).optional(),
              repeticoes: z.int().min(1).max(1000).optional(),
              carga_kg: z.number().min(0).max(1000).optional(),
            }),
          )
          .max(40)
          .optional(),
      }),
    },
    async (input) => {
      if (input.feito && input.dia > today)
        throw new StoreError(400, "Um treino futuro não pode estar feito");
      const types = await rows("workoutTypes");
      const type =
        input.tipo &&
        types.find((row) => normalize(row.name) === normalize(input.tipo!));
      if (input.tipo && !type)
        throw new StoreError(
          400,
          `Tipo "${input.tipo}" não existe. Existem: ${types.map((row) => row.name).join(", ") || "nenhum"}`,
        );
      const [workout] = await add("workouts", {
        day: input.dia,
        typeId: type ? type.id : null,
        title: input.descricao ?? null,
        time: input.horario ?? null,
        minutes: input.minutos ?? null,
        distanceMeters: input.distancia_km
          ? Math.round(input.distancia_km * 1000)
          : null,
        done: input.feito ?? false,
      });
      if (input.exercicios?.length)
        await add(
          "exercises",
          input.exercicios.map((row, sort) => ({
            workoutId: workout.id,
            name: row.nome,
            sets: row.series ?? null,
            reps: row.repeticoes ?? null,
            weightGrams:
              row.carga_kg === undefined
                ? null
                : Math.round(row.carga_kg * 1000),
            sort,
          })),
        );
      return { treino: workout.id, dia: input.dia };
    },
  );

  tool(
    "criar_evento",
    {
      title: "Criar evento no calendário",
      description: "Compromisso com dia marcado: prova, consulta, aniversário.",
      writes: true,
      input: z.object({
        titulo: text,
        dia: day,
        horario: time.optional(),
        observacao: z.string().max(2000).optional(),
        destaque: z.boolean().optional().describe("Destaque do mês"),
      }),
    },
    async (input) => {
      const [row] = await add("events", {
        title: input.titulo,
        day: input.dia,
        time: input.horario ?? null,
        note: input.observacao ?? null,
        highlight: input.destaque ?? false,
      });
      return { criado: row.id };
    },
  );

  tool(
    "criar_lembrete",
    {
      title: "Criar lembrete",
      description:
        "Aparece todo dia em Hoje, a partir do dia dado, até a pessoa marcar.",
      writes: true,
      input: z.object({ titulo: text, dia: optionalDay }),
    },
    async ({ titulo, dia = today }) => {
      const [row] = await add("reminders", { title: titulo, day: dia });
      return { criado: row.id };
    },
  );

  return server;
}
