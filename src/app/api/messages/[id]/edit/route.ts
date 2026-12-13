import { requireUser } from "@/lib/auth";
import { editMessageSchema, objectId } from "@/lib/schemas";
import { editMessage } from "@/lib/services";
import { errorResponse, ok } from "@/lib/errors";

type Ctx = { params: Promise<{ id: string }> };
export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const u = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const body = editMessageSchema.parse(await req.json().catch(() => ({})));
    return ok(await editMessage(u.id, id, body.body));
  } catch (e) { return errorResponse(e); }
}
