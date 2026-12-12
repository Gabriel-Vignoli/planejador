import { fail, handle, json } from "@/lib/api";
import { list, querySchema } from "@/lib/store";

/** Várias leituras num pedido só: ?q=[{"resource":"items"}, ...] */
export function GET(request: Request) {
  return handle(request, async ({ db, user }) => {
    const raw = new URL(request.url).searchParams.get("q");
    const queries = querySchema.safeParse(JSON.parse(raw ?? "null"));
    if (!queries.success) return fail(400, "Consulta inválida");
    return json(
      await Promise.all(queries.data.map((query) => list(db, user.id, query))),
    );
  });
}
