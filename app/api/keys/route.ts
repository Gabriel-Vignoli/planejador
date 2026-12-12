import { z } from "zod";
import { fail, handle, json } from "@/lib/api";
import { MAX_KEYS, createApiKey, listApiKeys } from "@/lib/auth/api-key";

const body = z.strictObject({
  name: z.string().trim().min(1).max(60),
  canWrite: z.boolean(),
});

export function GET(request: Request) {
  return handle(request, async ({ db, user }) =>
    json(await listApiKeys(db, user.id)),
  );
}

export function POST(request: Request) {
  return handle(request, async ({ db, user }) => {
    const parsed = body.safeParse(await request.json());
    if (!parsed.success) return fail(400, "Dê um nome à chave");
    const { name, canWrite } = parsed.data;
    const created = await createApiKey(db, user.id, name, canWrite);
    return created
      ? json(created, 201)
      : fail(400, `O limite é de ${MAX_KEYS} chaves. Apague uma antes`);
  });
}
