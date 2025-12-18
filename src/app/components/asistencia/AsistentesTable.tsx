"use client";

import Toggle from "./Toggle";
import type { AsistenteRow } from "./types";
import { formatLugarLabel } from "./lugar";

export default function AsistentesTable({
  rows,
  onTogglePresente,
  onToggleDeclino,
}: {
  rows: AsistenteRow[];
  onTogglePresente: (row: AsistenteRow, presente: boolean) => void;
  onToggleDeclino: (row: AsistenteRow, declino: boolean) => void;
}) {
  const colSpan = 8;

  return (
    <div className="as-tableCard">
      <div className="as-tableHead">
        <div className="as-meta">Resultados</div>
      </div>

      <div className="as-scroll">
        <table className="as-table">
          <thead>
            <tr>
              <th className="as-th col-grado">Grado</th>
              <th className="as-th col-empleo">Empleo</th>
              <th className="as-th col-nombre">Nombre</th>
              <th className="as-th col-ap">Apellido paterno</th>
              <th className="as-th col-am">Apellido materno</th>
              <th className="as-th col-lugar">Lugar</th>
              <th className="as-th col-as">Presente</th>
              <th className="as-th col-dec">Declino</th>
            </tr>
          </thead>

          <tbody>
            {rows.map((r) => {
              const trClass =
                `as-tr ${r.presente ? "as-tr-present" : ""} ${r.declino ? "as-tr-decline" : ""}`;

              const lugarText = r.declino ? "DECLINO" : formatLugarLabel(r.lugar);
              const disablePresente = r.declino;
              const disableDeclino = r.presente;

              return (
                <tr key={r.asistente_id} className={trClass}>
                  <td className="as-td col-grado" title={r.grado}>{r.grado}</td>
                  <td className="as-td col-empleo" title={r.empleo ?? ""}>{r.empleo ?? ""}</td>
                  <td className="as-td col-nombre" title={r.nombre}>{r.nombre}</td>
                  <td className="as-td col-ap" title={r.ap}>{r.ap}</td>
                  <td className="as-td col-am" title={r.am}>{r.am}</td>

                  <td className="as-td col-lugar" title={lugarText}>{lugarText}</td>

                  <td className="as-td col-as">
                    <Toggle
                      checked={r.presente}
                      disabled={disablePresente}
                      onChange={(v) => onTogglePresente(r, v)}
                      title={disablePresente ? "No disponible si DECLINO" : "Marcar como presente"}
                    />
                  </td>

                  <td className="as-td col-dec">
                    <Toggle
                      checked={r.declino}
                      disabled={disableDeclino}
                      onChange={(v) => onToggleDeclino(r, v)}
                      title={disableDeclino ? "Desmarca PRESENTE primero" : "Marcar como declino"}
                    />
                  </td>
                </tr>
              );
            })}

            {rows.length === 0 && (
              <tr>
                <td className="as-td" colSpan={colSpan}></td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
