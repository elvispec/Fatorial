import { MAX_EXAM_QUESTIONS } from "./constants";

export type AnswerSheetPlacement =
  | { at: "inicio" | "fim" }
  | { at: null; reason: "opcao" | "limite" | "sem-multipla-escolha" };

/**
 * Onde sai a folha de respostas desta prova, ou por que não sai: o professor escolheu "Sem folha",
 * a prova passou do limite de questões ou não tem nenhuma de múltipla escolha.
 */
export function answerSheetPlacement(e: { answerSheet: string; questions: { type: string }[] }): AnswerSheetPlacement {
  if (e.answerSheet === "nenhuma") return { at: null, reason: "opcao" };
  if (e.questions.length > MAX_EXAM_QUESTIONS) return { at: null, reason: "limite" };
  if (!e.questions.some((q) => q.type === "multipla_escolha")) return { at: null, reason: "sem-multipla-escolha" };
  return { at: e.answerSheet === "fim" ? "fim" : "inicio" };
}
