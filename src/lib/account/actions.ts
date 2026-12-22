"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { requireUser } from "@/lib/session";
import { isAdminEmail } from "./constants";
import { createResetLink, findUserByEmail } from "./reset-link";

export type ResetLinkResult =
  | { ok: true; url: string; name: string; email: string; expiresAt: string }
  | { ok: false; error: string };

const emailSchema = z.email();

/** Endereço do site em que o administrador está (o Next só aceita a ação vinda do mesmo endereço). */
async function siteOrigin(): Promise<string> {
  const origin = (await headers()).get("origin");
  if (origin && /^https?:\/\/[^/]+$/.test(origin)) return origin;
  return process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
}

/**
 * Enquanto o site não envia e-mails: o administrador (e-mail em ADMIN_EMAILS) gera o link de nova
 * senha de um colega e o envia por conta própria. O link vale por 1 hora e só funciona uma vez.
 */
export async function createResetLinkAction(email: unknown): Promise<ResetLinkResult> {
  const admin = await requireUser();
  if (!isAdminEmail(admin.email)) return { ok: false, error: "Só o administrador do site pode gerar links de nova senha." };
  const parsed = emailSchema.safeParse(typeof email === "string" ? email.trim() : "");
  if (!parsed.success) return { ok: false, error: "Digite um e-mail válido." };
  const target = await findUserByEmail(parsed.data);
  if (!target) return { ok: false, error: "Não há conta com este e-mail. Confira com o colega o e-mail usado no cadastro." };
  const { url, expiresAt } = await createResetLink(target.id, await siteOrigin());
  console.info("Nova senha: link gerado pelo administrador.", { adminId: admin.id, userId: target.id });
  return { ok: true, url, name: target.name, email: target.email, expiresAt: expiresAt.toISOString() };
}
