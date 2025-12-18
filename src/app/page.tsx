// src/app/page.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import "./components/asistencia/styles.css";
import Toast from "./components/asistencia/Toast";
import type { AsistenteRow } from "./components/asistencia/types";

type PatchOk = { row: AsistenteRow };
type PatchErr = { error?: string };

export default function HomePage() {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<AsistenteRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState("");
  const [lugarAsignado, setLugarAsignado] = useState<string | null>(null);
  const [showLugarCard, setShowLugarCard] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  async function load(query: string) {
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;

    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("q", query);
      params.set("mode", "all");
      params.set("limit", "200");

      const res = await fetch(`/api/asistentes?${params.toString()}`, {
        cache: "no-store",
        signal: ac.signal,
      });
      if (!res.ok) throw new Error("Error al cargar");
      const data = await res.json();

      setRows((data.rows ?? []) as AsistenteRow[]);
    } catch (e: unknown) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      console.error(e);
      setToast("No se pudo cargar la lista.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const query = q.trim();

    if (!query) {
      abortRef.current?.abort();
      setRows([]);
      setLoading(false);
      return;
    }

    const t = setTimeout(() => load(query), 180);
    return () => clearTimeout(t);
  }, [q]);

  // async function togglePresente(row: AsistenteRow, presente: boolean) {
  //   const r: any = row;
  //   try {
  //     if (r.declino && presente) {
  //       setToast("No se puede marcar PRESENTE si está en DECLINÓ.");
  //       return;
  //     }

  //     const res = await fetch(`/api/asistentes/${r.asistente_id}`, {
  //       method: "PATCH",
  //       headers: { "Content-Type": "application/json" },
  //       body: JSON.stringify({ field: "presente", value: presente }),
  //     });

  //     const data = await res.json();
  //     if (!res.ok) {
  //       setToast(data?.error ?? "No se pudo actualizar.");
  //       return;
  //     }

  //     const updated = data.row as any;

  //     setRows((prev) =>
  //       prev.map((x: any) => (x.asistente_id === updated.asistente_id ? { ...x, ...updated } : x))
  //     );

  //     if (presente) {
  //       setLugarAsignado(updated?.lugar ?? null);
  //       setShowLugarCard(true);
  //     }

  //     setToast(presente ? "Marcado como presente." : "Marcado como pendiente.");
  //   } catch (e) {
  //     console.error(e);
  //     setToast("No se pudo actualizar.");
  //   }
  // }

  async function togglePresente(row: AsistenteRow, presente: boolean) {
    try {
      if (row.declino && presente) {
        setToast("No se puede marcar PRESENTE si está en DECLINÓ.");
        return;
      }

      const res = await fetch(`/api/asistentes/${row.asistente_id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ field: "presente", value: presente }),
      });

      const data: PatchOk | PatchErr = await res.json();

      if (!res.ok) {
        setToast(("error" in data && data.error) ? data.error : "No se pudo actualizar.");
        return;
      }

      const updated = (data as PatchOk).row;

      setRows((prev) =>
        prev.map((x) => (x.asistente_id === updated.asistente_id ? { ...x, ...updated } : x))
      );

      if (presente) {
        setLugarAsignado(updated.lugar ?? null);
        setShowLugarCard(true);
      }

      setToast(presente ? "Marcado como presente." : "Marcado como pendiente.");
    } catch (e) {
      console.error(e);
      setToast("No se pudo actualizar.");
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        margin: 0,
        color: "var(--txt)",
        background:
          "radial-gradient(1200px 700px at 30% -10%, #14355b 0%, transparent 60%), linear-gradient(180deg, var(--bg1), var(--bg2))",
      }}
    >
      <div className="as-wrap">
        <div className="as-searchCard">
          <div className="as-searchLabel">BUSCAR:</div>
          <div className="as-searchRow">
            <input
              className="as-input"
              type="text"
              placeholder="Escribe nombre o apellidos"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              autoComplete="off"
            />
            <button
              className="as-btn"
              onClick={() => {
                setQ("");
                setToast("Búsqueda limpia.");
              }}
              disabled={!q}
              title="Limpiar búsqueda"
            >
              Limpiar búsqueda
            </button>
          </div>
        </div>

        {showLugarCard && (
          <div className="as-mesaCard">
            <div className="as-mesaCap">Lugar asignado</div>
            <div className="as-mesaVal">{lugarAsignado ?? ""}</div>
          </div>
        )}

        <div style={{ marginTop: 14 }}>
          {loading && (
            <div className="as-meta" style={{ padding: "8px 2px" }}>
              Buscando...
            </div>
          )}

          {!loading && rows.length > 0 && (
            <div className="as-tableCard">
              <div className="as-tableHead">
                <div className="as-meta">Coincidencias: {rows.length}</div>
              </div>

              <div className="as-scroll">
                <table className="as-table">
                  <thead>
                    <tr>
                      <th className="as-th col-grado">GRADO</th>
                      <th className="as-th col-empleo">EMPLEO</th>
                      <th className="as-th col-nombre">NOMBRE</th>
                      <th className="as-th col-ap">APELLIDO PATERNO</th>
                      <th className="as-th col-am">APELLIDO MATERNO</th>
                      <th className="as-th col-as">PRESENTE</th>
                    </tr>
                  </thead>

                  <tbody>
                    {rows.map((row) => {
                      const trClass = `as-tr ${row.presente ? "as-tr-present" : ""}`.trim();

                      return (
                        <tr key={row.asistente_id} className={trClass}>
                          <td className="as-td col-grado">{row.grado ?? ""}</td>
                          <td className="as-td col-empleo">{row.empleo ?? ""}</td>
                          <td className="as-td col-nombre">{row.nombre ?? ""}</td>
                          <td className="as-td col-ap">{row.ap ?? ""}</td>
                          <td className="as-td col-am">{row.am ?? ""}</td>

                          <td className="as-td col-as">
                            <label className="as-toggle" title={row.presente ? "Presente" : "Pendiente"}>
                              <input
                                type="checkbox"
                                checked={!!row.presente}
                                onChange={(e) => togglePresente(row, e.target.checked)}
                              />
                              <span className="as-track">
                                <span className="as-knob" />
                              </span>
                            </label>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      <Toast msg={toast} />
    </main>
  );
}
