/** Mensagens em português para os erros do Better Auth nas telas de senha. */
const MESSAGES: Record<string, string> = {
  INVALID_PASSWORD: "A senha atual está incorreta.",
  PASSWORD_TOO_SHORT: "A nova senha precisa ter pelo menos 8 caracteres.",
  PASSWORD_TOO_LONG: "A nova senha pode ter no máximo 128 caracteres.",
  INVALID_TOKEN: "Este link não vale mais: ele expirou ou já foi usado. Peça um novo.",
  USER_NOT_FOUND: "Este link não vale mais. Peça um novo.",
  INVALID_EMAIL: "E-mail inválido.",
};

export function authErrorMessage(error: { code?: string; status?: number; message?: string } | null | undefined): string {
  if (!error) return "Não foi possível continuar.";
  if (error.status === 429) return "Muitas tentativas seguidas. Espere um minuto e tente de novo.";
  return (error.code && MESSAGES[error.code]) || "Não foi possível continuar. Tente de novo em instantes.";
}

/** Mesmas regras do servidor (Better Auth: mínimo 8, máximo 128), conferidas antes de enviar. */
export function newPasswordProblem(password: string, confirmation: string): string | null {
  if (password.length < 8) return "A nova senha precisa ter pelo menos 8 caracteres.";
  if (password.length > 128) return "A nova senha pode ter no máximo 128 caracteres.";
  if (password !== confirmation) return "As duas senhas novas não são iguais.";
  return null;
}
