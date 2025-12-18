"use client";

import { useEffect, useRef, useState } from "react";
import "../components/asistencia/styles.css";
import Toast from "../components/asistencia/Toast";
import AsistentesTable from "../components/asistencia/AsistentesTable";
import type { AsistenteRow } from "../components/asistencia/types";
import MensajeNovedadesModal from "../components/asistencia/MensajeNovedadesModal";

type Mode = "all" | "present" | "pending" | "decline";
type SexoFilter = "ALL" | "HOMBRE" | "MUJER";
type Stats = { total: number; presentes: number; pendientes: number; declino: number };
type StatsBySexo = { HOMBRE: Stats; MUJER: Stats; };

export default function AdminPage() {
  const [unlocked, setUnlocked] = useState(false);
  const [pin, setPin] = useState("");

  const [q, setQ] = useState("");
  const [mode, setMode] = useState<Mode>("all");
  const [sexo, setSexo] = useState<SexoFilter>("ALL");

  const [rows, setRows] = useState<AsistenteRow[]>([]);
  const [stats, setStats] = useState<Stats>({ total: 0, presentes: 0, pendientes: 0, declino: 0 });

  const [statsBySexo, setStatsBySexo] = useState<StatsBySexo>({
    HOMBRE: { total: 0, presentes: 0, pendientes: 0, declino: 0 },
    MUJER: { total: 0, presentes: 0, pendientes: 0, declino: 0 },
  });

  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState("");
  const [showMsg, setShowMsg] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const importPinRef = useRef<string | null>(null);

  useEffect(() => {
    const ok = sessionStorage.getItem("admin_unlocked") === "1";
    if (ok) setUnlocked(true);
  }, []);

  function askPin(actionLabel: string): string | null {
    const p = window.prompt(`CONFIRMA PIN: ${actionLabel}`, "");
    if (!p) return null;
    return p.trim();
  }

  async function validatePin() {
    try {
      const res = await fetch("/api/admin/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const data = await res.json();
      if (data?.ok) {
        sessionStorage.setItem("admin_unlocked", "1");
        setUnlocked(true);
        setToast("Acceso concedido.");
      } else {
        setToast("PIN incorrecto.");
      }
    } catch (e) {
      console.error(e);
      setToast("No se pudo validar el PIN.");
    }
  }

  async function load() {
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;

    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      params.set("mode", mode);
      params.set("sexo", sexo);
      params.set("limit", "500");

      const res = await fetch(`/api/asistentes?${params.toString()}`, {
        cache: "no-store",
        signal: ac.signal,
      });
      if (!res.ok) throw new Error("Error al cargar");

      const data = await res.json();

      setRows((data.rows ?? []) as AsistenteRow[]);
      setStats((data.stats ?? { total: 0, presentes: 0, pendientes: 0, declino: 0 }) as Stats);
      setStatsBySexo(
        (data.statsBySexo ?? {
          HOMBRE: { total: 0, presentes: 0, pendientes: 0, declino: 0 },
          MUJER: { total: 0, presentes: 0, pendientes: 0, declino: 0 },
        }) as StatsBySexo
      );
    } catch (e: unknown) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      console.error(e);
      setToast("No se pudo cargar la lista.");
    } finally {
      setLoading(false);
    }
  }

  async function importCsv() {
    const p = askPin("IMPORTAR CSV")
    if (!p) return;

    importPinRef.current = p;
    fileRef.current?.click();
  }

  async function exportCsv() {
    try {
      const res = await fetch("/api/admin/export-asistentes", { method: "POST" });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setToast(data?.error ?? "No se pudo exportar.");
        return;
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = url;
      a.download = "asistentes_export.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();

      window.URL.revokeObjectURL(url);

      setToast("CSV exportado.");
    } catch (e) {
      console.error(e);
      setToast("Error al exportar.");
    }
  }

  useEffect(() => {
    if (!unlocked) return;
    const t = setTimeout(() => load(), 150);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlocked, q, mode, sexo]);

  async function patchEvento(row: AsistenteRow, field: "presente" | "declino", value: boolean) {
    try {
      const res = await fetch(`/api/asistentes/${row.asistente_id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ field, value }),
      });

      const data = await res.json();
      if (!res.ok) {
        setToast(data?.error ?? "No se pudo actualizar.");
        return;
      }

      const updated = data.row as { asistente_id: number; presente: boolean; declino: boolean };

      setRows((prev) =>
        prev.map((r) =>
          r.asistente_id === updated.asistente_id
            ? { ...r, presente: !!updated.presente, declino: !!updated.declino }
            : r
        )
      );

      await load();

      setToast("Actualizado.");
    } catch (e) {
      console.error(e);
      setToast("No se pudo actualizar.");
    }
  }

  async function togglePresente(row: AsistenteRow, presente: boolean) {
    if (row.declino && presente) {
      setToast("No se puede marcar PRESENTE si está en DECLINÓ.");
      return;
    }
    await patchEvento(row, "presente", presente);
  }

  async function toggleDeclino(row: AsistenteRow, declino: boolean) {
    if (row.presente && declino) {
      setToast("desmarca PRESENTE antes de marcar DECLINÓ.");
      return;
    }
    await patchEvento(row, "declino", declino);
  }

  async function resetAsistencia() {
    if (!confirm("¿Reiniciar asistencia?")) return;

    const p = askPin("REINICIAR ASISTENCIA");
    if (!p) return;

    try {
      const res = await fetch("/api/asistentes/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: p }),
      });

      const data = await res.json();
      if (!res.ok) {
        setToast(data?.error ?? "No se pudo reiniciar.");
        return;
      }

      setToast("Asistencia reiniciada.");
      await load();
    } catch (e) {
      console.error(e);
      setToast("No se pudo reiniciar.");
    }
  }

  async function resetHard() {
    if (!confirm("Limpiar Registros: borrará TODO (irreversible)")) return;

    const p = askPin("LIMPIAR REGISTROS");
    if (!p) return;

    try {
      const res = await fetch("/api/admin/reset-hard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: p }),
      });

      const data = await res.json();
      if (!res.ok) {
        setToast(data?.error ?? "No se pudo ejecutar Limpiar Registros.");
        return;
      }

      setToast("Limpiar Registros completada. Ya puedes importar CSV.");
      await load();
    } catch (e) {
      console.error(e);
      setToast("Error al ejecutar Limpiar Registros.");
    }
  }

  const pillPresentOn = mode === "present";
  const pillPendingOn = mode === "pending";
  const pillDeclineOn = mode === "decline";

  if (!unlocked) {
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
            <div className="as-searchLabel">ADMIN (PIN)</div>
            <div className="as-searchRow">
              <input
                className="as-input"
                type="password"
                placeholder="Ingresa el PIN"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                autoComplete="off"
                data-lpignore="true"
                data-1p-ignore="true"
                data-bwignore="true"
              />
              <button className="as-btn" onClick={validatePin}>
                Entrar
              </button>
            </div>
          </div>
        </div>
        <Toast msg={toast} />
      </main>
    );
  }

  const sumParts = stats.presentes + stats.pendientes + stats.declino;
  const totalMismatch = stats.total !== sumParts;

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
        <div className="as-top">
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

              <select
                className="as-input"
                value={sexo}
                onChange={(e) => setSexo(e.target.value as SexoFilter)}
                title="Filtrar por sexo"
                style={{ maxWidth: 180 }}
              >
                <option value="ALL">Filtrar sexo</option>
                <option value="HOMBRE">HOMBRE</option>
                <option value="MUJER">MUJER</option>
              </select>

              <span
                className={`as-pill ${pillPresentOn ? "as-pill-on-present" : ""}`}
                onClick={() => setMode((m) => (m === "present" ? "all" : "present"))}
              >
                Sólo presentes
              </span>

              <span
                className={`as-pill ${pillPendingOn ? "as-pill-on-pending" : ""}`}
                onClick={() => setMode((m) => (m === "pending" ? "all" : "pending"))}
              >
                Sólo pendientes
              </span>

              <span
                className={`as-pill ${pillDeclineOn ? "as-pill-on-decline" : ""}`}
                onClick={() => setMode((m) => (m === "decline" ? "all" : "decline"))}
              >
                Sólo declinó
              </span>

              <button className="as-btn" onClick={() => setShowMsg(true)}>
                Mensaje de novedades
              </button>

              <button className="as-btn" onClick={importCsv}>
                Importar CSV
              </button>

              <button className="as-btn" onClick={exportCsv}>
                Exportar CSV
              </button>
              
              <button className="as-btn as-btn-danger" onClick={resetAsistencia}>
                Reiniciar asistencia
              </button>

              <button className="as-btn as-btn-danger" onClick={resetHard}>
                Limpiar registros
              </button>
            </div>
          </div>

          <div className="as-stats">
            <div className="as-stat">
              <div className="cap as-cap-total">TOTAL</div>
              <div className="val">{stats.total}</div>
              <div className="as-sub as-subWrap" style={{ fontSize: 12, opacity: 0.85, marginTop: 6 }}>
                <div className="as-subChip as-sub-h">HOMBRES: {statsBySexo.HOMBRE.total}</div>
                <div className="as-subChip as-sub-m">MUJERES: {statsBySexo.MUJER.total}</div>
              </div>
            </div>
            <div className="as-stat">
              <div className="cap as-cap-present">PRESENTES</div>
              <div className="val">{stats.presentes}</div>
              <div className="as-sub as-subWrap" style={{ fontSize: 12, opacity: 0.85, marginTop: 6 }}>
                <div className="as-subChip as-sub-h">HOMBRES: {statsBySexo.HOMBRE.presentes}</div>
                <div className="as-subChip as-sub-m">MUJERES: {statsBySexo.MUJER.presentes}</div>
              </div>
            </div>
            <div className="as-stat">
              <div className="cap as-cap-pending">PENDIENTES</div>
              <div className="val">{stats.pendientes}</div>
              <div className="as-sub as-subWrap" style={{ fontSize: 12, opacity: 0.85, marginTop: 6 }}>
                <div className="as-subChip as-sub-h">HOMBRES: {statsBySexo.HOMBRE.pendientes}</div>
                <div className="as-subChip as-sub-m">MUJERES: {statsBySexo.MUJER.pendientes}</div>
              </div>
            </div>
            <div className="as-stat">
              <div className="cap as-cap-decline">DECLINO</div>
              <div className="val">{stats.declino}</div>
              <div className="as-sub as-subWrap" style={{ fontSize: 12, opacity: 0.85, marginTop: 6 }}>
                <div className="as-subChip as-sub-h">HOMBRES: {statsBySexo.HOMBRE.declino}</div>
                <div className="as-subChip as-sub-m">MUJERES: {statsBySexo.MUJER.declino}</div>
              </div>
            </div>
          </div>
        </div>

        {totalMismatch && (
          <div className="as-meta" style={{ paddingTop: 6, opacity: 0.9 }}>
            ⚠️ CUADRE: TOTAL({stats.total}) ≠ PRESENTES({stats.presentes}) + PENDIENTES({stats.pendientes}) + DECLINO({stats.declino})
            {" "}→ SUMA({sumParts})
          </div>
        )}

        <div className="as-tableCard">
          <div className="as-tableHead">
            <div className="as-meta">
              Registros visibles: {rows.length} / {stats.total}
            </div>
            <div className="as-meta">
              Filtro:{" "}
              {mode === "present"
                ? "solo presentes"
                : mode === "pending"
                ? "solo pendientes"
                : mode === "decline"
                ? "solo declino"
                : "todos"}
              {" • Sexo: "}
              {sexo === "ALL" ? "TODOS" : sexo}
              {loading ? " • Cargando..." : ""}
            </div>
          </div>

          <div style={{ padding: 0 }}>
            <AsistentesTable
              rows={rows}
              onTogglePresente={togglePresente}
              onToggleDeclino={toggleDeclino}
            />
          </div>
        </div>
      </div>

      <Toast msg={toast} />

      <MensajeNovedadesModal open={showMsg} onClose={() => setShowMsg(false)} />
      
      <input
        ref={fileRef}
        type="file"
        accept=".csv,text/csv"
        style={{ display: "none" }}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;

          const p = importPinRef.current;
          importPinRef.current = null;
          if (!p) {
            setToast("PIN no disponible. Intenta de nuevo");

            return;
          }

          const fd = new FormData();
          fd.append("pin", p);
          fd.append("file", file);

          try {
            const res = await fetch("/api/admin/import-asistentes", {
              method: "POST",
              body: fd,
            });
            const data = await res.json();

            if (!res.ok) {
              setToast(data?.error ?? "No se pudo importar.");
              return;
            }

            const inserted = data?.result?.inserted ?? 0;
            const skipped = data?.result?.skipped ?? 0;
            const errors = data?.result?.errors ?? [];
            console.log("IMPORT ERRORS:", errors);

            if (errors.length) {
              setToast(`Import falló filas. Ej: fila ${errors[0].row}: ${errors[0].reason}`);
              return;
            }
            setToast(`Import OK. Insertados=${inserted}, Omitidos=${skipped}, Errores=${errors.length}`);

            await load();
          } catch (err) {
            console.error(err);
            setToast("Error al importar.");
          }
        }}
      />
    </main>
  );
}
