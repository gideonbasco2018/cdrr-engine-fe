import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  getDashboardDetail,
  getDashboardEntryTypes,
} from "../../api/dashboard";
import { FB } from "./constants";
import DoctrackModal from "../reports/actions/DoctrackModal.jsx";
import { statusBadge, fmtDateTime, formatDateRange } from "./utils";
import {
  generatePDF,
  generateExcel,
  generateCorrectionTransmittal,
  generateCorrectionExcel,
} from "../tasks/DataTable/TransmittalGenerator";

const PAGE_SIZE = 10;
const NO_PARAMS = {}; // stable default, so useCallback deps don't change every render

// Display-only date formatter. Parses YYYY-MM-DD manually to avoid timezone shifts.
const fmtDateOnly = (value) => {
  if (!value) return "—";
  const m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  const d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

// Used only until the list from the database is loaded (or if loading fails)
const FALLBACK_ENTRY_TYPES = [
  "APPEAL",
  "CANCELLATION OF CPR",
  "CORRECTION",
  "ORIGINAL",
  "RECONSTRUCTION",
  "VALIDITY EXTENSION",
];

// Multi-select dropdown with checkboxes
export function EntryTypeSelect({ value, onChange, options, ui, inputStyle }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0, maxHeight: 320 });
  const ref = useRef(null);
  const btnRef = useRef(null);

  // Position the menu relative to the viewport so the modal's
  // overflow: hidden cannot clip it.
  const toggleMenu = () => {
    if (open) {
      setOpen(false);
      return;
    }
    const r = btnRef.current?.getBoundingClientRect();
    if (r) {
      const spaceBelow = window.innerHeight - r.bottom - 12;
      setPos({
        top: r.bottom + 4,
        left: r.left,
        maxHeight: Math.max(160, Math.min(320, spaceBelow)),
      });
    }
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const dismiss = () => setOpen(false);
    document.addEventListener("mousedown", close);
    window.addEventListener("resize", dismiss);
    window.addEventListener("scroll", dismiss, true);
    return () => {
      document.removeEventListener("mousedown", close);
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("scroll", dismiss, true);
    };
  }, [open]);

  const toggle = (t) =>
    onChange(value.includes(t) ? value.filter((x) => x !== t) : [...value, t]);

  const label =
    value.length === 0
      ? "All Types"
      : value.length === 1
        ? value[0]
        : `${value.length} selected`;

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button
        type="button"
        ref={btnRef}
        onClick={toggleMenu}
        style={{
          ...inputStyle,
          width: 170,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 6,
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
          {label}
        </span>
        <span style={{ fontSize: "0.6rem", color: ui.textMuted }}>▼</span>
      </button>

      {open && (
        <div
          style={{
            position: "fixed",
            top: pos.top,
            left: pos.left,
            maxHeight: pos.maxHeight,
            overflowY: "auto",
            zIndex: 1200,
            minWidth: 250,
            background: ui.cardBg,
            border: `1px solid ${ui.cardBorder}`,
            borderRadius: 8,
            boxShadow: "0 6px 20px rgba(0,0,0,0.3)",
            padding: 6,
          }}
        >
          <button
            type="button"
            onClick={() => onChange([])}
            style={{
              background: "none",
              border: "none",
              color: FB,
              fontSize: "0.78rem",
              fontWeight: 600,
              cursor: "pointer",
              padding: "6px 8px",
              fontFamily: "inherit",
            }}
          >
            Clear selection
          </button>
          {options.map((t) => (
            <label
              key={t}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "6px 8px",
                borderRadius: 6,
                cursor: "pointer",
                fontSize: "0.78rem",
                color: ui.textPrimary,
              }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.background = ui.hoverBg)
              }
              onMouseLeave={(e) =>
                (e.currentTarget.style.background = "transparent")
              }
            >
              <input
                type="checkbox"
                checked={value.includes(t)}
                onChange={() => toggle(t)}
              />
              {t}
            </label>
          ))}
          <div
            style={{
              padding: "6px 8px 4px",
              fontSize: "0.68rem",
              color: ui.textMuted,
              borderTop: `1px solid ${ui.divider}`,
              marginTop: 4,
            }}
          >
            ORIGINAL also includes records with no entry type.
          </div>
        </div>
      )}
    </div>
  );
}

