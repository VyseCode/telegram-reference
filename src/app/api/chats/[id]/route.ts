import { requireUser } from "@/lib/auth";
import { objectId, updateChatSchema } from "@/lib/schemas";
import { getChat, updateChat } from "@/lib/services";
import { errorResponse, ok } from "@/lib/errors";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const u = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    return ok(await getChat(u.id, id));
  } catch (e) { return errorResponse(e); }
}
export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const u = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const body = updateChatSchema.parse(await req.json().catch(() => ({})));
    return ok(await updateChat(u.id, id, body));
  } catch (e) { return errorResponse(e); }
}
