import { handle, json } from "@/lib/api";
import { create } from "@/lib/store";

type Props = { params: Promise<{ resource: string }> };

export function POST(request: Request, { params }: Props) {
  return handle(request, async ({ db, user }) => {
    const { resource } = await params;
    return json(await create(db, user.id, resource, await request.json()), 201);
  });
}
