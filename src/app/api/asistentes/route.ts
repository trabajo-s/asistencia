import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";

export const runtime = "nodejs";

type Mode = "all" | "present" | "pending" | "decline";
type SexoFilter = "ALL" | "HOMBRE" | "MUJER";

function normInput(s: string) {
  return (s ?? "").trim();
}

function upper(s: string | null | undefined) {
  return (s ?? "").trim().toUpperCase();
}

async function statsForSexo(sexoNombre: "HOMBRE" | "MUJER") {
  const asistenteWhere: Prisma.asistentesWhereInput = {
    sexoRef: { nombre: { equals: sexoNombre, mode: "insensitive" } },
  };

  const [total, presentes, declino] = await Promise.all([
    prisma.asistentes.count({ where: asistenteWhere }),
    prisma.eventos.count({
      where: { presente: true, declino: false, asistente: asistenteWhere },
    }),
    prisma.eventos.count({
      where: { declino: true, asistente: asistenteWhere },
    }),
  ]);

  return {
    total,
    presentes,
    declino,
    pendientes: Math.max(total - presentes - declino, 0),
  };
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);

  const q = normInput(searchParams.get("q") ?? "");
  const mode = (searchParams.get("mode") ?? "all") as Mode;

  // filtro SOLO para tabla (rows)
  const sexo = upper(searchParams.get("sexo") ?? "ALL") as SexoFilter;

  const limit = Math.min(Number(searchParams.get("limit") ?? "200"), 500);
  const offset = Math.max(Number(searchParams.get("offset") ?? "0"), 0);

  // ---------------------------
  // WHERE para LISTA (tabla)
  // ---------------------------
  const where: Prisma.asistentesWhereInput = {};

  if (sexo === "HOMBRE" || sexo === "MUJER") {
    where.sexoRef = { nombre: { equals: sexo, mode: "insensitive" } };
  }

  if (q) {
    const tokens = q
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 6);

    where.AND = tokens.map((t) => ({
      OR: [
        { nombre: { contains: t, mode: "insensitive" } },
        { ap: { contains: t, mode: "insensitive" } },
        { am: { contains: t, mode: "insensitive" } },
        { gradoRef: { abrev: { contains: t, mode: "insensitive" } } },
        // opcional: empleo también
        { empleo: { contains: t, mode: "insensitive" } },
      ],
    }));
  }

  if (mode === "present") {
    where.eventos = { some: { presente: true, declino: false } };
  } else if (mode === "pending") {
    where.eventos = { some: { presente: false, declino: false } };
  } else if (mode === "decline") {
    where.eventos = { some: { declino: true } };
  }

  // ---------------------------
  // Stats GLOBALES (cards)
  // ---------------------------
  const [rowsRaw, total, presentes, declino, hStats, mStats] = await Promise.all([
    prisma.asistentes.findMany({
      where,
      orderBy: [{ asistente_id: "asc" }],
      take: limit,
      skip: offset,
      select: {
        asistente_id: true,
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
    }),

    prisma.asistentes.count(),
    prisma.eventos.count({ where: { presente: true, declino: false } }),
    prisma.eventos.count({ where: { declino: true } }),
    statsForSexo("HOMBRE"),
    statsForSexo("MUJER"),
  ]);

  const rows = rowsRaw.map((r) => {
    const ev = r.eventos[0] ?? { presente: false, declino: false };
    return {
      asistente_id: r.asistente_id,
      grado: r.gradoRef?.abrev ?? "",
      empleo: r.empleo ?? null,
      nombre: r.nombre ?? "",
      ap: r.ap ?? "",
      am: r.am ?? "",
      sexo: upper(r.sexoRef?.nombre ?? "HOMBRE") as "HOMBRE" | "MUJER",
      lugar: r.lugar ?? null,
      presente: !!ev.presente,
      declino: !!ev.declino,
    };
  });

  const pendientes = Math.max(total - presentes - declino, 0);

  return NextResponse.json({
    rows,
    stats: {
      total,
      presentes,
      pendientes,
      declino,
    },
    statsBySexo: {
      HOMBRE: hStats,
      MUJER: mStats,
    },
    meta: {
      q,
      mode,
      sexo,
      limit,
      offset,
      visibles: rows.length,
    },
  });
}
