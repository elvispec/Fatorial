/**
 * Esquemas simples (vetores) da página "Como utilizar". São desenhos genéricos, não prints das
 * telas, para não ficarem desatualizados quando o site mudar.
 */

const INK = "#312e81"; // indigo-900
const LINE = "#94a3b8"; // slate-400
const SOFT = "#e0e7ff"; // indigo-100
const PAPER = "#ffffff";
const OK = "#059669"; // emerald-600

type ArtProps = { className?: string };

function Bubble({ x, y, r = 5, filled = false, label }: { x: number; y: number; r?: number; filled?: boolean; label?: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={filled ? INK : PAPER} stroke={INK} strokeWidth={1.2} />
      {label && !filled && (
        <text x={x} y={y + 2.3} textAnchor="middle" fontSize={6.5} fill={LINE} fontFamily="sans-serif">
          {label}
        </text>
      )}
    </g>
  );
}

/** Folha com os quadrados dos cantos, o QR Code e linhas de bolinhas. */
function Sheet({ x, y, w, h, rows = 4, qr = true }: { x: number; y: number; w: number; h: number; rows?: number; qr?: boolean }) {
  const m = 5;
  const corner = 6;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={3} fill={PAPER} stroke={LINE} strokeWidth={1.2} />
      {[
        [x + m, y + m],
        [x + w - m - corner, y + m],
        [x + m, y + h - m - corner],
        [x + w - m - corner, y + h - m - corner],
      ].map(([cx, cy], i) => (
        <rect key={i} x={cx} y={cy} width={corner} height={corner} fill="#0f172a" />
      ))}
      {qr && (
        <g>
          <rect x={x + w - m - 22} y={y + m + 9} width={14} height={14} fill={PAPER} stroke="#0f172a" strokeWidth={1.2} />
          <rect x={x + w - m - 19} y={y + m + 12} width={4} height={4} fill="#0f172a" />
          <rect x={x + w - m - 14} y={y + m + 17} width={3} height={3} fill="#0f172a" />
          <rect x={x + w - m - 19} y={y + m + 18} width={3} height={2} fill="#0f172a" />
        </g>
      )}
      <rect x={x + m + 9} y={y + m + 11} width={w * 0.35} height={3} rx={1.5} fill={LINE} />
      {Array.from({ length: rows }, (_, r) => {
        const ry = y + h * 0.45 + r * 11;
        return (
          <g key={r}>
            {Array.from({ length: 4 }, (_, k) => (
              <Bubble key={k} x={x + w * 0.3 + k * 11} y={ry} r={3.6} filled={k === (r * 3 + 1) % 4} />
            ))}
          </g>
        );
      })}
    </g>
  );
}

/** Etapa 1: uma questão com fórmula e alternativas, com etiquetas de classificação. */
export function QuestionArt({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 220 140" className={className} role="img" aria-label="Esquema de uma questão de múltipla escolha com fórmula e alternativas">
      <rect x={10} y={8} width={200} height={124} rx={8} fill={PAPER} stroke={LINE} strokeWidth={1.2} />
      <rect x={22} y={20} width={120} height={4} rx={2} fill={LINE} />
      <rect x={22} y={30} width={150} height={4} rx={2} fill={LINE} />
      <text x={22} y={52} fontSize={13} fill={INK} fontFamily="serif" fontStyle="italic">
        f(x) = x² − 5x + 6
      </text>
      {["A", "B", "C", "D", "E"].map((l, i) => (
        <g key={l}>
          <Bubble x={28} y={66 + i * 11.5} r={4.2} filled={i === 2} label={l} />
          <rect x={38} y={64 + i * 11.5} width={50 + ((i * 17) % 40)} height={3.5} rx={1.7} fill={i === 2 ? INK : LINE} opacity={i === 2 ? 0.7 : 1} />
        </g>
      ))}
      <g fontSize={7.5} fontFamily="sans-serif">
        <rect x={138} y={70} width={58} height={14} rx={7} fill={SOFT} />
        <text x={167} y={79.5} textAnchor="middle" fill={INK}>
          9º ano
        </text>
        <rect x={138} y={88} width={58} height={14} rx={7} fill={SOFT} />
        <text x={167} y={97.5} textAnchor="middle" fill={INK}>
          BNCC
        </text>
        <rect x={138} y={106} width={58} height={14} rx={7} fill={SOFT} />
        <text x={167} y={115.5} textAnchor="middle" fill={INK}>
          Álgebra
        </text>
      </g>
    </svg>
  );
}

