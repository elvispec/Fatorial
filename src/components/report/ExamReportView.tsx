import { formatGrade, formatPoints, roundGrade } from "@/lib/exams/points";
import type { ExamReport, ReportQuestion } from "@/lib/report/data";
import { correctRate, type HistogramBin } from "@/lib/report/stats";
import { letterOf } from "@/lib/results/key";
import { RichContent } from "@/lib/rich-text/render";

/*
 * Relatório da prova (vira PDF no servidor, como a prova). Cores dos gráficos: azul de uma série só
 * (#257de0), rampa sequencial azul para "quantos escolheram" e verde com ✓ para a alternativa certa
 * (a cor nunca é a única pista: há sempre o número e o ✓).
 */

const SERIES = "#257de0";
const GRID = "#e2e8f0";
const TEXT = "#0f172a";
const MUTED = "#64748b";

const two = (n: number) => String(n).padStart(2, "0");
const pct = (x: number) => `${Math.round(x * 100)}%`;
const dec2 = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const edge = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
/**
 * Faixa do histograma pelas notas que cabem nela (as notas têm uma casa decimal): [5, 6) vira
 * "5–5,9"; a última faixa inclui a nota máxima ("9–10").
 */
function binLabel(b: HistogramBin, last: boolean) {
  const lo = Math.max(0, Math.ceil(b.from * 10 - 1e-9) / 10);
  const hi = last ? roundGrade(b.to) : (Math.ceil(b.to * 10 - 1e-9) - 1) / 10;
  return hi <= lo ? edge(lo) : `${edge(lo)}–${edge(hi)}`;
}
const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
const isoDate = (s: string | null) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s.split("-").reverse().join("/") : null);

/** Tom da célula pela fração de alunos (rampa azul, clara → escura); texto escuro nos tons claros. */
function shade(fraction: number): { background: string; color: string } | undefined {
  if (fraction <= 0) return undefined;
  if (fraction <= 0.1) return { background: "#cce3fd", color: TEXT };
  if (fraction <= 0.25) return { background: "#9dc8f7", color: TEXT };
  if (fraction <= 0.45) return { background: "#6aabf1", color: TEXT };
  if (fraction <= 0.7) return { background: "#2370cd", color: "#ffffff" };
  return { background: "#0f4a96", color: "#ffffff" };
}

function GradeHistogram({ bins, mean, maxGrade }: { bins: HistogramBin[]; mean: number; maxGrade: number }) {
  const W = 680;
  const H = 230;
  const left = 34;
  const right = 10;
  const top = 24;
  const bottom = 36;
  const plotW = W - left - right;
  const plotH = H - top - bottom;
  const peak = Math.max(1, ...bins.map((b) => b.count));
  const step = Math.max(1, Math.ceil(peak / 4));
  const yMax = Math.ceil(peak / step) * step;
  const ticks = Array.from({ length: yMax / step + 1 }, (_, i) => i * step);
  const band = plotW / bins.length;
  const barW = Math.min(24, band * 0.7);
  const y = (v: number) => top + plotH - (v / yMax) * plotH;
  const meanX = left + (Math.min(Math.max(mean, 0), maxGrade) / maxGrade) * plotW;
  const meanLabel = `média ${dec2(mean)}`;
  const labelAnchor = meanX > W - 90 ? "end" : meanX < left + 60 ? "start" : "middle";

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="rp-chart" role="img" aria-label="Distribuição das notas">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={left} x2={W - right} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth={1} />
          <text x={left - 6} y={y(t) + 3.5} textAnchor="end" fontSize={10} fill={MUTED}>
            {t}
          </text>
        </g>
      ))}
      {bins.map((b, i) => {
        const cx = left + band * i + band / 2;
        const h = (b.count / yMax) * plotH;
        const r = Math.min(4, h, barW / 2);
        const x0 = cx - barW / 2;
        const base = top + plotH;
        const path =
          h > 0
            ? `M${x0},${base} V${base - h + r} Q${x0},${base - h} ${x0 + r},${base - h} H${x0 + barW - r} Q${x0 + barW},${base - h} ${x0 + barW},${base - h + r} V${base} Z`
            : "";
        return (
          <g key={i}>
            {path && <path d={path} fill={SERIES} />}
            {b.count > 0 && (
              <text x={cx} y={base - h - 4} textAnchor="middle" fontSize={10} fontWeight={700} fill={TEXT}>
                {b.count}
              </text>
            )}
            <text x={cx} y={base + 14} textAnchor="middle" fontSize={9.5} fill={MUTED}>
              {binLabel(b, i === bins.length - 1)}
            </text>
          </g>
        );
      })}
      <line x1={meanX} x2={meanX} y1={top - 6} y2={top + plotH} stroke={MUTED} strokeWidth={1.5} strokeDasharray="6 4" />
      <text x={meanX + (labelAnchor === "start" ? 4 : labelAnchor === "end" ? -4 : 0)} y={top - 10} textAnchor={labelAnchor} fontSize={10} fill={TEXT}>
        {meanLabel}
      </text>
      <text x={left + plotW / 2} y={H - 4} textAnchor="middle" fontSize={10} fill={MUTED}>
        nota (faixas de 0 a {formatGrade(maxGrade)}) · altura = número de alunos
      </text>
    </svg>
  );
}

