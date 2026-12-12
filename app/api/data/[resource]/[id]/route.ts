import { handle, json } from "@/lib/api";
import { remove, update } from "@/lib/store";

type Props = { params: Promise<{ resource: string; id: string }> };

export function PATCH(request: Request, { params }: Props) {
  return handle(request, async ({ db, user }) => {
    const { resource, id } = await params;
    const base = new URL(request.url).searchParams.get("base");
    return json(
      await update(db, user.id, resource, id, await request.json(), base),
    );
  });
}

export function DELETE(request: Request, { params }: Props) {
  return handle(request, async ({ db, user }) => {
    const { resource, id } = await params;
    await remove(db, user.id, resource, id);
    return json({ ok: true });
  });
}
