import { Fragment } from "react";
import {
  BUBBLE_D,
  CALL_NUMBER,
  GRID_TOP,
  MARKER,
  NUM_W,
  QR,
  ROW_H,
  SHEET_H,
  SHEET_W,
  callNumberBubbles,
  gridLayout,
  markers,
  qrPayload,
  type SheetQuestion,
} from "@/lib/answer-sheet/layout";
import { qrPath } from "@/lib/answer-sheet/qr";
import { altLetter } from "@/lib/questions/constants";

/*
 * Folha de respostas: uma página A4 com posições fixas (em milímetros, ver lib/answer-sheet/layout).
 * Bolinhas, quadrados dos cantos e QR Code ficam num SVG com 1 unidade = 1 mm, para sair no PDF
 * exatamente onde a correção vai procurar. A fonte e os tamanhos são fixos, independentes da prova.
 */

/** Pontos tipográficos em milímetros (a unidade do SVG). */
const pt = (n: number) => n * 0.3528;
const mm = (n: number) => `${n}mm`;

/** Áreas de texto (não interessam à leitura automática, só ao aluno). */
const HEAD = { x: 10, y: 0, width: QR.x - 15, height: 38 };
const FIELDS = { x: CALL_NUMBER.x, y: 40, width: 168 };
const HOW = { x: 88, y: CALL_NUMBER.y, width: 88, height: CALL_NUMBER.height };
const FOOTER_Y = 252;

function Bubble({ cx, cy, label }: { cx: number; cy: number; label: string }) {
  return (
    <>
      <circle cx={cx} cy={cy} r={BUBBLE_D / 2} fill="none" stroke="#000" strokeWidth={0.3} />
      <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central" fontSize={pt(6)} fill="#777">
        {label}
      </text>
    </>
  );
}

/** Exemplos de marcação para o quadro "Como marcar". */
function Example({ kind }: { kind: "certo" | "x" | "check" | "meia" }) {
  const r = BUBBLE_D / 2;
  return (
    <svg viewBox={`0 0 ${BUBBLE_D} ${BUBBLE_D}`} width={mm(BUBBLE_D)} height={mm(BUBBLE_D)} aria-hidden>
      <circle cx={r} cy={r} r={r - 0.15} fill={kind === "certo" ? "#000" : "none"} stroke="#000" strokeWidth={0.3} />
      {kind === "x" && <path d="M1.3 1.3L2.9 2.9M2.9 1.3L1.3 2.9" stroke="#000" strokeWidth={0.35} />}
      {kind === "check" && <path d="M1.2 2.2L1.9 2.9L3.1 1.4" fill="none" stroke="#000" strokeWidth={0.35} />}
      {kind === "meia" && <path d={`M${r} 0.15A${r - 0.15} ${r - 0.15} 0 0 0 ${r} ${BUBBLE_D - 0.15}Z`} fill="#000" />}
    </svg>
  );
}

