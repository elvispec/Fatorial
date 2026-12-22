import "server-only";
import { and, eq, gt, like, sql } from "drizzle-orm";
import { db } from "@/db";
import { verification } from "@/db/schema";
import { RESET_IDENTIFIER_PREFIX } from "./constants";

/** Só o banco (sem importar o Better Auth), para poder ser usado dentro da configuração dele. */

const isResetLinkOf = (userId: string) =>
  and(eq(verification.value, userId), like(verification.identifier, `${RESET_IDENTIFIER_PREFIX}%`));

/** Quantos links de nova senha a conta recebeu desde `since` (e-mail ou administrador). */
export async function countRecentResetLinks(userId: string, since: Date): Promise<number> {
  const [{ total }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(verification)
    .where(and(isResetLinkOf(userId), gt(verification.createdAt, since)));
  return total;
}

/** Depois de criar a nova senha, os outros links da mesma conta deixam de valer. */
export async function deleteResetLinks(userId: string): Promise<void> {
  await db.delete(verification).where(isResetLinkOf(userId));
}
