// src/app/api/panel/pin/route.ts
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const pin = String(body?.pin ?? "");

  const real = process.env.ADMIN_PIN ?? "";
  const ok = real.length > 0 && pin === real;

  return NextResponse.json({ ok });
}
