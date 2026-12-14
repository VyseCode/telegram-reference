import { requireUser } from "@/lib/auth";
import { objectId } from "@/lib/schemas";
import { listScheduledMessages } from "@/lib/services";
import { errorResponse, ok } from "@/lib/errors";

type Ctx = { params: Promise<{ id: string }> };
export async function GET(_req: Request, ctx: Ctx) {
  try {
    const u = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    return ok(await listScheduledMessages(u.id, id));
  } catch (e) { return errorResponse(e); }
}
