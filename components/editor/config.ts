import type { Draft, Item, ResourceName, Rows } from "@/lib/types";

export type RefResource = "groups" | "products" | "categories" | "workoutTypes";

export type FieldConfig = {
  name: string;
  label: string;
  type:
    | "text"
    | "textarea"
    | "date"
    | "time"
    | "int"
    | "money"
    | "kilos"
    | "km"
    | "chips"
    | "ref"
    | "weekdays"
    | "color"
    | "toggle";
  required?: boolean;
  placeholder?: string;
  hint?: string;
  /** Divide a linha com o campo vizinho. */
  half?: boolean;
  options?: { value: string | number; label: string; color?: string }[];
  resource?: RefResource;
  min?: number;
  max?: number;
};

export type EditorConfig = {
  create: string;
  edit: string;
  fields: FieldConfig[];
  /** Com aviso, a exclusão pede confirmação; sem ele, dá para desfazer. */
  deleteWarning?: string;
  /** Recursos que o banco muda junto quando este é apagado. */
  sync?: ResourceName[];
};

export const PRIORITIES = [
  { value: 3, label: "Alta", color: "var(--alert)" },
  { value: 2, label: "Média", color: "var(--c-amber)" },
  { value: 1, label: "Baixa", color: "var(--c-slate)" },
  { value: 0, label: "Nenhuma" },
];
export const TASK_AREAS = [
  { value: "work", label: "Trabalho" },
  { value: "study", label: "Estudo" },
  { value: "personal", label: "Pessoal" },
];
export const MEAL_SLOTS = [
  { value: "breakfast", label: "Café da manhã" },
  { value: "lunch", label: "Almoço" },
  { value: "snack", label: "Lanche" },
  { value: "dinner", label: "Jantar" },
] as const;

// Campos que se repetem entre os formulários.
const note: FieldConfig = {
  name: "note",
  label: "Observação",
  type: "textarea",
};
const weekdays: FieldConfig = {
  name: "weekdays",
  label: "Dias da semana",
  type: "weekdays",
  required: true,
};
const time: FieldConfig = { name: "time", label: "Horário", type: "time" };
const day: FieldConfig = {
  name: "day",
  label: "Dia",
  type: "date",
  required: true,
};
const color: FieldConfig = { name: "color", label: "Cor", type: "color" };
const half = (field: FieldConfig): FieldConfig => ({ ...field, half: true });
const text = (
  name: string,
  label: string,
  placeholder?: string,
): FieldConfig => ({ name, label, type: "text", placeholder });
const required = (field: FieldConfig): FieldConfig => ({
  ...field,
  required: true,
});
const amount = (name: string, label: string): FieldConfig => ({
  name,
  label,
  type: "money",
  half: true,
});

const ITEM_WARNING =
  "O histórico de marcações some junto. Para parar de ver sem perder o histórico, use Encerrar.";

const ITEMS: Record<Item["kind"], EditorConfig> = {
  routine: {
    create: "Novo passo da rotina",
    edit: "Editar passo da rotina",
    fields: [
      required(text("title", "O que fazer", "Acordar e arrumar a cama")),
      time,
      weekdays,
      note,
    ],
    deleteWarning: ITEM_WARNING,
    sync: ["checks"],
  },
  tracker: {
    create: "Novo acompanhamento",
    edit: "Editar acompanhamento",
    fields: [
      required(text("title", "O que acompanhar", "Creatina")),
      weekdays,
      note,
    ],
    deleteWarning: ITEM_WARNING,
    sync: ["checks"],
  },
  habit: {
    create: "Novo hábito",
    edit: "Editar hábito",
    fields: [
      required(text("title", "Hábito", "Ler 10 páginas")),
      weekdays,
      {
        ...text("cue", "Gatilho", "Depois do jantar, na cama"),
        hint: "Prender o hábito a algo que já acontece ajuda a lembrar.",
      },
      { name: "startsOn", label: "Começa em", type: "date", required: true },
      note,
    ],
    deleteWarning: ITEM_WARNING,
    sync: ["checks"],
  },
  quit: {
    create: "Novo hábito a largar",
    edit: "Editar hábito a largar",
    fields: [
      required(text("title", "O que você quer largar", "Celular na cama")),
      text("cue", "Quando costuma acontecer", "À noite, antes de dormir"),
      text("swap", "O que fazer no lugar", "Deixar o celular na sala e ler"),
      {
        name: "startsOn",
        label: "Sem isso desde",
        type: "date",
        required: true,
      },
      note,
    ],
    deleteWarning: "As recaídas e a contagem de dias somem junto.",
    sync: ["slips"],
  },
  care: {
    create: "Novo passo de cuidado",
    edit: "Editar passo de cuidado",
    fields: [
      required(text("title", "Passo", "Protetor solar")),
      {
        name: "groupId",
        label: "Bloco",
        type: "ref",
        resource: "groups",
        required: true,
      },
      {
        name: "productId",
        label: "Produto",
        type: "ref",
        resource: "products",
      },
      weekdays,
      note,
    ],
    deleteWarning: ITEM_WARNING,
    sync: ["checks"],
  },
};

