import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

function upperClean(s: string | null | undefined) {
  return (s ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ");
}

export async function GET() {
  // Global totals
  const [total, presentes] = await Promise.all([
    prisma.asistentes.count(),
    prisma.eventos.count({ where: { presente: true, declino: false } }),
  ]);

  // ===== 1) Grados dinámicos (orden por grados.grado_id) =====
  const grados = await prisma.grados.findMany({
    orderBy: { grado_id: "asc" },
    select: { grado_id: true, abrev: true, nombre: true },
  });

  const gradoItems = await Promise.all(
    grados.map(async (g) => {
      const [t, p] = await Promise.all([
        prisma.asistentes.count({ where: { grado: g.grado_id } }),
        prisma.eventos.count({
          where: {
            presente: true,
            declino: false,
            asistente: { grado: g.grado_id },
          },
        }),
      ]);

      const label = upperClean(g.abrev || g.nombre || "");
      return { label, total: t, presentes: p };
    })
  );

  const items: Array<{ label: string; presentes: number; total: number; lines?: string[] }> =
    gradoItems
      .filter((x) => x.total > 0 && x.label.length > 0)
      .map((x) => ({ label: x.label, presentes: x.presentes, total: x.total }));

  // ===== 2) Mujeres (si total>0) =====
  const [totalMujeres, presentesMujeres] = await Promise.all([
    prisma.asistentes.count({
      where: { sexoRef: { nombre: { equals: "MUJER", mode: "insensitive" } } },
    }),
    prisma.eventos.count({
      where: {
        presente: true,
        declino: false,
        asistente: { sexoRef: { nombre: { equals: "MUJER", mode: "insensitive" } } },
      },
    }),
  ]);

  if (totalMujeres > 0) {
    items.push({ label: "MUJERES", presentes: presentesMujeres, total: totalMujeres });
  }

  // ===== 3) Mesa de Honor (si total>0) =====
  const honorWhere = {
    OR: [
      { lugar: { contains: "mesa de honor", mode: "insensitive" as const } },
      { lugar: { contains: "honor", mode: "insensitive" as const } },
    ],
  };

  const [totalHonor, presentesHonor] = await Promise.all([
    prisma.asistentes.count({ where: honorWhere }),
    prisma.eventos.count({
      where: {
        presente: true,
        declino: false,
        asistente: honorWhere,
      },
    }),
  ]);

  if (totalHonor > 0) {
    items.push({ label: "MESA DE HONOR", presentes: presentesHonor, total: totalHonor });
  }

  // ===== 4) Declinó (último elemento) =====
  const declinoCount = await prisma.eventos.count({ where: { declino: true } });

  if (declinoCount > 0) {
    const declinos = await prisma.eventos.findMany({
      where: { declino: true },
      orderBy: [{ asistente_id: "asc" }],
      select: {
        asistente: {
          select: {
            empleo: true,
            nombre: true,
            ap: true,
            am: true,
            gradoRef: { select: { grado_id: true, abrev: true, nombre: true } },
          },
        },
      },
    });

    const lines = declinos
      .map((r) => {
        const a = r.asistente;
        const g = a.gradoRef;
        const gradoLabel = upperClean(g?.abrev || g?.nombre || "");
        const empleo = upperClean(a.empleo);
        const nombre = upperClean(a.nombre);
        const ap = upperClean(a.ap);
        const am = upperClean(a.am);

        return {
          gradoId: g?.grado_id ?? 999999,
          ap,
          nombre,
          line: upperClean([gradoLabel, empleo, nombre, ap, am].filter(Boolean).join(" ")),
        };
      })
      .sort((x, y) => {
        if (x.gradoId !== y.gradoId) return x.gradoId - y.gradoId;
        if (x.ap !== y.ap) return x.ap.localeCompare(y.ap);
        return x.nombre.localeCompare(y.nombre);
      })
      .map((x) => x.line)
      .filter(Boolean);

    items.push({
      label: "DECLINÓ",
      presentes: declinoCount,
      total: total,
      lines,
    });
  }

  return NextResponse.json({
    total,
    presentes,
    items,
  });
}
