import { createMcpHandler } from "@modelcontextprotocol/server";
import { verifyApiKey } from "@/lib/auth/api-key";
import { dayIn } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { fail } from "@/lib/api";
import { createPlannerServer } from "@/lib/mcp/tools";

const TIME_ZONE = process.env.PLANEJADOR_TIME_ZONE ?? "America/Sao_Paulo";

/**
 * Porta para assistentes, pelo Model Context Protocol. Entra só com uma chave criada
 * em Ajustes: o cookie de sessão não vale aqui, então outro site não a alcança.
 */
async function serve(request: Request) {
  try {
    const db = getDb();
    const key = await verifyApiKey(db, request.headers.get("authorization"));
    if (!key) return fail(401, "Chave inválida. Crie uma em Ajustes");
    const handler = createMcpHandler(() =>
      createPlannerServer({
        db,
        userId: key.userId,
        canWrite: key.canWrite,
        today: dayIn(TIME_ZONE),
      }),
    );
    return await handler.fetch(request);
  } catch (error) {
    console.error(error);
    return fail(500, "Erro interno");
  }
}

export { serve as GET, serve as POST, serve as DELETE };
