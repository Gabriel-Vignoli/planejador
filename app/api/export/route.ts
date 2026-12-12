import { handle } from "@/lib/api";
import { exportAll } from "@/lib/store";

/** Cópia de segurança de tudo, em JSON. */
export function GET(request: Request) {
  return handle(request, async ({ db, user }) => {
    const data = await exportAll(db, user.id);
    return new Response(JSON.stringify(data, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="planejador.json"',
        "Cache-Control": "no-store",
      },
    });
  });
}
