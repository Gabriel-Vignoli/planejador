import "server-only";
import { cookies } from "next/headers";
import {
  SESSION_COOKIE,
  getSessionUser,
  type CurrentUser,
} from "@/lib/auth/session";
import { getDb, type Db } from "@/lib/db";
import { StoreError } from "@/lib/store";

export const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

export const fail = (status: number, message: string) =>
  json({ error: message }, status);

/** Recusa gravações vindas de outro site, além do SameSite do cookie. */
export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  return URL.canParse(origin) && new URL(origin).host === host;
}

type Context = { db: Db; user: CurrentUser; token: string };

/** Autentica, confere a origem e traduz os erros para respostas HTTP. */
export async function handle(
  request: Request,
  run: (context: Context) => Promise<Response>,
) {
  try {
    if (request.method !== "GET" && !sameOrigin(request))
      return fail(403, "Origem não permitida");
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    const db = getDb();
    const user = await getSessionUser(db, token);
    if (!user || !token) return fail(401, "Sessão expirada");
    return await run({ db, user, token });
  } catch (error) {
    if (error instanceof StoreError) return fail(error.status, error.message);
    if (error instanceof SyntaxError) return fail(400, "JSON inválido");
    console.error(error);
    return fail(500, "Erro interno");
  }
}
