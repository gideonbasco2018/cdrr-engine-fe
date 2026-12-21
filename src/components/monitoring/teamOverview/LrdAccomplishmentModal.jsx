// src/components/monitoring/teamOverview/LrdAccomplishmentModal.jsx
//
// READ-ONLY report opened from Team Overview.
// Per team, computed from the EVALUATORS' output:
//   1) Range (default Jan 1 – Nov 30): received vs accomplished, total and
//      per accomplishment type / application type, as line graphs (monthly).
//   2) Supervisor periods (default Jul 8 – Nov 8 and Nov 9 – Nov 30):
//      accomplished vs received per supervisor / team.
// Every number (and every graph point) opens the list of tasks behind it.

import { useState, useEffect, useMemo, useRef } from "react";
import { getLrdAccomplishment } from "../../../api/targetAssignments";
import { exportLrdExcel, exportLrdPdf } from "./lrdExport.js";
import LrdTasksModal from "./LrdTasksModal.jsx";

const TYPE_COLORS = {
  CDR: "#3b82f6",
  Variation: "#f59e0b",
  "Cert - COPP": "#22c55e",
  GLE: "#a855f7",
  Others: "#9ca3af",
};
const RECEIVED_COLOR = "#f59e0b";
const ACCOMPLISHED_COLOR = "#22c55e";

const DEFAULT_PARAMS = {
  dateFrom: "2026-01-01",
  dateTo: "2026-11-30",
  p1From: "2026-07-08",
  p1To: "2026-11-08",
  p2From: "2026-11-09",
  p2To: "2026-11-30",
};

const fmtMonth = (m) => {
  const [y, mo] = m.split("-").map(Number);
  return new Date(y, mo - 1, 1).toLocaleDateString("en-US", { month: "short" });
};
const fmtMonthLong = (m) => {
  const [y, mo] = m.split("-").map(Number);
  return new Date(y, mo - 1, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
};
const fmtShort = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
};
const periodLabel = (p) => `${fmtShort(p.from)} – ${fmtShort(p.to)}`;
const rate = (acc, rec) => (rec ? `${Math.round((acc / rec) * 100)}%` : "—");

// ── A number that opens the task list. Zero stays plain text. ──
function CountLink({ value, onClick, colors, title, bold }) {
  const n = Number(value) || 0;
  if (!n) return <span>{n.toLocaleString()}</span>;
  return (
    <button
      type="button"
      onClick={onClick}
      title={title || "Show tasks"}
      style={{
        background: "transparent",
        border: "none",
        padding: 0,
        font: "inherit",
        fontWeight: bold ? 800 : "inherit",
        color: colors.selectedBorder,
        cursor: "pointer",
        textDecoration: "underline",
        textUnderlineOffset: 2,
      }}
    >
      {n.toLocaleString()}
    </button>
  );
}

