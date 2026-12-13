import { loginSchema } from "@/lib/schemas";
import { loginUser } from "@/lib/services";
import { setSessionCookie } from "@/lib/auth";
import { errorResponse, ok } from "@/lib/errors";

export async function POST(req: Request) {
  try {
    const body = loginSchema.parse(await req.json().catch(() => ({})));
    const user = await loginUser(body);
    await setSessionCookie(user.id);
    return ok(user);
  } catch (e) { return errorResponse(e); }
}