export default function MetricDetailModal({
  metricKey,
  metricLabel,
  dateParams,
  baseParams = NO_PARAMS,
  initialStep = "",
  onClose,
  onRowClick,
  onViewLogs,
  ui,
  darkMode = false,
}) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [openMenuRow, setOpenMenuRow] = useState(null);
  const [dtnSort, setDtnSort] = useState(null); // null | "asc" | "desc"
  const [doctrackDtn, setDoctrackDtn] = useState(null);
  const doctrackRecord = useMemo(
    () => (doctrackDtn ? { dtn: doctrackDtn } : null),
    [doctrackDtn],
  );

  const [entryTypeOptions, setEntryTypeOptions] =
    useState(FALLBACK_ENTRY_TYPES);

  useEffect(() => {
    let cancelled = false;
    getDashboardEntryTypes()
      .then((res) => {
        if (!cancelled && res?.entry_types?.length) {
          setEntryTypeOptions(res.entry_types);
        }
      })
      .catch(() => {
        // keep the fallback list
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleDtnSort = () => {
    setDtnSort((prev) =>
      prev === null ? "asc" : prev === "asc" ? "desc" : null,
    );
  };

  // ── Filters ───────────────────────────────────────────────────────────────
  const [filterFrom, setFilterFrom] = useState("");
  const [filterTo, setFilterTo] = useState("");
  const [filterStep, setFilterStep] = useState(initialStep);
  const [filterDtn, setFilterDtn] = useState("");
  const [filterEntryTypes, setFilterEntryTypes] = useState([]);
  const [appliedFrom, setAppliedFrom] = useState("");
  const [appliedTo, setAppliedTo] = useState("");
  const [appliedStep, setAppliedStep] = useState(initialStep);
  const [appliedDtn, setAppliedDtn] = useState("");
  const [appliedEntryTypes, setAppliedEntryTypes] = useState([]);

  const hasActiveDateFilter = appliedFrom || appliedTo;
  const hasActiveStepFilter = !!appliedStep;
  const hasActiveDtnFilter = !!appliedDtn;
  const hasActiveEntryFilter = appliedEntryTypes.length > 0;
  const hasActiveFilter =
    hasActiveDateFilter ||
    hasActiveStepFilter ||
    hasActiveDtnFilter ||
    hasActiveEntryFilter;
  const hasPending = !!(
    filterFrom ||
    filterTo ||
    filterStep ||
    filterDtn ||
    filterEntryTypes.length
  );

  const applyFilter = () => {
    setAppliedFrom(filterFrom);
    setAppliedTo(filterTo);
    setAppliedStep(filterStep);
    setAppliedDtn(filterDtn);
    setAppliedEntryTypes(filterEntryTypes);
    fetchPage(1, filterFrom, filterTo, filterStep, filterDtn, filterEntryTypes);
  };

  const clearFilter = () => {
    setFilterFrom("");
    setFilterTo("");
    setFilterStep("");
    setFilterDtn("");
    setAppliedFrom("");
    setAppliedTo("");
    setAppliedStep("");
    setAppliedDtn("");
    setFilterEntryTypes([]);
    setAppliedEntryTypes([]);
    fetchPage(1, "", "", "", "", []);
  };

  const fetchPage = useCallback(
    async (p, accFrom, accTo, step, dtn, entryTypes) => {
      setLoading(true);
      setError(null);
      try {
        const extraParams = {};
        const resolvedFrom = accFrom !== undefined ? accFrom : appliedFrom;
        const resolvedTo = accTo !== undefined ? accTo : appliedTo;
        const resolvedStep = step !== undefined ? step : appliedStep;
        const resolvedDtn = dtn !== undefined ? dtn : appliedDtn;
        const resolvedEntry =
          entryTypes !== undefined ? entryTypes : appliedEntryTypes;
        if (resolvedFrom) extraParams.accomplished_date_from = resolvedFrom;
        if (resolvedTo) extraParams.accomplished_date_to = resolvedTo;
        if (resolvedStep) extraParams.app_step = resolvedStep;
        if (resolvedDtn) extraParams.dtn = resolvedDtn;
        if (resolvedEntry.length) extraParams.entry_types = resolvedEntry;
        if (dtnSort) {
          extraParams.sort_by = "dtn";
          extraParams.sort_dir = dtnSort;
        }

        const res = await getDashboardDetail({
          metric: metricKey,
          page: p,
          page_size: PAGE_SIZE,
          ...dateParams,
          ...baseParams,
          ...extraParams,
        });
        setData(res.data);

        setTotal(res.total);
        setTotalPages(res.total_pages);
        setPage(res.page);
      } catch (err) {
        setError(
          err?.response?.data?.detail || err.message || "Failed to load",
        );
        setData([]);
      } finally {
        setLoading(false);
      }
    },
    [
      metricKey,
      dateParams,
      baseParams,
      appliedFrom,
      appliedTo,
      appliedStep,
      appliedDtn,
      appliedEntryTypes,
      dtnSort,
    ],
  );

  useEffect(() => {
    const handler = () => {
      setOpenMenuRow(null);
      setShowExportMenu(false);
    };
    document.addEventListener("click", handler);
    return () => document.removeEventListener("click", handler);
  }, []);

  useEffect(() => {
    fetchPage(1);
  }, [fetchPage]);

  const [transmittalLoading, setTransmittalLoading] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showTransmittalChoice, setShowTransmittalChoice] = useState(false);
  const [correctionTransmittalLoading, setCorrectionTransmittalLoading] =
    useState(false);
  const [showCorrectionTransmittalChoice, setShowCorrectionTransmittalChoice] =
    useState(false);
  const toCorrectionTransmittalRow = (r) => {
    // Replace ║ with a newline so the subject wraps inside the PDF cell
    const subjectText = r.subject ? r.subject.replace("║", "\n").trim() : "";

    return {
      dtn: r.dtn ?? "N/A",
      ltoEmail: r.lto_email ?? "N/A",
      oldDtn: r.old_rsn ?? "N/A",
      dateReceived: r.date_received_fdac ?? "N/A",
      typeOfLetter: r.entry_type ?? "N/A",
      subject: subjectText,
      evaluator: r.evaluator || "",
      remarks: "",
    };
  };
  // Map a modal row → transmittal row shape
  const toTransmittalRow = (r) => ({
    dtn: r.dtn ?? "N/A",
    ltoCompany: r.lto_company ?? "N/A",
    ltoAdd: r.lto_address ?? "N/A",
    ltoEmail: r.lto_email ?? "N/A",
    secpa: r.secpa ?? "N/A",
    appType: r.app_type ?? "N/A",
    regNo: r.reg_no ?? "N/A",
    typeDocReleased: r.type_doc_released ?? "N/A",
    attaReleased: r.atta_released ?? "N/A",
    dateReleased: r.end_date
      ? new Date(r.end_date).toLocaleDateString("en-PH", {
          year: "numeric",
          month: "long",
          day: "numeric",
        })
      : "N/A",
  });

  const fetchAllTransmittalRows = async () => {
    const extraParams = { ...baseParams };
    if (appliedFrom) extraParams.accomplished_date_from = appliedFrom;
    if (appliedTo) extraParams.accomplished_date_to = appliedTo;
    if (appliedStep) extraParams.app_step = appliedStep;
    if (appliedDtn) extraParams.dtn = appliedDtn;
    if (appliedEntryTypes.length) extraParams.entry_types = appliedEntryTypes;

    const firstRes = await getDashboardDetail({
      metric: metricKey,
      page: 1,
      page_size: 500,
      ...dateParams,
      ...extraParams,
    });
    let rows = firstRes.data.map(toTransmittalRow);

    for (let p = 2; p <= firstRes.total_pages; p++) {
      const res = await getDashboardDetail({
        metric: metricKey,
        page: p,
        page_size: 500,
        ...dateParams,
        ...extraParams,
      });
      rows.push(...res.data.map(toTransmittalRow));
    }
    return rows;
  };

  const handleGenerateTransmittalChoice = async (format) => {
    setShowTransmittalChoice(false);
    setTransmittalLoading(true);
    try {
      const rows = await fetchAllTransmittalRows();
      if (format === "pdf") {
        await generatePDF(rows, metricKey);
      } else if (format === "excel") {
        await generateExcel(rows, metricKey);
      } else {
        await generatePDF(rows, metricKey);
        await generateExcel(rows, metricKey);
      }
    } catch (err) {
      console.error("Transmittal export failed:", err);
    } finally {
      setTransmittalLoading(false);
    }
  };

  const fetchAllCorrectionTransmittalRows = async () => {
    const extraParams = { ...baseParams };
    if (appliedFrom) extraParams.accomplished_date_from = appliedFrom;
    if (appliedTo) extraParams.accomplished_date_to = appliedTo;
    if (appliedStep) extraParams.app_step = appliedStep;
    if (appliedDtn) extraParams.dtn = appliedDtn;
    if (appliedEntryTypes.length) extraParams.entry_types = appliedEntryTypes;

    const firstRes = await getDashboardDetail({
      metric: metricKey,
      page: 1,
      page_size: 500,
      ...dateParams,
      ...extraParams,
    });
    let rows = firstRes.data.map(toCorrectionTransmittalRow);

    for (let p = 2; p <= firstRes.total_pages; p++) {
      const res = await getDashboardDetail({
        metric: metricKey,
        page: p,
        page_size: 500,
        ...dateParams,
        ...extraParams,
      });
      rows.push(...res.data.map(toCorrectionTransmittalRow));
    }
    return rows;
  };

  const handleGenerateCorrectionTransmittalChoice = async (format) => {
    setShowCorrectionTransmittalChoice(false);
    setCorrectionTransmittalLoading(true);
    try {
      const rows = await fetchAllCorrectionTransmittalRows();
      if (format === "pdf") {
        await generateCorrectionTransmittal(rows, metricKey);
      } else if (format === "excel") {
        await generateCorrectionExcel(rows, metricKey);
      } else {
        await generateCorrectionTransmittal(rows, metricKey);
        await generateCorrectionExcel(rows, metricKey);
      }
    } catch (err) {
      console.error("Correction transmittal export failed:", err);
    } finally {
      setCorrectionTransmittalLoading(false);
    }
  };

  const handleExport = async (format, scope) => {
    setShowExportMenu(false);
    setTransmittalLoading(true);
    try {
      let rows;
      if (scope === "page") {
        rows = data.map(toTransmittalRow);
      } else {
        // Fetch all pages with current filters
        const extraParams = { ...baseParams };
        if (appliedFrom) extraParams.accomplished_date_from = appliedFrom;
        if (appliedTo) extraParams.accomplished_date_to = appliedTo;
        if (appliedStep) extraParams.app_step = appliedStep;
        if (appliedDtn) extraParams.dtn = appliedDtn;
        if (appliedEntryTypes.length)
          extraParams.entry_types = appliedEntryTypes;

        const firstRes = await getDashboardDetail({
          metric: metricKey,
          page: 1,
          page_size: 500,
          ...dateParams,
          ...baseParams,
          ...extraParams,
        });
        rows = firstRes.data.map(toTransmittalRow);

        // If there are more pages, fetch them too
        for (let p = 2; p <= firstRes.total_pages; p++) {
          const res = await getDashboardDetail({
            metric: metricKey,
            page: p,
            page_size: 500,
            ...dateParams,
            ...baseParams,
            ...extraParams,
          });
          rows.push(...res.data.map(toTransmittalRow));
        }
      }

      if (format === "pdf") await generatePDF(rows, metricKey);
      if (format === "excel") await generateExcel(rows, metricKey);
      if (format === "both") {
        await generatePDF(rows, metricKey);
        await generateExcel(rows, metricKey);
      }
    } catch (err) {
      console.error("Transmittal export failed:", err);
    } finally {
      setTransmittalLoading(false);
    }
  };

  const accentColor =
    metricKey === "received"
      ? "#1877F2"
      : metricKey === "completed"
        ? "#36a420"
        : metricKey === "on_process"
          ? "#f59e0b"
          : FB;

  const metricIcon =
    metricKey === "received"
      ? "👁️"
      : metricKey === "completed"
        ? "✅"
        : metricKey === "on_process"
          ? "⏳"
          : "🎯";

  const startRow = (page - 1) * PAGE_SIZE + 1;
  const endRow = Math.min(startRow + PAGE_SIZE - 1, total);

  // Input style helper
  const inputStyle = {
    padding: "5px 10px",
    borderRadius: 7,
    border: `1px solid ${ui.cardBorder}`,
    background: ui.inputBg,
    color: ui.textPrimary,
    fontSize: "0.76rem",
    fontFamily: "inherit",
    outline: "none",
    cursor: "pointer",
    colorScheme: darkMode ? "dark" : "light",
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        background: "rgba(0,0,0,0.52)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: ui.cardBg,
          border: `1px solid ${ui.cardBorder}`,
          borderRadius: 14,
          width: "100%",
          maxWidth: 1500,
          maxHeight: "92vh",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          boxShadow: "0 8px 40px rgba(0,0,0,0.28)",
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: "16px 20px",
            borderBottom: `1px solid ${ui.divider}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexShrink: 0,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 10,
                background: `${accentColor}18`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "1.2rem",
              }}
            >
              {metricIcon}
            </div>
            <div>
              <h3
                style={{
                  margin: 0,
                  fontSize: "1rem",
                  fontWeight: 700,
                  color: ui.textPrimary,
                }}
              >
                {metricLabel}
              </h3>
              <p style={{ margin: 0, fontSize: "0.75rem", color: ui.textSub }}>
                {loading
                  ? "Loading…"
                  : `${total.toLocaleString()} application${total !== 1 ? "s" : ""}`}
                {dateParams?.date_from && dateParams?.date_to
                  ? ` · ${formatDateRange(dateParams.date_from, dateParams.date_to)}`
                  : ""}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: ui.inputBg,
              border: `1px solid ${ui.cardBorder}`,
              borderRadius: 8,
              width: 32,
              height: 32,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              color: ui.textMuted,
              fontSize: "1rem",
            }}
          >
            ✕
          </button>
        </div>

        {/* ── Filter Bar ── */}
        <div
          style={{
            padding: "10px 20px",
            borderBottom: `1px solid ${ui.divider}`,
            display: "flex",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
            flexShrink: 0,
            background: hasActiveFilter ? `${accentColor}08` : "transparent",
          }}
        >
          {/* Accomplished Date */}
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span
              style={{
                fontSize: "0.7rem",
                fontWeight: 700,
                color: ui.textMuted,
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                whiteSpace: "nowrap",
              }}
            >
              📅 Accomplished
            </span>
            <input
              type="date"
              value={filterFrom}
              onChange={(e) => setFilterFrom(e.target.value)}
              style={inputStyle}
            />
            <span style={{ fontSize: "0.72rem", color: ui.textMuted }}>→</span>
            <input
              type="date"
              value={filterTo}
              onChange={(e) => setFilterTo(e.target.value)}
              style={inputStyle}
            />
          </div>

          {/* Divider */}
          <div
            style={{
              width: 1,
              height: 22,
              background: ui.divider,
              flexShrink: 0,
            }}
          />

          {/* DTN Search */}
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span
              style={{
                fontSize: "0.7rem",
                fontWeight: 700,
                color: ui.textMuted,
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                whiteSpace: "nowrap",
              }}
            >
              🔢 DTN
            </span>
            <div style={{ position: "relative" }}>
              <input
                type="text"
                placeholder="Search DTN..."
                value={filterDtn}
                onChange={(e) => setFilterDtn(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && applyFilter()} // Enter key support
                style={{
                  ...inputStyle,
                  width: 160,
                  paddingRight: filterDtn ? "1.6rem" : "0.6rem",
                }}
              />
              {filterDtn && (
                <button
                  onClick={() => setFilterDtn("")}
                  style={{
                    position: "absolute",
                    right: "0.4rem",
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "transparent",
                    border: "none",
                    color: ui.textMuted,
                    cursor: "pointer",
                    fontSize: "0.65rem",
                    padding: 0,
                    lineHeight: 1,
                  }}
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          {/* Divider */}
          <div
            style={{
              width: 1,
              height: 22,
              background: ui.divider,
              flexShrink: 0,
            }}
          />

          {/* Step */}
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span
              style={{
                fontSize: "0.7rem",
                fontWeight: 700,
                color: ui.textMuted,
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                whiteSpace: "nowrap",
              }}
            >
              📌 Step
            </span>
            <select
              value={filterStep}
              onChange={(e) => setFilterStep(e.target.value)}
              style={{ ...inputStyle, width: 160 }}
            >
              <option value="">All Steps</option>
              {[
                "Quality Evaluation",
                "Decking",
                "Decking LRD",
                "S&E",
                "S&E Checker",
                "S&E Supervisor",
                "Compliance",
                "Checking",
                "Supervisor",
                "QA Admin",
                "LRD Chief Admin",
                "OD-Receiving",
                "OD-Releasing",
                "Releasing Officer",
              ]
                .concat(
                  [initialStep, appliedStep].filter(
                    (s, i, arr) =>
                      s &&
                      arr.indexOf(s) === i &&
                      ![
                        "Quality Evaluation",
                        "Decking",
                        "Decking LRD",
                        "S&E",
                        "S&E Checker",
                        "S&E Supervisor",
                        "Compliance",
                        "Checking",
                        "Supervisor",
                        "QA Admin",
                        "LRD Chief Admin",
                        "OD-Receiving",
                        "OD-Releasing",
                        "Releasing Officer",
                      ].includes(s),
                  ),
                )
                .map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
            </select>
          </div>

          {/* Divider */}
          <div
            style={{
              width: 1,
              height: 22,
              background: ui.divider,
              flexShrink: 0,
            }}
          />

          {/* Entry Type */}
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span
              style={{
                fontSize: "0.7rem",
                fontWeight: 700,
                color: ui.textMuted,
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                whiteSpace: "nowrap",
              }}
            >
              🏷️ Entry Type
            </span>
            <EntryTypeSelect
              value={filterEntryTypes}
              onChange={setFilterEntryTypes}
              options={entryTypeOptions}
              ui={ui}
              inputStyle={inputStyle}
            />
          </div>

          {/* Apply */}
          <button
            onClick={applyFilter}
            disabled={!hasPending}
            style={{
              padding: "5px 14px",
              borderRadius: 7,
              border: "none",
              background: hasPending ? FB : ui.progressBg,
              color: hasPending ? "#fff" : ui.textMuted,
              fontSize: "0.76rem",
              fontWeight: 700,
              cursor: hasPending ? "pointer" : "not-allowed",
              fontFamily: "inherit",
              opacity: hasPending ? 1 : 0.5,
              whiteSpace: "nowrap",
            }}
          >
            Apply
          </button>

          {/* Clear all */}
          {hasActiveFilter && (
            <button
              onClick={clearFilter}
              style={{
                padding: "5px 12px",
                borderRadius: 7,
                border: `1px solid ${ui.cardBorder}`,
                background: "transparent",
                color: "#e02020",
                fontSize: "0.74rem",
                fontWeight: 600,
                cursor: "pointer",
                fontFamily: "inherit",
                whiteSpace: "nowrap",
              }}
            >
              ✕ Clear all
            </button>
          )}

          {/* Active filter pills */}
          {hasActiveDateFilter && (
            <span
              style={{
                fontSize: "0.71rem",
                color: accentColor,
                fontWeight: 600,
                padding: "3px 10px",
                borderRadius: 99,
                background: `${accentColor}15`,
                whiteSpace: "nowrap",
              }}
            >
              📅{" "}
              {appliedFrom
                ? new Date(appliedFrom).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })
                : "—"}
              {" → "}
              {appliedTo
                ? new Date(appliedTo).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })
                : "—"}
            </span>
          )}

          {hasActiveStepFilter && (
            <span
              style={{
                fontSize: "0.71rem",
                color: "#f59e0b",
                fontWeight: 600,
                padding: "3px 10px",
                borderRadius: 99,
                background: "#f59e0b18",
                whiteSpace: "nowrap",
              }}
            >
              📌 {appliedStep}
            </span>
          )}

          {hasActiveEntryFilter && (
            <span
              style={{
                fontSize: "0.71rem",
                color: "#0ea5e9",
                fontWeight: 600,
                padding: "3px 10px",
                borderRadius: 99,
                background: "#0ea5e915",
                whiteSpace: "nowrap",
              }}
            >
              🏷️ {appliedEntryTypes.join(", ")}
            </span>
          )}

          {hasActiveDtnFilter && (
            <span
              style={{
                fontSize: "0.71rem",
                color: "#6366f1",
                fontWeight: 600,
                padding: "3px 10px",
                borderRadius: 99,
                background: "#6366f115",
                whiteSpace: "nowrap",
              }}
            >
              🔢 {appliedDtn}
            </span>
          )}
        </div>

        {/* Body */}
        <div style={{ overflowY: "auto", flex: 1, minHeight: 0 }}>
          {loading && (
            <div
              style={{
                padding: 16,
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  style={{
                    height: 44,
                    borderRadius: 8,
                    background: ui.progressBg,
                    animation: "cdrrPulse 1.2s ease-in-out infinite",
                    animationDelay: `${i * 0.07}s`,
                  }}
                />
              ))}
            </div>
          )}

          {!loading && error && (
            <div
              style={{
                padding: "2rem",
                textAlign: "center",
                color: "#e02020",
                fontSize: "0.84rem",
              }}
            >
              ⚠️ {error}&nbsp;
              <button
                onClick={() => fetchPage(page)}
                style={{
                  background: "none",
                  border: "none",
                  color: FB,
                  cursor: "pointer",
                  fontWeight: 700,
                  fontSize: "0.84rem",
                  fontFamily: "inherit",
                }}
              >
                Retry
              </button>
            </div>
          )}

          {!loading && !error && data.length === 0 && (
            <div
              style={{
                padding: "3rem",
                textAlign: "center",
                color: ui.textMuted,
                fontSize: "0.84rem",
              }}
            >
              {hasActiveFilter
                ? "No records found for the applied filters."
                : "No records found."}
            </div>
          )}

          {!loading && !error && data.length > 0 && (
            <div style={{ overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: "0.8rem",
                  fontFamily: "inherit",
                }}
              >
                <thead>
                  <tr
                    style={{
                      background: ui.pageBg,
                      position: "sticky",
                      top: 0,
                      zIndex: 1,
                    }}
                  >
                    {[
                      { label: "#", align: "center", width: 40 },
                      { label: "DTN", align: "left", sortable: true },
                      { label: "Company", align: "left" },
                      { label: "Email", align: "left" },
                      { label: "Brand Name", align: "left" },
                      { label: "Generic Name", align: "left" },
                      { label: "Entry Type", align: "left" },
                      {
                        label: "Step",
                        align: "left",
                        stepHighlight: hasActiveStepFilter,
                      },
                      { label: "Status", align: "center" },
                      { label: "Received Central", align: "right" },
                      { label: "Start Date", align: "right" },
                      {
                        label: "Accomplished Date",
                        align: "right",
                        highlight: hasActiveDateFilter,
                      },
                      { label: "Action", align: "center", width: 60 },
                    ].map((col, ci) => {
                      const hlColor = col.stepHighlight
                        ? "#f59e0b"
                        : col.highlight
                          ? accentColor
                          : col.sortable && dtnSort
                            ? accentColor
                            : null;
                      return (
                        <th
                          key={ci}
                          onClick={col.sortable ? toggleDtnSort : undefined}
                          style={{
                            padding: "9px 12px",
                            textAlign: col.align,
                            fontSize: "0.69rem",
                            fontWeight: 700,
                            color: hlColor || ui.textMuted,
                            textTransform: "uppercase",
                            letterSpacing: "0.05em",
                            borderBottom: `1px solid ${hlColor || ui.cardBorder}`,
                            whiteSpace: "nowrap",
                            width: col.width || "auto",
                            cursor: col.sortable ? "pointer" : "default",
                            userSelect: col.sortable ? "none" : "auto",
                          }}
                        >
                          {col.label}
                          {(col.highlight || col.stepHighlight) && (
                            <span style={{ marginLeft: 4 }}>▼</span>
                          )}
                          {col.sortable && (
                            <span
                              style={{
                                marginLeft: 4,
                                opacity: dtnSort ? 1 : 0.4,
                              }}
                            >
                              {dtnSort === "asc"
                                ? "▲"
                                : dtnSort === "desc"
                                  ? "▼"
                                  : "⇅"}
                            </span>
                          )}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {data.map((row, ri) => {
                    const badge = statusBadge(row.application_status, ui);
                    const isEven = ri % 2 === 0;
                    const isLast = ri === data.length - 1;
                    const border = !isLast ? `1px solid ${ui.divider}` : "none";
                    const rowNum = startRow + ri;

                    return (
                      <tr
                        key={row.log_id}
                        onClick={() => onRowClick && onRowClick(row)}
                        style={{
                          background: isEven ? "transparent" : `${ui.pageBg}88`,
                          cursor: onRowClick ? "pointer" : "default",
                        }}
                        onMouseEnter={(e) =>
                          (e.currentTarget.style.background = ui.hoverBg)
                        }
                        onMouseLeave={(e) =>
                          (e.currentTarget.style.background = isEven
                            ? "transparent"
                            : `${ui.pageBg}88`)
                        }
                      >
                        <td
                          style={{
                            padding: "9px 12px",
                            textAlign: "center",
                            color: ui.textMuted,
                            fontSize: "0.73rem",
                            borderBottom: border,
                          }}
                        >
                          {rowNum}
                        </td>
                        <td
                          style={{
                            padding: "9px 12px",
                            borderBottom: border,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {row.dtn ? (
                            <button
                              onClick={(e) => {
                                e.stopPropagation(); // don't trigger the row click
                                setDoctrackDtn(row.dtn);
                              }}
                              title="Open Doctrack"
                              style={{
                                background: "none",
                                border: "none",
                                padding: 0,
                                fontFamily: "inherit",
                                fontWeight: 700,
                                color: accentColor,
                                fontSize: "0.82rem",
                                cursor: "pointer",
                                textDecoration: "underline",
                                textUnderlineOffset: 3,
                                textDecorationColor: `${accentColor}66`,
                              }}
                            >
                              {row.dtn}
                            </button>
                          ) : (
                            <span style={{ color: accentColor }}>—</span>
                          )}
                        </td>
                        <td
                          style={{
                            padding: "9px 12px",
                            color: ui.textSub,
                            borderBottom: border,
                            minWidth: 180,
                            maxWidth: 280,
                          }}
                        >
                          <span
                            style={{
                              display: "block",
                              fontSize: "0.76rem",
                              lineHeight: 1.4,
                              wordBreak: "break-word",
                            }}
                          >
                            {row.lto_company || "—"}
                          </span>
                        </td>
                        <td
                          style={{
                            padding: "9px 12px",
                            color: ui.textSub,
                            borderBottom: border,
                            maxWidth: 220,
                          }}
                        >
                          <span
                            title={row.lto_email || ""}
                            style={{
                              display: "block",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                              fontSize: "0.76rem",
                            }}
                          >
                            {row.lto_email || "—"}
                          </span>
                        </td>

                        <td
                          style={{
                            padding: "9px 12px",
                            color: ui.textPrimary,
                            fontWeight: 500,
                            borderBottom: border,
                            maxWidth: 180,
                          }}
                        >
                          <span
                            style={{
                              display: "block",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {row.brand_name || "—"}
                          </span>
                        </td>
                        <td
                          style={{
                            padding: "9px 12px",
                            color: ui.textSub,
                            borderBottom: border,
                            maxWidth: 160,
                          }}
                        >
                          <span
                            style={{
                              display: "block",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {row.generic_name || "—"}
                          </span>
                        </td>
                        <td
                          style={{
                            padding: "9px 12px",
                            color: ui.textSub,
                            fontSize: "0.74rem",
                            borderBottom: border,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {row.entry_type || "—"}
                        </td>
                        <td
                          style={{
                            padding: "9px 12px",
                            color: ui.textSub,
                            borderBottom: border,
                            maxWidth: 140,
                          }}
                        >
                          <span
                            style={{
                              display: "block",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                              fontSize: "0.76rem",
                            }}
                          >
                            {row.app_step || "—"}
                          </span>
                        </td>
                        <td
                          style={{
                            padding: "9px 12px",
                            textAlign: "center",
                            borderBottom: border,
                            whiteSpace: "nowrap",
                          }}
                        >
                          <span
                            style={{
                              display: "inline-block",
                              padding: "3px 10px",
                              borderRadius: 99,
                              fontSize: "0.73rem",
                              fontWeight: 700,
                              color: badge.color,
                              background: badge.bg,
                              whiteSpace: "nowrap",
                            }}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td
                          style={{
                            padding: "9px 12px",
                            textAlign: "right",
                            color: ui.textMuted,
                            fontSize: "0.76rem",
                            borderBottom: border,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {fmtDateOnly(row.date_received_cent)}
                        </td>
                        <td
                          style={{
                            padding: "9px 12px",
                            textAlign: "right",
                            color: ui.textMuted,
                            fontSize: "0.76rem",
                            borderBottom: border,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {fmtDateTime(row.start_date)}
                        </td>
                        <td
                          style={{
                            padding: "9px 12px",
                            textAlign: "right",
                            fontSize: "0.76rem",
                            borderBottom: border,
                            whiteSpace: "nowrap",
                            color: row.end_date ? "#36a420" : ui.textMuted,
                            fontWeight:
                              hasActiveFilter && row.end_date ? 700 : 400,
                          }}
                        >
                          {row.end_date ? fmtDateTime(row.end_date) : "—"}
                        </td>
                        {/* 3-dot action */}
                        <td
                          style={{
                            padding: "9px 12px",
                            textAlign: "center",
                            borderBottom: border,
                            position: "relative",
                          }}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() =>
                              setOpenMenuRow(
                                openMenuRow === row.log_id ? null : row.log_id,
                              )
                            }
                            style={{
                              background: "none",
                              border: `1px solid ${ui.cardBorder}`,
                              borderRadius: 6,
                              width: 28,
                              height: 28,
                              cursor: "pointer",
                              color: ui.textMuted,
                              fontSize: "1rem",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontFamily: "inherit",
                            }}
                          >
                            ⋯
                          </button>
                          {openMenuRow === row.log_id && (
                            <div
                              style={{
                                position: "absolute",
                                right: 8,
                                top: 36,
                                zIndex: 50,
                                background: ui.cardBg,
                                border: `1px solid ${ui.cardBorder}`,
                                borderRadius: 8,
                                boxShadow: "0 4px 16px rgba(0,0,0,0.18)",
                                minWidth: 140,
                                overflow: "hidden",
                              }}
                            >
                              <button
                                onClick={() => {
                                  setOpenMenuRow(null);
                                  onViewLogs && onViewLogs(row);
                                }}
                                style={{
                                  width: "100%",
                                  padding: "9px 14px",
                                  background: "none",
                                  border: "none",
                                  textAlign: "left",
                                  cursor: "pointer",
                                  fontSize: "0.82rem",
                                  color: ui.textPrimary,
                                  fontFamily: "inherit",
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 8,
                                }}
                                onMouseEnter={(e) =>
                                  (e.currentTarget.style.background =
                                    ui.hoverBg)
                                }
                                onMouseLeave={(e) =>
                                  (e.currentTarget.style.background = "none")
                                }
                              >
                                📋 View Logs
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: "12px 20px",
            borderTop: `1px solid ${ui.divider}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexShrink: 0,
            gap: 8,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: "0.74rem", color: ui.textMuted }}>
              {total > 0
                ? `${startRow}–${endRow} of ${total.toLocaleString()} records`
                : ""}
            </span>
            {total > 0 && (
              <button
                onClick={() => setShowCorrectionTransmittalChoice(true)}
                disabled={correctionTransmittalLoading}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "5px 12px",
                  borderRadius: 7,
                  border: `1px solid #7c3aed`,
                  background: "transparent",
                  color: "#7c3aed",
                  fontSize: "0.76rem",
                  fontWeight: 700,
                  cursor: correctionTransmittalLoading
                    ? "not-allowed"
                    : "pointer",
                  fontFamily: "inherit",
                  opacity: correctionTransmittalLoading ? 0.6 : 1,
                  whiteSpace: "nowrap",
                }}
              >
                {correctionTransmittalLoading
                  ? "⏳ Generating…"
                  : `📝 Correction/Reconstruction Transmittal (${total})`}
              </button>
            )}

            {total > 0 && (
              <button
                onClick={() => setShowTransmittalChoice(true)}
                disabled={transmittalLoading}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "5px 12px",
                  borderRadius: 7,
                  border: `1px solid ${accentColor}`,
                  background: "transparent",
                  color: accentColor,
                  fontSize: "0.76rem",
                  fontWeight: 700,
                  cursor: transmittalLoading ? "not-allowed" : "pointer",
                  fontFamily: "inherit",
                  opacity: transmittalLoading ? 0.6 : 1,
                  whiteSpace: "nowrap",
                }}
              >
                {transmittalLoading
                  ? "⏳ Generating…"
                  : `📄 Transmittal (${total})`}
              </button>
            )}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <button
              onClick={() => fetchPage(page - 1)}
              disabled={page <= 1 || loading}
              style={{
                padding: "5px 12px",
                borderRadius: 7,
                border: `1px solid ${page <= 1 ? ui.cardBorder : ui.metricBorder}`,
                background: "transparent",
                color: page <= 1 ? ui.textMuted : ui.textPrimary,
                fontSize: "0.78rem",
                fontWeight: 600,
                cursor: page <= 1 ? "not-allowed" : "pointer",
                opacity: page <= 1 ? 0.4 : 1,
                fontFamily: "inherit",
              }}
            >
              ‹ Prev
            </button>
            <span
              style={{
                fontSize: "0.78rem",
                color: ui.textSub,
                padding: "0 8px",
                whiteSpace: "nowrap",
              }}
            >
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => fetchPage(page + 1)}
              disabled={page >= totalPages || loading}
              style={{
                padding: "5px 12px",
                borderRadius: 7,
                border: `1px solid ${page >= totalPages ? ui.cardBorder : ui.metricBorder}`,
                background: "transparent",
                color: page >= totalPages ? ui.textMuted : ui.textPrimary,
                fontSize: "0.78rem",
                fontWeight: 600,
                cursor: page >= totalPages ? "not-allowed" : "pointer",
                opacity: page >= totalPages ? 0.4 : 1,
                fontFamily: "inherit",
              }}
            >
              Next ›
            </button>
          </div>
        </div>
      </div>
      {showTransmittalChoice && (
        <div
          onClick={() => setShowTransmittalChoice(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1100,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: ui.cardBg,
              border: `1px solid ${ui.cardBorder}`,
              borderRadius: 14,
              padding: "1.75rem",
              width: 360,
              maxWidth: "90%",
              boxShadow: "0 12px 40px rgba(0,0,0,0.3)",
            }}
          >
            <div
              style={{
                fontSize: "1.8rem",
                marginBottom: "0.6rem",
                textAlign: "center",
              }}
            >
              📄
            </div>
            <h3
              style={{
                margin: "0 0 0.4rem",
                color: ui.textPrimary,
                fontSize: "1rem",
                fontWeight: 700,
                textAlign: "center",
              }}
            >
              Generate Transmittal
            </h3>
            <p
              style={{
                margin: "0 0 1.25rem",
                color: ui.textMuted,
                fontSize: "0.8rem",
                textAlign: "center",
              }}
            >
              Choose format for{" "}
              <strong style={{ color: accentColor }}>{total}</strong> record
              {total > 1 ? "s" : ""}.
            </p>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "0.55rem",
              }}
            >
              <button
                onClick={() => handleGenerateTransmittalChoice("pdf")}
                style={{
                  padding: "0.6rem 1rem",
                  borderRadius: 8,
                  border: "none",
                  background: "linear-gradient(135deg,#dc2626,#b91c1c)",
                  color: "#fff",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                📕 PDF only
              </button>

              <button
                onClick={() => handleGenerateTransmittalChoice("excel")}
                style={{
                  padding: "0.6rem 1rem",
                  borderRadius: 8,
                  border: "none",
                  background: "linear-gradient(135deg,#16a34a,#15803d)",
                  color: "#fff",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                📗 Excel only
              </button>

              <button
                onClick={() => handleGenerateTransmittalChoice("both")}
                style={{
                  padding: "0.6rem 1rem",
                  borderRadius: 8,
                  border: "none",
                  background: `linear-gradient(135deg, ${accentColor}, ${accentColor}dd)`,
                  color: "#fff",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                📄 Both PDF & Excel
              </button>
            </div>

            <button
              onClick={() => setShowTransmittalChoice(false)}
              style={{
                marginTop: "0.9rem",
                width: "100%",
                padding: "0.5rem",
                borderRadius: 8,
                border: `1px solid ${ui.cardBorder}`,
                background: "transparent",
                color: ui.textMuted,
                fontSize: "0.78rem",
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {showCorrectionTransmittalChoice && (
        <div
          onClick={() => setShowCorrectionTransmittalChoice(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1100,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: ui.cardBg,
              border: `1px solid ${ui.cardBorder}`,
              borderRadius: 14,
              padding: "1.75rem",
              width: 380,
              maxWidth: "90%",
              boxShadow: "0 12px 40px rgba(0,0,0,0.3)",
            }}
          >
            <div
              style={{
                fontSize: "1.8rem",
                marginBottom: "0.6rem",
                textAlign: "center",
              }}
            >
              📝
            </div>
            <h3
              style={{
                margin: "0 0 0.4rem",
                color: ui.textPrimary,
                fontSize: "1rem",
                fontWeight: 700,
                textAlign: "center",
              }}
            >
              Correction/Reconstruction Transmittal
            </h3>
            <p
              style={{
                margin: "0 0 1.25rem",
                color: ui.textMuted,
                fontSize: "0.8rem",
                textAlign: "center",
              }}
            >
              Choose format for{" "}
              <strong style={{ color: "#7c3aed" }}>{total}</strong> record
              {total > 1 ? "s" : ""}.
            </p>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "0.55rem",
              }}
            >
              <button
                onClick={() => handleGenerateCorrectionTransmittalChoice("pdf")}
                style={{
                  padding: "0.6rem 1rem",
                  borderRadius: 8,
                  border: "none",
                  background: "linear-gradient(135deg,#dc2626,#b91c1c)",
                  color: "#fff",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                📕 PDF only
              </button>

              <button
                onClick={() =>
                  handleGenerateCorrectionTransmittalChoice("excel")
                }
                style={{
                  padding: "0.6rem 1rem",
                  borderRadius: 8,
                  border: "none",
                  background: "linear-gradient(135deg,#16a34a,#15803d)",
                  color: "#fff",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                📗 Excel only
              </button>

              <button
                onClick={() =>
                  handleGenerateCorrectionTransmittalChoice("both")
                }
                style={{
                  padding: "0.6rem 1rem",
                  borderRadius: 8,
                  border: "none",
                  background: "linear-gradient(135deg,#7c3aed,#6d28d9)",
                  color: "#fff",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                📄 Both PDF & Excel
              </button>
            </div>

            <button
              onClick={() => setShowCorrectionTransmittalChoice(false)}
              style={{
                marginTop: "0.9rem",
                width: "100%",
                padding: "0.5rem",
                borderRadius: 8,
                border: `1px solid ${ui.cardBorder}`,
                background: "transparent",
                color: ui.textMuted,
                fontSize: "0.78rem",
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {doctrackDtn && (
        // stopPropagation: the root div closes this modal on click
        <div onClick={(e) => e.stopPropagation()}>
          <DoctrackModal
            record={doctrackRecord}
            onClose={() => setDoctrackDtn(null)}
            colors={ui}
          />
        </div>
      )}
    </div>
  );
}