function RateBar({ rate }: { rate: number }) {
  return (
    <span className="rp-rate">
      <span className="rp-rate-track">
        <span className="rp-rate-fill" style={{ width: `${Math.max(rate * 100, rate > 0 ? 2 : 0)}%`, background: SERIES }} />
      </span>
      <span className="rp-rate-value">{pct(rate)}</span>
    </span>
  );
}

function Skills({ skills, strong }: { skills: string[]; strong?: boolean }) {
  if (!skills.length) return <span className="rp-muted">sem habilidade cadastrada</span>;
  return (
    <span className="rp-skills">
      {skills.map((s) => (
        <span key={s} className={strong ? "rp-skill rp-skill-strong" : "rp-skill"}>
          {s}
        </span>
      ))}
    </span>
  );
}

/** "1", "1 e 2", "1, 2 e 3". */
function listNumbers(items: string[]) {
  return items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} e ${items.at(-1)}`;
}

function questionLabel(q: ReportQuestion) {
  return `${q.number}${q.inExam ? "" : "*"}`;
}

function MissedCard({ q }: { q: ReportQuestion }) {
  const t = q.tally!;
  const rate = correctRate(t) ?? 0;
  const share = (n: number) => (t.answered ? n / t.answered : 0);
  return (
    <article className="rp-card rp-missed">
      <header className="rp-missed-head">
        <span className="rp-missed-number">Questão {questionLabel(q)}</span>
        <span>
          <strong>{pct(rate)}</strong> de acerto ({t.correct} de {t.answered})
        </span>
        {q.value !== null && <span className="rp-muted">vale {formatPoints(q.value)}</span>}
      </header>
      <p className="rp-missed-skills">
        Habilidades da BNCC: <Skills skills={q.bnccSkills} strong />
        {q.topic && <span className="rp-muted"> · {q.topic}</span>}
      </p>
      {q.statement ? <RichContent doc={q.statement} className="rp-rich" /> : <p className="rp-muted">{q.excerpt}</p>}
      <ol className="rp-missed-alts">
        {q.alternatives.map((alt, i) => {
          const n = t.byAlternative[i] ?? 0;
          const right = t.correctAlternative === i;
          return (
            <li key={i} className={right ? "rp-alt-right" : undefined}>
              <span className="rp-alt-letter">{letterOf(i)})</span>
              <RichContent doc={alt} className="rp-rich" />
              <span className="rp-alt-share">
                {pct(share(n))}
                {right && <span className="rp-check"> ✓ certa</span>}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="rp-muted rp-small">
        Em branco: {pct(share(t.blank))} · Duas marcas: {pct(share(t.double))}
        {t.unmapped > 0 && ` · Sem conversão de letra: ${t.unmapped}`}
      </p>
    </article>
  );
}

export function ExamReportView({ report, teacher, generatedAt }: { report: ExamReport; teacher: string; generatedAt: Date }) {
  const r = report;
  const mc = r.questions.filter((q) => q.type === "multipla_escolha" && q.tally);
  const discursive = r.questions.filter((q) => q.type === "discursiva" && q.inExam);
  const maxAlts = Math.max(0, ...mc.map((q) => Math.max(q.alternatives.length, q.tally?.byAlternative.length ?? 0)));
  const scale = `de 0 a ${formatGrade(r.maxObjective)}`;
  const applied = isoDate(r.exam.examDate);
  const meta = [
    r.exam.subject,
    r.filtered ? `Turma: ${r.filterLabel}` : "Todas as turmas",
    applied ? `Aplicada em ${applied}` : null,
    `Professor(a): ${teacher}`,
    `Gerado em ${dateTime.format(generatedAt)}`,
  ].filter(Boolean);
  const anyExtra = r.questions.some((q) => !q.inExam);
  const missedSkills = [...new Set(r.mostMissed.flatMap((q) => q.bnccSkills))];

  return (
    <div className="rp-report">
      <header className="rp-header">
        <p className="rp-kicker">Relatório da prova</p>
        <h1 className="rp-title">{r.exam.title}</h1>
        <p className="rp-meta">{meta.join(" · ")}</p>
      </header>

      <section className="rp-tiles" aria-label="Resumo das notas">
        {[
          ["Nota mínima", formatGrade(r.stats.min)],
          ["Nota máxima", formatGrade(r.stats.max)],
          ["Amplitude", formatGrade(r.stats.range)],
          ["Média", dec2(r.stats.mean)],
          ["Desvio padrão", dec2(r.stats.sd)],
          ["Folhas corrigidas", String(r.stats.n)],
        ].map(([label, value]) => (
          <div key={label} className="rp-tile">
            <span className="rp-tile-label">{label}</span>
            <span className="rp-tile-value">{value}</span>
          </div>
        ))}
      </section>
      <p className="rp-scale">
        Notas das questões de múltipla escolha, {scale}
        {r.discursiveValue > 0.004 && (
          <>
            ; as discursivas valem {formatPoints(r.discursiveValue)} e são corrigidas à mão (fora destas contas)
          </>
        )}
        . Média de acertos: {pct(r.averagePercent)}.
      </p>

      {r.histogram.length > 0 && (
        <section className="rp-section rp-keep">
          <h2 className="rp-h2">Distribuição das notas</h2>
          <GradeHistogram bins={r.histogram} mean={r.stats.mean} maxGrade={r.maxObjective} />
        </section>
      )}

      {r.classes && (
        <section className="rp-section rp-keep">
          <h2 className="rp-h2">Média por turma</h2>
          <table className="rp-table">
            <thead>
              <tr>
                <th>Turma</th>
                <th className="rp-num">Folhas</th>
                <th className="rp-num">Nota média</th>
                <th className="rp-w-rate">Acertos (média)</th>
              </tr>
            </thead>
            <tbody>
              {r.classes.map((c) => (
                <tr key={c.className || "sem-turma"}>
                  <td>{c.className || <span className="rp-muted">sem turma</span>}</td>
                  <td className="rp-num">{c.n}</td>
                  <td className="rp-num">{dec2(c.meanGrade)}</td>
                  <td>
                    <RateBar rate={c.meanPercent} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className="rp-section rp-howto rp-keep">
        <h2 className="rp-h2">Como ler este relatório</h2>
        <ul>
          <li>
            <strong>Numeração:</strong> as questões seguem a ordem da montagem da prova (a lista “Questões da prova” na página da
            prova), não a de cada versão. A tabela “Número das questões em cada versão”, no fim, mostra a correspondência.
          </li>
          <li>
            <strong>Letras:</strong> as alternativas aparecem na ordem em que estão no banco de questões. Como as versões embaralham
            as alternativas, a letra que cada aluno marcou foi convertida para essa ordem.
          </li>
          <li>
            <strong>Nota:</strong> soma dos valores das questões de múltipla escolha que o aluno acertou; questão anulada conta para
            todos. Notas com uma casa decimal; desvio padrão da turma inteira (populacional).
          </li>
          {anyExtra && (
            <li>
              <strong>Questões com *:</strong> estavam na prova impressa, mas saíram da montagem depois.
            </li>
          )}
        </ul>
      </section>

      {r.mostMissed.length > 0 && (
        <section className="rp-section">
          <h2 className="rp-h2">
            {r.mostMissed.length === 1 ? "Questão mais errada" : `As ${r.mostMissed.length} questões mais erradas`}
          </h2>
          <p className="rp-focus" data-testid="habilidades-mais-erradas">
            {missedSkills.length > 0 ? (
              <>
                Habilidades da BNCC para retomar: <Skills skills={missedSkills} strong />
              </>
            ) : (
              "Nenhuma destas questões tem habilidade da BNCC cadastrada."
            )}
            <span className="rp-muted">
              {" "}
              ({r.mostMissed.length === 1 ? "questão" : "questões"} {listNumbers(r.mostMissed.map(questionLabel))})
            </span>
          </p>
          {r.mostMissed.length > 3 && <p className="rp-muted rp-small">Houve empate na 3ª posição: todas as empatadas aparecem.</p>}
          {r.mostMissed.map((q) => (
            <MissedCard key={q.questionId} q={q} />
          ))}
        </section>
      )}

      <section className="rp-section">
        <h2 className="rp-h2">Índice de acerto por questão</h2>
        <table className="rp-table">
          <thead>
            <tr>
              <th className="rp-num">Nº</th>
              <th>Questão</th>
              <th>BNCC</th>
              <th className="rp-num">Valor</th>
              <th className="rp-w-rate">Acerto</th>
            </tr>
          </thead>
          <tbody>
            {mc.map((q) => {
              const t = q.tally!;
              return (
                <tr key={q.questionId}>
                  <td className="rp-num">{questionLabel(q)}</td>
                  <td className="rp-excerpt">
                    {q.topic && <span className="rp-topic">{q.topic}: </span>}
                    {q.excerpt}
                  </td>
                  <td>
                    <Skills skills={q.bnccSkills} />
                  </td>
                  <td className="rp-num">{q.value === null ? "–" : formatPoints(q.value)}</td>
                  <td>{t.annulled ? <span className="rp-muted">anulada (conta para todos)</span> : <RateBar rate={correctRate(t) ?? 0} />}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {discursive.length > 0 && (
          <p className="rp-muted rp-small">
            Discursivas, fora da correção automática: {discursive.length === 1 ? "questão" : "questões"}{" "}
            {discursive.map((q) => q.number).join(", ")}.
          </p>
        )}
      </section>

      <section className="rp-section">
        <h2 className="rp-h2">Alternativa escolhida por questão</h2>
        <p className="rp-muted rp-small">
          Porcentagem dos alunos em cada alternativa (letras do banco). Tom mais escuro = mais alunos; ✓ = alternativa certa; – = a
          questão não tem essa alternativa.
        </p>
        <table className="rp-table rp-choices">
          <thead>
            <tr>
              <th className="rp-num">Nº</th>
              {Array.from({ length: maxAlts }, (_, i) => (
                <th key={i} className="rp-num">
                  {letterOf(i)}
                </th>
              ))}
              <th className="rp-num">Em branco</th>
              <th className="rp-num">Duas marcas</th>
            </tr>
          </thead>
          <tbody>
            {mc.map((q) => {
              const t = q.tally!;
              const share = (n: number) => (t.answered ? n / t.answered : 0);
              return (
                <tr key={q.questionId}>
                  <td className="rp-num">{questionLabel(q)}</td>
                  {Array.from({ length: maxAlts }, (_, i) => {
                    // Questão com menos alternativas que a maior da prova.
                    if (i >= Math.max(q.alternatives.length, t.byAlternative.length)) return <td key={i} className="rp-num rp-muted">–</td>;
                    const f = share(t.byAlternative[i] ?? 0);
                    const right = t.correctAlternative === i;
                    return (
                      <td key={i} className={`rp-num rp-cell${right ? " rp-cell-right" : ""}`} style={shade(f)}>
                        {pct(f)}
                        {right && " ✓"}
                      </td>
                    );
                  })}
                  <td className="rp-num">{pct(share(t.blank))}</td>
                  <td className="rp-num">{pct(share(t.double))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {r.hasUnmapped && (
          <p className="rp-muted rp-small">
            Algumas folhas são de uma impressão antiga de uma prova que mudou depois: as letras delas não puderam ser convertidas e
            ficaram fora desta tabela (os acertos contam normalmente).
          </p>
        )}
      </section>

      <section className="rp-section">
        <h2 className="rp-h2">Notas por aluno</h2>
        <table className="rp-table rp-students">
          <thead>
            <tr>
              <th>Turma</th>
              <th className="rp-num">Nº</th>
              <th className="rp-num">Versão</th>
              <th className="rp-num">Acertos</th>
              <th className="rp-num">Nota ({scale})</th>
            </tr>
          </thead>
          <tbody>
            {r.sheets.map((s) => (
              <tr key={`${s.className}|${s.callNumber}`}>
                <td>{s.className || <span className="rp-muted">sem turma</span>}</td>
                <td className="rp-num">{two(s.callNumber)}</td>
                <td className="rp-num">{s.versionLabel}</td>
                <td className="rp-num">
                  {s.correct} de {s.total}
                </td>
                <td className="rp-num">
                  <strong>{formatGrade(s.grade)}</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {r.versionMaps.map((m) => (
        <section key={m.code} className="rp-section rp-keep">
          <h2 className="rp-h2">
            Número das questões em cada versão
            {r.versionMaps.length > 1 && <span className="rp-muted"> · impressão {m.code}</span>}
          </h2>
          <p className="rp-muted rp-small">
            Linha = questão na ordem da montagem (como neste relatório); coluna = versão da prova; célula = número que a questão
            recebeu naquela versão.
          </p>
          <table className="rp-table rp-map">
            <thead>
              <tr>
                <th className="rp-num">Questão</th>
                {m.versions.map((v) => (
                  <th key={v} className="rp-num">
                    Versão {v}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {m.rows.map((row) => (
                <tr key={row.questionId}>
                  <td className="rp-num">
                    <strong>{row.number}</strong>
                  </td>
                  {m.versions.map((v) => (
                    <td key={v} className="rp-num">
                      {row.byVersion[v] ?? "–"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}
