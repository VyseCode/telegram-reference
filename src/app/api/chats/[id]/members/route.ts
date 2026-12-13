import { requireUser } from "@/lib/auth";
import { addMembersSchema, objectId, removeMemberSchema, setRoleSchema } from "@/lib/schemas";
import { addMembers, joinChat, removeMember, setMemberRole } from "@/lib/services";
import { errorResponse, ok } from "@/lib/errors";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, ctx: Ctx) {
  try {
    const u = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const body = await req.json().catch(() => ({}));
    if (body && typeof body === "object" && "join" in body) {
      return ok(await joinChat(u.id, id));
    }
    const parsed = addMembersSchema.parse(body);
    return ok(await addMembers(u.id, id, parsed.userIds));
  } catch (e) { return errorResponse(e); }
}
export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const u = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const body = setRoleSchema.parse(await req.json().catch(() => ({})));
    return ok(await setMemberRole(u.id, id, body.userId, body.role));
  } catch (e) { return errorResponse(e); }
}
export async function DELETE(req: Request, ctx: Ctx) {
  try {
    const u = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const body = removeMemberSchema.parse(await req.json().catch(() => ({})));
    return ok(await removeMember(u.id, id, body.userId));
  } catch (e) { return errorResponse(e); }
}
