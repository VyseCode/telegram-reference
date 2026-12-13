import { requireUser } from "@/lib/auth";
import { searchAll } from "@/lib/services";
import { sanitizeQuery } from "@/lib/search";
import { errorResponse, ok } from "@/lib/errors";

export async function GET(req: Request) {
  try {
    const u = await requireUser();
    const q = sanitizeQuery(new URL(req.url).searchParams.get("q"));
    return ok(await searchAll(u.id, q));
  } catch (e) { return errorResponse(e); }
}
