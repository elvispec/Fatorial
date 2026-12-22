/** Validade do link de nova senha (e-mail ou gerado pelo administrador): 1 hora. */
export const RESET_TOKEN_SECONDS = 60 * 60;

/** Página onde o link leva para criar a nova senha. */
export const RESET_PATH = "/redefinir-senha";

/** Prefixo que o Better Auth usa na tabela verification para os links de nova senha. */
export const RESET_IDENTIFIER_PREFIX = "reset-password:";

/**
 * Contra abuso (alguém pedindo links para o e-mail de outra pessoa sem parar): no máximo
 * RESET_EMAILS_PER_WINDOW e-mails por conta a cada RESET_WINDOW_MINUTES minutos. Os pedidos a
 * mais recebem a mesma resposta na tela, mas o e-mail não sai.
 */
export const RESET_EMAILS_PER_WINDOW = 3;
export const RESET_WINDOW_MINUTES = 15;

/** Lista de administradores: e-mails separados por vírgula, ponto e vírgula ou espaço. */
export function parseAdminEmails(value: string | undefined): string[] {
  return (value ?? "")
    .split(/[\s,;]+/)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.includes("@"));
}

/** Administrador: e-mail listado em ADMIN_EMAILS (configurada no Vercel). */
export function isAdminEmail(email: string, value: string | undefined = process.env.ADMIN_EMAILS): boolean {
  return parseAdminEmails(value).includes(email.trim().toLowerCase());
}
