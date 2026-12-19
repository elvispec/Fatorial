import type { Metadata } from "next";
import { CorrectionWorkspace } from "@/components/correction/CorrectionWorkspace";
import { listClassNames } from "@/lib/results/data";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Corrigir provas" };

export default async function CorrigirPage() {
  const user = await requireUser();
  const classNames = await listClassNames(user.id);
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Corrigir provas</h1>
        <p className="text-sm text-slate-500">
          Envie as folhas de respostas preenchidas. O QR Code de cada folha diz a prova e a versão; você confere o que foi lido
          e salva os resultados, que aparecem na página de cada prova.
        </p>
      </div>
      <CorrectionWorkspace classNames={classNames} />
    </div>
  );
}