// ── Minimal SVG line chart. onPointClick(series, index) makes points clickable ──
function LineChart({ labels, series, colors, height = 220, onPointClick }) {
  const W = 640;
  const H = height;
  const padL = 46;
  const padR = 16;
  const padT = 16;
  const padB = 30;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const rawMax = Math.max(1, ...series.flatMap((s) => s.values));
  const mag = 10 ** Math.floor(Math.log10(rawMax));
  const niceTop = (Math.ceil((rawMax / mag) * 2) / 2) * mag;
  const top = Math.max(4, Math.ceil(niceTop / 4) * 4);

  const x = (i) => padL + ((i + 0.5) * innerW) / labels.length;
  const y = (v) => padT + innerH - (v / top) * innerH;
  const ticks = [0, 1, 2, 3, 4].map((i) => (top * i) / 4);

  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{ width: "100%", height: "auto", display: "block" }}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={padL}
              x2={W - padR}
              y1={y(t)}
              y2={y(t)}
              stroke={colors.cardBorder}
              strokeWidth={1}
            />
            <text
              x={padL - 6}
              y={y(t) + 3}
              textAnchor="end"
              fontSize={10}
              fill={colors.textTertiary}
            >
              {t.toLocaleString()}
            </text>
          </g>
        ))}
        {labels.map((l, i) => (
          <text
            key={l}
            x={x(i)}
            y={H - 10}
            textAnchor="middle"
            fontSize={10}
            fill={colors.textSecondary}
          >
            {l}
          </text>
        ))}
        {series.map((s) => (
          <g key={s.name}>
            <polyline
              fill="none"
              stroke={s.color}
              strokeWidth={2}
              strokeDasharray={s.dashed ? "5 4" : undefined}
              points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
            />
            {s.values.map((v, i) => {
              const clickable = !!onPointClick && v > 0;
              return (
                <g key={i}>
                  <circle
                    cx={x(i)}
                    cy={y(v)}
                    r={clickable ? 4.5 : 3.5}
                    fill={s.color}
                    style={{ cursor: clickable ? "pointer" : "default" }}
                    onClick={() => clickable && onPointClick(s, i)}
                  >
                    <title>{`${s.name} — ${labels[i]}: ${v.toLocaleString()}${
                      clickable ? " (click to see tasks)" : ""
                    }`}</title>
                  </circle>
                  {labels.length <= 3 && (
                    <text
                      x={x(i)}
                      y={y(v) - 8}
                      textAnchor="middle"
                      fontSize={10}
                      fontWeight={700}
                      fill={s.color}
                    >
                      {v.toLocaleString()}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        ))}
      </svg>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "0.8rem",
          justifyContent: "center",
          marginTop: 4,
        }}
      >
        {series.map((s) => (
          <span
            key={s.name}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 5,
              fontSize: "0.68rem",
              color: colors.textSecondary,
            }}
          >
            <span
              style={{
                width: 16,
                height: 0,
                borderTop: `2px ${s.dashed ? "dashed" : "solid"} ${s.color}`,
              }}
            />
            {s.name}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function LrdAccomplishmentModal({ colors, darkMode, onClose }) {
  const [params, setParams] = useState(DEFAULT_PARAMS); // what is typed
  const [applied, setApplied] = useState(DEFAULT_PARAMS); // what the data used
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [scope, setScope] = useState("all"); // "all" | unit_id (string)
  const [metric, setMetric] = useState("accomplished"); // per-type chart
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [drill, setDrill] = useState(null);
  const exportRef = useRef(null);

  const load = async (p) => {
    setLoading(true);
    setError(null);
    try {
      const res = await getLrdAccomplishment(p);
      setData(res);
      setApplied(p);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(DEFAULT_PARAMS);
  }, []);

  // Escape closes this modal, unless the task list is open on top of it
  useEffect(() => {
    if (drill) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, drill]);

  // close the export menu when clicking outside of it
  useEffect(() => {
    if (!showExportMenu) return;
    const onDown = (e) => {
      if (exportRef.current && !exportRef.current.contains(e.target))
        setShowExportMenu(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [showExportMenu]);

  const runExport = async (kind) => {
    if (!data) return;
    setShowExportMenu(false);
    setExporting(true);
    try {
      if (kind === "pdf") await exportLrdPdf(data);
      else await exportLrdExcel(data);
    } catch (err) {
      console.error("LRD export failed:", err);
      setError(`Failed to export ${kind === "pdf" ? "PDF" : "Excel"}.`);
    } finally {
      setExporting(false);
    }
  };

  const scopeTeam =
    data && scope !== "all"
      ? data.teams.find((t) => String(t.unit_id) === scope)
      : null;
  const scoped = data ? (scopeTeam ?? data.overall) : null;
  const scopeName = scopeTeam ? scopeTeam.unit_name : "All teams";
  const scopeUnitId = scopeTeam ? scopeTeam.unit_id : null;

  const monthLabels = (data?.months || []).map(fmtMonth);

  // Open the task list behind a number
  const drillTo = ({
    metric: m,
    unitId = null,
    unitName = "All teams",
    bucket,
    appType,
    month,
    period,
  }) => {
    const parts = [];
    if (bucket) parts.push(bucket);
    if (appType) parts.push(`App type: ${appType}`);
    if (month) parts.push(fmtMonthLong(month));
    if (period) {
      const p = data.periods.find((x) => x.key === period);
      parts.push(`Period ${p ? periodLabel(p) : period}`);
    } else if (!month) {
      parts.push(`${fmtShort(data.range.from)} – ${fmtShort(data.range.to)}`);
    }
    setDrill({
      metric: m,
      unitId,
      unitName,
      bucket,
      appType,
      month,
      period,
      subtitle: parts.join(" · "),
    });
  };

  // ── Styles ──
  const card = {
    border: `1px solid ${colors.cardBorder}`,
    borderRadius: 10,
    background: colors.cardBg,
    padding: "0.8rem 1rem",
  };
  const h = {
    fontSize: "0.8rem",
    fontWeight: 700,
    color: colors.textPrimary,
    marginBottom: "0.5rem",
  };
  const th = {
    padding: "6px 10px",
    textAlign: "right",
    fontSize: "0.7rem",
    color: colors.textSecondary,
    whiteSpace: "nowrap",
  };
  const td = {
    padding: "6px 10px",
    textAlign: "right",
    fontSize: "0.78rem",
    color: colors.textSecondary,
    borderTop: `1px solid ${colors.cardBorder}`,
  };
  const tdName = { ...td, textAlign: "left", color: colors.textPrimary };
  const input = {
    padding: "3px 6px",
    fontSize: "0.72rem",
    borderRadius: 6,
    border: `1px solid ${colors.cardBorder}`,
    background: colors.cardBg,
    color: colors.textPrimary,
  };
  const btn = (active) => ({
    padding: "4px 11px",
    borderRadius: 9999,
    border: `1px solid ${active ? colors.selectedBorder : colors.cardBorder}`,
    background: active ? colors.selectedBorder : "transparent",
    color: active ? "#fff" : colors.textSecondary,
    fontSize: "0.68rem",
    fontWeight: 700,
    cursor: "pointer",
  });

  const setP = (key) => (e) =>
    setParams((prev) => ({ ...prev, [key]: e.target.value }));

  const dateField = (label, key) => (
    <label
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 2,
        fontSize: "0.62rem",
        color: colors.textTertiary,
      }}
    >
      {label}
      <input
        type="date"
        value={params[key]}
        onChange={setP(key)}
        style={input}
      />
    </label>
  );

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.55)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
        backdropFilter: "blur(4px)",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: colors.pageBg,
          border: `1px solid ${colors.cardBorder}`,
          borderRadius: 12,
          width: 1250,
          maxWidth: "96vw",
          maxHeight: "92vh",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "0.75rem",
            padding: "0.8rem 1rem",
            borderBottom: `1px solid ${colors.cardBorder}`,
            background: colors.cardBg,
          }}
        >
          <div>
            <div
              style={{
                fontSize: "0.92rem",
                fontWeight: 700,
                color: colors.textPrimary,
              }}
            >
              📈 LRD Accomplishment vs Received
            </div>
            <div style={{ fontSize: "0.7rem", color: colors.textTertiary }}>
              Per team · computed from the evaluators' output · click a number
              or a point to see the tasks
            </div>
          </div>
          <div
            data-tour="lr-controls"
            style={{
              display: "flex",
              gap: "0.5rem",
              alignItems: "flex-end",
              flexWrap: "wrap",
            }}
          >
            {dateField("Range from", "dateFrom")}
            {dateField("Range to", "dateTo")}
            {dateField("Period 1 from", "p1From")}
            {dateField("Period 1 to", "p1To")}
            {dateField("Period 2 from", "p2From")}
            {dateField("Period 2 to", "p2To")}
            <button
              data-tour="lr-apply"
              onClick={() => load(params)}
              disabled={loading}
              style={{
                ...btn(true),
                padding: "6px 14px",
                opacity: loading ? 0.6 : 1,
              }}
            >
              {loading ? "Loading…" : "Apply"}
            </button>

            {/* Export (PDF or Excel) */}
            <div ref={exportRef} data-tour="lr-export" style={{ position: "relative", zIndex: 20 }}>
              <button
                type="button"
                onClick={() => setShowExportMenu((v) => !v)}
                disabled={!data || loading || exporting}
                style={{
                  ...btn(false),
                  padding: "6px 14px",
                  color: colors.textPrimary,
                  opacity: !data || loading || exporting ? 0.6 : 1,
                }}
              >
                {exporting ? "Exporting…" : "⬇ Export ▾"}
              </button>
              {showExportMenu && (
                <div
                  style={{
                    position: "absolute",
                    top: "100%",
                    right: 0,
                    marginTop: 4,
                    minWidth: 190,
                    background: colors.cardBg,
                    border: `1px solid ${colors.cardBorder}`,
                    borderRadius: 8,
                    boxShadow: "0 6px 18px rgba(0,0,0,0.25)",
                    padding: "0.3rem",
                  }}
                >
                  {[
                    {
                      k: "pdf",
                      icon: "📄",
                      label: "PDF",
                      desc: "Charts + tables",
                    },
                    {
                      k: "excel",
                      icon: "📊",
                      label: "Excel",
                      desc: "Editable sheets",
                    },
                  ].map((o) => (
                    <button
                      key={o.k}
                      type="button"
                      onClick={() => runExport(o.k)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        width: "100%",
                        textAlign: "left",
                        padding: "6px 8px",
                        borderRadius: 6,
                        border: "none",
                        background: "transparent",
                        color: colors.textPrimary,
                        cursor: "pointer",
                      }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.background = colors.rowHover)
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.background = "transparent")
                      }
                    >
                      <span style={{ fontSize: "1.1rem" }}>{o.icon}</span>
                      <span>
                        <div style={{ fontSize: "0.76rem", fontWeight: 700 }}>
                          {o.label}
                        </div>
                        <div
                          style={{
                            fontSize: "0.64rem",
                            color: colors.textTertiary,
                          }}
                        >
                          {o.desc}
                        </div>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              data-tour="lr-close"
              onClick={onClose}
              style={{
                width: 28,
                height: 28,
                borderRadius: 6,
                border: `1px solid ${colors.cardBorder}`,
                background: "transparent",
                color: colors.textTertiary,
                cursor: "pointer",
              }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* Body */}
        <div
          style={{
            flex: 1,
            overflow: "auto",
            padding: "1rem",
            display: "flex",
            flexDirection: "column",
            gap: "1rem",
            opacity: loading ? 0.6 : 1,
            transition: "opacity 0.15s",
          }}
        >
          {error && (
            <div style={{ color: "#dc2626", fontSize: "0.8rem" }}>
              ⚠️ {error}
            </div>
          )}
          {loading && !data && (
            <div
              style={{
                textAlign: "center",
                color: colors.textTertiary,
                fontSize: "0.82rem",
                padding: "2rem",
              }}
            >
              Loading report…
            </div>
          )}

          {data && scoped && (
            <>
              {data.unmapped_app_types.length > 0 && (
                <div
                  style={{
                    ...card,
                    borderColor: "#f59e0b",
                    fontSize: "0.72rem",
                    color: colors.textSecondary,
                  }}
                >
                  ⚠️ These app types are not mapped to CDR / Variation / Cert -
                  COPP / GLE and are counted under "Others":{" "}
                  <b>{data.unmapped_app_types.join(", ")}</b>
                </div>
              )}

              {/* ── Section 1: range (Jan – Nov) ── */}
              <div style={card}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "0.5rem",
                    marginBottom: "0.6rem",
                  }}
                >
                  <div style={{ ...h, marginBottom: 0 }}>
                    {fmtShort(data.range.from)} – {fmtShort(data.range.to)} ·{" "}
                    {scopeName}
                  </div>
                  <select
                    data-tour="lr-team"
                    value={scope}
                    onChange={(e) => setScope(e.target.value)}
                    style={{ ...input, maxWidth: 360 }}
                  >
                    <option value="all">All teams</option>
                    {data.teams.map((t) => (
                      <option key={t.unit_id} value={String(t.unit_id)}>
                        {t.unit_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div
                  data-tour="lr-charts"
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(420px, 1fr))",
                    gap: "1rem",
                  }}
                >
                  <div>
                    <div style={{ ...h, fontSize: "0.72rem" }}>
                      All authorizations — received vs accomplished
                    </div>
                    <LineChart
                      labels={monthLabels}
                      colors={colors}
                      onPointClick={(s, i) =>
                        drillTo({
                          metric: s.metric,
                          unitId: scopeUnitId,
                          unitName: scopeName,
                          month: data.months[i],
                        })
                      }
                      series={[
                        {
                          name: "Received",
                          metric: "received",
                          color: RECEIVED_COLOR,
                          dashed: true,
                          values: scoped.monthly.map((m) => m.received),
                        },
                        {
                          name: "Accomplished",
                          metric: "accomplished",
                          color: ACCOMPLISHED_COLOR,
                          values: scoped.monthly.map((m) => m.accomplished),
                        },
                      ]}
                    />
                  </div>
                  <div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: "0.5rem",
                      }}
                    >
                      <div
                        style={{ ...h, fontSize: "0.72rem", marginBottom: 0 }}
                      >
                        Per accomplishment type
                      </div>
                      <div style={{ display: "flex", gap: 4 }}>
                        <button
                          onClick={() => setMetric("accomplished")}
                          style={btn(metric === "accomplished")}
                        >
                          Accomplished
                        </button>
                        <button
                          onClick={() => setMetric("received")}
                          style={btn(metric === "received")}
                        >
                          Received
                        </button>
                      </div>
                    </div>
                    <LineChart
                      labels={monthLabels}
                      colors={colors}
                      onPointClick={(s, i) =>
                        drillTo({
                          metric,
                          unitId: scopeUnitId,
                          unitName: scopeName,
                          bucket: s.name,
                          month: data.months[i],
                        })
                      }
                      series={data.types
                        .filter(
                          (t) =>
                            t !== "Others" ||
                            scoped.by_type.Others.received +
                              scoped.by_type.Others.accomplished >
                              0,
                        )
                        .map((t) => ({
                          name: t,
                          color: TYPE_COLORS[t],
                          values: scoped.monthly.map(
                            (m) => m.by_type[t][metric],
                          ),
                        }))}
                    />
                  </div>
                </div>

                {/* Totals per type */}
                <table
                  data-tour="lr-types"
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    marginTop: "0.8rem",
                  }}
                >
                  <thead>
                    <tr>
                      <th style={{ ...th, textAlign: "left" }}>Type</th>
                      <th style={th}>Received</th>
                      <th style={th}>Accomplished</th>
                      <th style={th}>Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.types.map((t) => (
                      <tr key={t}>
                        <td style={tdName}>
                          <span
                            style={{
                              display: "inline-block",
                              width: 8,
                              height: 8,
                              borderRadius: "50%",
                              background: TYPE_COLORS[t],
                              marginRight: 6,
                            }}
                          />
                          {t}
                        </td>
                        <td style={td}>
                          <CountLink
                            value={scoped.by_type[t].received}
                            colors={colors}
                            onClick={() =>
                              drillTo({
                                metric: "received",
                                unitId: scopeUnitId,
                                unitName: scopeName,
                                bucket: t,
                              })
                            }
                          />
                        </td>
                        <td style={td}>
                          <CountLink
                            value={scoped.by_type[t].accomplished}
                            colors={colors}
                            onClick={() =>
                              drillTo({
                                metric: "accomplished",
                                unitId: scopeUnitId,
                                unitName: scopeName,
                                bucket: t,
                              })
                            }
                          />
                        </td>
                        <td style={td}>
                          {rate(
                            scoped.by_type[t].accomplished,
                            scoped.by_type[t].received,
                          )}
                        </td>
                      </tr>
                    ))}
                    <tr>
                      <td style={{ ...tdName, fontWeight: 800 }}>
                        Total (all authorizations)
                      </td>
                      <td style={{ ...td, fontWeight: 800 }}>
                        <CountLink
                          bold
                          value={scoped.total.received}
                          colors={colors}
                          onClick={() =>
                            drillTo({
                              metric: "received",
                              unitId: scopeUnitId,
                              unitName: scopeName,
                            })
                          }
                        />
                      </td>
                      <td style={{ ...td, fontWeight: 800 }}>
                        <CountLink
                          bold
                          value={scoped.total.accomplished}
                          colors={colors}
                          onClick={() =>
                            drillTo({
                              metric: "accomplished",
                              unitId: scopeUnitId,
                              unitName: scopeName,
                            })
                          }
                        />
                      </td>
                      <td style={{ ...td, fontWeight: 800 }}>
                        {rate(scoped.total.accomplished, scoped.total.received)}
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* Per application type */}
                <div style={{ ...h, marginTop: "1rem", marginBottom: 4 }}>
                  Per application type ({scoped.by_app_type?.length || 0})
                </div>
                <div data-tour="lr-apptypes" style={{ maxHeight: 360, overflow: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr
                        style={{
                          position: "sticky",
                          top: 0,
                          background: colors.cardBg,
                        }}
                      >
                        <th style={{ ...th, textAlign: "left" }}>
                          Application type
                        </th>
                        <th style={{ ...th, textAlign: "left" }}>Group</th>
                        <th style={th}>Received</th>
                        <th style={th}>Accomplished</th>
                        <th style={th}>Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(scoped.by_app_type || []).map((r) => (
                        <tr key={r.app_type}>
                          <td style={tdName}>{r.app_type}</td>
                          <td
                            style={{
                              ...td,
                              textAlign: "left",
                              fontWeight: 700,
                              color: TYPE_COLORS[r.bucket],
                            }}
                          >
                            {r.bucket}
                          </td>
                          <td style={td}>
                            <CountLink
                              value={r.received}
                              colors={colors}
                              onClick={() =>
                                drillTo({
                                  metric: "received",
                                  unitId: scopeUnitId,
                                  unitName: scopeName,
                                  appType: r.app_type,
                                })
                              }
                            />
                          </td>
                          <td style={td}>
                            <CountLink
                              value={r.accomplished}
                              colors={colors}
                              onClick={() =>
                                drillTo({
                                  metric: "accomplished",
                                  unitId: scopeUnitId,
                                  unitName: scopeName,
                                  appType: r.app_type,
                                })
                              }
                            />
                          </td>
                          <td style={td}>{rate(r.accomplished, r.received)}</td>
                        </tr>
                      ))}
                      {(scoped.by_app_type || []).length === 0 && (
                        <tr>
                          <td
                            colSpan={5}
                            style={{ ...td, textAlign: "center" }}
                          >
                            No data.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* ── Teams summary (same range) ── */}
              <div data-tour="lr-teams" style={card}>
                <div style={h}>
                  Per team — {fmtShort(data.range.from)} to{" "}
                  {fmtShort(data.range.to)}
                </div>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr>
                      <th style={{ ...th, textAlign: "left" }}>Team</th>
                      <th style={{ ...th, textAlign: "left" }}>Supervisor</th>
                      <th style={th}>Evaluators</th>
                      <th style={th}>Received</th>
                      <th style={th}>Accomplished</th>
                      <th style={th}>Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.teams.map((t) => (
                      <tr key={t.unit_id}>
                        <td style={tdName}>{t.unit_name}</td>
                        <td style={{ ...td, textAlign: "left" }}>
                          {t.supervisors.join(", ") || "—"}
                        </td>
                        <td style={td}>{t.evaluator_count}</td>
                        <td style={td}>
                          <CountLink
                            value={t.total.received}
                            colors={colors}
                            onClick={() =>
                              drillTo({
                                metric: "received",
                                unitId: t.unit_id,
                                unitName: t.unit_name,
                              })
                            }
                          />
                        </td>
                        <td style={td}>
                          <CountLink
                            value={t.total.accomplished}
                            colors={colors}
                            onClick={() =>
                              drillTo({
                                metric: "accomplished",
                                unitId: t.unit_id,
                                unitName: t.unit_name,
                              })
                            }
                          />
                        </td>
                        <td style={td}>
                          {rate(t.total.accomplished, t.total.received)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* ── Section 2: supervisor periods ── */}
              <div data-tour="lr-periods" style={card}>
                <div style={h}>
                  Supervisor accomplishment vs received (sum of the team's
                  evaluators)
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(auto-fill, minmax(380px, 1fr))",
                    gap: "0.9rem",
                  }}
                >
                  {data.teams.map((t) => (
                    <div
                      key={t.unit_id}
                      style={{
                        border: `1px solid ${colors.cardBorder}`,
                        borderRadius: 10,
                        padding: "0.7rem 0.8rem",
                        background: colors.pageBg,
                      }}
                    >
                      <div
                        style={{
                          fontSize: "0.76rem",
                          fontWeight: 700,
                          color: colors.textPrimary,
                        }}
                      >
                        {t.supervisors.join(", ") || "No supervisor"}
                      </div>
                      <div
                        style={{
                          fontSize: "0.66rem",
                          color: colors.textTertiary,
                          marginBottom: 6,
                        }}
                      >
                        {t.unit_name}
                      </div>
                      <LineChart
                        height={190}
                        labels={data.periods.map(periodLabel)}
                        colors={colors}
                        onPointClick={(s, i) =>
                          drillTo({
                            metric: s.metric,
                            unitId: t.unit_id,
                            unitName: t.unit_name,
                            period: data.periods[i].key,
                          })
                        }
                        series={[
                          {
                            name: "Received",
                            metric: "received",
                            color: RECEIVED_COLOR,
                            dashed: true,
                            values: t.periods.map((p) => p.received),
                          },
                          {
                            name: "Accomplished",
                            metric: "accomplished",
                            color: ACCOMPLISHED_COLOR,
                            values: t.periods.map((p) => p.accomplished),
                          },
                        ]}
                      />
                      <table
                        style={{
                          width: "100%",
                          borderCollapse: "collapse",
                          marginTop: 6,
                        }}
                      >
                        <thead>
                          <tr>
                            <th style={{ ...th, textAlign: "left" }}>Period</th>
                            <th style={th}>Received</th>
                            <th style={th}>Accomplished</th>
                            <th style={th}>Rate</th>
                          </tr>
                        </thead>
                        <tbody>
                          {t.periods.map((p, i) => (
                            <tr key={p.key}>
                              <td style={tdName}>
                                {periodLabel(data.periods[i])}
                              </td>
                              <td style={td}>
                                <CountLink
                                  value={p.received}
                                  colors={colors}
                                  onClick={() =>
                                    drillTo({
                                      metric: "received",
                                      unitId: t.unit_id,
                                      unitName: t.unit_name,
                                      period: p.key,
                                    })
                                  }
                                />
                              </td>
                              <td style={td}>
                                <CountLink
                                  value={p.accomplished}
                                  colors={colors}
                                  onClick={() =>
                                    drillTo({
                                      metric: "accomplished",
                                      unitId: t.unit_id,
                                      unitName: t.unit_name,
                                      period: p.key,
                                    })
                                  }
                                />
                              </td>
                              <td style={td}>
                                {rate(p.accomplished, p.received)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Task list behind a clicked number (stacks above this modal) */}
      {drill && (
        <LrdTasksModal
          drill={drill}
          params={applied}
          colors={colors}
          darkMode={darkMode}
          onClose={() => setDrill(null)}
        />
      )}
    </div>
  );
}
