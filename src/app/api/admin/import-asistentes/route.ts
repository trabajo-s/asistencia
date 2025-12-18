import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { importAsistentesFromCsv } from "@/lib/imports/importAsistentesFromCsv";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const pin = String(form.get("pin") ?? "").trim();
    const file = form.get("file");

    const real = process.env.ADMIN_PIN ?? "";
    if (!real || pin !== real) {
      return NextResponse.json({ error: "PIN inválido" }, { status: 401 });
    }

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Archivo CSV requerido (file)" }, { status: 400 });
    }

    const [aCount, eCount] = await Promise.all([
      prisma.asistentes.count(),
      prisma.eventos.count(),
    ]);

    if (aCount > 0 || eCount > 0) {
      return NextResponse.json(
        {
          error:
            "Import bloqueado: primero ejecuta RESET HARD (TRUNCATE). " +
            `Estado actual -> asistentes=${aCount}, eventos=${eCount}`,
        },
        { status: 409 }
      );
    }

    const csv = await file.text();
    const result = await importAsistentesFromCsv(prisma, csv);

    return NextResponse.json({ ok: true, result });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Error al importar CSV" }, { status: 500 });
  }
}
