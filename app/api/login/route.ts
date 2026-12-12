import { cookies } from "next/headers";
import { z } from "zod";
import { fail, json, sameOrigin } from "@/lib/api";
import { SESSION_COOKIE, login } from "@/lib/auth/session";
import { getDb } from "@/lib/db";

const body = z.strictObject({
  email: z.string().max(200),
  password: z.string().min(1).max(200),
});

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Origem não permitida");
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, "Informe e-mail e senha");
  try {
    // Na Vercel este cabeçalho é escrito pela própria plataforma.
    const ip = request.headers.get("x-real-ip") ?? "local";
    const { email, password } = parsed.data;
    const result = await login(getDb(), email, password, ip);
    if (result === "blocked")
      return fail(429, "Muitas tentativas. Espere 15 minutos e tente de novo.");
    if (result === "invalid") return fail(401, "E-mail ou senha incorretos");
    (await cookies()).set(SESSION_COOKIE, result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      expires: result.expiresAt,
    });
    return json({ ok: true });
  } catch (error) {
    console.error(error);
    return fail(500, "Não foi possível entrar agora. Tente de novo.");
  }
}
