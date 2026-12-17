import { relations } from "drizzle-orm";
import {
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import type { RichDoc } from "@/lib/rich-text/types";
import { user } from "./auth-schema";

export * from "./auth-schema";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

export const questionType = pgEnum("question_type", ["multipla_escolha", "discursiva"]);
export const difficulty = pgEnum("difficulty", ["facil", "media", "dificil"]);

export const question = pgTable(
  "question",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: questionType("type").notNull(),
    /** Enunciado no formato JSON do editor (Tiptap/ProseMirror). */
    statement: jsonb("statement").$type<RichDoc>().notNull(),
    /** Texto puro do enunciado, usado na busca. */
    statementText: text("statement_text").notNull().default(""),
    subject: text("subject"),
    topic: text("topic"),
    difficulty: difficulty("difficulty"),
    gradeLevel: text("grade_level"),
    source: text("source"),
    year: smallint("year"),
    tags: text("tags").array().notNull().default([]),
    bnccSkills: text("bncc_skills").array().notNull().default([]),
    /** Discursiva: resposta esperada (opcional), visível só para o professor. */
    expectedAnswer: jsonb("expected_answer").$type<RichDoc>(),
    /** Discursiva: linhas reservadas para a resposta na prova. */
    answerLines: smallint("answer_lines"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [
    index("question_owner_idx").on(t.ownerId, t.updatedAt),
    index("question_owner_subject_idx").on(t.ownerId, t.subject),
  ],
);

export const alternative = pgTable(
  "alternative",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    questionId: uuid("question_id")
      .notNull()
      .references(() => question.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    content: jsonb("content").$type<RichDoc>().notNull(),
    isCorrect: boolean("is_correct").notNull().default(false),
    /** Não muda de lugar ao embaralhar (ex.: "Todas as anteriores"). */
    fixedPosition: boolean("fixed_position").notNull().default(false),
  },
  (t) => [index("alternative_question_idx").on(t.questionId, t.position)],
);

export const exam = pgTable(
  "exam",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    subject: text("subject"),
    className: text("class_name"),
    /** Data da aplicação, como texto livre no formato AAAA-MM-DD. */
    examDate: text("exam_date"),
    durationMinutes: smallint("duration_minutes"),
    instructions: text("instructions"),
    columns: smallint("columns").notNull().default(1),
    versionCount: smallint("version_count").notNull().default(1),
    shuffleQuestions: boolean("shuffle_questions").notNull().default(true),
    shuffleAlternatives: boolean("shuffle_alternatives").notNull().default(true),
    /** Fonte do PDF: "arial" ou "times" (ver FONT_FAMILIES em lib/exams/constants). */
    fontFamily: text("font_family").notNull().default("arial"),
    /** Tamanho da fonte do PDF, em pontos (9 a 13). */
    fontSize: smallint("font_size").notNull().default(11),
    /** Cabeçalho: "completo", "titulo" (só título e dados) ou "nenhum". */
    headerMode: text("header_mode").notNull().default("completo"),
    /** Semente do sorteio: o mesmo valor gera sempre as mesmas versões. */
    seed: integer("seed").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [index("exam_owner_idx").on(t.ownerId, t.updatedAt)],
);

export const examQuestion = pgTable(
  "exam_question",
  {
    examId: uuid("exam_id")
      .notNull()
      .references(() => exam.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => question.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
  },
  (t) => [primaryKey({ columns: [t.examId, t.questionId] }), index("exam_question_exam_idx").on(t.examId, t.position)],
);

/** Páginas extras da prova (texto de apoio, imagens, glossário…), antes ou depois das questões. */
export const examPage = pgTable(
  "exam_page",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    examId: uuid("exam_id")
      .notNull()
      .references(() => exam.id, { onDelete: "cascade" }),
    /** "inicio" (antes das questões) ou "fim" (depois delas). */
    placement: text("placement").notNull(),
    position: integer("position").notNull(),
    content: jsonb("content").$type<RichDoc>().notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [index("exam_page_exam_idx").on(t.examId, t.placement, t.position)],
);

/** Imagens enviadas pelo professor. Ficam no próprio Postgres por simplicidade. */
export const image = pgTable(
  "image",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    mimeType: text("mime_type").notNull(),
    size: integer("size").notNull(),
    data: bytea("data").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("image_owner_idx").on(t.ownerId)],
);

export const questionRelations = relations(question, ({ many, one }) => ({
  alternatives: many(alternative),
  owner: one(user, { fields: [question.ownerId], references: [user.id] }),
}));

export const alternativeRelations = relations(alternative, ({ one }) => ({
  question: one(question, { fields: [alternative.questionId], references: [question.id] }),
}));

export const examRelations = relations(exam, ({ many }) => ({
  items: many(examQuestion),
  pages: many(examPage),
}));

export const examPageRelations = relations(examPage, ({ one }) => ({
  exam: one(exam, { fields: [examPage.examId], references: [exam.id] }),
}));

export const examQuestionRelations = relations(examQuestion, ({ one }) => ({
  exam: one(exam, { fields: [examQuestion.examId], references: [exam.id] }),
  question: one(question, { fields: [examQuestion.questionId], references: [question.id] }),
}));
