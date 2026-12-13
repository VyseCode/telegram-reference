import { requireUser } from "@/lib/auth";
import { objectId, sendMessageSchema } from "@/lib/schemas";
import { listMessages, sendMessage } from "@/lib/services";
import { errorResponse, ok } from "@/lib/errors";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx) {
  try {
    const u = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const url = new URL(req.url);
    const data = await listMessages(u.id, id, url.searchParams.get("cursor"), url.searchParams.get("limit"));
    return ok(data.messages, 200, { nextCursor: data.nextCursor });
  } catch (e) { return errorResponse(e); }
}
export async function POST(req: Request, ctx: Ctx) {
  try {
    const u = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const body = sendMessageSchema.parse(await req.json().catch(() => ({})));
    return ok(await sendMessage(u.id, id, body), 201);
  } catch (e) { return errorResponse(e); }
}
