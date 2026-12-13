import { z } from "zod";

const schema = z.object({
  MONGODB_URI: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  PORT: z.coerce.number().int().positive().optional(),
});

export function getEnv() {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) throw new Error(`Invalid env: ${parsed.error.issues.map((i) => i.path.join(".")).join(", ")}`);
  return parsed.data;
}
export function jwtSecret(): string {
  const s = process.env.JWT_SECRET ?? "";
  if (s.length < 32) throw new Error("JWT_SECRET must be at least 32 chars");
  return s;
}
