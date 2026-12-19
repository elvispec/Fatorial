/** Lado da página: conversa com o worker da correção (um só, criado no primeiro uso). */
import type { SheetQuestion } from "@/lib/answer-sheet/layout";
import type { MarksRead } from "../marks";
import type { LocateReply, WorkerRequest, WorkerResponse } from "./protocol";

type Pending = { resolve: (r: WorkerResponse) => void; reject: (e: Error) => void };

let worker: Worker | null = null;
let nextRequest = 1;
const pending = new Map<number, Pending>();

function failAll(message: string) {
  for (const p of pending.values()) p.reject(new Error(message));
  pending.clear();
}

function getWorker(): Worker {
  if (worker) return worker;
  const w = new Worker(new URL("./reader.worker.ts", import.meta.url), { type: "module" });
  w.onmessage = (ev: MessageEvent<WorkerResponse>) => {
    const p = pending.get(ev.data.requestId);
    if (!p) return;
    pending.delete(ev.data.requestId);
    if (ev.data.type === "error") p.reject(new Error(ev.data.message));
    else p.resolve(ev.data);
  };
  w.onerror = (ev) => {
    ev.preventDefault();
    failAll("O leitor de folhas parou de funcionar. Recarregue a página e tente de novo.");
    w.terminate();
    worker = null;
  };
  worker = w;
  return w;
}

function request(msg: WorkerRequest & { requestId: number }, transfer: Transferable[] = []): Promise<WorkerResponse> {
  return new Promise((resolve, reject) => {
    pending.set(msg.requestId, { resolve, reject });
    getWorker().postMessage(msg, transfer);
  });
}

/** Acha a folha na imagem (o buffer RGBA é transferido para o worker e deixa de valer aqui). */
export async function locateSheetInWorker(sheetId: string, image: { width: number; height: number; data: Uint8ClampedArray }): Promise<LocateReply> {
  const buffer = image.data.buffer as ArrayBuffer;
  const res = await request({ type: "locate", requestId: nextRequest++, sheetId, width: image.width, height: image.height, data: buffer }, [buffer]);
  if (res.type !== "located") throw new Error("Resposta inesperada do leitor.");
  return res.reply;
}

export async function readMarksInWorker(sheetId: string, questions: SheetQuestion[]): Promise<MarksRead> {
  const res = await request({ type: "marks", requestId: nextRequest++, sheetId, questions });
  if (res.type !== "marks") throw new Error("Resposta inesperada do leitor.");
  return res.marks;
}

export function releaseSheet(sheetId: string) {
  worker?.postMessage({ type: "release", sheetId } satisfies WorkerRequest);
}