const EDITORS: { [K in ResourceName]?: EditorConfig } = {
  tasks: {
    create: "Nova tarefa",
    edit: "Editar tarefa",
    fields: [
      required(text("title", "Tarefa")),
      { ...half(day), required: false },
      half(time),
      { name: "area", label: "Área", type: "chips", options: TASK_AREAS },
      {
        name: "priority",
        label: "Prioridade",
        type: "chips",
        options: PRIORITIES,
      },
      note,
    ],
  },
  events: {
    create: "Novo evento",
    edit: "Editar evento",
    fields: [
      required(text("title", "Evento")),
      half(day),
      half(time),
      color,
      { name: "highlight", label: "Destaque do mês", type: "toggle" },
      note,
    ],
  },
  reminders: {
    create: "Novo lembrete",
    edit: "Editar lembrete",
    fields: [
      required(text("title", "Lembrar de")),
      {
        name: "day",
        label: "A partir de",
        type: "date",
        hint: "Aparece todo dia, dessa data em diante, até você marcar.",
      },
    ],
  },
  lists: {
    create: "Nova lista",
    edit: "Editar lista",
    fields: [
      required(text("name", "Nome", "Mercado da semana")),
      { name: "day", label: "Dia da compra", type: "date" },
    ],
    deleteWarning: "Os itens da lista somem junto.",
    sync: ["listItems"],
  },
  listItems: {
    create: "Novo item",
    edit: "Editar item",
    fields: [required(text("name", "Item")), text("quantity", "Quantidade")],
  },
  meals: {
    create: "Nova refeição",
    edit: "Editar refeição",
    fields: [
      required(text("title", "O que vai comer", "Arroz, feijão e frango")),
      {
        name: "slot",
        label: "Refeição",
        type: "chips",
        options: [...MEAL_SLOTS],
      },
      day,
      note,
    ],
  },
  groups: {
    create: "Novo bloco de cuidado",
    edit: "Editar bloco",
    fields: [required(text("name", "Nome", "Pele de manhã")), color],
    deleteWarning: "Os passos do bloco e o histórico deles somem junto.",
    sync: ["items", "checks"],
  },
  products: {
    create: "Novo produto",
    edit: "Editar produto",
    fields: [
      required(text("name", "Produto")),
      { name: "toBuy", label: "Preciso comprar", type: "toggle" },
      note,
    ],
    deleteWarning: "Os passos que usam este produto continuam, sem ele.",
    sync: ["items"],
  },
  workoutTypes: {
    create: "Novo tipo de treino",
    edit: "Editar tipo de treino",
    fields: [required(text("name", "Nome", "Musculação")), color],
    deleteWarning: "Os treinos registrados continuam, sem tipo.",
    sync: ["workouts"],
  },
  workouts: {
    create: "Novo treino",
    edit: "Editar treino",
    fields: [
      { name: "typeId", label: "Tipo", type: "ref", resource: "workoutTypes" },
      text("title", "Descrição", "Peito e tríceps"),
      half(day),
      half(time),
      {
        name: "minutes",
        label: "Duração (min)",
        type: "int",
        half: true,
        max: 1440,
      },
      {
        name: "distanceMeters",
        label: "Distância (km)",
        type: "km",
        half: true,
      },
      { name: "done", label: "Já fiz", type: "toggle" },
      note,
    ],
    deleteWarning: "Os exercícios deste treino somem junto.",
    sync: ["exercises"],
  },
  exercises: {
    create: "Novo exercício",
    edit: "Editar exercício",
    fields: [
      required(text("name", "Exercício", "Supino reto")),
      { name: "sets", label: "Séries", type: "int", half: true, max: 100 },
      { name: "reps", label: "Repetições", type: "int", half: true, max: 1000 },
      { name: "weightGrams", label: "Carga (kg)", type: "kilos" },
    ],
  },
  categories: {
    create: "Nova categoria",
    edit: "Editar categoria",
    fields: [
      required(text("name", "Nome")),
      color,
      {
        name: "budgetCents",
        label: "Limite por mês",
        type: "money",
        hint: "Deixe vazio para não ter limite.",
      },
    ],
    deleteWarning: "Os gastos e as contas desta categoria ficam sem categoria.",
    sync: ["expenses", "bills"],
  },
  expenses: {
    create: "Novo gasto",
    edit: "Editar gasto",
    fields: [
      required(amount("amountCents", "Valor")),
      half(day),
      text("description", "Com o quê"),
      {
        name: "categoryId",
        label: "Categoria",
        type: "ref",
        resource: "categories",
      },
    ],
  },
  bills: {
    create: "Nova conta do mês",
    edit: "Editar conta do mês",
    fields: [
      required(text("name", "Conta", "Academia")),
      required(amount("amountCents", "Valor")),
      {
        name: "dueDay",
        label: "Vence no dia",
        type: "int",
        required: true,
        half: true,
        min: 1,
        max: 31,
      },
      {
        name: "categoryId",
        label: "Categoria",
        type: "ref",
        resource: "categories",
      },
      {
        name: "startsOn",
        label: "Desde",
        type: "date",
        required: true,
        half: true,
      },
      { name: "endsOn", label: "Até", type: "date", half: true },
    ],
    deleteWarning:
      "A conta some de todos os meses, com os pagamentos. Para parar de pagar sem perder o histórico, preencha o campo Até.",
    sync: ["billPayments"],
  },
  incomes: {
    create: "Nova entrada",
    edit: "Editar entrada",
    fields: [
      required(text("description", "De onde vem", "Salário")),
      required(amount("amountCents", "Valor")),
      half(day),
      { name: "received", label: "Já recebi", type: "toggle" },
    ],
  },
  accounts: {
    create: "Nova conta ou reserva",
    edit: "Atualizar saldo",
    fields: [
      required(
        text("name", "Onde está o dinheiro", "Conta, poupança ou carteira"),
      ),
      required(amount("balanceCents", "Saldo")),
      {
        name: "updatedOn",
        label: "Conferido em",
        type: "date",
        required: true,
        half: true,
      },
    ],
  },
  goals: {
    create: "Nova meta",
    edit: "Editar meta",
    fields: [
      required(text("name", "Meta", "Reserva de emergência")),
      required(amount("targetCents", "Quanto precisa")),
      amount("savedCents", "Já guardado"),
      { name: "dueOn", label: "Até quando", type: "date" },
    ],
  },
  rules: {
    create: "Nova regra",
    edit: "Editar regra",
    fields: [
      required(text("title", "Regra", "Nunca falhar dois dias seguidos")),
      { name: "note", label: "Por quê", type: "textarea" },
    ],
  },
};

export type EditorTarget<K extends ResourceName = ResourceName> = {
  resource: K;
  /** Linha existente. Sem ela, o formulário cria uma nova. */
  row?: Rows[K];
  /** Valores iniciais de uma linha nova, inclusive os que não têm campo. */
  initial?: Draft<K>;
};

export function editorConfig({ resource, row, initial }: EditorTarget) {
  const config =
    resource === "items"
      ? ITEMS[((row ?? initial) as Partial<Item>).kind ?? "routine"]
      : EDITORS[resource];
  if (!config) throw new Error(`Sem formulário para ${resource}`);
  return config;
}
