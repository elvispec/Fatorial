import { createHash } from "node:crypto";

/** Uma questão da folha, na ordem da versão. */
export type PrintSnapshotItem = {
  number: number;
  questionId: string;
  /** Número de alternativas (bolinhas); null para discursiva. */
  alternatives: number | null;
  /** Posição da alternativa correta na versão (0 = A); null para discursiva. */
  correct: number | null;
};

export type PrintSnapshot = { versions: { label: string; items: PrintSnapshotItem[] }[] };

type VersionLike = {
  label: string;
  items: { number: number; question: { id: string; type: string }; alternatives: { isCorrect: boolean }[] }[];
};

/** Tudo o que a correção precisa saber de cada versão: ordem, quantidade de bolinhas e resposta certa. */
export function buildPrintSnapshot(versions: VersionLike[]): PrintSnapshot {
  return {
    versions: versions.map((v) => ({
      label: v.label,
      items: v.items.map((it) => {
        const isMc = it.question.type === "multipla_escolha";
        const correct = isMc ? it.alternatives.findIndex((a) => a.isCorrect) : -1;
        return {
          number: it.number,
          questionId: it.question.id,
          alternatives: isMc ? it.alternatives.length : null,
          correct: correct >= 0 ? correct : null,
        };
      }),
    })),
  };
}

/** Impressões com o mesmo gabarito e o mesmo layout têm o mesmo hash (e reaproveitam o código). */
export function snapshotHash(snapshot: PrintSnapshot, layoutVersion: number): string {
  return createHash("sha256").update(JSON.stringify({ layoutVersion, snapshot })).digest("hex");
}
