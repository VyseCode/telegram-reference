import { getSessionUser } from "@/lib/auth";
import { getMe } from "@/lib/services";
import { errorResponse, ok } from "@/lib/errors";

export async function GET() {
  try {
    const session = await getSessionUser();
    if (!session) return ok({ user: null });
    const user = await getMe(session.id);
    return ok({ user });
  } catch (e) { return errorResponse(e); }
}
