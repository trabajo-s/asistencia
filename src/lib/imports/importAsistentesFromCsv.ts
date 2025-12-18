import { parse } from "csv-parse/sync";
import { PrismaClient } from "@prisma/client";

type ImportError = { row: number; reason: string };

export type ImportResult = {
  inserted: number;
  skipped: number;
  errors: ImportError[];
};

function norm(s?: string | null) {
  return (s ?? "").trim().toUpperCase().replace(/\s+/g, " ");
}

export async function importAsistentesFromCsv(prisma: PrismaClient, csv: string): Promise<ImportResult> {
  const records = parse(csv, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as Array<{
    grado: string;
    empleo?: string;
    nombre: string;
    ap: string;
    am: string;
    sexo: string;
    lugar?: string;
  }>;

  const grados = await prisma.grados.findMany({ select: { grado_id: true, abrev: true } });
  const sexos = await prisma.sexos.findMany({ select: { sexo_id: true, nombre: true } });

  const errors: ImportError[] = [];
  let inserted = 0;
  let skipped = 0;

  for (let i = 0; i < records.length; i++) {
    const rowNum = i + 2; // header = línea 1
    const r = records[i];

    const gradoKey = norm(r.grado);
    const grado = grados.find(g => norm(g.abrev ?? "") === gradoKey);
    if (!grado) {
      skipped++;
      errors.push({ row: rowNum, reason: `Grado no encontrado (abrev): "${r.grado}"` });
      continue;
    }

    const sexoKey = norm(r.sexo);
    const sexo = sexos.find(s => norm(s.nombre ?? "") === sexoKey);
    if (!sexo) {
      skipped++;
      errors.push({ row: rowNum, reason: `Sexo no encontrado: "${r.sexo}"` });
      continue;
    }

    const nombre = (r.nombre ?? "").trim();
    const ap = (r.ap ?? "").trim();
    const am = (r.am ?? "").trim();

    if (!nombre || !ap) {
      skipped++;
      errors.push({ row: rowNum, reason: `Nombre/AP/AM requeridos (hay campos vacíos)` });
      continue;
    }

    await prisma.$transaction(async (tx) => {
      const asist = await tx.asistentes.create({
        data: {
          grado: grado.grado_id,
          empleo: (r.empleo ?? "").trim() || null,
          nombre,
          ap,
          am: am || null,
          sexo: sexo.sexo_id,
          lugar: (r.lugar ?? "").trim() || null,
        },
        select: { asistente_id: true },
      });

      await tx.eventos.create({
        data: {
          asistente_id: asist.asistente_id,
          presente: false,
          declino: false,
        },
      });
    });

    inserted++;
  }

  return { inserted, skipped, errors };
}
