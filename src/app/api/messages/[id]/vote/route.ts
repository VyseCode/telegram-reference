import { requireUser } from "@/lib/auth";
import { objectId, voteSchema } from "@/lib/schemas";
import { voteOnPoll } from "@/lib/services";
import { errorResponse, ok } from "@/lib/errors";

type Ctx = { params: Promise<{ id: string }> };
export async function POST(req: Request, ctx: Ctx) {
  try {
    const u = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const body = voteSchema.parse(await req.json().catch(() => ({})));
    return ok(await voteOnPoll(u.id, id, body.optionIds));
  } catch (e) { return errorResponse(e); }
}
