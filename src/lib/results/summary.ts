/** Contas da aba "Resultados" (puras, sem banco), para poderem ser testadas. */

export type ScoredSheet = { className: string; correct: number; total: number; updatedAt: Date };

/** Média das porcentagens de acerto das folhas (0 a 1), igual à da seção Resultados da prova. */
export function averageScore(sheets: Pick<ScoredSheet, "correct" | "total">[]): number {
  if (!sheets.length) return 0;
  return sheets.reduce((a, s) => a + (s.total ? s.correct / s.total : 0), 0) / sheets.length;
}

/** Média das notas (já arredondadas a 1 casa), como no relatório. */
export function averageGrade(sheets: { grade: number }[]): number {
  return sheets.length ? sheets.reduce((a, s) => a + s.grade, 0) / sheets.length : 0;
}

/** Turmas presentes, em ordem alfabética; "sem turma" (texto vazio) vai por último. */
export function classNamesOf(sheets: Pick<ScoredSheet, "className">[]): string[] {
  const names = [...new Set(sheets.map((s) => s.className.trim()))];
  return names.sort((a, b) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b, "pt-BR", { numeric: true })));
}

export function lastCorrection(sheets: Pick<ScoredSheet, "updatedAt">[]): Date | null {
  let last: Date | null = null;
  for (const s of sheets) if (!last || s.updatedAt > last) last = s.updatedAt;
  return last;
}
