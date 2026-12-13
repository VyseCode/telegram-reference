import { requireUser } from "@/lib/auth";
import { updateMeSchema } from "@/lib/schemas";
import { listUsers, updateMe } from "@/lib/services";
import { sanitizeQuery } from "@/lib/search";
import { errorResponse, ok } from "@/lib/errors";

export async function GET(req: Request) {
  try {
    const u = await requireUser();
    const q = sanitizeQuery(new URL(req.url).searchParams.get("q"));
    return ok(await listUsers(u.id, q));
  } catch (e) { return errorResponse(e); }
}
export async function PATCH(req: Request) {
  try {
    const u = await requireUser();
    const body = updateMeSchema.parse(await req.json().catch(() => ({})));
    return ok(await updateMe(u.id, body));
  } catch (e) { return errorResponse(e); }
}
