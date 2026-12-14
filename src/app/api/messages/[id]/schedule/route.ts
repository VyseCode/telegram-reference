import { requireUser } from "@/lib/auth";
import { objectId, rescheduleSchema } from "@/lib/schemas";
import { cancelScheduledMessage, rescheduleMessage } from "@/lib/services";
import { errorResponse, ok } from "@/lib/errors";

type Ctx = { params: Promise<{ id: string }> };
export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const u = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const body = rescheduleSchema.parse(await req.json().catch(() => ({})));
    return ok(await rescheduleMessage(u.id, id, body));
  } catch (e) { return errorResponse(e); }
}
export async function DELETE(_req: Request, ctx: Ctx) {
  try {
    const u = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    return ok(await cancelScheduledMessage(u.id, id));
  } catch (e) { return errorResponse(e); }
}
