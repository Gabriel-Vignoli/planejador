import { eq } from "drizzle-orm";
import { z } from "zod";
import { fail, handle, json } from "@/lib/api";
import { changePassword } from "@/lib/auth/session";
import { users } from "@/lib/db/schema";

const profile = z
  .strictObject({
    name: z.string().trim().min(1).max(60),
    waterGoal: z.int().min(1).max(40),
    workoutGoal: z.int().min(1).max(14),
  })
  .partial();

const password = z.strictObject({
  current: z.string().min(1).max(200),
  next: z.string().min(10).max(200),
});

export function GET(request: Request) {
  return handle(request, async ({ user }) => json(user));
}

export function PATCH(request: Request) {
  return handle(request, async ({ db, user }) => {
    const parsed = profile.safeParse(await request.json());
    if (!parsed.success || !Object.keys(parsed.data).length)
      return fail(400, "Dados inválidos");
    await db.update(users).set(parsed.data).where(eq(users.id, user.id));
    return json({ ...user, ...parsed.data });
  });
}

/** Troca de senha. */
export function PUT(request: Request) {
  return handle(request, async ({ db, user, token }) => {
    const parsed = password.safeParse(await request.json());
    if (!parsed.success)
      return fail(400, "A senha nova precisa ter pelo menos 10 caracteres");
    const { current, next } = parsed.data;
    return (await changePassword(db, user.id, current, next, token))
      ? json({ ok: true })
      : fail(400, "A senha atual não confere");
  });
}
