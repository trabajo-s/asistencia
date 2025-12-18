import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const pin = String(body?.pin ?? "").trim();

  const real = process.env.ADMIN_PIN ?? "";
  if (!real || pin !== real) {
    return NextResponse.json({ error: "PIN inválido" }, { status: 401 });
  }

  try {
    await prisma.eventos.updateMany({
      data: { presente: false, declino: false },
    });

    const [total, presentes, declino] = await Promise.all([
      prisma.asistentes.count(),
      prisma.eventos.count({ where: { presente: true, declino: false } }),
      prisma.eventos.count({ where: { declino: true } }),
    ]);

    const pendientes = Math.max(total - presentes - declino, 0);

    return NextResponse.json({
      ok: true,
      stats: { total, presentes, pendientes, declino },
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "No se pudo reiniciar" }, { status: 500 });
  }
}
