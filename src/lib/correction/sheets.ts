/**
 * Estado de cada folha na aba "Corrigir provas" (no navegador): o que foi lido, o que o professor
 * conferiu e em que pé está o salvamento. Funções puras, testadas sem navegador.
 */
import type { MarksRead } from "@/lib/omr/marks";
import { BLANK, DOUBLE, letterOf, scoreAnswers, type AnswerValue, type EffectiveItem } from "@/lib/results/key";
import type { CorrectionPrint } from "@/lib/results/data";
import type { SheetResultInput } from "@/lib/results/validation";

/** Abaixo disto (pixels por mm na folha) a foto está no limite do que o leitor foi testado. */
export const LOW_RESOLUTION_PX_PER_MM = 3.2;

export type SaveState =
  | { state: "nao" }
  | { state: "salvando" }
  | { state: "salva" | "substituida" | "mantida"; examId: string }
  | { state: "conflito"; versionLabel: string; updatedAt: string }
  | { state: "erro"; message: string };

export type SheetEntry = {
  id: string;
  fileName: string;
  /** Página do PDF (null para foto). */
  page: number | null;
  phase: "lendo" | "ignorada" | "erro" | "codigo" | "lida";
  error: string | null;
  previewUrl: string | null;
  pxPerMm: number | null;
  code: string | null;
  version: string | null;
  /** O código veio do QR Code (false: digitado pelo professor). */
  qrRead: boolean;
  marks: MarksRead | null;
  answers: AnswerValue[];
  /** Índices (na ordem da versão) das questões que o professor ainda precisa conferir. */
  doubts: number[];
  /** Números das questões que o professor alterou. */
  adjusted: number[];
  callNumber: number | null;
  /** Nº da chamada lido com dúvida, esperando confirmação. */
  callNumberDoubt: boolean;
  callNumberAdjusted: boolean;
  className: string;
  save: SaveState;
};

export function newEntry(id: string, fileName: string, page: number | null, className: string): SheetEntry {
  return {
    id,
    fileName,
    page,
    phase: "lendo",
    error: null,
    previewUrl: null,
    pxPerMm: null,
    code: null,
    version: null,
    qrRead: false,
    marks: null,
    answers: [],
    doubts: [],
    adjusted: [],
    callNumber: null,
    callNumberDoubt: false,
    callNumberAdjusted: false,
    className,
    save: { state: "nao" },
  };
}

/** Respostas lidas (na ordem da versão) e as questões com dúvida. */
export function answersFromMarks(items: EffectiveItem[], marks: MarksRead): { answers: AnswerValue[]; doubts: number[] } {
  const answers: AnswerValue[] = [];
  const doubts: number[] = [];
  items.forEach((it, i) => {
    const read = marks.answers[i]?.read ?? null;
    if (it.alternatives === null || !read) {
      answers.push(null);
      return;
    }
    answers.push(read.state === "dupla" ? DOUBLE : read.marked === null ? BLANK : letterOf(read.marked));
    if (read.doubt) doubts.push(i);
  });
  return { answers, doubts };
}

export const versionItems = (print: CorrectionPrint | undefined, version: string | null) =>
  print?.versions.find((v) => v.label === version)?.items ?? null;

export function sheetScore(entry: SheetEntry, print: CorrectionPrint | undefined) {
  const items = versionItems(print, entry.version);
  if (entry.phase !== "lida" || !items) return null;
  return scoreAnswers(items, entry.answers);
}

/** Mesmo aluno (prova, turma e nº) em mais de uma folha não salva deste envio. */
export function duplicateIds(entries: SheetEntry[], prints: Map<string, CorrectionPrint>): Set<string> {
  const groups = new Map<string, string[]>();
  for (const e of entries) {
    if (e.phase !== "lida" || e.callNumber === null || !e.code) continue;
    if (e.save.state === "salva" || e.save.state === "substituida" || e.save.state === "mantida") continue;
    const examId = prints.get(e.code)?.examId;
    if (!examId) continue;
    const key = `${examId}|${e.className.trim()}|${e.callNumber}`;
    groups.set(key, [...(groups.get(key) ?? []), e.id]);
  }
  return new Set([...groups.values()].filter((g) => g.length > 1).flat());
}

export type Tone = "neutro" | "aviso" | "erro" | "ok";
export type SheetStatus = { kind: string; label: string; tone: Tone; ready: boolean };

const describeNumber = (n: number) => `${n} ${n === 1 ? "dúvida" : "dúvidas"}`;

export function sheetStatus(entry: SheetEntry, duplicates: Set<string>): SheetStatus {
  const s = entry.save;
  if (s.state === "salva") return { kind: "salva", label: "Salva", tone: "ok", ready: false };
  if (s.state === "substituida") return { kind: "salva", label: "Salva (substituiu a anterior)", tone: "ok", ready: false };
  if (s.state === "mantida") return { kind: "salva", label: "Não salva: ficou a correção anterior", tone: "neutro", ready: false };
  if (s.state === "salvando") return { kind: "salvando", label: "Salvando…", tone: "neutro", ready: false };
  if (s.state === "conflito") return { kind: "conflito", label: "Este nº já foi corrigido nesta prova: escolha", tone: "aviso", ready: false };

  if (entry.phase === "lendo") return { kind: "lendo", label: "Lendo…", tone: "neutro", ready: false };
  if (entry.phase === "ignorada") return { kind: "ignorada", label: "Sem folha de respostas", tone: "neutro", ready: false };
  if (entry.phase === "erro") return { kind: "erro", label: entry.error ?? "Não foi possível ler", tone: "erro", ready: false };
  if (entry.phase === "codigo") return { kind: "codigo", label: entry.error ?? "QR Code ilegível: digite o código", tone: "aviso", ready: false };

  const pending: string[] = [];
  if (entry.doubts.length) pending.push(describeNumber(entry.doubts.length));
  if (entry.callNumber === null) pending.push("sem nº da chamada");
  else if (entry.callNumberDoubt) pending.push("confirme o nº da chamada");
  if (pending.length) return { kind: "conferir", label: `Confira: ${pending.join(", ")}`, tone: "aviso", ready: false };
  if (duplicates.has(entry.id)) return { kind: "repetida", label: "Nº repetido neste envio", tone: "aviso", ready: false };
  if (s.state === "erro") return { kind: "erro-salvar", label: s.message, tone: "erro", ready: true };
  return { kind: "pronta", label: "Pronta para salvar", tone: "ok", ready: true };
}

export function toSaveInput(entry: SheetEntry, onConflict: SheetResultInput["onConflict"]): SheetResultInput | null {
  if (entry.phase !== "lida" || !entry.code || !entry.version || entry.callNumber === null) return null;
  return {
    code: entry.code,
    version: entry.version,
    className: entry.className.trim(),
    callNumber: entry.callNumber,
    answers: entry.answers,
    adjusted: [...entry.adjusted].sort((a, b) => a - b),
    callNumberAdjusted: entry.callNumberAdjusted,
    source: "arquivo",
    onConflict,
  };
}

/** Texto curto da resposta para listas: letra, "em branco" ou "duas marcas". */
export const answerLabel = (a: AnswerValue) => (a === null ? "–" : a === BLANK ? "em branco" : a === DOUBLE ? "duas marcas" : a);
