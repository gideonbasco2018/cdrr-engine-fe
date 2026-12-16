// src/components/monitoring/processingTrend/ProcessingTrendView.jsx
// Trend of Received and Released Applications with categorical filters

import { useState, useEffect, useRef, useMemo } from "react";
import { Chart, registerables } from "chart.js";
import * as XLSX from "xlsx";
import ComparisonReportModal from "./ComparisonReportModal";
import {
  getProcessingTrend,
  getProcessingBreakdown,
  getSummary,
  getApplicationStatus,
  getProcessingRecords, // NEW
} from "../../../api/monitoring";

Chart.register(...registerables);

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = [
  { value: "", label: "All Years" },
  ...Array.from({ length: 10 }, (_, i) => ({
    value: String(CURRENT_YEAR - i),
    label: String(CURRENT_YEAR - i),
  })),
];

const GROUP_BY_OPTIONS = [
  { value: "month", label: "Monthly" },
  { value: "year", label: "Yearly" },
];

const DIMENSION_OPTIONS = [
  { value: "doc_type", label: "Document Type Released" },
  { value: "processing_type", label: "Processing Type" },
  { value: "entry_type", label: "Entry Type" },
  { value: "app_status", label: "Application Status" },
  { value: "app_type", label: "Application Type" },
  { value: "classification", label: "Classification" },
];

const BAR_COLORS = [
  "#2563eb",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#06b6d4",
  "#ec4899",
  "#84cc16",
];

const DRILL_LABELS = {
  received: "Received",
  released: "Released",
  carry_over: "Carry Over",
  in_progress: "In Progress",
};

// Step color palette for app status bars
const STEP_COLORS = [
  { bg: "rgba(37,99,235,0.15)", border: "#2563eb", text: "#2563eb" },
  { bg: "rgba(16,185,129,0.15)", border: "#10b981", text: "#10b981" },
  { bg: "rgba(245,158,11,0.15)", border: "#f59e0b", text: "#f59e0b" },
  { bg: "rgba(139,92,246,0.15)", border: "#8b5cf6", text: "#8b5cf6" },
  { bg: "rgba(239,68,68,0.15)", border: "#ef4444", text: "#ef4444" },
  { bg: "rgba(6,182,212,0.15)", border: "#06b6d4", text: "#06b6d4" },
  { bg: "rgba(236,72,153,0.15)", border: "#ec4899", text: "#ec4899" },
  { bg: "rgba(132,204,22,0.15)", border: "#84cc16", text: "#84cc16" },
];

// ── Date helpers ──────────────────────────────────────────────────────────────
function toISODate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function todayISO() {
  return toISODate(new Date());
}
function firstOfMonthISO() {
  const d = new Date();
  d.setDate(1);
  return toISODate(d);
}
function currentYearMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

// ── Skeleton ──────────────────────────────────────────────────────────────────
function SkeletonBox({ height = 74, borderRadius = 10, ui }) {
  return (
    <div
      style={{
        height,
        borderRadius,
        background: ui.inputBg,
        opacity: 0.6,
        overflow: "hidden",
        position: "relative",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "linear-gradient(90deg,transparent 0%,rgba(255,255,255,0.12) 50%,transparent 100%)",
          animation: "ptshimmer 1.4s infinite",
        }}
      />
      <style>{`@keyframes ptshimmer{0%{transform:translateX(-100%)}100%{transform:translateX(100%)}}`}</style>
    </div>
  );
}

