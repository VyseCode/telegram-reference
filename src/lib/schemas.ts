import { z } from "zod";

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

export const registerSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    password: z.string().min(8).max(128),
    name: z.string().trim().min(1).max(80),
    username: z
      .string()
      .trim()
      .toLowerCase()
      .min(3)
      .max(32)
      .regex(/^[a-z0-9_]+$/, "Username may contain letters, numbers and underscores"),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    password: z.string().min(1).max(128),
  })
  .strict();

export const createChatSchema = z
  .object({
    type: z.enum(["dm", "group", "channel"]),
    title: z.string().trim().max(120).optional(),
    description: z.string().trim().max(500).optional(),
    memberIds: z.array(objectId).max(200).optional(),
    userId: objectId.optional(),
  })
  .strict()
  .refine((v) => v.type !== "dm" || !!v.userId, { message: "userId is required for dm", path: ["userId"] })
  .refine((v) => v.type === "dm" || !!v.title?.trim(), { message: "title is required", path: ["title"] });

const pollOptionInputSchema = z
  .object({
    id: z.string().trim().min(1).max(40).optional(),
    text: z.string().trim().min(1).max(100),
  })
  .strict();

export const pollInputSchema = z
  .object({
    question: z.string().trim().min(1).max(300),
    options: z.array(pollOptionInputSchema).min(2).max(10),
    multipleAnswers: z.boolean().optional(),
    isQuiz: z.boolean().optional(),
    correctOptionId: z.string().trim().min(1).max(40).optional(),
    explanation: z.string().trim().max(500).optional(),
    closesAt: z.string().datetime({ offset: true }).optional(),
  })
  .strict()
  .superRefine((v, ctx) => {
    const ids = v.options.map((o, i) => o.id ?? `opt_${i + 1}`);
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: "custom", message: "Option ids must be unique", path: ["options"] });
    }
    if (v.isQuiz) {
      if (!v.correctOptionId) {
        ctx.addIssue({ code: "custom", message: "correctOptionId is required for a quiz", path: ["correctOptionId"] });
      } else if (!ids.includes(v.correctOptionId)) {
        ctx.addIssue({ code: "custom", message: "correctOptionId must match one of the options", path: ["correctOptionId"] });
      }
      if (v.multipleAnswers) {
        ctx.addIssue({ code: "custom", message: "Quizzes have exactly one correct answer", path: ["multipleAnswers"] });
      }
    } else if (v.correctOptionId) {
      ctx.addIssue({ code: "custom", message: "correctOptionId is only allowed for quizzes", path: ["correctOptionId"] });
    }
    if (v.closesAt && new Date(v.closesAt).getTime() <= Date.now()) {
      ctx.addIssue({ code: "custom", message: "closesAt must be in the future", path: ["closesAt"] });
    }
  });

export const sendMessageSchema = z
  .object({
    body: z.string().trim().min(1).max(4096).optional(),
    kind: z.enum(["text", "poll"]).optional(),
    poll: pollInputSchema.optional(),
    replyToId: objectId.optional(),
    clientMutationId: z.string().max(80).optional(),
  })
  .strict()
  .superRefine((v, ctx) => {
    const kind = v.kind ?? "text";
    if (kind === "poll") {
      if (!v.poll) ctx.addIssue({ code: "custom", message: "poll is required when kind is poll", path: ["poll"] });
    } else {
      if (!v.body) ctx.addIssue({ code: "custom", message: "body is required for text messages", path: ["body"] });
      if (v.poll) ctx.addIssue({ code: "custom", message: "poll is only allowed when kind is poll", path: ["poll"] });
    }
  });

export const voteSchema = z
  .object({
    optionIds: z.array(z.string().trim().min(1).max(40)).min(1).max(10),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (new Set(v.optionIds).size !== v.optionIds.length) {
      ctx.addIssue({ code: "custom", message: "optionIds must be unique", path: ["optionIds"] });
    }
  });

export const editMessageSchema = z
  .object({ body: z.string().trim().min(1).max(4096) })
  .strict()
  .refine((v) => v.body.length > 0, { message: "body is required" });

export const reactSchema = z.object({ emoji: z.string().trim().min(1).max(8) }).strict();

export const forwardSchema = z.object({ toChatId: objectId }).strict();

export const pinSchema = z.object({ messageId: objectId.nullable() }).strict();

export const addMembersSchema = z.object({ userIds: z.array(objectId).min(1).max(200) }).strict();

export const setRoleSchema = z.object({ userId: objectId, role: z.enum(["admin", "member"]) }).strict();

export const removeMemberSchema = z.object({ userId: objectId }).strict();

export const updateMeSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    username: z.string().trim().toLowerCase().min(3).max(32).regex(/^[a-z0-9_]+$/).optional(),
    bio: z.string().trim().max(280).optional(),
    avatarHue: z.number().int().min(0).max(360).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "No fields to update" });

export const updateChatSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(500).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "No fields to update" });
