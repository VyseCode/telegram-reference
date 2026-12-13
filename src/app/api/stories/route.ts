import { requireUser } from "@/lib/auth";
import { z } from "zod";
import { createStory, listStories } from "@/lib/services";
import { errorResponse, ok } from "@/lib/errors";

const createStorySchema = z.object({ caption: z.string().trim().max(200).optional() }).strict();

export async function GET() {
  try { const u = await requireUser(); return ok(await listStories(u.id)); }
  catch (e) { return errorResponse(e); }
}
export async function POST(req: Request) {
  try {
    const u = await requireUser();
    const body = createStorySchema.parse(await req.json().catch(() => ({})));
    return ok(await createStory(u.id, body.caption ?? ""), 201);
  } catch (e) { return errorResponse(e); }
}
