/**
 * Sorteio das versões da prova. É determinístico: a mesma semente, as mesmas questões e
 * as mesmas configurações geram sempre as mesmas versões (e, portanto, o mesmo gabarito).
 */
import { altLetter } from "@/lib/questions/constants";
import { versionLabel } from "./constants";

/** Hash de 32 bits (FNV-1a) para transformar texto em semente. */
function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Gerador pseudoaleatório mulberry32. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleInPlace<T>(arr: T[], rand: () => number) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Embaralha só os itens não fixos; os fixos ficam na mesma posição. */
export function shuffleKeepingFixed<T>(items: T[], isFixed: (t: T) => boolean, rand: () => number): T[] {
  const freeSlots: number[] = [];
  const freeItems: T[] = [];
  items.forEach((it, i) => {
    if (!isFixed(it)) {
      freeSlots.push(i);
      freeItems.push(it);
    }
  });
  shuffleInPlace(freeItems, rand);
  const out = [...items];
  freeSlots.forEach((slot, k) => (out[slot] = freeItems[k]));
  return out;
}

/**
 * Embaralha as questões mantendo o "lugar" de cada tipo: as posições que eram de múltipla
 * escolha continuam com múltipla escolha, e o mesmo para as discursivas. Assim, se o professor
 * deixou as discursivas no fim, elas continuam no fim em todas as versões.
 */
export function shuffleByType<T extends { type: string }>(items: T[], rand: () => number): T[] {
  const out = [...items];
  for (const type of new Set(items.map((i) => i.type))) {
    const slots = items.flatMap((it, i) => (it.type === type ? [i] : []));
    const group = shuffleInPlace(slots.map((i) => items[i]), rand);
    slots.forEach((slot, k) => (out[slot] = group[k]));
  }
  return out;
}

export type ShuffleAlternative = { id: string; isCorrect: boolean; fixedPosition: boolean };
export type ShuffleQuestion<A extends ShuffleAlternative> = { id: string; type: string; alternatives: A[] };

export type VersionItem<Q, A> = {
  /** Número da questão nesta versão (1, 2, 3…). */
  number: number;
  /** Número da questão na ordem original da prova. */
  originalNumber: number;
  question: Q;
  alternatives: A[];
  /** Letra correta nesta versão (só múltipla escolha). */
  correctLetter: string | null;
};

export type ExamVersion<Q, A> = { index: number; label: string; items: VersionItem<Q, A>[] };

export function buildVersions<Q extends ShuffleQuestion<ShuffleAlternative>>(
  questions: Q[],
  opts: { seed: number; versionCount: number; shuffleQuestions: boolean; shuffleAlternatives: boolean },
): ExamVersion<Q, Q["alternatives"][number]>[] {
  const originalNumber = new Map(questions.map((q, i) => [q.id, i + 1]));
  return Array.from({ length: opts.versionCount }, (_, v) => {
    const order = opts.shuffleQuestions ? shuffleByType(questions, rng(hash32(`${opts.seed}:${v}:ordem`))) : questions;
    const items = order.map((q, i) => {
      const alternatives: Q["alternatives"][number][] =
        opts.shuffleAlternatives && q.alternatives.length > 1
          ? shuffleKeepingFixed(q.alternatives, (a) => a.fixedPosition, rng(hash32(`${opts.seed}:${v}:${q.id}`)))
          : q.alternatives;
      const correctIdx = alternatives.findIndex((a) => a.isCorrect);
      return {
        number: i + 1,
        originalNumber: originalNumber.get(q.id)!,
        question: q,
        alternatives,
        correctLetter: q.type === "multipla_escolha" && correctIdx >= 0 ? altLetter(correctIdx) : null,
      };
    });
    return { index: v, label: versionLabel(v), items };
  });
}
