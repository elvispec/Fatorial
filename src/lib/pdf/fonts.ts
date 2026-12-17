import type { FontFamily } from "@/lib/exams/constants";

/**
 * Fontes da prova impressa. Arial e Times New Roman são da Microsoft e não existem no servidor,
 * então usamos Arimo e Tinos (licença SIL OFL 1.1), que têm as mesmas medidas delas.
 * Os arquivos vêm dos pacotes @fontsource (importados na página de impressão) em versões
 * estáticas: com a versão "variável" da Arimo, o Chrome embute a fonte no PDF como Type 3.
 */
export const PRINT_FONTS: Record<FontFamily, string> = {
  arial: '"Arimo", Arial, "Liberation Sans", sans-serif',
  times: '"Tinos", "Times New Roman", "Liberation Serif", serif',
};
