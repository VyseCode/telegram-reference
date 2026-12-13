import { requireUser } from "@/lib/auth";
import { createChatSchema } from "@/lib/schemas";
import { createChat, listChats } from "@/lib/services";
import { errorResponse, ok } from "@/lib/errors";

export async function GET() {
  try { const u = await requireUser(); return ok(await listChats(u.id)); }
  catch (e) { return errorResponse(e); }
}
export async function POST(req: Request) {
  try {
    const u = await requireUser();
    const body = createChatSchema.parse(await req.json().catch(() => ({})));
    return ok(await createChat(u.id, body), 201);
  } catch (e) { return errorResponse(e); }
}
