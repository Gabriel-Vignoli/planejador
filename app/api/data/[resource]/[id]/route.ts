import { handle, json } from "@/lib/api";
import { remove, update } from "@/lib/store";

type Props = { params: Promise<{ resource: string; id: string }> };

export function PATCH(request: Request, { params }: Props) {
  return handle(request, async ({ db, user }) => {
    const { resource, id } = await params;
    return json(await update(db, user.id, resource, id, await request.json()));
  });
}

export function DELETE(request: Request, { params }: Props) {
  return handle(request, async ({ db, user }) => {
    const { resource, id } = await params;
    await remove(db, user.id, resource, id);
    return json({ ok: true });
  });
}
