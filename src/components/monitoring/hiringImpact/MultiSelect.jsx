import { useEffect, useMemo, useRef, useState } from "react";

const FB = "#1877F2";
const NONE = "__NONE__";

export const optLabel = (k) => (k === NONE ? "(Blank)" : k);

// Dropdown with a checkbox per option. Empty selection means "All".
// options: [{ key, count }]   value: string[]   onChange: (string[]) => void
export default function MultiSelect({
  ui,
  label,
  options = [],
  value,
  onChange,
  width = 170,
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef(null);

  // Close when clicking outside
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return options;
    return options.filter((o) => optLabel(o.key).toLowerCase().includes(term));
  }, [options, q]);

  const toggle = (key) =>
    onChange(
      value.includes(key) ? value.filter((k) => k !== key) : [...value, key],
    );

  const text =
    value.length === 0
      ? "All"
      : value.length === 1
        ? optLabel(value[0])
        : `${value.length} selected`;
  const active = value.length > 0;

  return (
    <div ref={ref} style={{ position: "relative", width }}>
      <label
        style={{
          fontSize: "0.67rem",
          fontWeight: 700,
          textTransform: "uppercase",
          letterSpacing: "0.06em",
          color: ui.textMuted,
          display: "block",
          marginBottom: 4,
        }}
      >
        {label}
      </label>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          background: ui.inputBg,
          border: `1px solid ${active ? FB : ui.cardBorder}`,
          borderRadius: 7,
          padding: "6px 10px",
          fontSize: "0.8rem",
          color: active ? FB : ui.textPrimary,
          fontWeight: active ? 700 : 500,
          cursor: "pointer",
          textAlign: "left",
        }}
      >
        <span
          style={{
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {text}
        </span>
        <span style={{ fontSize: "0.6rem", color: ui.textMuted }}>
          {open ? "▲" : "▼"}
        </span>
      </button>

      {open && (
        <div
          style={{
            position: "absolute",
            top: "100%",
            left: 0,
            marginTop: 4,
            minWidth: Math.max(width, 220),
            maxWidth: 320,
            background: ui.cardBg,
            border: `1px solid ${ui.cardBorder}`,
            borderRadius: 8,
            boxShadow: "0 8px 22px rgba(0,0,0,0.45)",
            zIndex: 40,
            padding: 6,
          }}
        >
          {options.length > 8 && (
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search…"
              style={{
                width: "100%",
                boxSizing: "border-box",
                background: ui.inputBg,
                border: `1px solid ${ui.cardBorder}`,
                borderRadius: 6,
                padding: "5px 8px",
                fontSize: "0.75rem",
                color: ui.textPrimary,
                outline: "none",
                marginBottom: 6,
              }}
            />
          )}

          <div style={{ maxHeight: 240, overflowY: "auto" }}>
            {shown.length === 0 && (
              <div
                style={{
                  padding: "8px 10px",
                  fontSize: "0.75rem",
                  color: ui.textMuted,
                }}
              >
                No options
              </div>
            )}
            {shown.map((o) => (
              <label
                key={o.key}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "5px 8px",
                  borderRadius: 6,
                  fontSize: "0.78rem",
                  color: ui.textPrimary,
                  cursor: "pointer",
                  background: value.includes(o.key) ? `${FB}18` : "transparent",
                }}
              >
                <input
                  type="checkbox"
                  checked={value.includes(o.key)}
                  onChange={() => toggle(o.key)}
                  style={{ accentColor: FB, cursor: "pointer" }}
                />
                <span style={{ flex: 1, minWidth: 0, wordBreak: "break-word" }}>
                  {optLabel(o.key)}
                </span>
                {o.count != null && (
                  <span style={{ fontSize: "0.68rem", color: ui.textMuted }}>
                    {o.count.toLocaleString()}
                  </span>
                )}
              </label>
            ))}
          </div>

          {active && (
            <button
              type="button"
              onClick={() => onChange([])}
              style={{
                marginTop: 6,
                width: "100%",
                background: "transparent",
                border: `1px solid ${ui.cardBorder}`,
                borderRadius: 6,
                padding: "4px 8px",
                fontSize: "0.72rem",
                color: ui.textSub,
                cursor: "pointer",
              }}
            >
              Clear ({value.length})
            </button>
          )}
        </div>
      )}
    </div>
  );
}
