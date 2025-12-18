import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const pin = String(body?.pin ?? "").trim();

    const real = process.env.ADMIN_PIN ?? "";
    if (!real || pin !== real) {
      return NextResponse.json({ error: "PIN inválido" }, { status: 401 });
    }

    await prisma.$executeRawUnsafe(`
      TRUNCATE TABLE
        "eventos",
        "asistentes"
      RESTART IDENTITY
      CASCADE
    `);

    return NextResponse.json({
      ok: true,
      resetAt: new Date().toISOString(),
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "No se pudo ejecutar RESET HARD" }, { status: 500 });
  }
}
