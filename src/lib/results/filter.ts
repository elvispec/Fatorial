/**
 * Filtro por turma da aba "Resultados" e do CSV. No endereço: vazio = todas as turmas,
 * "t:<nome>" = uma turma, "s" = folhas salvas sem turma. O prefixo evita confundir o nome de
 * uma turma com as outras opções.
 */
export type ClassFilter = { kind: "todas" } | { kind: "turma"; name: string };

export const ALL_CLASSES: ClassFilter = { kind: "todas" };

export function parseClassFilter(value: string | null | undefined): ClassFilter {
  if (!value) return ALL_CLASSES;
  if (value === "s") return { kind: "turma", name: "" };
  if (value.startsWith("t:")) {
    const name = value.slice(2).trim();
    return name ? { kind: "turma", name } : ALL_CLASSES;
  }
  return ALL_CLASSES;
}

export function classFilterParam(filter: ClassFilter): string {
  if (filter.kind === "todas") return "";
  return filter.name ? `t:${filter.name}` : "s";
}

export const matchesClass = (filter: ClassFilter, className: string) => filter.kind === "todas" || className.trim() === filter.name;

/** Texto para mostrar a turma escolhida. */
export const classFilterLabel = (filter: ClassFilter) => (filter.kind === "todas" ? "todas as turmas" : filter.name || "sem turma");
