import { requireUser } from "@/lib/auth";
import { forwardSchema, objectId } from "@/lib/schemas";
import { forwardMessage } from "@/lib/services";
import { errorResponse, ok } from "@/lib/errors";

type Ctx = { params: Promise<{ id: string }> };
export async function POST(req: Request, ctx: Ctx) {
  try {
    const u = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const body = forwardSchema.parse(await req.json().catch(() => ({})));
    return ok(await forwardMessage(u.id, id, body.toChatId), 201);
  } catch (e) { return errorResponse(e); }
}
