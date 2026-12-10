import "server-only";
import { asc, eq, sql } from "drizzle-orm";
import { db } from "./db";
import { equipe } from "./db/schema";
import type { ContextoIgreja } from "./contexto";

/** Pessoas da equipe da igreja do contexto, com nome e e-mail vindos do Neon Auth. */
export async function listarEquipe(ctx: ContextoIgreja) {
  return db
    .select({
      usuarioId: equipe.usuarioId,
      papel: equipe.papel,
      desde: equipe.criadoEm,
      nome: sql<string | null>`u.name`,
      email: sql<string | null>`u.email`,
    })
    .from(equipe)
    .leftJoin(sql`neon_auth."user" u`, sql`u.id = ${equipe.usuarioId}`)
    .where(eq(equipe.igrejaId, ctx.igrejaId))
    .orderBy(asc(equipe.criadoEm));
}