/** Etapa 2: versões A, B e C da mesma prova, com a ordem embaralhada. */
export function VersionsArt({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 220 140" className={className} role="img" aria-label="Esquema de três versões da mesma prova com a ordem embaralhada">
      {["C", "B", "A"].map((v, i) => {
        const x = 18 + i * 22;
        const y = 10 + i * 12;
        return (
          <g key={v}>
            <rect x={x} y={y} width={92} height={104} rx={4} fill={PAPER} stroke={LINE} strokeWidth={1.2} />
            <rect x={x + 8} y={y + 9} width={34} height={14} rx={3} fill={SOFT} />
            <text x={x + 25} y={y + 19.5} textAnchor="middle" fontSize={9} fontWeight={700} fill={INK} fontFamily="sans-serif">
              {v}
            </text>
            {[0, 1, 2, 3].map((r) => (
              <rect key={r} x={x + 8} y={y + 32 + r * 15} width={60 - ((r + i) % 3) * 12} height={4} rx={2} fill={LINE} />
            ))}
          </g>
        );
      })}
      <g stroke={INK} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M168 52 h22 l-6 -6 M190 52 l-6 6" />
        <path d="M168 52 c10 0 12 28 22 28" opacity={0.5} />
        <path d="M168 80 c10 0 12 -28 22 -28" opacity={0.5} />
        <path d="M168 80 h22 l-6 -6 M190 80 l-6 6" />
      </g>
      <text x={179} y={104} textAnchor="middle" fontSize={8} fill={INK} fontFamily="sans-serif">
        embaralha
      </text>
    </svg>
  );
}

/** Etapa 3: PDF impresso com a folha de respostas e uma caneta. */
export function PrintArt({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 220 140" className={className} role="img" aria-label="Esquema da folha de respostas impressa com QR Code e bolinhas">
      <Sheet x={50} y={6} w={96} h={128} rows={5} />
      <g transform="rotate(35 172 70)">
        <rect x={166} y={28} width={11} height={72} rx={3} fill={INK} />
        <polygon points="166,100 177,100 171.5,114" fill="#cbd5e1" />
        <polygon points="169.5,108 173.5,108 171.5,114" fill={INK} />
        <rect x={166} y={36} width={11} height={4} fill="#a5b4fc" />
      </g>
      <g fontSize={8} fill={INK} fontFamily="sans-serif">
        <text x={8} y={40}>QR:</text>
        <text x={8} y={50}>prova e</text>
        <text x={8} y={60}>versão</text>
      </g>
      <path d="M38 47 h20" stroke={INK} strokeWidth={1.2} markerEnd="url(#seta-print)" />
      <defs>
        <marker id="seta-print" viewBox="0 0 10 10" refX={9} refY={5} markerWidth={6} markerHeight={6} orient="auto">
          <path d="M0 0 L10 5 L0 10 z" fill={INK} />
        </marker>
      </defs>
    </svg>
  );
}

/** Etapa 4: celular fotografando a folha; as marcas lidas aparecem conferidas. */
export function CorrectArt({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 220 140" className={className} role="img" aria-label="Esquema de um celular lendo a folha de respostas">
      <Sheet x={10} y={20} w={76} h={100} rows={4} />
      <g stroke={INK} strokeWidth={1.5} fill="none" strokeDasharray="3 3">
        <path d="M92 70 h30" />
      </g>
      <rect x={128} y={8} width={74} height={126} rx={10} fill="#0f172a" />
      <rect x={133} y={18} width={64} height={104} rx={4} fill={PAPER} />
      <circle cx={165} cy={13} r={2} fill="#475569" />
      <g fontFamily="sans-serif" fontSize={7}>
        {[0, 1, 2, 3].map((r) => (
          <g key={r}>
            <text x={138} y={38 + r * 16} fill={INK}>{r + 1}</text>
            {Array.from({ length: 4 }, (_, k) => (
              <circle key={k} cx={150 + k * 9} cy={35.5 + r * 16} r={3} fill={k === (r * 3 + 1) % 4 ? INK : PAPER} stroke={INK} strokeWidth={0.9} />
            ))}
            <path d={`M187 ${34 + r * 16} l2.5 3 l5 -6`} stroke={OK} strokeWidth={1.8} fill="none" strokeLinecap="round" />
          </g>
        ))}
        <rect x={138} y={104} width={54} height={12} rx={3} fill={OK} />
        <text x={165} y={112.5} textAnchor="middle" fill={PAPER} fontWeight={700}>
          Salvar
        </text>
      </g>
    </svg>
  );
}

/** Etapa 5: tabela de notas, gráfico e a planilha CSV. */
export function ResultsArt({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 220 140" className={className} role="img" aria-label="Esquema de uma tabela de notas com gráfico, planilha e relatório para baixar">
      <rect x={10} y={10} width={120} height={120} rx={6} fill={PAPER} stroke={LINE} strokeWidth={1.2} />
      <g fontFamily="sans-serif" fontSize={7.5}>
        <text x={18} y={26} fill={INK} fontWeight={700}>Nº</text>
        <text x={44} y={26} fill={INK} fontWeight={700}>Acertos</text>
        <text x={92} y={26} fill={INK} fontWeight={700}>%</text>
        {[
          ["03", "8 de 10", "80"],
          ["07", "10 de 10", "100"],
          ["12", "6 de 10", "60"],
          ["18", "9 de 10", "90"],
          ["21", "7 de 10", "70"],
        ].map(([n, a, p], i) => (
          <g key={n}>
            <line x1={16} x2={124} y1={31 + i * 18} y2={31 + i * 18} stroke="#e2e8f0" />
            <text x={18} y={43 + i * 18} fill="#334155">{n}</text>
            <text x={44} y={43 + i * 18} fill="#334155">{a}</text>
            <text x={92} y={43 + i * 18} fill="#334155">{p}</text>
          </g>
        ))}
      </g>
      <g>
        {[80, 100, 60, 90, 70].map((v, i) => (
          <rect key={i} x={146 + i * 12} y={78 - v * 0.55} width={8} height={v * 0.55} rx={1.5} fill={i === 1 ? INK : "#a5b4fc"} />
        ))}
        <line x1={142} x2={206} y1={78} y2={78} stroke={LINE} />
      </g>
      <g fontSize={9} fontWeight={700} fontFamily="sans-serif" textAnchor="middle">
        <rect x={144} y={92} width={30} height={30} rx={5} fill={OK} />
        <text x={159} y={110} fill={PAPER}>
          CSV
        </text>
        <rect x={178} y={92} width={30} height={30} rx={5} fill={INK} />
        <text x={193} y={110} fill={PAPER}>
          PDF
        </text>
      </g>
    </svg>
  );
}

