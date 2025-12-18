// src/app/components/asistencia/Toggle.tsx
"use client";

export default function Toggle({
  checked,
  onChange,
  title,
  disabled = false,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  title?: string;
  disabled?: boolean;
}) {
  return (
    <label
      className="as-toggle"
      title={title ?? "Marcar"}
      style={disabled ? { opacity: 0.55, cursor: "not-allowed" } : undefined}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="as-track">
        <span className="as-knob" />
      </span>
    </label>
  );
}
