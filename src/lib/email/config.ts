/**
 * Envio de e-mails pelo Resend (https://resend.com). Fica ativo só quando o Vercel tem as duas
 * variáveis: RESEND_API_KEY (a chave da API) e EMAIL_FROM (remetente de um domínio verificado no
 * Resend, ex.: "Fatorial <nao-responda@fatorial.com.br>"). Sem elas, a recuperação de senha por
 * e-mail fica desligada e o administrador gera o link na página "Minha conta".
 */
export type EmailConfig = { apiKey: string; from: string; apiUrl: string };

/** Endereço da API do Resend; RESEND_API_URL existe só para os testes automáticos. */
const DEFAULT_API_URL = "https://api.resend.com";

export function emailConfig(env: Record<string, string | undefined> = process.env): EmailConfig | null {
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.EMAIL_FROM?.trim();
  if (!apiKey || !from) return null;
  return { apiKey, from, apiUrl: (env.RESEND_API_URL?.trim() || DEFAULT_API_URL).replace(/\/+$/, "") };
}

export const isEmailConfigured = () => emailConfig() !== null;
