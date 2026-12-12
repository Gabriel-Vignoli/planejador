import { z } from "zod";
import { fail, handle, json } from "@/lib/api";
import { deleteApiKey } from "@/lib/auth/api-key";

type Props = { params: Promise<{ id: string }> };

export function DELETE(request: Request, { params }: Props) {
  return handle(request, async ({ db, user }) => {
    const { id } = await params;
    if (!z.uuid().safeParse(id).success)
      return fail(404, "Chave não encontrada");
    await deleteApiKey(db, user.id, id);
    return json({ ok: true });
  });
}
