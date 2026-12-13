import { requireUser } from "@/lib/auth";
import { objectId, reactSchema } from "@/lib/schemas";
import { reactToMessage } from "@/lib/services";
import { errorResponse, ok } from "@/lib/errors";

type Ctx = { params: Promise<{ id: string }> };
export async function POST(req: Request, ctx: Ctx) {
  try {
    const u = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const body = reactSchema.parse(await req.json().catch(() => ({})));
    return ok(await reactToMessage(u.id, id, body.emoji));
  } catch (e) { return errorResponse(e); }
}
