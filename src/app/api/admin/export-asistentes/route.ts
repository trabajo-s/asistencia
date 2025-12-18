import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

function csvEscape(v: unknown) {
  const s = String(v ?? "");
  if (/[,"\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function upper(s: string | null | undefined) {
  return (s ?? "").trim().toUpperCase();
}

export async function POST() {
  try {
    const rows = await prisma.asistentes.findMany({
      orderBy: { asistente_id: "asc" },
      select: {
        empleo: true,
        nombre: true,
        ap: true,
        am: true,
        lugar: true,
        gradoRef: { select: { abrev: true } },
        sexoRef: { select: { nombre: true } },
        eventos: {
          select: { presente: true, declino: true },
          take: 1,
          orderBy: { evento_id: "desc" },
        },
      },
    });

    const lines: string[] = [];
    lines.push("grado,empleo,nombre,ap,am,sexo,lugar,presente,declino");

    for (const r of rows) {
      const ev = r.eventos[0] ?? { presente: false, declino: false };

      lines.push(
        [
          csvEscape(r.gradoRef?.abrev ?? ""),
          csvEscape(r.empleo ?? ""),
          csvEscape(r.nombre ?? ""),
          csvEscape(r.ap ?? ""),
          csvEscape(r.am ?? ""),
          csvEscape(upper(r.sexoRef?.nombre ?? "")),
          csvEscape(r.lugar ?? ""),
          csvEscape(!!ev.presente),
          csvEscape(!!ev.declino),
        ].join(",")
      );
    }

    const csv = lines.join("\n");

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="asistentes_export.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "No se pudo exportar CSV" }, { status: 500 });
  }
}
