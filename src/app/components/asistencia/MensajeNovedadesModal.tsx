"use client";

import { useEffect, useState } from "react";

type ResumenItem = {
  label: string;
  presentes: number;
  total: number;
  lines?: string[];
};

type Resumen = {
  total: number;
  presentes: number;
  items: ResumenItem[];
};

function letter(i: number) {
  return String.fromCharCode(65 + i);
}

export default function MensajeNovedadesModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [data, setData] = useState<Resumen | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;

    (async () => {
      const res = await fetch("/api/asistentes/resumen", { cache: "no-store" });
      const json = await res.json();
      setData(json);
    })();
  }, [open]);

  if (!open || !data) return null;

  const resumenText = data.items
    .map((it, idx) => {
      const head = `${letter(idx)}. ${it.label}\n\n${it.presentes}/${it.total}`;
      const extra =
        it.lines && it.lines.length > 0 ? `\n\n${it.lines.join("\n")}` : "";
      return `${head}${extra}\n`;
    })
    .join("\n");

  const mensaje = `
DESAYUNO DEL ALTO MANDO CON GENERALES EN SITUACIÓN DE RETIRO

0900, 15 Dic. 2025, en el comedor de la Esc. Mil. Ingria.

> Invitados especiales.

${data.presentes}/${data.total}

> Resumen

${resumenText}
`.trim();

  async function copy() {
    await navigator.clipboard.writeText(mensaje);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  }

  return (
    <div className="fixed inset-0 z-1000">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div className="relative mx-auto mt-20 max-w-2xl rounded-2xl bg-[#0F172A] p-4 text-white shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-semibold">Mensaje de Novedades</h3>
          <button className="as-btn" onClick={onClose}>✕</button>
        </div>

        <textarea
          readOnly
          className="w-full h-80 rounded-xl bg-black/30 p-3 text-sm"
          value={mensaje}
        />

        <div className="flex justify-end gap-3 mt-4">
          <button className="as-btn" onClick={copy}>
            {copied ? "Copiado ✓" : "Copiar"}
          </button>
        </div>
      </div>
    </div>
  );
}
