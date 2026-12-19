import { createHash } from "node:crypto";

/** Uma questão da folha, na ordem da versão. */
export type PrintSnapshotItem = {
  number: number;
  questionId: string;
  /** Número de alternativas (bolinhas); null para discursiva. */
  alternatives: number | null;
  /** Posição da alternativa correta na versão (0 = A); null para discursiva. */
  correct: number | null;
  /**
   * Para cada posição da versão, o índice da alternativa na ordem original da questão (ex.: [2, 0, 1]
   * = a letra A da versão é a 3ª alternativa original). Permite trocar a resposta certa depois de
   * imprimir. Ausente nas impressões feitas antes de 19/12/2026.
   */
  order?: number[];
};

export type PrintSnapshot = { versions: { label: string; items: PrintSnapshotItem[] }[] };

type VersionLike = {
  label: string;
  items: {
    number: number;
    question: { id: string; type: string; alternatives: { id: string }[] };
    alternatives: { id: string; isCorrect: boolean }[];
  }[];
};

/** Tudo o que a correção precisa saber de cada versão: ordem, quantidade de bolinhas e resposta certa. */
export function buildPrintSnapshot(versions: VersionLike[]): PrintSnapshot {
  return {
    versions: versions.map((v) => ({
      label: v.label,
      items: v.items.map((it) => {
        const isMc = it.question.type === "multipla_escolha";
        const correct = isMc ? it.alternatives.findIndex((a) => a.isCorrect) : -1;
        const item: PrintSnapshotItem = {
          number: it.number,
          questionId: it.question.id,
          alternatives: isMc ? it.alternatives.length : null,
          correct: correct >= 0 ? correct : null,
        };
        if (isMc) item.order = it.alternatives.map((a) => it.question.alternatives.findIndex((o) => o.id === a.id));
        return item;
      }),
    })),
  };
}

/** Impressões com o mesmo gabarito e o mesmo layout têm o mesmo hash (e reaproveitam o código). */
export function snapshotHash(snapshot: PrintSnapshot, layoutVersion: number): string {
  return createHash("sha256").update(JSON.stringify({ layoutVersion, snapshot })).digest("hex");
}
