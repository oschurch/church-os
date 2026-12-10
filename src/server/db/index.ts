import "server-only";
import { Pool as NeonPool } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { Pool as PgPool } from "pg";
import * as schema from "./schema";

/**
 * Conexão com o banco.
 * - Neon (dev, hml, prod): driver serverless via WebSocket, com suporte a transações.
 * - Postgres local (testes): node-postgres.
 */
function criarDb() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não configurada. Veja .env.example.");

  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  if (local) return drizzlePg(new PgPool({ connectionString: url }), { schema });
  return drizzleNeon(new NeonPool({ connectionString: url }), { schema });
}

type Db = ReturnType<typeof criarDb>;
const globalDb = globalThis as unknown as { __db?: Db };

export const db: Db = globalDb.__db ?? (globalDb.__db = criarDb());
export type Transacao = Parameters<Parameters<Db["transaction"]>[0]>[0];
export { schema };
