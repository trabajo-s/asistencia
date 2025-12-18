// src/app/components/asistencia/mesa.ts
export function formatLugarLabel(lugar: string | null | undefined) {
  return (lugar ?? "").trim();
}