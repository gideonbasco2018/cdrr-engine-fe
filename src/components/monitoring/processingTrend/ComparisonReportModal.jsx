// src/components/monitoring/processingTrend/ComparisonReportModal.jsx
// Pick two years, preview the comparison PDF, then download it.
import { useEffect, useRef, useState } from "react";
import { getProcessingTrend } from "../../../api/monitoring";

// 12 months of { received, released } for one year, using the page filters
async function fetchYear(year, sharedParams) {
  const res = await getProcessingTrend({
    ...sharedParams,
    group_by: "month",
    years: [year],
    date_from: null,
    date_to: null,
  });
  const rows = Array.from({ length: 12 }, () => ({ received: 0, released: 0 }));
  (res.data || []).forEach((d) => {
    const m = Number(String(d.period).slice(5, 7));
    if (m >= 1 && m <= 12)
      rows[m - 1] = { received: d.received_count, released: d.released_count };
  });
  return rows;
}

export default function ComparisonReportModal({
  ui,
  darkMode,
  sharedParams,
  filterText,
  yearOptions, // numbers, newest first
  onClose,
}) {
  const thisYear = new Date().getFullYear();
  const [yearA, setYearA] = useState(thisYear - 1);
  const [yearB, setYearB] = useState(thisYear);
  const [sameMonths, setSameMonths] = useState(false);
  const [data, setData] = useState(null); // { rowsA, rowsB }
  const [loading, setLoading] = useState(true);
  const [building, setBuilding] = useState(false);
  const [error, setError] = useState("");
  const [pdfUrl, setPdfUrl] = useState("");
  const docRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // 1) Load both years
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    Promise.all([
      fetchYear(yearA, sharedParams),
      fetchYear(yearB, sharedParams),
    ])
      .then(([rowsA, rowsB]) => !cancelled && setData({ rowsA, rowsB }))
      .catch((e) => {
        if (!cancelled) {
          setData(null);
          setError(e.message || "Failed to load data");
        }
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [yearA, yearB, sharedParams]);

  // 2) Build the PDF for the preview (jsPDF is loaded on demand)
  useEffect(() => {
    if (!data) return undefined;
    let cancelled = false;
    let url = "";
    setBuilding(true);
    import("./buildComparisonPdf")
      .then(({ buildComparisonPdf }) => {
        if (cancelled) return;
        const doc = buildComparisonPdf({
          yearA,
          yearB,
          rowsA: data.rowsA,
          rowsB: data.rowsB,
          sameMonths,
          filterText,
        });
        docRef.current = doc;
        url = URL.createObjectURL(doc.output("blob"));
        setPdfUrl(url);
      })
      .catch((e) => !cancelled && setError(e.message || "Failed to build PDF"))
      .finally(() => !cancelled && setBuilding(false));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [data, sameMonths, filterText, yearA, yearB]);

  const download = () =>
    docRef.current?.save(`CDRR-Comparison-${yearA}-vs-${yearB}.pdf`);

  const sel = {
    padding: "6px 12px",
    borderRadius: 7,
    border: `1px solid ${ui.cardBorder}`,
    background: ui.inputBg,
    color: ui.textPrimary,
    fontSize: "0.82rem",
    outline: "none",
    cursor: "pointer",
  };
  const lbl = {
    fontSize: "0.7rem",
    fontWeight: 600,
    color: ui.textMuted,
    textTransform: "uppercase",
    letterSpacing: "0.04em",
  };
  const busy = loading || building;
  const sameYear = yearA === yearB;

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.6)",
        zIndex: 120,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: ui.cardBg,
          border: `1px solid ${ui.cardBorder}`,
          borderRadius: 12,
          width: "min(1200px, 100%)",
          height: "90vh",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {/* Header + controls */}
        <div
          data-tour="pc-header"
          style={{
            display: "flex",
            alignItems: "flex-end",
            gap: 14,
            flexWrap: "wrap",
            padding: "14px 18px",
            borderBottom: `1px solid ${ui.cardBorder}`,
          }}
        >
          <div style={{ marginRight: "auto" }}>
            <div
              style={{
                fontWeight: 700,
                color: ui.textPrimary,
                fontSize: "1rem",
              }}
            >
              Year Comparison Report
            </div>
            <div style={{ fontSize: "0.72rem", color: ui.textMuted }}>
              Uses the filters currently set on this page. Preview first, then
              download.
            </div>
          </div>

          <div data-tour="pc-years" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={lbl}>Compare</span>
            <select
              value={yearA}
              onChange={(e) => setYearA(Number(e.target.value))}
              style={sel}
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <span style={{ color: ui.textMuted, paddingBottom: 7 }}>vs</span>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={lbl}>With</span>
            <select
              value={yearB}
              onChange={(e) => setYearB(Number(e.target.value))}
              style={sel}
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <label
            data-tour="pc-same"
            title="Only compare the months that both years already have data for"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              fontSize: "0.78rem",
              color: ui.textPrimary,
              paddingBottom: 7,
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={sameMonths}
              onChange={(e) => setSameMonths(e.target.checked)}
            />
            Same months only
          </label>

          <button
            data-tour="pc-download"
            onClick={download}
            disabled={busy || !pdfUrl || sameYear}
            style={{
              padding: "7px 16px",
              borderRadius: 7,
              border: "none",
              fontWeight: 700,
              fontSize: "0.82rem",
              background: busy || !pdfUrl || sameYear ? ui.inputBg : "#ef4444",
              color: busy || !pdfUrl || sameYear ? ui.textMuted : "#fff",
              cursor: busy || !pdfUrl || sameYear ? "not-allowed" : "pointer",
            }}
          >
            ⬇ Download PDF
          </button>
          <button
            data-tour="pc-close"
            onClick={onClose}
            style={{
              background: "none",
              border: "none",
              color: ui.textMuted,
              fontSize: "1.5rem",
              cursor: "pointer",
              paddingBottom: 2,
            }}
            title="Close (Esc)"
          >
            ×
          </button>
        </div>

        {/* Preview */}
        <div
          data-tour="pc-preview"
          style={{
            flex: 1,
            minHeight: 0,
            position: "relative",
            background: darkMode ? "#111" : "#e5e7eb",
            borderRadius: "0 0 12px 12px",
            overflow: "hidden",
          }}
        >
          {sameYear ? (
            <Msg ui={ui}>Pick two different years to compare.</Msg>
          ) : error ? (
            <Msg ui={ui} color="#ef4444">
              {error}
            </Msg>
          ) : pdfUrl ? (
            <iframe
              title="Comparison preview"
              src={pdfUrl}
              style={{
                width: "100%",
                height: "100%",
                border: "none",
                opacity: busy ? 0.4 : 1,
                transition: "opacity 0.2s",
              }}
            />
          ) : null}
          {busy && !sameYear && !error && (
            <Msg ui={ui} overlay>
              {loading ? "Loading data…" : "Building preview…"}
            </Msg>
          )}
        </div>
      </div>
    </div>
  );
}

function Msg({ ui, children, color, overlay }) {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: color || ui.textMuted,
        fontSize: "0.9rem",
        pointerEvents: "none",
        ...(overlay ? {} : {}),
      }}
    >
      {children}
    </div>
  );
}
