import { createHash, randomBytes } from "node:crypto";
import { and, count, eq, gt, lt, ne } from "drizzle-orm";
import type { Db } from "@/lib/db";
import { loginAttempts, sessions, users } from "@/lib/db/schema";
import { hashPassword, verifyPassword } from "./password";

export const SESSION_COOKIE = "planejador_session";
export const SESSION_DAYS = 60;
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 15 * 60 * 1000;

const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

export type CurrentUser = Pick<
  typeof users.$inferSelect,
  "id" | "email" | "name" | "waterGoal" | "workoutGoal"
>;

export async function createSession(db: Db, userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  await db
    .insert(sessions)
    .values({ tokenHash: hashToken(token), userId, expiresAt });
  return { token, expiresAt };
}

export async function getSessionUser(
  db: Db,
  token: string | undefined,
): Promise<CurrentUser | null> {
  if (!token) return null;
  const [row] = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      waterGoal: users.waterGoal,
      workoutGoal: users.workoutGoal,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(
      and(
        eq(sessions.tokenHash, hashToken(token)),
        gt(sessions.expiresAt, new Date()),
      ),
    );
  return row ?? null;
}

export async function deleteSession(db: Db, token: string) {
  await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
}

/** Quem tem IPv6 costuma ter uma rede /64 inteira: ela conta como um endereço só. */
const addressKey = (ip: string) =>
  ip.includes(":") ? ip.split(":").slice(0, 4).join(":") : ip;

/** Hash de uma senha qualquer: mantém o tempo de resposta igual quando o e-mail não existe. */
let decoy: Promise<string> | undefined;

export async function login(
  db: Db,
  email: string,
  password: string,
  ip: string,
): Promise<"invalid" | "blocked" | { token: string; expiresAt: Date }> {
  const normalized = email.trim().toLowerCase();
  const since = new Date(Date.now() - WINDOW_MS);
  await db.delete(loginAttempts).where(lt(loginAttempts.createdAt, since));
  // Por IP, e não por e-mail, para ninguém trancar a conta do dono de fora.
  // Registra antes de contar: pedidos paralelos enxergam uns aos outros.
  const key = addressKey(ip);
  await db.insert(loginAttempts).values({ key });
  const [{ total }] = await db
    .select({ total: count() })
    .from(loginAttempts)
    .where(eq(loginAttempts.key, key));
  if (total > MAX_ATTEMPTS) return "blocked";

  const [user] = await db
    .select({ id: users.id, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.email, normalized));
  decoy ??= hashPassword("senha-de-comparacao");
  const ok = await verifyPassword(
    password,
    user?.passwordHash ?? (await decoy),
  );
  if (!user || !ok) return "invalid";
  await db.delete(loginAttempts).where(eq(loginAttempts.key, key));
  return createSession(db, user.id);
}

export async function changePassword(
  db: Db,
  userId: string,
  current: string,
  next: string,
  keepToken: string,
) {
  const [user] = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, userId));
  if (!user || !(await verifyPassword(current, user.passwordHash)))
    return false;
  await db
    .update(users)
    .set({ passwordHash: await hashPassword(next) })
    .where(eq(users.id, userId));
  // Encerra as outras sessões: trocar a senha expulsa quem estava logado com a antiga.
  await db
    .delete(sessions)
    .where(
      and(
        eq(sessions.userId, userId),
        ne(sessions.tokenHash, hashToken(keepToken)),
      ),
    );
  return true;
}
