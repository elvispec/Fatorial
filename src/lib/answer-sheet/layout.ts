/**
 * Geometria da folha de respostas, em milímetros, a partir do canto superior esquerdo da área útil
 * da página (A4 menos as margens de impressão). A mesma função desenha a folha e, na correção,
 * vai dizer onde procurar cada bolinha na foto. Mudar estes números muda a leitura das folhas já
 * impressas: nesse caso, crie uma nova versão do layout (SHEET_LAYOUT_VERSION) em vez de editar esta.
 */
export const SHEET_LAYOUT_VERSION = 1;

/** Área útil: 210 × 297 mm menos as margens de 13 mm nas laterais, 14 mm em cima e 16 mm embaixo (1 mm de folga). */
export const SHEET_W = 184;
export const SHEET_H = 266;

/** Quadrados pretos nos quatro cantos, usados para endireitar a foto. */
export const MARKER = 6;

export const BUBBLE_D = 4.2;
/** Distância entre os centros de duas bolinhas vizinhas. */
export const PITCH = 5.2;
export const ROW_H = 6;
/** Largura reservada para o número da questão, antes das bolinhas. */
export const NUM_W = 7.5;
export const COL_GAP = 5;
export const GRID_TOP = 84;
export const MAX_COLUMNS = 4;
export const MAX_ROWS = 23;
/** Questões por coluna em provas de até 40 questões. */
export const BLOCK_ROWS = 10;
/** Questões que cabem numa folha (4 colunas × 23 linhas). */
export const MAX_SHEET_QUESTIONS = MAX_COLUMNS * MAX_ROWS;

/** Espaço do QR Code (já com a margem branca de 4 módulos). */
export const QR = { x: 135, y: 0, size: 35 };

/**
 * Número da chamada: quadro com duas linhas (dezena e unidade). Em cada linha, um quadrinho para
 * o aluno escrever o algarismo e as bolinhas de 0 a 9.
 */
export const CALL_NUMBER = { x: 8, y: 50, width: 76, height: 24, rowsTop: 56, labelX: 10, boxX: 24, firstCenterX: 33 };

export type SheetQuestion = {
  number: number;
  /** Número de alternativas; null para discursiva (sem bolinhas). */
  alternatives: number | null;
};

export type Bubble = { cx: number; cy: number };

export type GridItem = SheetQuestion & { x: number; y: number; bubbles: Bubble[] };

export type GridLayout = {
  columns: number;
  rows: number;
  columnWidth: number;
  left: number;
  /** Largura total das colunas, do início da primeira ao fim da última. */
  width: number;
  items: GridItem[];
  /** Linhas tracejadas a cada 5 questões, para ajudar o aluno a não pular de linha. */
  separators: { x: number; y: number; width: number }[];
};

export function gridLayout(questions: SheetQuestion[]): GridLayout {
  const n = questions.length;
  if (n === 0) throw new Error("A folha de respostas precisa de pelo menos uma questão.");
  if (n > MAX_SHEET_QUESTIONS) throw new Error(`A folha de respostas comporta até ${MAX_SHEET_QUESTIONS} questões.`);
  // Até 40 questões, colunas de 10 (1–10, 11–20…); acima disso, 4 colunas iguais (até 23 linhas).
  const rows = n <= MAX_COLUMNS * BLOCK_ROWS ? Math.min(n, BLOCK_ROWS) : Math.ceil(n / MAX_COLUMNS);
  const columns = Math.ceil(n / rows);
  const maxAlternatives = Math.max(2, ...questions.map((q) => q.alternatives ?? 0));
  const columnWidth = NUM_W + maxAlternatives * PITCH;
  const totalWidth = columns * columnWidth + (columns - 1) * COL_GAP;
  const left = (SHEET_W - totalWidth) / 2;

  const items = questions.map((q, i) => {
    const column = Math.floor(i / rows);
    const row = i % rows;
    const x = left + column * (columnWidth + COL_GAP);
    const y = GRID_TOP + row * ROW_H;
    const bubbles = Array.from({ length: q.alternatives ?? 0 }, (_, k) => ({
      cx: x + NUM_W + PITCH / 2 + k * PITCH,
      cy: y + ROW_H / 2,
    }));
    return { ...q, x, y, bubbles };
  });

  const separators: GridLayout["separators"] = [];
  for (let c = 0; c < columns; c++) {
    const inColumn = Math.min(rows, n - c * rows);
    for (let r = 5; r < inColumn; r += 5) {
      separators.push({ x: left + c * (columnWidth + COL_GAP), y: GRID_TOP + r * ROW_H, width: columnWidth });
    }
  }
  return { columns, rows, columnWidth, left, width: totalWidth, items, separators };
}

/** Centros das bolinhas do número da chamada: [linha 0 = dezena, linha 1 = unidade][dígito 0–9]. */
export function callNumberBubbles(): Bubble[][] {
  return [0, 1].map((row) =>
    Array.from({ length: 10 }, (_, d) => ({
      cx: CALL_NUMBER.firstCenterX + d * PITCH,
      cy: CALL_NUMBER.rowsTop + row * ROW_H + ROW_H / 2,
    })),
  );
}

/** Cantos dos quatro quadrados (canto superior esquerdo de cada um). */
export function markers() {
  return [
    { x: 0, y: 0 },
    { x: SHEET_W - MARKER, y: 0 },
    { x: 0, y: SHEET_H - MARKER },
    { x: SHEET_W - MARKER, y: SHEET_H - MARKER },
  ];
}

/** Texto do QR Code: versão do layout, código da impressão e versão da prova (ex.: F1-K7Q2M9TB-B). */
export const qrPayload = (printCode: string, versionLabel: string) => `F${SHEET_LAYOUT_VERSION}-${printCode}-${versionLabel}`;
