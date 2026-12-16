import type { Metadata } from "next";
import Link from "next/link";
import { QuestionBody } from "@/components/questions/QuestionBody";
import { QuestionMeta } from "@/components/questions/QuestionMeta";
import { DIFFICULTIES, GRADE_LEVELS, QUESTION_TYPES } from "@/lib/questions/constants";
import { getFacets, listQuestions, type QuestionFilters } from "@/lib/questions/data";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Banco de questões" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

const selectCls = "rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm";

export default async function QuestoesPage({ searchParams }: PageProps<"/questoes">) {
  const user = await requireUser();
  const sp = await searchParams;
  const filters: QuestionFilters = {
    q: one(sp.q),
    type: one(sp.tipo),
    subject: one(sp.disciplina),
    topic: one(sp.assunto),
    difficulty: one(sp.dificuldade),
    gradeLevel: one(sp.serie),
    tag: one(sp.etiqueta),
    bncc: one(sp.bncc),
    page: Number(one(sp.pagina)) || 1,
  };
  const [{ rows, total, page, pages }, facets] = await Promise.all([
    listQuestions(user.id, filters),
    getFacets(user.id),
  ]);
  const hasFilters = Object.entries(filters).some(([k, v]) => k !== "page" && v);

  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) {
      const val = one(v);
      if (val && k !== "pagina") params.set(k, val);
    }
    if (p > 1) params.set("pagina", String(p));
    const s = params.toString();
    return s ? `/questoes?${s}` : "/questoes";
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Banco de questões</h1>
          <p className="text-sm text-slate-500">
            {total === 1 ? "1 questão" : `${total} questões`}
            {hasFilters ? " encontradas com os filtros" : " no seu banco"}
          </p>
        </div>
        <Link href="/questoes/nova" className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          + Nova questão
        </Link>
      </div>

      <form method="get" className="space-y-2 rounded-lg border border-slate-200 bg-white p-3">
        <input
          name="q"
          defaultValue={filters.q}
          placeholder="Buscar no enunciado, disciplina, assunto ou fonte…"
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
        <div className="flex flex-wrap items-center gap-2">
          <select name="tipo" defaultValue={filters.type} className={selectCls} aria-label="Tipo">
            <option value="">Todos os tipos</option>
            {Object.entries(QUESTION_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select name="disciplina" defaultValue={filters.subject} className={selectCls} aria-label="Disciplina">
            <option value="">Todas as disciplinas</option>
            {facets.subjects.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select name="assunto" defaultValue={filters.topic} className={selectCls} aria-label="Assunto">
            <option value="">Todos os assuntos</option>
            {facets.topics.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select name="serie" defaultValue={filters.gradeLevel} className={selectCls} aria-label="Série">
            <option value="">Todas as séries</option>
            {GRADE_LEVELS.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
          <select name="dificuldade" defaultValue={filters.difficulty} className={selectCls} aria-label="Dificuldade">
            <option value="">Qualquer dificuldade</option>
            {Object.entries(DIFFICULTIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          {facets.bncc.length > 0 && (
            <select name="bncc" defaultValue={filters.bncc} className={selectCls} aria-label="Habilidade da BNCC">
              <option value="">Qualquer habilidade BNCC</option>
              {facets.bncc.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          )}
          {facets.tags.length > 0 && (
            <select name="etiqueta" defaultValue={filters.tag} className={selectCls} aria-label="Etiqueta">
              <option value="">Qualquer etiqueta</option>
              {facets.tags.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          )}
          <button type="submit" className="rounded-md bg-slate-800 px-3 py-1.5 text-sm text-white hover:bg-slate-700">
            Filtrar
          </button>
          {hasFilters && (
            <Link href="/questoes" className="text-sm text-slate-600 hover:underline">
              Limpar
            </Link>
          )}
        </div>
      </form>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
          {hasFilters ? "Nenhuma questão com esses filtros." : "Seu banco ainda está vazio. Crie a primeira questão."}
        </div>
      ) : (
        <ul className="space-y-3">
          {rows.map((q) => (
            <li key={q.id} className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="mb-3 flex items-start justify-between gap-3">
                <QuestionMeta q={q} />
                <div className="flex shrink-0 gap-1 text-sm">
                  <Link href={`/questoes/${q.id}`} className="rounded px-2 py-1 text-slate-600 hover:bg-slate-100">Abrir</Link>
                  <Link href={`/questoes/${q.id}/editar`} className="rounded px-2 py-1 text-indigo-700 hover:bg-indigo-50">Editar</Link>
                </div>
              </div>
              <div className="max-h-80 overflow-hidden">
                <QuestionBody q={q} />
              </div>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <nav className="flex items-center justify-center gap-3 text-sm" aria-label="Paginação">
          {page > 1 ? <Link href={pageHref(page - 1)} className="text-indigo-700 hover:underline">← Anterior</Link> : <span className="text-slate-300">← Anterior</span>}
          <span className="text-slate-600">Página {page} de {pages}</span>
          {page < pages ? <Link href={pageHref(page + 1)} className="text-indigo-700 hover:underline">Próxima →</Link> : <span className="text-slate-300">Próxima →</span>}
        </nav>
      )}
    </div>
  );
}
