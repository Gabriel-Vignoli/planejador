import { expect, test, type Page } from "@playwright/test";

/** Espera a fila de gravações esvaziar. */
async function saved(page: Page) {
  await page.waitForTimeout(100);
  await expect(page.getByText("Salvando", { exact: true })).toBeHidden();
}

test.beforeEach(({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
});

test("a API recusa quem não entrou e quem vem de outro site", async ({
  playwright,
  page,
}) => {
  const stranger = await playwright.request.newContext({
    baseURL: "http://localhost:3210",
    storageState: { cookies: [], origins: [] },
  });
  const q = encodeURIComponent('[{"resource":"items"}]');
  expect((await stranger.get(`/api/data?q=${q}`)).status()).toBe(401);
  expect((await stranger.get("/api/export")).status()).toBe(401);
  const foreign = await page.request.post("/api/data/rules", {
    data: { title: "x" },
    headers: { Origin: "https://outro-site.example" },
  });
  expect(foreign.status()).toBe(403);
  const unknown = await page.request.get(
    `/api/data?q=${encodeURIComponent('[{"resource":"users"}]')}`,
  );
  expect(unknown.status()).toBe(404);
  await stranger.dispose();
});

test("marca a rotina, a água e o humor, e tudo continua depois de recarregar", async ({
  page,
}) => {
  await page.goto("/");
  const step = page.getByRole("checkbox", { name: /Separar as coisas/ });
  await expect(step).not.toBeChecked();
  await step.click();
  await expect(step).toBeChecked();
  const more = page.getByRole("button", { name: "Mais um copo" });
  for (let i = 0; i < 3; i++) await more.click();
  await expect(page.getByText("6 de 8 copos")).toBeVisible();
  await page.getByRole("button", { name: "Ótimo" }).click();
  await saved(page);
  await page.reload();
  await expect(step).toBeChecked();
  await expect(page.getByText("6 de 8 copos")).toBeVisible();
  await expect(page.getByRole("button", { name: "Ótimo" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  // Desmarcar também vale.
  await step.click();
  await saved(page);
  await page.reload();
  await expect(step).not.toBeChecked();
});

test("cria um hábito, marca e encerra", async ({ page }) => {
  await page.goto("/habitos");
  await page.getByRole("button", { name: "Adicionar" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Adicionar" }).click();
  await expect(dialog.getByText("Preencha este campo")).toBeVisible();
  await dialog.getByLabel("Hábito").fill("Meditar");
  await dialog.getByLabel("Gatilho").fill("Depois do café");
  await dialog.getByRole("button", { name: "Adicionar" }).click();
  const card = page.getByRole("region", { name: "Meditar" });
  await card.getByRole("checkbox").click();
  await expect(card.getByText("1 dia seguido")).toBeVisible();
  await saved(page);
  await page.reload();
  await expect(card.getByText("1 dia seguido")).toBeVisible();
});

test("anota uma recaída e desfaz", async ({ page }) => {
  await page.goto("/habitos");
  const card = page.getByRole("region", { name: "Celular na cama" });
  await expect(card.getByText("6", { exact: true })).toBeVisible();
  await card.getByRole("button", { name: "Tive uma recaída" }).click();
  await page.getByLabel("O que aconteceu antes").fill("Cansaço");
  await page.getByRole("button", { name: "Anotar" }).click();
  await expect(card.getByText("0", { exact: true })).toBeVisible();
  await expect(card.getByText("Hoje: Cansaço")).toBeVisible();
  await card.getByRole("button", { name: "Apagar" }).first().click();
  await expect(card.getByText("6", { exact: true })).toBeVisible();
});

test("tarefa: anota, conclui, apaga e desfaz", async ({ page }) => {
  await page.goto("/tarefas");
  await page
    .getByLabel("Nova tarefa", { exact: true })
    .fill("Ligar para o banco");
  await page.getByRole("button", { name: "Alta" }).click();
  await page.getByRole("button", { name: "Adicionar", exact: true }).click();
  const task = page.getByRole("checkbox", { name: "Ligar para o banco" });
  await task.click();
  await expect(task).toBeChecked();
  await page
    .getByRole("button", { name: "Opções de Ligar para o banco" })
    .click();
  await page.getByRole("menuitem", { name: "Apagar" }).click();
  await expect(task).toBeHidden();
  await page.getByRole("button", { name: "Desfazer" }).click();
  await expect(task).toBeChecked();
  await saved(page);
  await page.reload();
  await expect(task).toBeChecked();
});

test("mostra as tarefas atrasadas em Hoje e traz para o dia", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Trazer para hoje" }).click();
  await expect(page.getByText("Ficou para trás")).toBeHidden();
  await saved(page);
  await page.reload();
  await expect(
    page.getByRole("checkbox", { name: "Renovar a carteirinha" }),
  ).toBeVisible();
  await expect(page.getByText("Ficou para trás")).toBeHidden();
});

test("gasto com categoria criada na hora entra na conta do mês", async ({
  page,
}) => {
  await page.goto("/dinheiro");
  await expect(page.getByText("R$ 1.037,40")).toBeVisible();
  await page.getByLabel("Valor").fill("abc");
  await page.getByRole("button", { name: "Adicionar gasto" }).click();
  await expect(page.getByText("Use um valor como 35,90")).toBeVisible();
  await page.getByLabel("Valor").fill("37,40");
  await page.getByLabel("Com o quê").fill("Livro");
  await page.getByRole("button", { name: "Outro" }).click();
  await page.getByLabel("Nome do novo").fill("Estudos");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Adicionar gasto" }).click();
  await expect(page.getByText("R$ 1.000", { exact: true })).toBeVisible();
  await saved(page);
  await page.reload();
  await expect(page.getByText("R$ 1.000", { exact: true })).toBeVisible();
  await expect(page.getByText("Hoje · Estudos")).toBeVisible();
});

test("paga uma conta e o mês seguinte começa em aberto", async ({ page }) => {
  await page.goto("/dinheiro");
  const bill = page.getByRole("checkbox", { name: "Celular" });
  await bill.click();
  await expect(bill).toBeChecked();
  await saved(page);
  await page.getByRole("button", { name: "Avançar um mês" }).click();
  await expect(page.getByText(/Vence em 15 de jan/)).toBeVisible();
  await expect(bill).not.toBeChecked();
});

test("monta uma lista de compras", async ({ page }) => {
  await page.goto("/comida");
  await page.getByRole("button", { name: /Farmácia/ }).click();
  for (const name of ["Curativo", "Soro"]) {
    await page.getByLabel("Novo item").fill(name);
    await page.keyboard.press("Enter");
  }
  await page.getByRole("checkbox", { name: "Soro" }).click();
  await page.getByRole("button", { name: "Tirar os comprados" }).click();
  await expect(page.getByRole("checkbox", { name: "Soro" })).toBeHidden();
  await page.getByRole("button", { name: "Desfazer" }).click();
  await expect(page.getByRole("checkbox", { name: "Soro" })).toBeChecked();
  await saved(page);
  await page.reload();
  await expect(page.getByRole("checkbox", { name: "Curativo" })).toBeVisible();
});

test("copia as refeições para a semana seguinte", async ({ page }) => {
  await page.goto("/comida");
  await page.getByRole("button", { name: "Avançar uma semana" }).click();
  await page.getByRole("button", { name: "Copiar a semana anterior" }).click();
  await expect(page.getByText("14 refeições copiadas")).toBeVisible();
  await saved(page);
  await page.reload();
  await expect(
    page.getByRole("checkbox", { name: "Comi Ovos mexidos e pão" }),
  ).toHaveCount(7);
});

test("mais de um lanche no dia, e copia um só para outros dias", async ({
  page,
}) => {
  await page.goto("/comida");
  const monday = page.getByRole("region", { name: "Segunda", exact: true });
  for (const [button, title] of [
    ["Lanche", "Iogurte de teste"],
    ["Outro lanche", "Castanha de teste"],
  ]) {
    await monday.getByRole("button", { name: button, exact: true }).click();
    await page.getByLabel("O que vai comer").fill(title);
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Adicionar" })
      .click();
    await expect(monday.getByText(title)).toBeVisible();
  }
  await monday
    .getByRole("button", { name: "Copiar Castanha de teste para outros dias" })
    .click();
  const dialog = page.getByRole("dialog");
  const day = (name: RegExp) => dialog.getByRole("button", { name }).first();
  await expect(day(/^Segunda/)).toBeDisabled();
  await day(/^Terça/).click();
  await day(/^Domingo/).click();
  await dialog.getByRole("button", { name: "Copiar para 2 dias" }).click();
  await expect(page.getByText("2 refeições copiadas")).toBeVisible();
  await saved(page);
  await page.reload();
  await expect(
    page.getByRole("checkbox", { name: "Comi Castanha de teste" }),
  ).toHaveCount(3);
  await expect(
    page.getByRole("checkbox", { name: "Comi Iogurte de teste" }),
  ).toHaveCount(1);
});

test("seleciona o dia inteiro, copia para a outra semana e desfaz", async ({
  page,
}) => {
  await page.goto("/comida");
  const next = page.getByRole("button", { name: "Avançar uma semana" });
  await next.click();
  await next.click();
  const monday = page.getByRole("region", { name: "Segunda", exact: true });
  for (const slot of ["Almoço", "Jantar"]) {
    await monday.getByRole("button", { name: slot, exact: true }).click();
    await page.getByLabel("O que vai comer").fill(`${slot} repetido`);
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Adicionar" })
      .click();
    await expect(monday.getByText(`${slot} repetido`)).toBeVisible();
  }
  await page.getByRole("button", { name: "Selecionar" }).click();
  await monday.getByRole("button", { name: "Segunda" }).click();
  await expect(page.getByText("2 na seleção")).toBeVisible();
  await page
    .getByRole("group", { name: "Seleção" })
    .getByRole("button", { name: "Copiar" })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Todos os dias" }).last().click();
  await dialog.getByRole("button", { name: "Copiar para 7 dias" }).click();
  await expect(page.getByText("14 refeições copiadas")).toBeVisible();
  await next.click();
  const copies = page.getByRole("checkbox", { name: "Comi Jantar repetido" });
  await expect(copies).toHaveCount(7);
  await page.getByRole("button", { name: "Desfazer" }).click();
  await expect(copies).toHaveCount(0);
  await saved(page);
});

test("copia o treino com os exercícios", async ({ page }) => {
  await page.goto("/treino");
  await page.getByRole("button", { name: "Avançar uma semana" }).click();
  await page.getByRole("button", { name: "Novo treino: Segunda" }).click();
  await page.getByLabel("Descrição").fill("Pernas de teste");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Adicionar" })
    .click();
  await expect(page.getByText("Pernas de teste")).toBeVisible();
  await page.getByRole("button", { name: "Exercícios" }).click();
  await page
    .getByLabel("Novo exercício em Pernas de teste")
    .fill("Agachamento");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Selecionar" }).click();
  await page.getByRole("button", { name: /Pernas de teste/ }).click();
  await page
    .getByRole("group", { name: "Seleção" })
    .getByRole("button", { name: "Copiar" })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /^Quinta/ }).first().click();
  await dialog.getByRole("button", { name: "Copiar para 1 dia" }).click();
  await expect(page.getByText("1 treino copiado")).toBeVisible();
  await saved(page);
  await page.reload();
  await expect(page.getByText("Pernas de teste")).toHaveCount(2);
  await expect(page.getByRole("button", { name: "1 exercício" })).toHaveCount(
    2,
  );
});

test("exercício novo lembra a última carga", async ({ page }) => {
  await page.goto("/treino");
  await page.getByRole("button", { name: "Novo treino: Sexta" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Musculação" }).click();
  await dialog.getByLabel("Descrição").fill("Treino de teste");
  await dialog.getByLabel("Duração (min)").fill("abc");
  await dialog.getByRole("button", { name: "Adicionar" }).click();
  await expect(dialog.getByText("Use um número de 0 a 1440")).toBeVisible();
  await dialog.getByLabel("Duração (min)").fill("45");
  await dialog.getByRole("button", { name: "Adicionar" }).click();
  // O treino novo é o último da semana; antes de ele aparecer, o último é outro.
  await expect(page.getByText("Treino de teste")).toBeVisible();
  await page.getByRole("button", { name: "Exercícios" }).last().click();
  await page
    .getByLabel("Novo exercício em Treino de teste")
    .fill("supino reto");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: /supino reto.*4x10, \d+ kg/ }),
  ).toBeVisible();
});

test("caderno salva sozinho o texto e o desenho", async ({ page }) => {
  await page.goto("/caderno");
  await page.getByRole("button", { name: "Nova página" }).click();
  await page.getByLabel("Título da página").fill("Plano do mês");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Primeira linha");
  await page.getByRole("button", { name: "Lápis" }).click();
  const paper = page.locator(".note-paper");
  const box = (await paper.boundingBox())!;
  await page.mouse.move(box.x + 100, box.y + 250);
  await page.mouse.down();
  await page.mouse.move(box.x + 300, box.y + 300, { steps: 8 });
  await page.mouse.up();
  await expect(paper.locator("svg path")).toHaveCount(1);
  await page.waitForTimeout(1200);
  await saved(page);
  await page.reload();
  await expect(page.getByLabel("Título da página")).toHaveValue("Plano do mês");
  await expect(page.getByText("Primeira linha").last()).toBeVisible();
  await expect(paper.locator("svg path")).toHaveCount(1);
  // A borracha tira o traço, e desfazer traz de volta.
  await page.getByRole("button", { name: "Borracha" }).click();
  await page.mouse.move(box.x + 200, box.y + 200);
  await page.mouse.down();
  await page.mouse.move(box.x + 200, box.y + 320, { steps: 8 });
  await page.mouse.up();
  await expect(paper.locator("svg path")).toHaveCount(0);
  await page.getByRole("button", { name: "Desfazer traço" }).click();
  await expect(paper.locator("svg path")).toHaveCount(1);
});

test("sair da página do caderno logo depois de escrever não perde texto", async ({
  page,
}) => {
  await page.goto("/caderno");
  await page.getByRole("button", { name: "Nova página" }).click();
  await page.getByLabel("Título da página").fill("Anotação rápida");
  await page.getByRole("link", { name: "Regras" }).click();
  await expect(
    page.getByRole("heading", { name: "Minhas regras" }),
  ).toBeVisible();
  await saved(page);
  await page.goto("/caderno");
  // A página nova guarda o texto, e as que já existiam ficam como estavam.
  for (const title of ["Anotação rápida", "Plano do mês", "Ideias de projeto"])
    await expect(
      page.getByRole("button", { name: new RegExp(`^${title}`) }),
    ).toHaveCount(1);
});

test("caderno tenta de novo quando a gravação falha", async ({ page }) => {
  await page.goto("/caderno");
  await page.getByRole("button", { name: "Nova página" }).click();
  await page.route("**/api/data/notes/**", (route) => route.abort());
  await page.getByLabel("Título da página").fill("Escrito sem rede");
  await expect(page.getByText(/Não salvou\. Tentando/)).toBeVisible();
  // Sair da tela e voltar mantém o texto.
  await page.getByRole("link", { name: "Regras" }).click();
  await page.getByRole("link", { name: "Caderno" }).click();
  await page
    .getByRole("button", { name: /^Sem título/ })
    .first()
    .click();
  await expect(page.getByLabel("Título da página")).toHaveValue(
    "Escrito sem rede",
  );
  await page.unroute("**/api/data/notes/**");
  await expect(page.getByText("Salvo", { exact: true })).toBeVisible({
    timeout: 35_000,
  });
  await page.reload();
  await expect(page.getByLabel("Título da página")).toHaveValue(
    "Escrito sem rede",
  );
});

test("dois aparelhos na mesma página: avisa em vez de sobrescrever", async ({
  page,
}) => {
  await page.goto("/caderno");
  await page.getByRole("button", { name: "Nova página" }).click();
  await page.getByLabel("Título da página").fill("Do computador");
  await page.waitForTimeout(1200);
  await expect(page.getByText("Salvo", { exact: true })).toBeVisible();
  const q = encodeURIComponent('[{"resource":"notes"}]');
  const [notes] = await (await page.request.get(`/api/data?q=${q}`)).json();
  const note = notes.find(
    (n: { title: string }) => n.title === "Do computador",
  );
  await page.request.patch(`/api/data/notes/${note.id}`, {
    data: { title: "Do celular", updatedAt: new Date().toISOString() },
    headers: { Origin: "http://localhost:3210" },
  });
  await page.getByLabel("Título da página").fill("Do computador 2");
  await expect(page.getByText(/mudou em outro aparelho/)).toBeVisible();
  await page.getByRole("button", { name: "Abrir a do outro aparelho" }).click();
  await expect(page.getByLabel("Título da página")).toHaveValue("Do celular");
});

test("apagar a página recém-criada abre outra", async ({ page }) => {
  await page.goto("/caderno");
  await page.getByRole("button", { name: "Nova página" }).click();
  await page.getByLabel("Título da página").fill("Para apagar");
  await page.waitForTimeout(1200);
  await page.getByRole("button", { name: "Apagar página" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Apagar" })
    .click();
  await expect(page.getByText("Para apagar")).toHaveCount(0);
  await expect(page.getByLabel("Título da página")).toBeVisible();
});

test("a água espera o registro do dia antes de aceitar toque", async ({
  page,
}) => {
  await page.route("**/api/data?*", async (route) => {
    if (route.request().url().includes("dayLogs"))
      await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Mais um copo", includeHidden: true })
    .click({ force: true, timeout: 1000 })
    .catch(() => {});
  await expect(page.getByText("6 de 8 copos")).toBeVisible();
});

test("Esc no campo de criar categoria não fecha o formulário", async ({
  page,
}) => {
  await page.goto("/dinheiro");
  await page.getByRole("button", { name: /Cinema/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Outro" }).click();
  await dialog.getByLabel("Nome do novo").press("Escape");
  await expect(dialog.getByLabel("Nome do novo")).toBeHidden();
  await expect(dialog).toBeVisible();
});

test("chave criada em Ajustes abre o MCP, e apagada fecha", async ({
  page,
  playwright,
}) => {
  await page.goto("/ajustes");
  await page.getByRole("button", { name: "Chave", exact: true }).click();
  await page.getByLabel("Para quem é").fill("OpenBot");
  await page.getByRole("button", { name: "Criar chave" }).click();
  const key = await page.getByLabel("Chave", { exact: true }).textContent();
  await page.getByRole("button", { name: "Já guardei" }).click();

  const bot = await playwright.request.newContext({
    baseURL: "http://localhost:3210",
    storageState: { cookies: [], origins: [] },
  });
  const ask = (authorization?: string) =>
    bot.post("/api/mcp", {
      headers: {
        Accept: "application/json, text/event-stream",
        ...(authorization && { Authorization: authorization }),
      },
      data: {
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name: "ver_dia", arguments: {} },
      },
    });
  expect((await ask()).status()).toBe(401);
  const answer = await ask(`Bearer ${key}`);
  expect(answer.status()).toBe(200);
  expect(await answer.text()).toContain("Separar as coisas");
  // O cookie de quem está logado não vale como chave.
  const withCookie = await page.request.post("/api/mcp", { data: {} });
  expect(withCookie.status()).toBe(401);
  // A descoberta de login não pode cair na tela de entrar.
  const wellKnown = await bot.get("/.well-known/oauth-protected-resource");
  expect(wellKnown.status()).toBe(404);

  await page.reload();
  await expect(page.getByText(/Vê e anota\. Usada por último: hoje/)).toBeVisible();
  await page.getByRole("button", { name: "Apagar", exact: true }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Apagar" }).click();
  await expect(page.getByText("Nenhuma chave criada")).toBeVisible();
  expect((await ask(`Bearer ${key}`)).status()).toBe(401);
  await bot.dispose();
});

test("evento aparece no calendário e em Hoje", async ({ page }) => {
  await page.goto("/calendario");
  await page.getByRole("button", { name: "Evento", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Evento").fill("Show na praça");
  await page.getByRole("switch", { name: "Destaque do mês" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Adicionar" })
    .click();
  await expect(page.getByText("Show na praça").first()).toBeVisible();
  await saved(page);
  await page.goto("/");
  await expect(page.getByText("Show na praça")).toBeVisible();
});

test("falha ao gravar volta atrás e avisa", async ({ page }) => {
  await page.goto("/habitos");
  const check = page.getByRole("checkbox", {
    name: "Caminhar 20 minutos, hoje",
  });
  await expect(check).not.toBeChecked();
  await page.route("**/api/data/checks", (route) =>
    route.fulfill({ status: 500, json: { error: "Erro interno" } }),
  );
  await check.click();
  await expect(page.getByText(/Não salvou\. Erro interno/)).toBeVisible();
  await expect(check).not.toBeChecked();
});

test("falha ao carregar mostra erro, e não uma tela vazia", async ({
  page,
}) => {
  await page.route("**/api/data?*", (route) =>
    route.fulfill({ status: 400, json: { error: "Consulta inválida" } }),
  );
  await page.goto("/habitos");
  await expect(page.getByText("Não deu para carregar")).toBeVisible();
  await page.unroute("**/api/data?*");
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page.getByText("Para construir")).toBeVisible();
});

const PAGES = [
  "/",
  "/habitos",
  "/tarefas",
  "/calendario",
  "/comida",
  "/cuidados",
  "/treino",
  "/dinheiro",
  "/caderno",
  "/regras",
  "/ajustes",
];

test("no celular, as refeições abrem no dia de hoje", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/comida");
  const today = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    timeZone: "America/Sao_Paulo",
  })
    .format(new Date())
    .replace("-feira", "");
  await expect(
    page.getByRole("region", { name: new RegExp(`^${today}$`, "i") }),
  ).toBeInViewport({ ratio: 0.1 });
});

test("sem internet, avisa no celular e grava quando volta", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  const step = page.getByRole("checkbox", { name: "Creatina" });
  const before = await step.isChecked();
  await context.setOffline(true);
  await expect(page.getByText(/Sem internet\. Salva/)).toBeVisible();
  await step.click();
  await expect(step).toBeChecked({ checked: !before });
  await context.setOffline(false);
  await expect(page.getByText(/Sem internet\. Salva/)).toBeHidden();
  await page.waitForTimeout(1500);
  await page.reload();
  await expect(step).toBeChecked({ checked: !before });
});

for (const width of [320, 390, 768]) {
  test(`nenhuma tela passa da largura em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const path of PAGES) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(extra, path).toBeLessThanOrEqual(0);
    }
  });
}