// ── Trend Donut Chart ─────────────────────────────────────────────────────────
// Received / Released are totals over the whole range; In Progress is the
// balance at the end of the range (a snapshot), so the center shows In Progress.
function TrendDonutChart({
  totalReceived,
  totalReleased,
  inProgress,
  darkMode,
  font,
  ui,
}) {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);
  const sum = totalReceived + totalReleased + inProgress;
  const pctOf = (v) => (sum > 0 ? ((v / sum) * 100).toFixed(1) : "0.0");

  const items = [
    { label: "Received", value: totalReceived, color: "#2563eb" },
    { label: "Released", value: totalReleased, color: "#10b981" },
    { label: "In Progress", value: inProgress, color: "#8b5cf6" },
  ];

  useEffect(() => {
    if (!canvasRef.current) return;
    chartRef.current?.destroy();
    chartRef.current = new Chart(canvasRef.current, {
      type: "doughnut",
      data: {
        labels: items.map((i) => i.label),
        datasets: [
          {
            data: items.map((i) => i.value),
            backgroundColor: items.map((i) => i.color),
            borderColor: darkMode ? "#1a1d23" : "#ffffff",
            borderWidth: 3,
            hoverOffset: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "72%",
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) =>
                ` ${ctx.label}: ${ctx.raw.toLocaleString()} (${pctOf(ctx.raw)}%)`,
            },
          },
        },
      },
    });
    return () => chartRef.current?.destroy();
  }, [totalReceived, totalReleased, inProgress, darkMode]);

  return (
    <div
      style={{
        width: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 20,
      }}
    >
      <div style={{ position: "relative", width: 200, height: 200 }}>
        <canvas ref={canvasRef} />
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            pointerEvents: "none",
          }}
        >
          <span
            style={{
              fontSize: "1.6rem",
              fontWeight: 800,
              color: "#8b5cf6",
              fontFamily: font,
            }}
          >
            {inProgress.toLocaleString()}
          </span>
          <span
            style={{
              fontSize: "0.65rem",
              fontWeight: 600,
              color: "#6b7280",
              textTransform: "uppercase",
              letterSpacing: "0.06em",
              fontFamily: font,
            }}
          >
            In Progress
          </span>
        </div>
      </div>
      <div
        style={{
          display: "flex",
          gap: 24,
          flexWrap: "wrap",
          justifyContent: "center",
        }}
      >
        {items.map((item) => (
          <div
            key={item.label}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 4,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <div
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: "50%",
                  background: item.color,
                }}
              />
              <span
                style={{
                  fontSize: "0.75rem",
                  color: "#6b7280",
                  fontFamily: font,
                }}
              >
                {item.label}
              </span>
            </div>
            <span
              style={{
                fontSize: "1.1rem",
                fontWeight: 700,
                color: item.color,
                fontFamily: font,
              }}
            >
              {item.value.toLocaleString()}
            </span>
            <span
              style={{
                fontSize: "0.72rem",
                color: "#6b7280",
                fontFamily: font,
              }}
            >
              {pctOf(item.value)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Multi-select checkbox dropdown ────────────────────────────────────────────
function MultiSelectDropdown({
  label,
  options,
  selected,
  onChange,
  ui,
  selectStyle,
  labelStyle,
  tabBase,
  minWidth = 140,
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const toggle = (v) =>
    onChange(
      selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v],
    );

  return (
    <div
      ref={ref}
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        gap: 4,
      }}
    >
      <label style={labelStyle}>{label}</label>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        style={{
          ...selectStyle,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          minWidth,
          textAlign: "left",
        }}
      >
        <span
          style={{
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            maxWidth: 140,
          }}
        >
          {selected.length === 0 ? "All" : selected.join(", ")}
        </span>
        <span style={{ fontSize: "0.7rem", opacity: 0.7 }}>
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
            zIndex: 20,
            background: ui.cardBg,
            border: `1px solid ${ui.cardBorder}`,
            borderRadius: 8,
            padding: 8,
            minWidth: 180,
            maxHeight: 240,
            overflowY: "auto",
            boxShadow: "0 8px 24px rgba(0,0,0,0.25)",
            display: "flex",
            flexDirection: "column",
            gap: 2,
          }}
        >
          {selected.length > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              style={{
                ...tabBase,
                padding: "4px 8px",
                fontSize: "0.72rem",
                background: "transparent",
                color: "#ef4444",
                textAlign: "left",
                marginBottom: 4,
              }}
            >
              Clear all
            </button>
          )}
          {options.map((v) => (
            <label
              key={v}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                fontSize: "0.82rem",
                color: ui.textPrimary,
                cursor: "pointer",
                padding: "6px 8px",
                borderRadius: 6,
                background: selected.includes(v)
                  ? "rgba(37,99,235,0.15)"
                  : "transparent",
              }}
            >
              <input
                type="checkbox"
                checked={selected.includes(v)}
                onChange={() => toggle(v)}
                style={{ cursor: "pointer" }}
              />
              {v}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function ProcessingTrendView({ ui, darkMode }) {
  const font =
    "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

  // ── Categorical filters ───────────────────────────────────────────────────
  const [selectedDocTypes, setSelectedDocTypes] = useState([]);
  const [selectedProcessingTypes, setSelectedProcessingTypes] = useState([]);
  const DEFAULT_ENTRY_TYPES = ["ORIGINAL"];
  const [selectedEntryTypes, setSelectedEntryTypes] =
    useState(DEFAULT_ENTRY_TYPES);
  const [selectedAppStatuses, setSelectedAppStatuses] = useState([]);
  const [selectedAppTypes, setSelectedAppTypes] = useState([]);

  // Drill-down modal
  const [drill, setDrill] = useState(null); // { period, metric }
  const [drillRows, setDrillRows] = useState([]);
  const [drillLoading, setDrillLoading] = useState(false);
  const [drillTotal, setDrillTotal] = useState(0);

  // Day range
  const [dateFrom, setDateFrom] = useState(firstOfMonthISO());
  const [dateTo, setDateTo] = useState(todayISO());
  // Month range
  const [monthFrom, setMonthFrom] = useState(currentYearMonth());
  const [monthTo, setMonthTo] = useState(currentYearMonth());

  const [dateMode, setDateMode] = useState("year");
  const DEFAULT_YEARS = [String(CURRENT_YEAR)];
  const [selectedYears, setSelectedYears] = useState(DEFAULT_YEARS);
  const [yearDropdownOpen, setYearDropdownOpen] = useState(false);
  const yearDropdownRef = useRef(null);

  // Dropdown option lists (populated from trend API)
  const [docTypes, setDocTypes] = useState([]);
  const [processingTypes, setProcessingTypes] = useState([]);
  const [entryTypes, setEntryTypes] = useState([]);
  const [appStatuses, setAppStatuses] = useState([]);
  const [appTypes, setAppTypes] = useState([]);

  // ── Trend state ───────────────────────────────────────────────────────────
  const [groupBy, setGroupBy] = useState("month");
  const [trendData, setTrendData] = useState([]);
  const [trendLoading, setTrendLoading] = useState(true);
  const trendChartRef = useRef(null);
  const trendChartInstance = useRef(null);

  // ── Breakdown state ───────────────────────────────────────────────────────
  const [dimension, setDimension] = useState("doc_type");
  const [breakdownBasis, setBreakdownBasis] = useState("received");
  const [breakdownData, setBreakdownData] = useState([]);
  const [breakdownLoading, setBreakdownLoading] = useState(true);
  const barChartRef = useRef(null);
  const barChartInstance = useRef(null);

  // ── Active tab ────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState("trend");

  const [showCompare, setShowCompare] = useState(false);

  // ── Weekly / Summary state ────────────────────────────────────────────────
  const [weeklyData, setWeeklyData] = useState(null);
  const [weeklyLoading, setWeeklyLoading] = useState(true);

  // ── App Status (Table 2 inside Summary tab) ───────────────────────────────
  const [statusData, setStatusData] = useState([]);
  const [totalInProgress, setTotalInProgress] = useState(0);
  const [statusLoading, setStatusLoading] = useState(true);
  const statusChartRef = useRef(null);
  const statusChartInstance = useRef(null);

  // State
  const [classification, setClassification] = useState(""); // ← NEW
  const [classifications, setClassifications] = useState([]); // ← NEW

  const weeklyTotals = useMemo(() => {
    if (!weeklyData?.rows) return { carryOver: 0, received: 0, processed: 0 };
    return weeklyData.rows.reduce(
      (acc, r) => ({
        carryOver: acc.carryOver + (r.carryOver ?? 0),
        received: acc.received + r.received,
        processed: acc.processed + r.processed,
      }),
      { carryOver: 0, received: 0, processed: 0 },
    );
  }, [weeklyData]);
  // ── Shared filter params ──────────────────────────────────────────────────
  const sharedParams = useMemo(() => {
    const base = {
      doc_types: selectedDocTypes.length ? selectedDocTypes : null,
      processing_types: selectedProcessingTypes.length
        ? selectedProcessingTypes
        : null,
      entry_types: selectedEntryTypes.length ? selectedEntryTypes : null,
      app_statuses: selectedAppStatuses.length ? selectedAppStatuses : null,
      app_types: selectedAppTypes.length ? selectedAppTypes : null,
      classification: classification || null,
      years: null,
      date_from: null,
      date_to: null,
    };

    if (dateMode === "year") {
      base.years = selectedYears.length ? selectedYears.map(Number) : null;
    } else if (dateMode === "month") {
      base.date_from = monthFrom ? `${monthFrom}-01` : null;
      if (monthTo) {
        const [y, m] = monthTo.split("-").map(Number);
        const lastDay = new Date(y, m, 0).getDate();
        base.date_to = `${monthTo}-${String(lastDay).padStart(2, "0")}`;
      }
    } else {
      base.date_from = dateFrom || null;
      base.date_to = dateTo || null;
    }

    return base;
  }, [
    dateMode,
    selectedYears,
    monthFrom,
    monthTo,
    dateFrom,
    dateTo,
    selectedDocTypes,
    selectedProcessingTypes,
    selectedEntryTypes,
    selectedAppStatuses,
    selectedAppTypes,
    classification,
  ]);

  // ── Fetch trend ───────────────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    setTrendLoading(true);
    getProcessingTrend({ group_by: groupBy || null, ...sharedParams })
      .then((res) => {
        if (cancelled) return;
        setTrendData(res.data || []);
        setDocTypes(res.doc_types || []);
        setProcessingTypes(res.processing_types || []);
        setEntryTypes(res.entry_types || []);
        setAppStatuses(res.app_statuses || []);
        setAppTypes(res.app_types || []);
        setClassifications(res.classifications || []);
      })
      .catch(() => {
        if (!cancelled) setTrendData([]);
      })
      .finally(() => {
        if (!cancelled) setTrendLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [groupBy, sharedParams]);

  // ── Fetch breakdown ───────────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    setBreakdownLoading(true);
    getProcessingBreakdown({
      dimension,
      basis: breakdownBasis,
      ...sharedParams,
    }) // ← CHANGED
      .then((res) => {
        if (!cancelled) setBreakdownData(res.data || []);
      })
      .catch(() => {
        if (!cancelled) setBreakdownData([]);
      })
      .finally(() => {
        if (!cancelled) setBreakdownLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [dimension, breakdownBasis, sharedParams]); // ← CHANGED (added breakdownBasis)

  // ── Fetch summary ─────────────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    setWeeklyLoading(true);
    getSummary(sharedParams)
      .then((res) => {
        if (!cancelled) {
          setWeeklyData({
            ...res,
            rows: (res.rows || []).map((r) => ({
              appType: r.app_type,
              carryOver: r.carry_over,
              received: r.received,
              processed: r.processed,
              totalPending: r.total_pending,
            })),
          });
        }
      })
      .catch((err) => {
        console.error("Summary Error:", err);
        if (!cancelled) setWeeklyData(null);
      })
      .finally(() => {
        if (!cancelled) setWeeklyLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [sharedParams]);

  // ── Fetch app status (for Summary Table 2) ───────────────────────────────
  useEffect(() => {
    let cancelled = false;
    setStatusLoading(true);
    getApplicationStatus(sharedParams)
      .then((res) => {
        if (cancelled) return;
        setStatusData(res.data || []);
        setTotalInProgress(res.total_in_progress || 0);
      })
      .catch(() => {
        if (!cancelled) setStatusData([]);
      })
      .finally(() => {
        if (!cancelled) setStatusLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [sharedParams]);

  // ── App Status chart (renders when Summary tab is active) ─────────────────
  useEffect(() => {
    if (
      statusLoading ||
      !statusChartRef.current ||
      activeTab !== "weekly" ||
      statusData.length === 0
    )
      return;
    statusChartInstance.current?.destroy();
    const gridCol = darkMode ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)";
    const tickCol = darkMode ? "#b0b3b8" : "#65676b";
    statusChartInstance.current = new Chart(statusChartRef.current, {
      type: "bar",
      data: {
        labels: statusData.map((d) => d.step),
        datasets: [
          {
            label: "IN PROGRESS",
            data: statusData.map((d) => d.count),
            backgroundColor: statusData.map(
              (_, i) => BAR_COLORS[i % BAR_COLORS.length] + "cc",
            ),
            borderColor: statusData.map(
              (_, i) => BAR_COLORS[i % BAR_COLORS.length],
            ),
            borderWidth: 1.5,
            borderRadius: 5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: "y",
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const pct =
                  totalInProgress > 0
                    ? ((ctx.raw / totalInProgress) * 100).toFixed(1)
                    : 0;
                return ` ${ctx.raw.toLocaleString()} (${pct}%)`;
              },
            },
          },
        },
        scales: {
          x: {
            ticks: { color: tickCol, font: { size: 11 } },
            grid: { color: gridCol },
            border: { display: false },
            beginAtZero: true,
          },
          y: {
            ticks: {
              color: tickCol,
              font: { size: 11 },
              callback: (val, i) => {
                const lbl = statusData[i]?.step || "";
                return lbl.length > 32 ? lbl.slice(0, 30) + "…" : lbl;
              },
            },
            grid: { display: false },
            border: { display: false },
          },
        },
      },
    });
    return () => {
      statusChartInstance.current?.destroy();
    };
  }, [
    statusData,
    darkMode,
    statusLoading,
    activeTab,
    totalInProgress,
    sharedParams,
  ]);

  // ── Trend chart ───────────────────────────────────────────────────────────
  useEffect(() => {
    if (trendLoading || !trendChartRef.current || activeTab !== "trend") return;
    trendChartInstance.current?.destroy();
    const gridCol = darkMode ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)";
    const tickCol = darkMode ? "#b0b3b8" : "#65676b";
    trendChartInstance.current = new Chart(trendChartRef.current, {
      type: "line",
      data: {
        labels: trendData.map((d) => d.period),
        datasets: [
          {
            label: "Received",
            data: trendData.map((d) => d.received_count),
            borderColor: "#2563eb",
            backgroundColor: "rgba(37,99,235,0.08)",
            borderWidth: 2.5,
            pointBackgroundColor: "#2563eb",
            pointRadius: 4,
            pointHoverRadius: 6,
            tension: 0.35,
            fill: true,
          },
          {
            label: "Released",
            data: trendData.map((d) => d.released_count),
            borderColor: "#10b981",
            backgroundColor: "rgba(16,185,129,0.08)",
            borderWidth: 2.5,
            pointBackgroundColor: "#10b981",
            pointRadius: 4,
            pointHoverRadius: 6,
            tension: 0.35,
            fill: true,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: {
            display: true,
            position: "top",
            labels: {
              color: tickCol,
              font: { size: 12, family: font },
              usePointStyle: true,
              pointStyle: "circle",
            },
          },
          tooltip: { mode: "index", intersect: false },
        },
        scales: {
          x: {
            ticks: { color: tickCol, font: { size: 11 }, maxRotation: 45 },
            grid: { color: gridCol },
            border: { display: false },
          },
          y: {
            ticks: { color: tickCol, font: { size: 11 } },
            grid: { color: gridCol },
            border: { display: false },
            beginAtZero: true,
          },
        },
      },
    });
    return () => {
      trendChartInstance.current?.destroy();
    };
  }, [trendData, darkMode, trendLoading, activeTab]);

  // ── Breakdown chart ───────────────────────────────────────────────────────
  useEffect(() => {
    if (breakdownLoading || !barChartRef.current || activeTab !== "breakdown")
      return;
    barChartInstance.current?.destroy();
    const gridCol = darkMode ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)";
    const tickCol = darkMode ? "#b0b3b8" : "#65676b";
    barChartInstance.current = new Chart(barChartRef.current, {
      type: "bar",
      data: {
        labels: breakdownData.map((d) => d.label),
        datasets: [
          {
            label: "Count",
            data: breakdownData.map((d) => d.count),
            backgroundColor: breakdownData.map(
              (_, i) => BAR_COLORS[i % BAR_COLORS.length] + "cc",
            ),
            borderColor: breakdownData.map(
              (_, i) => BAR_COLORS[i % BAR_COLORS.length],
            ),
            borderWidth: 1.5,
            borderRadius: 5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: "y",
        plugins: {
          legend: { display: false },
          tooltip: { mode: "index", intersect: false },
        },
        scales: {
          x: {
            ticks: { color: tickCol, font: { size: 11 } },
            grid: { color: gridCol },
            border: { display: false },
            beginAtZero: true,
          },
          y: {
            ticks: {
              color: tickCol,
              font: { size: 11 },
              callback: (val, i) => {
                const lbl = breakdownData[i]?.label || "";
                return lbl.length > 30 ? lbl.slice(0, 28) + "…" : lbl;
              },
            },
            grid: { display: false },
            border: { display: false },
          },
        },
      },
    });
    return () => {
      barChartInstance.current?.destroy();
    };
  }, [breakdownData, darkMode, breakdownLoading, activeTab]);

  // ── Derived totals ────────────────────────────────────────────────────────
  const totalReceived = trendData.reduce((s, d) => s + d.received_count, 0);
  const totalReleased = trendData.reduce((s, d) => s + d.released_count, 0);
  const totalBreakdown = breakdownData.reduce((s, d) => s + d.count, 0);

  // ── Defaults & reset helpers ──────────────────────────────────────────────
  const DEFAULT_DATE_FROM = firstOfMonthISO();
  const DEFAULT_DATE_TO = todayISO();
  const DEFAULT_MONTH = currentYearMonth();

  const yearsAreDefault =
    selectedYears.length === DEFAULT_YEARS.length &&
    selectedYears.every((y) => DEFAULT_YEARS.includes(y));

  const hasDateFilter =
    dateMode === "year"
      ? !yearsAreDefault
      : dateMode === "month"
        ? monthFrom !== DEFAULT_MONTH || monthTo !== DEFAULT_MONTH
        : dateFrom !== DEFAULT_DATE_FROM || dateTo !== DEFAULT_DATE_TO;

  const entryIsDefault =
    selectedEntryTypes.length === DEFAULT_ENTRY_TYPES.length &&
    selectedEntryTypes.every((v) => DEFAULT_ENTRY_TYPES.includes(v));

  const hasDropdownFilter = !!(
    selectedDocTypes.length ||
    selectedProcessingTypes.length ||
    !entryIsDefault ||
    selectedAppStatuses.length ||
    selectedAppTypes.length ||
    classification
  );
  const hasAnyFilter = hasDropdownFilter || hasDateFilter;

  function resetAll() {
    setSelectedDocTypes([]);
    setSelectedProcessingTypes([]);
    setSelectedEntryTypes(DEFAULT_ENTRY_TYPES);
    setSelectedAppStatuses([]);
    setSelectedAppTypes([]);
    setClassification("");
    setSelectedYears(DEFAULT_YEARS);
    setMonthFrom(DEFAULT_MONTH);
    setMonthTo(DEFAULT_MONTH);
    setDateFrom(DEFAULT_DATE_FROM);
    setDateTo(DEFAULT_DATE_TO);
  }

  function toggleYear(y) {
    setSelectedYears((prev) =>
      prev.includes(y) ? prev.filter((v) => v !== y) : [...prev, y],
    );
  }

  useEffect(() => {
    if (!yearDropdownOpen) return;
    function handleClickOutside(e) {
      if (
        yearDropdownRef.current &&
        !yearDropdownRef.current.contains(e.target)
      ) {
        setYearDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [yearDropdownOpen]);

  const PRESETS = [
    {
      label: "This Week",
      fn: () => {
        const d = new Date(),
          day = d.getDay();
        const mon = new Date(d);
        mon.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
        setDateFrom(toISODate(mon));
        setDateTo(todayISO());
      },
    },
    {
      label: "This Month",
      fn: () => {
        setDateFrom(firstOfMonthISO());
        setDateTo(todayISO());
      },
    },
    {
      label: "Last Month",
      fn: () => {
        const d = new Date();
        setDateFrom(toISODate(new Date(d.getFullYear(), d.getMonth() - 1, 1)));
        setDateTo(toISODate(new Date(d.getFullYear(), d.getMonth(), 0)));
      },
    },
    {
      label: "This Year",
      fn: () => {
        setDateFrom(`${new Date().getFullYear()}-01-01`);
        setDateTo(todayISO());
      },
    },
  ];

  // ── Export ────────────────────────────────────────────────────────────────
  function getExportSheets() {
    if (activeTab === "trend") {
      return [
        {
          name: "Processing Trend",
          head: ["Period", "Carry Over", "Received", "Released", "In Progress"],
          body: [
            ...trendData.map((d) => [
              d.period,
              d.carry_over ?? 0,
              d.received_count,
              d.released_count,
              d.in_progress ?? 0,
            ]),
            ...(trendData.length
              ? [
                  [
                    "Total",
                    "-",
                    totalReceived,
                    totalReleased,
                    trendData[trendData.length - 1].in_progress ?? 0,
                  ],
                ]
              : []),
          ],
        },
      ];
    }
    if (activeTab === "breakdown") {
      const dimLabel =
        DIMENSION_OPTIONS.find((o) => o.value === dimension)?.label ||
        "Category";
      return [
        {
          name: "Breakdown",
          head: [dimLabel, "Count"],
          body: breakdownData.map((d) => [d.label, d.count]),
        },
      ];
    }
    // Summary
    const head1 = [
      "Application Type",
      ...(showCarryOver ? ["Carry Over"] : []),
      "Received",
      "Processed",
      "Total Pending",
    ];
    const body1 = (weeklyData?.rows || []).map((r) => [
      r.appType,
      ...(showCarryOver ? [r.carryOver ?? 0] : []),
      r.received ?? 0,
      r.processed ?? 0,
      (showCarryOver ? (r.carryOver ?? 0) : 0) +
        (r.received ?? 0) -
        (r.processed ?? 0),
    ]);
    body1.push([
      "Total",
      ...(showCarryOver ? [weeklyTotals.carryOver] : []),
      weeklyTotals.received,
      weeklyTotals.processed,
      (showCarryOver ? weeklyTotals.carryOver : 0) +
        weeklyTotals.received -
        weeklyTotals.processed,
    ]);
    return [
      { name: "Application Summary", head: head1, body: body1 },
      {
        name: "Status of Applications",
        head: ["Step / Stage", "Count", "% of Total"],
        body: [
          ...statusData.map((r) => [
            r.step,
            r.count,
            totalInProgress > 0
              ? ((r.count / totalInProgress) * 100).toFixed(1) + "%"
              : "0.0%",
          ]),
          ["Total", totalInProgress, "100%"],
        ],
      },
    ];
  }

  function exportFileName(ext) {
    return `processing-${activeTab}-${todayISO()}.${ext}`;
  }

  function exportExcel() {
    const wb = XLSX.utils.book_new();
    getExportSheets().forEach((s) => {
      const ws = XLSX.utils.aoa_to_sheet([s.head, ...s.body]);
      ws["!cols"] = s.head.map((h, i) => ({
        wch:
          Math.max(
            String(h).length,
            ...s.body.map((r) => String(r[i] ?? "").length),
          ) + 2,
      }));
      XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31));
    });
    XLSX.writeFile(wb, exportFileName("xlsx"));
  }

  async function exportPDF() {
    // Loaded on demand so jsPDF stays out of the initial bundle
    const { exportProcessingTrendPdf } =
      await import("./exportProcessingTrendPdf");

    const filterText = [
      selectedDocTypes.length && `Doc: ${selectedDocTypes.join(", ")}`,
      selectedProcessingTypes.length &&
        `Processing: ${selectedProcessingTypes.join(", ")}`,
      selectedEntryTypes.length && `Entry: ${selectedEntryTypes.join(", ")}`,
      selectedAppStatuses.length && `Status: ${selectedAppStatuses.join(", ")}`,
      selectedAppTypes.length && `App Type: ${selectedAppTypes.join(", ")}`,
      classification && `Class: ${classification}`,
    ]
      .filter(Boolean)
      .join("  |  ");

    const dateText =
      dateMode === "year"
        ? selectedYears.length
          ? `Years: ${[...selectedYears].sort().join(", ")}`
          : "All years"
        : dateMode === "month"
          ? `Period: ${monthFrom} to ${monthTo}`
          : `Period: ${dateFrom} to ${dateTo}`;

    exportProcessingTrendPdf({
      tab: activeTab,
      groupBy,
      filterText,
      dateText,
      trend: { data: trendData, totalReceived, totalReleased },
      breakdown: {
        data: breakdownData,
        dimLabel:
          DIMENSION_OPTIONS.find((o) => o.value === dimension)?.label ||
          "Category",
        basisLabel:
          breakdownBasis === "released" ? "Date Released" : "Date Received",
      },
      summary: {
        rows: weeklyData?.rows || [],
        totals: weeklyTotals,
        showCarryOver,
        cutoff: weeklyData?.carryOverCutoff,
      },
      status: { data: statusData, total: totalInProgress },
    });
  }

  // ── Drill-down ────────────────────────────────────────────────────────────
  function periodRange(period) {
    if (/^\d{4}-\d{2}$/.test(period)) {
      const [y, m] = period.split("-").map(Number);
      const last = new Date(y, m, 0).getDate();
      return {
        date_from: `${period}-01`,
        date_to: `${period}-${String(last).padStart(2, "0")}`,
      };
    }
    return { date_from: `${period}-01-01`, date_to: `${period}-12-31` }; // yearly
  }

  function openDrill(label, metric, range) {
    setDrill({ period: label, metric });
    setDrillRows([]);
    setDrillLoading(true);
    getProcessingRecords({
      basis: metric, // received | released | carry_over | in_progress
      ...sharedParams,
      years: null, // period range overrides the date filter
      ...(range || periodRange(label)),
    })
      .then((res) => {
        setDrillRows(res.data || []);
        setDrillTotal(res.total ?? (res.data || []).length);
      })
      .catch(() => setDrillRows([]))
      .finally(() => setDrillLoading(false));
  }

  // ── Shared styles ─────────────────────────────────────────────────────────
  const selectStyle = {
    padding: "6px 12px",
    borderRadius: 7,
    border: `1px solid ${ui.cardBorder}`,
    background: ui.inputBg,
    color: ui.textPrimary,
    fontSize: "0.82rem",
    cursor: "pointer",
    outline: "none",
    fontFamily: font,
  };
  const labelStyle = {
    fontSize: "0.7rem",
    fontWeight: 600,
    color: ui.textMuted,
    textTransform: "uppercase",
    letterSpacing: "0.04em",
  };
  const tabBase = {
    padding: "6px 16px",
    borderRadius: 7,
    border: "none",
    cursor: "pointer",
    fontSize: "0.82rem",
    fontWeight: 600,
    fontFamily: font,
    transition: "background 0.15s, color 0.15s",
  };
  const thStyle = {
    padding: "9px 14px",
    fontSize: "0.72rem",
    fontWeight: 700,
    color: ui.textMuted,
    textTransform: "uppercase",
    letterSpacing: "0.04em",
    borderBottom: `2px solid ${ui.cardBorder}`,
    textAlign: "center",
    whiteSpace: "nowrap",
  };
  const tdStyle = {
    padding: "11px 14px",
    fontSize: "0.85rem",
    color: ui.textPrimary,
    borderBottom: `1px solid ${ui.cardBorder}`,
    textAlign: "center",
  };

  const TABS = [
    { value: "trend", label: "📈 Trend" },
    { value: "breakdown", label: "📊 Breakdown" },
    { value: "weekly", label: "📋 Summary" },
  ];

  const DATE_MODES = [
    { value: "day", label: "Day Range" },
    { value: "month", label: "Month Range" },
    { value: "year", label: "By Year" },
  ];

  const showCarryOver = !!(
    (dateMode === "year" && selectedYears.length > 0) ||
    dateMode === "month" ||
    dateMode === "day"
  );

  // Active categorical filters as text (used by the comparison report)
  const activeFilterText = [
    selectedDocTypes.length && `Doc: ${selectedDocTypes.join(", ")}`,
    selectedProcessingTypes.length &&
      `Processing: ${selectedProcessingTypes.join(", ")}`,
    selectedEntryTypes.length && `Entry: ${selectedEntryTypes.join(", ")}`,
    selectedAppStatuses.length && `Status: ${selectedAppStatuses.join(", ")}`,
    selectedAppTypes.length && `App Type: ${selectedAppTypes.join(", ")}`,
    classification && `Class: ${classification}`,
  ]
    .filter(Boolean)
    .join("  |  ");
  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div style={{ fontFamily: font, padding: 0 }}>
      {/* ── Header + Tab switcher ── */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 18,
          flexWrap: "wrap",
          gap: 10,
        }}
      >
        <div>
          <h2
            style={{
              margin: 0,
              fontSize: "1.15rem",
              fontWeight: 700,
              color: ui.textPrimary,
            }}
          >
            Application Processing Trend
          </h2>
          <p
            style={{
              margin: "4px 0 0",
              fontSize: "0.78rem",
              color: ui.textMuted,
            }}
          >
            Received vs released over time, with categorical breakdowns
          </p>
        </div>
        <div
          style={{
            display: "flex",
            gap: 6,
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <button
            data-tour="pt-excel"
            onClick={exportExcel}
            style={{ ...tabBase, background: "#10b981", color: "#fff" }}
          >
            ⬇ Excel
          </button>
          <button
            data-tour="pt-pdf"
            onClick={exportPDF}
            style={{ ...tabBase, background: "#ef4444", color: "#fff" }}
          >
            ⬇ PDF
          </button>
          <button
            data-tour="pt-compare"
            onClick={() => setShowCompare(true)}
            title="Compare two years month by month (with preview)"
            style={{ ...tabBase, background: "#8b5cf6", color: "#fff" }}
          >
            ⚖ Compare Years
          </button>
          <span
            style={{
              width: 1,
              height: 22,
              background: ui.cardBorder,
              margin: "0 4px",
            }}
          />
          {TABS.map((tab, ti) => (
            <button
              key={tab.value}
              data-tour={ti === 0 ? "pt-tabs" : undefined}
              onClick={() => setActiveTab(tab.value)}
              style={{
                ...tabBase,
                background: activeTab === tab.value ? "#2563eb" : ui.inputBg,
                color: activeTab === tab.value ? "#fff" : ui.textMuted,
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Shared filter bar ── */}
      <div
        data-tour="pt-filters"
        style={{
          background: darkMode ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)",
          border: `1px solid ${ui.cardBorder}`,
          borderRadius: 10,
          padding: "12px 14px",
          marginBottom: 18,
          display: "flex",
          flexDirection: "column",
          gap: 10,
        }}
      >
        {/* Row 1 — Categorical dropdowns */}
        <div
          data-tour="pt-cats"
          style={{
            display: "flex",
            gap: 12,
            flexWrap: "wrap",
            alignItems: "flex-end",
          }}
        >
          {(() => {
            const common = { ui, selectStyle, labelStyle, tabBase };
            return (
              <>
                <MultiSelectDropdown
                  {...common}
                  label="Doc Type"
                  minWidth={160}
                  options={docTypes}
                  selected={selectedDocTypes}
                  onChange={setSelectedDocTypes}
                />
                <MultiSelectDropdown
                  {...common}
                  label="Processing Type"
                  options={processingTypes}
                  selected={selectedProcessingTypes}
                  onChange={setSelectedProcessingTypes}
                />
                <MultiSelectDropdown
                  {...common}
                  label="Entry Type"
                  options={entryTypes}
                  selected={selectedEntryTypes}
                  onChange={setSelectedEntryTypes}
                />
                <MultiSelectDropdown
                  {...common}
                  label="App Status"
                  options={appStatuses}
                  selected={selectedAppStatuses}
                  onChange={setSelectedAppStatuses}
                />
                <MultiSelectDropdown
                  {...common}
                  label="App Type"
                  options={appTypes}
                  selected={selectedAppTypes}
                  onChange={setSelectedAppTypes}
                />
              </>
            );
          })()}
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <label style={labelStyle}>Classification</label>
            <select
              value={classification}
              onChange={(e) => setClassification(e.target.value)}
              style={{ ...selectStyle, minWidth: 140 }}
            >
              <option value="">All</option>
              {classifications.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div
          style={{ height: 1, background: ui.cardBorder, margin: "0 -14px" }}
        />

        {/* Row 2 — Date mode */}
        <div
          data-tour="pt-dates"
          style={{
            display: "flex",
            gap: 12,
            flexWrap: "wrap",
            alignItems: "flex-end",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <label style={labelStyle}>📅 Filter By</label>
            <div style={{ display: "flex", gap: 4 }}>
              {DATE_MODES.map((m) => (
                <button
                  key={m.value}
                  onClick={() => setDateMode(m.value)}
                  style={{
                    ...tabBase,
                    padding: "5px 11px",
                    fontSize: "0.75rem",
                    background: dateMode === m.value ? "#2563eb" : ui.inputBg,
                    color: dateMode === m.value ? "#fff" : ui.textMuted,
                    border: `1px solid ${dateMode === m.value ? "#2563eb" : ui.cardBorder}`,
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {dateMode === "year" && (
            <div
              ref={yearDropdownRef}
              style={{
                position: "relative",
                display: "flex",
                flexDirection: "column",
                gap: 4,
              }}
            >
              <label style={labelStyle}>Year(s)</label>
              <button
                type="button"
                onClick={() => setYearDropdownOpen((v) => !v)}
                style={{
                  ...selectStyle,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  minWidth: 160,
                  textAlign: "left",
                }}
              >
                <span>
                  {selectedYears.length === 0
                    ? "All Years"
                    : [...selectedYears].sort().join(", ")}
                </span>
                <span style={{ fontSize: "0.7rem", opacity: 0.7 }}>
                  {yearDropdownOpen ? "▲" : "▼"}
                </span>
              </button>

              {yearDropdownOpen && (
                <div
                  style={{
                    position: "absolute",
                    top: "100%",
                    left: 0,
                    marginTop: 4,
                    zIndex: 20,
                    background: ui.cardBg,
                    border: `1px solid ${ui.cardBorder}`,
                    borderRadius: 8,
                    padding: 8,
                    minWidth: 160,
                    maxHeight: 240,
                    overflowY: "auto",
                    boxShadow: "0 8px 24px rgba(0,0,0,0.25)",
                    display: "flex",
                    flexDirection: "column",
                    gap: 2,
                  }}
                >
                  {selectedYears.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedYears([])}
                      style={{
                        ...tabBase,
                        padding: "4px 8px",
                        fontSize: "0.72rem",
                        background: "transparent",
                        color: "#ef4444",
                        textAlign: "left",
                        marginBottom: 4,
                      }}
                    >
                      Clear all
                    </button>
                  )}
                  {YEAR_OPTIONS.filter((o) => o.value !== "").map((o) => (
                    <label
                      key={o.value}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        fontSize: "0.82rem",
                        color: ui.textPrimary,
                        cursor: "pointer",
                        padding: "6px 8px",
                        borderRadius: 6,
                        background: selectedYears.includes(o.value)
                          ? "rgba(37,99,235,0.15)"
                          : "transparent",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={selectedYears.includes(o.value)}
                        onChange={() => toggleYear(o.value)}
                        style={{ cursor: "pointer" }}
                      />
                      {o.label}
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}
          {dateMode === "month" && (
            <>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <label style={labelStyle}>From</label>
                <input
                  type="month"
                  value={monthFrom}
                  max={monthTo}
                  onChange={(e) => setMonthFrom(e.target.value)}
                  style={selectStyle}
                />
              </div>
              <span
                style={{
                  color: ui.textMuted,
                  fontSize: "0.85rem",
                  paddingBottom: 7,
                }}
              >
                →
              </span>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <label style={labelStyle}>To</label>
                <input
                  type="month"
                  value={monthTo}
                  min={monthFrom}
                  onChange={(e) => setMonthTo(e.target.value)}
                  style={selectStyle}
                />
              </div>
            </>
          )}

          {dateMode === "day" && (
            <>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <label style={labelStyle}>From</label>
                <input
                  type="date"
                  value={dateFrom}
                  max={dateTo}
                  onChange={(e) => setDateFrom(e.target.value)}
                  style={selectStyle}
                />
              </div>
              <span
                style={{
                  color: ui.textMuted,
                  fontSize: "0.85rem",
                  paddingBottom: 7,
                }}
              >
                →
              </span>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <label style={labelStyle}>To</label>
                <input
                  type="date"
                  value={dateTo}
                  min={dateFrom}
                  onChange={(e) => setDateTo(e.target.value)}
                  style={selectStyle}
                />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <label style={labelStyle}>Quick Select</label>
                <div style={{ display: "flex", gap: 5 }}>
                  {PRESETS.map((p) => (
                    <button
                      key={p.label}
                      onClick={p.fn}
                      style={{
                        ...tabBase,
                        padding: "5px 10px",
                        fontSize: "0.75rem",
                        background: ui.inputBg,
                        color: ui.textMuted,
                        border: `1px solid ${ui.cardBorder}`,
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {hasAnyFilter && (
            <button
              onClick={resetAll}
              style={{
                ...tabBase,
                padding: "5px 12px",
                fontSize: "0.78rem",
                background: "transparent",
                color: "#ef4444",
                border: "1px solid #ef4444",
                marginLeft: "auto",
                alignSelf: "flex-end",
              }}
            >
              Reset All Filters
            </button>
          )}
        </div>

        {/* Active filter chips */}
        {hasAnyFilter && (
          <div
            data-tour="pt-chips"
            style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 2 }}
          >
            <span
              style={{ ...labelStyle, alignSelf: "center", marginRight: 2 }}
            >
              Active:
            </span>
            {[
              selectedDocTypes.length > 0 && {
                k: "dt",
                lbl: `Doc: ${selectedDocTypes.join(", ")}`,
                clear: () => setSelectedDocTypes([]),
              },
              selectedProcessingTypes.length > 0 && {
                k: "pt",
                lbl: `Proc: ${selectedProcessingTypes.join(", ")}`,
                clear: () => setSelectedProcessingTypes([]),
              },
              !entryIsDefault && {
                k: "et",
                lbl: selectedEntryTypes.length
                  ? `Entry: ${selectedEntryTypes.join(", ")}`
                  : "Entry: All",
                clear: () => setSelectedEntryTypes(DEFAULT_ENTRY_TYPES),
              },
              selectedAppStatuses.length > 0 && {
                k: "as",
                lbl: `Status: ${selectedAppStatuses.join(", ")}`,
                clear: () => setSelectedAppStatuses([]),
              },
              selectedAppTypes.length > 0 && {
                k: "at",
                lbl: `App Type: ${selectedAppTypes.join(", ")}`,
                clear: () => setSelectedAppTypes([]),
              },
              classification && {
                k: "cl",
                lbl: `Class: ${classification}`,
                clear: () => setClassification(""),
              },
              hasDateFilter &&
                dateMode === "year" && {
                  k: "dr",
                  lbl: selectedYears.length
                    ? `Years: ${[...selectedYears].sort().join(", ")}`
                    : "Years: All",
                  clear: () => setSelectedYears(DEFAULT_YEARS),
                },
              hasDateFilter &&
                dateMode === "month" && {
                  k: "dr",
                  lbl: `${monthFrom} → ${monthTo}`,
                  clear: () => {
                    setMonthFrom(DEFAULT_MONTH);
                    setMonthTo(DEFAULT_MONTH);
                  },
                },
              hasDateFilter &&
                dateMode === "day" && {
                  k: "dr",
                  lbl: `${dateFrom} → ${dateTo}`,
                  clear: () => {
                    setDateFrom(DEFAULT_DATE_FROM);
                    setDateTo(DEFAULT_DATE_TO);
                  },
                },
            ]
              .filter(Boolean)
              .map((chip) => (
                <span
                  key={chip.k}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    background: darkMode
                      ? "rgba(37,99,235,0.18)"
                      : "rgba(37,99,235,0.09)",
                    border: "1px solid rgba(37,99,235,0.3)",
                    borderRadius: 20,
                    padding: "3px 8px 3px 10px",
                    fontSize: "0.73rem",
                    color: "#2563eb",
                    fontWeight: 600,
                  }}
                >
                  {chip.lbl}
                  <button
                    onClick={chip.clear}
                    style={{
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      color: "#2563eb",
                      fontSize: "1rem",
                      padding: "0 0 1px",
                      lineHeight: 1,
                    }}
                  >
                    ×
                  </button>
                </span>
              ))}
          </div>
        )}
      </div>

      {/* ════════════════════ TAB: Trend ════════════════════ */}
      {activeTab === "trend" && (
        <>
          <div
            data-tour="pt-groupby"
            style={{
              display: "flex",
              gap: 6,
              marginBottom: 14,
              alignItems: "center",
            }}
          >
            <span style={labelStyle}>Group by:</span>
            {GROUP_BY_OPTIONS.map((o) => (
              <button
                key={o.value}
                onClick={() => setGroupBy(o.value)}
                style={{
                  ...tabBase,
                  padding: "4px 12px",
                  background: groupBy === o.value ? "#2563eb" : ui.inputBg,
                  color: groupBy === o.value ? "#fff" : ui.textMuted,
                }}
              >
                {o.label}
              </button>
            ))}
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
              gap: 12,
              marginBottom: 18,
            }}
          >
            {[
              {
                label: "Total Received",
                value: totalReceived,
                color: "#2563eb",
              },
              {
                label: "Total Released",
                value: totalReleased,
                color: "#10b981",
              },
              {
                label: "Periods",
                value: trendData.length,
                color: ui.textPrimary,
              },
            ].map((c) => (
              <div
                key={c.label}
                style={{
                  background: ui.inputBg,
                  borderRadius: 10,
                  padding: "12px 14px",
                }}
              >
                <p
                  style={{
                    margin: "0 0 4px",
                    fontSize: "0.7rem",
                    color: ui.textMuted,
                  }}
                >
                  {c.label}
                </p>
                <p
                  style={{
                    margin: 0,
                    fontSize: "1.2rem",
                    fontWeight: 700,
                    color: c.color,
                  }}
                >
                  {trendLoading ? "..." : c.value.toLocaleString()}
                </p>
              </div>
            ))}
          </div>
          <div
            style={{
              background: ui.cardBg,
              border: `1px solid ${ui.cardBorder}`,
              borderRadius: 12,
              padding: "16px 18px",
            }}
          >
            {trendLoading ? (
              <SkeletonBox height={380} borderRadius={10} ui={ui} />
            ) : trendData.length === 0 ? (
              <div
                style={{
                  height: 380,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: ui.textMuted,
                  fontSize: "0.85rem",
                }}
              >
                No data available for the selected filters.
              </div>
            ) : (
              <div style={{ height: 380 }}>
                <canvas ref={trendChartRef} />
              </div>
            )}
          </div>

          {!trendLoading && trendData.length > 0 && (
            <>
              <div
                style={{
                  marginTop: 20,
                  marginBottom: 10,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <span
                  style={{
                    fontSize: "0.85rem",
                    fontWeight: 700,
                    color: ui.textPrimary,
                  }}
                >
                  📋 Period Breakdown
                </span>
                <span style={{ fontSize: "0.72rem", color: ui.textMuted }}>
                  {trendData.length} periods
                </span>
              </div>
              <div
                style={{ display: "flex", gap: 16, alignItems: "flex-start" }}
              >
                <div
                  data-tour="pt-trend-table"
                  style={{
                    flex: "0 0 50%",
                    background: ui.cardBg,
                    border: `1px solid ${ui.cardBorder}`,
                    borderRadius: 12,
                    overflow: "hidden",
                    marginBottom: 32,
                  }}
                >
                  <div
                    style={{
                      overflowX: "auto",
                      maxHeight: 420,
                      overflowY: "auto",
                    }}
                  >
                    <table
                      style={{
                        width: "100%",
                        borderCollapse: "collapse",
                        minWidth: 460,
                      }}
                    >
                      <thead>
                        <tr>
                          {[
                            "Period",
                            "Carry Over",
                            "Received",
                            "Released",
                            "In Progress",
                          ].map((h) => (
                            <th
                              key={h}
                              style={{
                                position: "sticky",
                                top: 0,
                                zIndex: 2,
                                background: darkMode ? "#1e2025" : "#f5f5f7",
                                padding: "10px 16px",
                                fontSize: "0.72rem",
                                fontWeight: 700,
                                color: ui.textMuted,
                                textTransform: "uppercase",
                                letterSpacing: "0.04em",
                                borderBottom: `2px solid ${ui.cardBorder}`,
                                textAlign: h === "Period" ? "left" : "center",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {[...trendData].reverse().map((row) => (
                          <tr
                            key={row.period}
                            style={{ transition: "background 0.1s" }}
                            onMouseEnter={(e) =>
                              (e.currentTarget.style.background = darkMode
                                ? "rgba(255,255,255,0.03)"
                                : "rgba(0,0,0,0.02)")
                            }
                            onMouseLeave={(e) =>
                              (e.currentTarget.style.background = "transparent")
                            }
                          >
                            <td
                              style={{
                                padding: "10px 16px",
                                fontSize: "0.83rem",
                                fontWeight: 600,
                                color: ui.textPrimary,
                                borderBottom: `1px solid ${ui.cardBorder}`,
                              }}
                            >
                              {row.period}
                            </td>
                            <td
                              style={{
                                padding: "10px 16px",
                                fontSize: "0.83rem",
                                color: "#f59e0b",
                                fontWeight: 600,
                                textAlign: "center",
                                borderBottom: `1px solid ${ui.cardBorder}`,
                              }}
                            >
                              <span
                                onClick={() =>
                                  (row.carry_over ?? 0) > 0 &&
                                  openDrill(row.period, "carry_over")
                                }
                                title="View records"
                                style={{
                                  cursor:
                                    (row.carry_over ?? 0) > 0
                                      ? "pointer"
                                      : "default",
                                  textDecoration:
                                    (row.carry_over ?? 0) > 0
                                      ? "underline dotted"
                                      : "none",
                                }}
                              >
                                {(row.carry_over ?? 0).toLocaleString()}
                              </span>
                            </td>
                            <td
                              style={{
                                padding: "10px 16px",
                                fontSize: "0.83rem",
                                color: "#2563eb",
                                fontWeight: 600,
                                textAlign: "center",
                                borderBottom: `1px solid ${ui.cardBorder}`,
                              }}
                            >
                              <span
                                onClick={() =>
                                  row.received_count > 0 &&
                                  openDrill(row.period, "received")
                                }
                                title="View records"
                                style={{
                                  cursor:
                                    row.received_count > 0
                                      ? "pointer"
                                      : "default",
                                  textDecoration:
                                    row.received_count > 0
                                      ? "underline dotted"
                                      : "none",
                                }}
                              >
                                {row.received_count.toLocaleString()}
                              </span>
                            </td>
                            <td
                              style={{
                                padding: "10px 16px",
                                fontSize: "0.83rem",
                                color: "#10b981",
                                fontWeight: 600,
                                textAlign: "center",
                                borderBottom: `1px solid ${ui.cardBorder}`,
                              }}
                            >
                              <span
                                onClick={() =>
                                  row.released_count > 0 &&
                                  openDrill(row.period, "released")
                                }
                                title="View records"
                                style={{
                                  cursor:
                                    row.released_count > 0
                                      ? "pointer"
                                      : "default",
                                  textDecoration:
                                    row.released_count > 0
                                      ? "underline dotted"
                                      : "none",
                                }}
                              >
                                {row.released_count.toLocaleString()}
                              </span>
                            </td>
                            <td
                              style={{
                                padding: "10px 16px",
                                fontSize: "0.83rem",
                                color: "#8b5cf6",
                                fontWeight: 700,
                                textAlign: "center",
                                borderBottom: `1px solid ${ui.cardBorder}`,
                              }}
                            >
                              <span
                                onClick={() =>
                                  (row.in_progress ?? 0) > 0 &&
                                  openDrill(row.period, "in_progress")
                                }
                                title="View records"
                                style={{
                                  cursor:
                                    (row.in_progress ?? 0) > 0
                                      ? "pointer"
                                      : "default",
                                  textDecoration:
                                    (row.in_progress ?? 0) > 0
                                      ? "underline dotted"
                                      : "none",
                                }}
                              >
                                {(row.in_progress ?? 0).toLocaleString()}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr>
                          {(() => {
                            const first = trendData[0];
                            const last = trendData[trendData.length - 1];
                            const rFrom = periodRange(first.period).date_from;
                            const rTo = periodRange(last.period).date_to;
                            const label = `${first.period} → ${last.period}`;
                            const cell = {
                              position: "sticky",
                              bottom: 0,
                              zIndex: 2,
                              background: darkMode ? "#1e2025" : "#f5f5f7",
                              padding: "10px 16px",
                              fontSize: "0.85rem",
                              fontWeight: 800,
                              textAlign: "center",
                              borderTop: `2px solid ${ui.cardBorder}`,
                            };
                            const num = (n, metric, range) => (
                              <span
                                onClick={() =>
                                  n > 0 && openDrill(label, metric, range)
                                }
                                title="View records"
                                style={{
                                  cursor: n > 0 ? "pointer" : "default",
                                  textDecoration:
                                    n > 0 ? "underline dotted" : "none",
                                }}
                              >
                                {n.toLocaleString()}
                              </span>
                            );
                            return (
                              <>
                                <td
                                  style={{
                                    ...cell,
                                    textAlign: "left",
                                    color: ui.textPrimary,
                                  }}
                                >
                                  Total
                                </td>
                                <td
                                  style={{ ...cell, color: ui.textMuted }}
                                  title="Carry over is a balance at the start of each period, so it is not totaled"
                                >
                                  -
                                </td>
                                <td style={{ ...cell, color: "#2563eb" }}>
                                  {num(totalReceived, "received", {
                                    date_from: rFrom,
                                    date_to: rTo,
                                  })}
                                </td>
                                <td style={{ ...cell, color: "#10b981" }}>
                                  {num(totalReleased, "released", {
                                    date_from: rFrom,
                                    date_to: rTo,
                                  })}
                                </td>
                                <td style={{ ...cell, color: "#8b5cf6" }}>
                                  {num(last.in_progress ?? 0, "in_progress", {
                                    date_from: rFrom,
                                    date_to: rTo,
                                  })}
                                </td>
                              </>
                            );
                          })()}
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
                <div
                  data-tour="pt-donut"
                  style={{
                    flex: 1,
                    background: ui.cardBg,
                    border: `1px solid ${ui.cardBorder}`,
                    borderRadius: 12,
                    padding: "24px 16px",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    minHeight: 320,
                    marginBottom: 32,
                  }}
                >
                  <TrendDonutChart
                    totalReceived={totalReceived}
                    totalReleased={totalReleased}
                    inProgress={
                      trendData[trendData.length - 1]?.in_progress ?? 0
                    }
                    darkMode={darkMode}
                    font={font}
                    ui={ui}
                  />
                </div>
              </div>
            </>
          )}
        </>
      )}

      {/* ════════════════════ TAB: Breakdown ════════════════════ */}
      {activeTab === "breakdown" && (
        <>
          <div
            data-tour="pt-dimension"
            style={{
              display: "flex",
              gap: 6,
              marginBottom: 10,
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <span style={labelStyle}>Group by:</span>
            {DIMENSION_OPTIONS.map((o) => (
              <button
                key={o.value}
                onClick={() => setDimension(o.value)}
                style={{
                  ...tabBase,
                  padding: "4px 12px",
                  background: dimension === o.value ? "#2563eb" : ui.inputBg,
                  color: dimension === o.value ? "#fff" : ui.textMuted,
                }}
              >
                {o.label}
              </button>
            ))}
          </div>
          <div
            style={{
              display: "flex",
              gap: 6,
              marginBottom: 14,
              alignItems: "center",
            }}
          >
            <span style={labelStyle}>Based on:</span>
            {[
              { value: "received", label: "Date Received" },
              { value: "released", label: "Date Released" },
            ].map((o) => (
              <button
                key={o.value}
                onClick={() => setBreakdownBasis(o.value)}
                style={{
                  ...tabBase,
                  padding: "4px 12px",
                  background:
                    breakdownBasis === o.value ? "#2563eb" : ui.inputBg,
                  color: breakdownBasis === o.value ? "#fff" : ui.textMuted,
                }}
              >
                {o.label}
              </button>
            ))}
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
              gap: 12,
              marginBottom: 18,
            }}
          >
            {[
              {
                label: "Total Records",
                value: totalBreakdown,
                color: "#2563eb",
              },
              {
                label: "Categories",
                value: breakdownData.length,
                color: ui.textPrimary,
              },
            ].map((c) => (
              <div
                key={c.label}
                style={{
                  background: ui.inputBg,
                  borderRadius: 10,
                  padding: "12px 14px",
                }}
              >
                <p
                  style={{
                    margin: "0 0 4px",
                    fontSize: "0.7rem",
                    color: ui.textMuted,
                  }}
                >
                  {c.label}
                </p>
                <p
                  style={{
                    margin: 0,
                    fontSize: "1.2rem",
                    fontWeight: 700,
                    color: c.color,
                  }}
                >
                  {breakdownLoading ? "..." : c.value.toLocaleString()}
                </p>
              </div>
            ))}
          </div>
          <div
            style={{
              background: ui.cardBg,
              border: `1px solid ${ui.cardBorder}`,
              borderRadius: 12,
              padding: "16px 18px",
            }}
          >
            {breakdownLoading ? (
              <SkeletonBox
                height={Math.max(200, breakdownData.length * 40)}
                borderRadius={10}
                ui={ui}
              />
            ) : breakdownData.length === 0 ? (
              <div
                style={{
                  height: 200,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: ui.textMuted,
                  fontSize: "0.85rem",
                }}
              >
                No data available for the selected filters.
              </div>
            ) : (
              <div data-tour="pt-breakdown-chart" style={{ height: Math.max(200, breakdownData.length * 42) }}>
                <canvas ref={barChartRef} />
              </div>
            )}
          </div>
        </>
      )}

      {/* ════════════════════ TAB: Summary ════════════════════ */}
      {activeTab === "weekly" && (
        <div style={{ paddingBottom: 80 }}>
          <div data-tour="pt-summary1" style={{ marginBottom: 28 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 10,
              }}
            >
              <p
                style={{
                  margin: 0,
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  color: ui.textMuted,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                Table 1 &nbsp;·&nbsp; Application Summary
              </p>
              <span style={{ fontSize: "0.72rem", color: ui.textMuted }}>
                Carry Over until {weeklyData?.carryOverCutoff ?? "-"}
              </span>
            </div>
            <div
              style={{
                background: ui.cardBg,
                border: `1px solid ${ui.cardBorder}`,
                borderRadius: 12,
                overflow: "hidden",
              }}
            >
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr
                    style={{
                      background: darkMode
                        ? "rgba(255,255,255,0.04)"
                        : "rgba(0,0,0,0.03)",
                    }}
                  >
                    <th
                      style={{ ...thStyle, textAlign: "left", minWidth: 170 }}
                    >
                      Application Type
                    </th>

                    {showCarryOver && <th style={thStyle}>Carry Over</th>}
                    <th style={thStyle}>Received</th>
                    <th style={thStyle}>Processed</th>
                    <th style={{ ...thStyle, color: ui.textPrimary }}>
                      Total Pending
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {weeklyData?.rows?.map((row, i) => (
                    <tr
                      key={i}
                      style={{ transition: "background 0.1s" }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.background = darkMode
                          ? "rgba(255,255,255,0.03)"
                          : "rgba(0,0,0,0.02)")
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.background = "transparent")
                      }
                    >
                      <td
                        style={{
                          ...tdStyle,
                          textAlign: "left",
                          fontWeight: 600,
                        }}
                      >
                        {row.appType}
                      </td>

                      {showCarryOver && (
                        <td
                          style={{
                            ...tdStyle,
                            color: "#f59e0b",
                            fontWeight: 600,
                          }}
                        >
                          {(row.carryOver ?? 0).toLocaleString()}
                        </td>
                      )}
                      <td
                        style={{
                          ...tdStyle,
                          color: "#2563eb",
                          fontWeight: 600,
                        }}
                      >
                        {(row.received ?? 0).toLocaleString()}
                      </td>
                      <td
                        style={{
                          ...tdStyle,
                          color: "#10b981",
                          fontWeight: 600,
                        }}
                      >
                        {(row.processed ?? 0).toLocaleString()}
                      </td>
                      <td
                        style={{
                          ...tdStyle,
                          fontWeight: 700,
                          color: "#2563eb",
                        }}
                      >
                        {(
                          (showCarryOver ? (row.carryOver ?? 0) : 0) +
                          (row.received ?? 0) -
                          (row.processed ?? 0)
                        ).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                  <tr
                    style={{
                      background: darkMode
                        ? "rgba(37,99,235,0.13)"
                        : "rgba(37,99,235,0.06)",
                    }}
                  >
                    <td
                      style={{
                        ...tdStyle,
                        textAlign: "left",
                        fontWeight: 700,
                        borderBottom: "none",
                        fontSize: "0.9rem",
                      }}
                    >
                      Total
                    </td>
                    {showCarryOver && (
                      <td
                        style={{
                          ...tdStyle,
                          fontWeight: 700,
                          borderBottom: "none",
                          color: "#f59e0b",
                        }}
                      >
                        {weeklyTotals.carryOver.toLocaleString()}
                      </td>
                    )}
                    <td
                      style={{
                        ...tdStyle,
                        fontWeight: 700,
                        borderBottom: "none",
                        color: "#2563eb",
                      }}
                    >
                      {weeklyTotals.received.toLocaleString()}
                    </td>
                    <td
                      style={{
                        ...tdStyle,
                        fontWeight: 700,
                        borderBottom: "none",
                        color: "#10b981",
                      }}
                    >
                      {weeklyTotals.processed.toLocaleString()}
                    </td>
                    <td
                      style={{
                        ...tdStyle,
                        fontWeight: 800,
                        borderBottom: "none",
                        color: "#f59e0b",
                        fontSize: "1.05rem",
                      }}
                    >
                      {(
                        (showCarryOver ? weeklyTotals.carryOver : 0) +
                        weeklyTotals.received -
                        weeklyTotals.processed
                      ).toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div>
            {/* Table 2 header */}
            <div
              data-tour="pt-summary2"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 10,
              }}
            >
              <p
                style={{
                  margin: 0,
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  color: ui.textMuted,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                Table 2 &nbsp;·&nbsp; Overall Status of Applications
              </p>
              <div style={{ display: "flex", gap: 12 }}>
                {[
                  {
                    label: "Total IN PROGRESS",
                    value: totalInProgress,
                    color: "#f59e0b",
                  },
                  {
                    label: "Steps / Stages",
                    value: statusData.length,
                    color: ui.textPrimary,
                  },
                ].map((c) => (
                  <div
                    key={c.label}
                    style={{
                      background: ui.inputBg,
                      borderRadius: 8,
                      padding: "6px 14px",
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <span style={{ fontSize: "0.7rem", color: ui.textMuted }}>
                      {c.label}
                    </span>
                    <span
                      style={{
                        fontSize: "1rem",
                        fontWeight: 700,
                        color: c.color,
                      }}
                    >
                      {statusLoading ? "…" : c.value.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Bar chart */}
            <div
              data-tour="pt-status-chart"
              style={{
                background: ui.cardBg,
                border: `1px solid ${ui.cardBorder}`,
                borderRadius: 12,
                padding: "16px 18px",
                marginBottom: 16,
              }}
            >
              {statusLoading ? (
                <SkeletonBox
                  height={Math.max(160, statusData.length * 46 || 200)}
                  borderRadius={10}
                  ui={ui}
                />
              ) : statusData.length === 0 ? (
                <div
                  style={{
                    height: 160,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: ui.textMuted,
                    fontSize: "0.85rem",
                  }}
                >
                  No IN PROGRESS applications found.
                </div>
              ) : (
                <div style={{ height: Math.max(160, statusData.length * 46) }}>
                  <canvas ref={statusChartRef} />
                </div>
              )}
            </div>

            {/* Step breakdown table */}
            {!statusLoading && statusData.length > 0 && (
              <div
                data-tour="pt-steps"
                style={{
                  background: ui.cardBg,
                  border: `1px solid ${ui.cardBorder}`,
                  borderRadius: 12,
                  overflow: "hidden",
                  marginBottom: 80,
                }}
              >
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr
                      style={{
                        background: darkMode
                          ? "rgba(255,255,255,0.04)"
                          : "rgba(0,0,0,0.03)",
                      }}
                    >
                      {["#", "Step / Stage", "Count", "% of Total"].map(
                        (h, i) => (
                          <th
                            key={h}
                            style={{
                              padding: "9px 14px",
                              fontSize: "0.72rem",
                              fontWeight: 700,
                              color: ui.textMuted,
                              textTransform: "uppercase",
                              letterSpacing: "0.04em",
                              borderBottom: `2px solid ${ui.cardBorder}`,
                              textAlign: i <= 1 ? "left" : "center",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {h}
                          </th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {statusData.map((row, i) => {
                      const pct =
                        totalInProgress > 0
                          ? ((row.count / totalInProgress) * 100).toFixed(1)
                          : "0.0";
                      const palette = STEP_COLORS[i % STEP_COLORS.length];
                      return (
                        <tr
                          key={row.step}
                          style={{ transition: "background 0.1s" }}
                          onMouseEnter={(e) =>
                            (e.currentTarget.style.background = darkMode
                              ? "rgba(255,255,255,0.03)"
                              : "rgba(0,0,0,0.02)")
                          }
                          onMouseLeave={(e) =>
                            (e.currentTarget.style.background = "transparent")
                          }
                        >
                          <td
                            style={{
                              padding: "10px 14px",
                              fontSize: "0.78rem",
                              color: ui.textMuted,
                              borderBottom: `1px solid ${ui.cardBorder}`,
                              width: 36,
                            }}
                          >
                            {i + 1}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              fontSize: "0.85rem",
                              fontWeight: 600,
                              color: ui.textPrimary,
                              borderBottom: `1px solid ${ui.cardBorder}`,
                            }}
                          >
                            <span
                              style={{
                                display: "inline-block",
                                padding: "2px 8px",
                                borderRadius: 5,
                                background: palette.bg,
                                border: `1px solid ${palette.border}`,
                                color: palette.text,
                                fontSize: "0.78rem",
                                fontWeight: 600,
                              }}
                            >
                              {row.step}
                            </span>
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              fontSize: "0.88rem",
                              fontWeight: 700,
                              color: palette.text,
                              borderBottom: `1px solid ${ui.cardBorder}`,
                              textAlign: "center",
                            }}
                          >
                            {row.count.toLocaleString()}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              borderBottom: `1px solid ${ui.cardBorder}`,
                              textAlign: "center",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 8,
                                justifyContent: "center",
                              }}
                            >
                              <div
                                style={{
                                  flex: 1,
                                  maxWidth: 100,
                                  height: 6,
                                  borderRadius: 3,
                                  background: darkMode
                                    ? "rgba(255,255,255,0.08)"
                                    : "rgba(0,0,0,0.07)",
                                  overflow: "hidden",
                                }}
                              >
                                <div
                                  style={{
                                    height: "100%",
                                    width: `${pct}%`,
                                    background: palette.border,
                                    borderRadius: 3,
                                    transition: "width 0.4s",
                                  }}
                                />
                              </div>
                              <span
                                style={{
                                  fontSize: "0.78rem",
                                  fontWeight: 600,
                                  color: ui.textMuted,
                                  minWidth: 38,
                                }}
                              >
                                {pct}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    <tr
                      style={{
                        background: darkMode
                          ? "rgba(245,158,11,0.1)"
                          : "rgba(245,158,11,0.06)",
                      }}
                    >
                      <td
                        colSpan={2}
                        style={{
                          padding: "11px 14px",
                          fontSize: "0.88rem",
                          fontWeight: 700,
                          color: ui.textPrimary,
                          borderTop: `2px solid ${ui.cardBorder}`,
                        }}
                      >
                        Total
                      </td>
                      <td
                        style={{
                          padding: "11px 14px",
                          fontSize: "1rem",
                          fontWeight: 800,
                          color: "#f59e0b",
                          borderTop: `2px solid ${ui.cardBorder}`,
                          textAlign: "center",
                        }}
                      >
                        {totalInProgress.toLocaleString()}
                      </td>
                      <td
                        style={{
                          padding: "11px 14px",
                          fontSize: "0.85rem",
                          fontWeight: 700,
                          color: "#f59e0b",
                          borderTop: `2px solid ${ui.cardBorder}`,
                          textAlign: "center",
                        }}
                      >
                        100%
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ════════════════════ Drill-down modal ════════════════════ */}
      {drill && (
        <div
          onClick={() => setDrill(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.55)",
            zIndex: 100,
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
              width: "min(1000px, 100%)",
              maxHeight: "85vh",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div
              data-tour="pd-header"
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "14px 18px",
                borderBottom: `1px solid ${ui.cardBorder}`,
              }}
            >
              <div>
                <div
                  style={{
                    fontWeight: 700,
                    color: ui.textPrimary,
                    fontSize: "0.95rem",
                  }}
                >
                  {DRILL_LABELS[drill.metric] || drill.metric} · {drill.period}
                </div>
                <div style={{ fontSize: "0.72rem", color: ui.textMuted }}>
                  {drillLoading
                    ? "Loading…"
                    : drillTotal > drillRows.length
                      ? `Showing ${drillRows.length.toLocaleString()} of ${drillTotal.toLocaleString()} records`
                      : `${drillRows.length.toLocaleString()} records`}
                </div>
              </div>
              <button
                data-tour="pd-close"
                onClick={() => setDrill(null)}
                style={{
                  background: "none",
                  border: "none",
                  color: ui.textMuted,
                  fontSize: "1.4rem",
                  cursor: "pointer",
                }}
              >
                ×
              </button>
            </div>

            <div style={{ overflow: "auto" }}>
              {drillLoading ? (
                <div style={{ padding: 18 }}>
                  <SkeletonBox height={200} ui={ui} />
                </div>
              ) : drillRows.length === 0 ? (
                <div
                  style={{
                    padding: 40,
                    textAlign: "center",
                    color: ui.textMuted,
                    fontSize: "0.85rem",
                  }}
                >
                  No records found.
                </div>
              ) : (
                <table data-tour="pd-table" style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr>
                      {Object.keys(drillRows[0]).map((k) => (
                        <th
                          key={k}
                          style={{
                            ...thStyle,
                            textAlign: "left",
                            position: "sticky",
                            top: 0,
                            background: darkMode ? "#1e2025" : "#f5f5f7",
                          }}
                        >
                          {k.replace(/_/g, " ")}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {drillRows.map((r, i) => (
                      <tr key={i}>
                        {Object.keys(drillRows[0]).map((k) => (
                          <td
                            key={k}
                            style={{
                              ...tdStyle,
                              textAlign: "left",
                              fontSize: "0.8rem",
                            }}
                          >
                            {r[k] ?? "-"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {showCompare && (
        <ComparisonReportModal
          ui={ui}
          darkMode={darkMode}
          sharedParams={sharedParams}
          filterText={activeFilterText}
          yearOptions={YEAR_OPTIONS.filter((o) => o.value).map((o) =>
            Number(o.value),
          )}
          onClose={() => setShowCompare(false)}
        />
      )}
    </div>
  );
}