/** Ícones pequenos do fluxograma (um por etapa). */
export function StepIcon({ step, className }: { step: 1 | 2 | 3 | 4 | 5; className?: string }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      {step === 1 && (
        <g {...common}>
          <rect x={4} y={3} width={16} height={18} rx={2} />
          <path d="M8 8h8M8 12h5" />
          <circle cx={9} cy={16.5} r={1.4} />
          <circle cx={14} cy={16.5} r={1.4} fill="currentColor" />
        </g>
      )}
      {step === 2 && (
        <g {...common}>
          <rect x={7} y={6} width={13} height={15} rx={1.5} />
          <path d="M4 17V4.5A1.5 1.5 0 0 1 5.5 3H15" />
          <path d="M10 11h7M10 15h5" />
        </g>
      )}
      {step === 3 && (
        <g {...common}>
          <path d="M7 9V3h10v6" />
          <rect x={3} y={9} width={18} height={8} rx={2} />
          <path d="M7 14h10v7H7z" />
        </g>
      )}
      {step === 4 && (
        <g {...common}>
          <rect x={6} y={2} width={12} height={20} rx={2.5} />
          <path d="M9.5 12.5l2 2 3.5-4" />
          <path d="M11 5h2" />
        </g>
      )}
      {step === 5 && (
        <g {...common}>
          <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
        </g>
      )}
    </svg>
  );
}

/** Como marcar: certo (cheia) e errado (X, ✓, meia), como no quadro impresso na folha. */
export function MarkingArt({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 170 56" className={className} role="img" aria-label="Como marcar: bolinha toda preenchida é o certo; X, tique ou meia bolinha estão errados">
      <g fontFamily="sans-serif" fontSize={9}>
        <text x={6} y={14} fill={OK} fontWeight={700}>Certo</text>
        <circle cx={22} cy={34} r={10} fill={INK} />
        <text x={74} y={14} fill="#b91c1c" fontWeight={700}>Errado</text>
        <circle cx={82} cy={34} r={10} fill={PAPER} stroke={INK} strokeWidth={1.5} />
        <path d="M76 28l12 12M88 28l-12 12" stroke={INK} strokeWidth={2} />
        <circle cx={112} cy={34} r={10} fill={PAPER} stroke={INK} strokeWidth={1.5} />
        <path d="M106 34l4 4 8-8" stroke={INK} strokeWidth={2} fill="none" />
        <circle cx={142} cy={34} r={10} fill={PAPER} stroke={INK} strokeWidth={1.5} />
        <path d="M142 24a10 10 0 0 1 0 20z" fill={INK} />
      </g>
    </svg>
  );
}

/** Nº da chamada: dezena e unidade (exemplo nº 07). */
export function CallNumberArt({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 220 62" className={className} role="img" aria-label="Número da chamada 7: dezena 0 e unidade 7">
      <g fontFamily="sans-serif" fontSize={8}>
        <text x={4} y={22} fill="#334155">Dezena</text>
        <text x={4} y={46} fill="#334155">Unidade</text>
        {Array.from({ length: 10 }, (_, d) => (
          <g key={d}>
            <Bubble x={52 + d * 16} y={19} r={6} filled={d === 0} label={String(d)} />
            <Bubble x={52 + d * 16} y={43} r={6} filled={d === 7} label={String(d)} />
          </g>
        ))}
      </g>
    </svg>
  );
}

/** Foto boa: a folha inteira, com os quatro quadrados dos cantos aparecendo. */
export function PhotoArt({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 120 150" className={className} role="img" aria-label="Foto boa: a folha inteira dentro da tela, com os quatro quadrados dos cantos">
      <rect x={10} y={4} width={100} height={142} rx={12} fill="#0f172a" />
      <rect x={16} y={14} width={88} height={122} rx={5} fill="#f1f5f9" />
      <Sheet x={24} y={20} w={72} h={108} rows={4} />
      {/* Centros dos quadrados desenhados por <Sheet> (margem 5, quadrado 6). */}
      {[
        [32, 28],
        [88, 28],
        [32, 120],
        [88, 120],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={8} fill="none" stroke={OK} strokeWidth={2} />
      ))}
    </svg>
  );
}
