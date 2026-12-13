import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";

export async function GET() {
  try {
    await connectDB();
    return NextResponse.json({ ok: true, data: { status: "ok", db: "connected" } });
  } catch {
    return NextResponse.json({ error: { code: "unavailable", message: "DB unavailable" } }, { status: 503 });
  }
}
