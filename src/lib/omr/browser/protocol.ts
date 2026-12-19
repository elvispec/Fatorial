/** Mensagens entre a página "Corrigir provas" e o worker que lê as folhas. */
import type { SheetQuestion } from "@/lib/answer-sheet/layout";
import type { MarksRead } from "../marks";

export type WorkerRequest =
  /** Imagem RGBA de uma página ou foto: acha o QR Code e os cantos e endireita a folha. */
  | { type: "locate"; requestId: number; sheetId: string; width: number; height: number; data: ArrayBuffer }
  /** Lê as bolinhas da folha já endireitada, com as questões da versão. */
  | { type: "marks"; requestId: number; sheetId: string; questions: SheetQuestion[] }
  /** Libera a folha endireitada guardada no worker. */
  | { type: "release"; sheetId: string };

export type LocateReply =
  | {
      ok: true;
      /** Texto do QR Code, se lido. */
      qrText: string | null;
      /** Pixels por mm da foto na região da folha (resolução). */
      pxPerMm: number;
      /** Folha endireitada em tons de cinza, para a conferência. */
      preview: { width: number; height: number; data: ArrayBuffer; margin: number; pxPerMm: number };
    }
  | {
      ok: false;
      /** sem-folha: nem QR Code nem os 4 cantos (página que não é folha de respostas). */
      reason: "sem-folha" | "sem-cantos";
      qrText: string | null;
    };

export type WorkerResponse =
  | { type: "located"; requestId: number; reply: LocateReply }
  | { type: "marks"; requestId: number; marks: MarksRead }
  | { type: "error"; requestId: number; message: string };
