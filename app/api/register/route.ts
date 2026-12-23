import { NextResponse } from "next/server";

import { loadConfig } from "@/backend/config";
import { handleRegister } from "@/backend/register";

export const dynamic = "force-dynamic";

/** The form posts here. The key stays on this server; the browser only ever sees a plain answer. */
export async function POST(request: Request) {
  const raw: unknown = await request.json().catch(() => null);
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const reply = await handleRegister({ raw, ip, config: loadConfig(), fetchImpl: fetch });
  return NextResponse.json(reply.body, { status: reply.status, headers: { "Cache-Control": "no-store" } });
}
