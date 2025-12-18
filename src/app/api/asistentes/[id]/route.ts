import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

type PatchBody = {
  field: "presente" | "declino";
  value: boolean;
};

export async function PATCH(req: Request, ctx: Ctx) {
  const { id: idStr } = await ctx.params;
  const asistente_id = Number(idStr);

  if (!Number.isFinite(asistente_id)) {
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  }

  const body = (await req.json().catch(() => null)) as PatchBody | null;
  const field = body?.field;
  const value = body?.value;

  try {
    let ev = await prisma.eventos.findFirst({
      where: { asistente_id },
      orderBy: { evento_id: "desc" },
      select: { evento_id: true, presente: true, declino: true },
    });

    if (!ev) {
      ev = await prisma.eventos.create({
        data: { asistente_id, presente: false, declino: false },
        select: { evento_id: true, presente: true, declino: true },
      });
    }

    if (field === "declino" && value === true && ev.presente === true) {
      return NextResponse.json(
        { error: "Caso B: desmarca PRESENTE antes de marcar DECLINO." },
        { status: 400 }
      );
    }

    if (field === "presente" && value === true && ev.declino === true) {
      return NextResponse.json(
        { error: "No se puede marcar PRESENTE si está en DECLINO." },
        { status: 400 }
      );
    }

    const data: { presente?: boolean, declino?: boolean} = {};
    if (field === "declino") {
      data.declino = value;
      if (value === true) data.presente = false;
    } else {
      data.presente = value;
      if (value === true) data.declino = false;
    }

    const updated = await prisma.eventos.update({
      where: { evento_id: ev.evento_id },
      data,
      select: { asistente_id: true, presente: true, declino: true },
    });

    return NextResponse.json({ ok: true, row: updated });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "No se pudo actualizar" }, { status: 500 });
  }
}
