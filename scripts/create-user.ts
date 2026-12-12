// Cria a conta (não existe cadastro público) ou redefine a senha dela.
// Uso: npm run user:create -- email@exemplo.com "Nome" [--env .env.neon.local]
// A senha vem de PLANEJADOR_PASSWORD; sem ela, uma aleatória é gerada e mostrada uma vez.
import { randomBytes } from "node:crypto";
import { parseArgs } from "node:util";
import { config } from "dotenv";
import { drizzle } from "drizzle-orm/node-postgres";
import { Client } from "pg";
import { hashPassword } from "../lib/auth/password";
import { users } from "../lib/db/schema";

const { values, positionals } = parseArgs({
  options: { env: { type: "string", default: ".env.local" } },
  allowPositionals: true,
});
const [email, name] = positionals;
if (!email?.includes("@") || !name) {
  console.error('Uso: npm run user:create -- email@exemplo.com "Nome"');
  process.exit(1);
}

config({ path: values.env, quiet: true });
const given = process.env.PLANEJADOR_PASSWORD;
const password = given ?? randomBytes(12).toString("base64url");
const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const passwordHash = await hashPassword(password);
await drizzle(client)
  .insert(users)
  .values({ email: email.toLowerCase(), name, passwordHash })
  .onConflictDoUpdate({ target: users.email, set: { passwordHash } });
await client.end();
console.log(`Conta pronta: ${email.toLowerCase()}`);
if (!given) console.log(`Senha: ${password}`);