export function AnswerSheet({
  title,
  details,
  versionLabel,
  showVersion,
  printCode,
  questions,
}: {
  title: string;
  details: string[];
  versionLabel: string;
  /** Mostra "Versão X" (só quando a prova tem mais de uma versão). */
  showVersion: boolean;
  printCode: string;
  questions: SheetQuestion[];
}) {
  const grid = gridLayout(questions);
  const qr = qrPath(qrPayload(printCode, versionLabel));
  const gridBottom = GRID_TOP + grid.rows * ROW_H;
  const hasDiscursive = questions.some((q) => q.alternatives === null);

  return (
    <div className="pe-as" style={{ width: mm(SHEET_W), height: mm(SHEET_H) }}>
      <svg
        className="pe-as-svg"
        viewBox={`0 0 ${SHEET_W} ${SHEET_H}`}
        width={mm(SHEET_W)}
        height={mm(SHEET_H)}
        aria-hidden
      >
        {markers().map((m, i) => (
          <rect key={i} x={m.x} y={m.y} width={MARKER} height={MARKER} fill="#000" />
        ))}

        <g transform={`translate(${QR.x} ${QR.y}) scale(${QR.size / qr.size})`}>
          <path d={qr.path} fill="#000" shapeRendering="crispEdges" />
        </g>
        <text x={QR.x + QR.size / 2} y={QR.y + QR.size + 2} textAnchor="middle" fontSize={pt(7)} fill="#333">
          Código {printCode}
          {showVersion ? ` · Versão ${versionLabel}` : ""}
        </text>

        <rect
          x={CALL_NUMBER.x}
          y={CALL_NUMBER.y}
          width={CALL_NUMBER.width}
          height={CALL_NUMBER.height}
          rx={1.5}
          fill="none"
          stroke="#000"
          strokeWidth={0.3}
        />
        <text x={CALL_NUMBER.labelX} y={CALL_NUMBER.y + 4} fontSize={pt(8.5)} fontWeight={700}>
          Nº da chamada
        </text>
        {callNumberBubbles().map((row, r) => (
          <Fragment key={r}>
            <text x={CALL_NUMBER.labelX} y={row[0].cy} dominantBaseline="central" fontSize={pt(7.5)}>
              {r === 0 ? "Dezena" : "Unidade"}
            </text>
            <rect x={CALL_NUMBER.boxX} y={row[0].cy - 2.5} width={5.5} height={5} fill="none" stroke="#000" strokeWidth={0.3} />
            {row.map((b, d) => (
              <Bubble key={d} cx={b.cx} cy={b.cy} label={String(d)} />
            ))}
          </Fragment>
        ))}
        <text x={CALL_NUMBER.labelX} y={CALL_NUMBER.y + CALL_NUMBER.height - 2} fontSize={pt(7)} fill="#333">
          Ex.: nº 7 = dezena 0 e unidade 7.
        </text>

        <text x={grid.left - 3} y={GRID_TOP - 3} fontSize={pt(9.5)} fontWeight={700}>
          Respostas
        </text>
        <rect
          x={grid.left - 3}
          y={GRID_TOP - 1.5}
          width={grid.width + 6}
          height={gridBottom - GRID_TOP + 3}
          rx={1.5}
          fill="none"
          stroke="#000"
          strokeWidth={0.3}
        />
        {grid.separators.map((s, i) => (
          <line key={i} x1={s.x} x2={s.x + s.width} y1={s.y} y2={s.y} stroke="#999" strokeWidth={0.2} strokeDasharray="0.8 0.8" />
        ))}
        {grid.items.map((it) => (
          <g key={it.number}>
            <text
              x={it.x + NUM_W - 1.3}
              y={it.y + ROW_H / 2}
              textAnchor="end"
              dominantBaseline="central"
              fontSize={pt(8.5)}
              fontWeight={700}
            >
              {it.number}
            </text>
            {it.bubbles.length > 0 ? (
              it.bubbles.map((b, k) => <Bubble key={k} cx={b.cx} cy={b.cy} label={altLetter(k)} />)
            ) : (
              <text x={it.x + NUM_W + 0.5} y={it.y + ROW_H / 2} dominantBaseline="central" fontSize={pt(7)} fontStyle="italic" fill="#555">
                discursiva
              </text>
            )}
          </g>
        ))}
        {hasDiscursive && (
          <text x={grid.left - 3} y={gridBottom + 6} fontSize={pt(8)} fill="#333">
            Questões discursivas: responda no caderno de prova.
          </text>
        )}

        <text x={CALL_NUMBER.labelX} y={FOOTER_Y} fontSize={pt(8)} fill="#333">
          Não dobre, não amasse e não escreva fora dos campos desta folha.
        </text>
        <text x={SHEET_W - 10} y={FOOTER_Y} textAnchor="end" fontSize={pt(8)} fill="#333">
          Fatorial
        </text>
      </svg>

      <div className="pe-as-head" style={{ left: mm(HEAD.x), top: mm(HEAD.y), width: mm(HEAD.width), height: mm(HEAD.height) }}>
        <div className="pe-as-kicker">FOLHA DE RESPOSTAS</div>
        <div className="pe-as-title">{title}</div>
        {details.length > 0 && <div className="pe-as-details">{details.join(" · ")}</div>}
        {showVersion && <div className="pe-as-version">Versão {versionLabel}</div>}
      </div>

      <div className="pe-as-fields" style={{ left: mm(FIELDS.x), top: mm(FIELDS.y), width: mm(FIELDS.width) }}>
        <span className="pe-as-field" style={{ flex: 5 }}>Nome:</span>
        <span className="pe-as-field" style={{ flex: 1.4 }}>Turma:</span>
      </div>

      <div className="pe-as-how" style={{ left: mm(HOW.x), top: mm(HOW.y), width: mm(HOW.width), height: mm(HOW.height) }}>
        <div className="pe-as-how-title">
          <span>Como marcar</span>
          <span className="pe-as-example">
            Certo: <Example kind="certo" />
          </span>
          <span className="pe-as-example">
            Errado: <Example kind="x" />
            <Example kind="check" />
            <Example kind="meia" />
          </span>
        </div>
        <p>Use caneta azul ou preta. Preencha toda a bolinha e marque só uma alternativa por questão.</p>
        <p>Questão com duas marcas ou em branco conta como errada.</p>
      </div>
    </div>
  );
}
