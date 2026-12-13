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

export const sendMessageSchema = z
  .object({
    body: z.string().trim().min(1).max(4096),
    replyToId: objectId.optional(),
    clientMutationId: z.string().max(80).optional(),
  })
  .strict();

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
