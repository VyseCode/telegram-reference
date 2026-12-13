import { registerSchema } from "@/lib/schemas";
import { registerUser } from "@/lib/services";
import { setSessionCookie } from "@/lib/auth";
import { errorResponse, ok } from "@/lib/errors";

export async function POST(req: Request) {
  try {
    const body = registerSchema.parse(await req.json().catch(() => ({})));
    const user = await registerUser(body);
    await setSessionCookie(user.id);
    return ok(user, 201);
  } catch (e) { return errorResponse(e); }
}
