import { cookies } from "next/headers";
import { handle, json } from "@/lib/api";
import { SESSION_COOKIE, deleteSession } from "@/lib/auth/session";

export function POST(request: Request) {
  return handle(request, async ({ db, token }) => {
    await deleteSession(db, token);
    (await cookies()).delete(SESSION_COOKIE);
    return json({ ok: true });
  });
}
