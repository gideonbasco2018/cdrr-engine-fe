import { useState, useEffect, useMemo, useCallback } from "react";
import { Card } from "./CardPrimitives";
import AreaChart from "./AreaChart";
import DataTable from "./DataTable";
import { EntryTypeSelect } from "./MetricDetailModal";
import DoctrackModal from "../reports/actions/DoctrackModal.jsx";
import { FB, AVAILABLE_YEARS, MONTHS_BY_YEAR, ALL_MONTHS } from "./constants";
import { buildChartParams, mapPoint, statusBadge, fmtDateTime } from "./utils";
import {
  getDashboardProcessingTypeChart,
  getDashboardDetail,
  getDashboardEntryTypes,
} from "../../api/dashboard";

const LIST_PAGE_SIZE = 10;
const BLUE = "#1877F2";
const GREEN = "#36a420";
const pad = (n) => String(n).padStart(2, "0");

// Used only until the list from the database is loaded (or if loading fails)
const FALLBACK_ENTRY_TYPES = [
  "APPEAL",
  "CANCELLATION OF CPR",
  "CORRECTION",
  "ORIGINAL",
  "RECONSTRUCTION",
  "VALIDITY EXTENSION",
];

// processingType === null means all processing types (Total row).
export default function ProcessingTypeDetailModal({
  processingType,
  initialMetric = "received",
  initialEntryTypes = [],
  initialBreakdown = "month",
  initialYear,
  initialMonth,
  onClose,
  onRowClick,
  onViewLogs,
  ui,
  darkMode = false,
}) {
  // ── Controls ──────────────────────────────────────────────────────────────
  const [breakdown, setBreakdown] = useState(initialBreakdown);
  const [selYear, setSelYear] = useState(initialYear);
  const [selMonth, setSelMonth] = useState(initialMonth);
  const [metric, setMetric] = useState(initialMetric);
  const [period, setPeriod] = useState(null); // row label, or null for the whole range
  const [entryTypes, setEntryTypes] = useState(initialEntryTypes);
  const [entryTypeOptions, setEntryTypeOptions] =
    useState(FALLBACK_ENTRY_TYPES);

  // ── Chart state ───────────────────────────────────────────────────────────
  const [chartData, setChartData] = useState([]);
  const [chartTotals, setChartTotals] = useState({
    received: 0,
    completed: 0,
    onProcess: 0,
    target: 0,
    completedRate: null,
  });
  const [chartLoading, setChartLoading] = useState(true);
  const [chartError, setChartError] = useState(null);
  const [chartSubtitle, setChartSubtitle] = useState("");

  // ── List state ────────────────────────────────────────────────────────────
  const [rows, setRows] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  // ── Row actions ───────────────────────────────────────────────────────────
  const [menu, setMenu] = useState(null); // { row, top, left } | null
  const [doctrackDtn, setDoctrackDtn] = useState(null);
  const doctrackRecord = useMemo(
    () => (doctrackDtn ? { dtn: doctrackDtn } : null),
    [doctrackDtn],
  );

  const title = processingType || "All Processing Types";
  const accent = metric === "completed" ? GREEN : BLUE;

  // Load the entry type options from the database.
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

  // Close the row menu on any outside click or scroll.
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    document.addEventListener("click", close);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("click", close);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [menu]);

  // Reset the period filter and page whenever the range or entry types change.
  useEffect(() => {
    setPeriod(null);
    setPage(1);
  }, [breakdown, selYear, selMonth, entryTypes]);

  // ── Chart fetch ───────────────────────────────────────────────────────────
  const fetchChart = useCallback(async () => {
    setChartLoading(true);
    setChartError(null);
    try {
      const params = { ...buildChartParams(breakdown, selYear, selMonth) };
      if (processingType) params.processing_type = processingType;
      if (entryTypes.length) params.entry_types = entryTypes;
      const res = await getDashboardProcessingTypeChart(params);
      setChartData(res.data.map(mapPoint));
      setChartTotals({
        received: res.total_received ?? 0,
        completed: res.total_completed ?? 0,
        onProcess: res.total_on_process ?? 0,
        target: 0,
        completedRate: res.overall_completed_rate ?? null,
      });
      if (breakdown === "day") setChartSubtitle(`${selMonth} ${selYear}`);
      if (breakdown === "month") setChartSubtitle(selYear);
      if (breakdown === "year") setChartSubtitle("All Years");
    } catch (err) {
      setChartError(
        err?.response?.data?.detail || err.message || "Failed to load chart",
      );
      setChartData([]);
    } finally {
      setChartLoading(false);
    }
  }, [breakdown, selYear, selMonth, processingType, entryTypes]);

  useEffect(() => {
    fetchChart();
  }, [fetchChart]);

  // ── Date params for the list ──────────────────────────────────────────────
  const rangeParams = useMemo(() => {
    const p = buildChartParams(breakdown, selYear, selMonth);
    const out = {};
    if (p.date_from) out.date_from = p.date_from;
    if (p.date_to) out.date_to = p.date_to;
    return out;
  }, [breakdown, selYear, selMonth]);

  const periodParams = useMemo(() => {
    if (period == null) return rangeParams;
    if (breakdown === "day") {
      const m = ALL_MONTHS.indexOf(selMonth) + 1;
      const d = `${selYear}-${pad(m)}-${pad(period)}`;
      return { date_from: d, date_to: d };
    }
    if (breakdown === "month") {
      const m =
        ALL_MONTHS.findIndex(
          (x) =>
            x.slice(0, 3).toLowerCase() ===
            String(period).slice(0, 3).toLowerCase(),
        ) + 1;
      const last = new Date(Number(selYear), m, 0).getDate();
      return {
        date_from: `${selYear}-${pad(m)}-01`,
        date_to: `${selYear}-${pad(m)}-${pad(last)}`,
      };
    }
    return { date_from: `${period}-01-01`, date_to: `${period}-12-31` };
  }, [period, breakdown, selYear, selMonth, rangeParams]);

  // ── List fetch ────────────────────────────────────────────────────────────
  const fetchList = useCallback(async () => {
    setListLoading(true);
    setListError(null);
    try {
      const res = await getDashboardDetail({
        metric,
        page,
        page_size: LIST_PAGE_SIZE,
        ...periodParams,
        ...(processingType ? { processing_type: processingType } : {}),
        ...(entryTypes.length ? { entry_types: entryTypes } : {}),
      });
      setRows(res.data);
      setTotal(res.total);
      setTotalPages(res.total_pages);
    } catch (err) {
      setListError(
        err?.response?.data?.detail || err.message || "Failed to load",
      );
      setRows([]);
    } finally {
      setListLoading(false);
    }
  }, [metric, page, periodParams, processingType, entryTypes]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  // Clicking a cell in the period table narrows the list to that period.
  const handleTableCellClick = useCallback(
    (metricKey, label) => {
      if (metricKey !== "received" && metricKey !== "completed") return;
      if (label != null && breakdown === "year" && !/^\d{4}$/.test(label))
        return;
      setMetric(metricKey);
      setPeriod(label);
      setPage(1);
    },
    [breakdown],
  );

  // ── Styles ────────────────────────────────────────────────────────────────
  const selectStyle = {
    padding: "4px 24px 4px 10px",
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

  const entryInputStyle = {
    padding: "5px 10px",
    borderRadius: 7,
    border: `1px solid ${ui.cardBorder}`,
    background: ui.inputBg,
    color: ui.textPrimary,
    fontSize: "0.76rem",
    fontFamily: "inherit",
    outline: "none",
    cursor: "pointer",
  };

  const thStyle = {
    padding: "9px 12px",
    fontSize: "0.69rem",
    fontWeight: 700,
    color: ui.textMuted,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    borderBottom: `1px solid ${ui.cardBorder}`,
    whiteSpace: "nowrap",
    textAlign: "left",
    background: ui.pageBg,
  };

  const tdStyle = {
    padding: "9px 12px",
    fontSize: "0.76rem",
    color: ui.textSub,
    borderBottom: `1px solid ${ui.divider}`,
    maxWidth: 220,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  };

  const startRow = (page - 1) * LIST_PAGE_SIZE + 1;
  const endRow = Math.min(startRow + LIST_PAGE_SIZE - 1, total);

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
          maxWidth: 1400,
          height: "92vh",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          boxShadow: "0 8px 40px rgba(0,0,0,0.28)",
        }}
      >
        {/* Header */}
        <div
          data-tour="dp-header"
          style={{
            padding: "16px 20px",
            borderBottom: `1px solid ${ui.divider}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 10,
            flexShrink: 0,
          }}
        >
          <div>
            <h3
              style={{
                margin: 0,
                fontSize: "1rem",
                fontWeight: 700,
                color: ui.textPrimary,
              }}
            >
              {title}
            </h3>
            <p style={{ margin: 0, fontSize: "0.75rem", color: ui.textSub }}>
              Processing type breakdown · {chartSubtitle}
            </p>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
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
                value={entryTypes}
                onChange={setEntryTypes}
                options={entryTypeOptions}
                ui={ui}
                inputStyle={entryInputStyle}
              />
            </div>

            <div
              style={{
                display: "flex",
                gap: 2,
                padding: 3,
                borderRadius: 8,
                background: ui.inputBg,
                border: `1px solid ${ui.cardBorder}`,
              }}
            >
              {[
                { key: "day", label: "Daily" },
                { key: "month", label: "Monthly" },
                { key: "year", label: "Yearly" },
              ].map((opt) => (
                <button
                  key={opt.key}
                  onClick={() => setBreakdown(opt.key)}
                  style={{
                    padding: "4px 11px",
                    borderRadius: 6,
                    border: "none",
                    background: breakdown === opt.key ? FB : "transparent",
                    color: breakdown === opt.key ? "#fff" : ui.textSub,
                    fontSize: "0.76rem",
                    fontWeight: breakdown === opt.key ? 700 : 500,
                    cursor: "pointer",
                    fontFamily: "inherit",
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {(breakdown === "day" || breakdown === "month") && (
              <select
                value={selYear}
                onChange={(e) => {
                  setSelYear(e.target.value);
                  if (breakdown === "day") {
                    const months = MONTHS_BY_YEAR[e.target.value] || [];
                    if (!months.includes(selMonth))
                      setSelMonth(months[months.length - 1] || "Jan");
                  }
                }}
                style={selectStyle}
              >
                {AVAILABLE_YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            )}

            {breakdown === "day" && (
              <select
                value={selMonth}
                onChange={(e) => setSelMonth(e.target.value)}
                style={selectStyle}
              >
                {(MONTHS_BY_YEAR[selYear] || []).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            )}

            <button
              data-tour="dp-close"
              onClick={onClose}
              style={{
                background: ui.inputBg,
                border: `1px solid ${ui.cardBorder}`,
                borderRadius: 8,
                width: 32,
                height: 32,
                cursor: "pointer",
                color: ui.textMuted,
                fontSize: "1rem",
              }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* Body. A grid (not flex) so the cards keep their natural height
            and the body scrolls instead of squeezing them. */}
        <div
          style={{
            overflowY: "auto",
            flex: 1,
            minHeight: 0,
            padding: 16,
            display: "grid",
            gridTemplateColumns: "minmax(0, 1fr)",
            gridAutoRows: "max-content",
            alignContent: "start",
            gap: 16,
          }}
        >
          {chartError && (
            <div style={{ color: "#e02020", fontSize: "0.82rem" }}>
              ⚠️ {chartError}{" "}
              <button
                onClick={fetchChart}
                style={{
                  background: "none",
                  border: "none",
                  color: FB,
                  cursor: "pointer",
                  fontWeight: 700,
                  fontFamily: "inherit",
                }}
              >
                Retry
              </button>
            </div>
          )}

          {/* Chart + period table */}
          <div
            data-tour="dp-chart"
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(0, 3fr) minmax(0, 2fr)",
              gap: 16,
              alignItems: "stretch",
            }}
          >
            <Card ui={ui}>
              <div style={{ padding: "14px 16px 12px", position: "relative" }}>
                {chartLoading && (
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: `${ui.cardBg}cc`,
                      zIndex: 2,
                      borderRadius: 8,
                    }}
                  >
                    <span style={{ fontSize: "0.82rem", color: ui.textMuted }}>
                      ⏳ Loading chart…
                    </span>
                  </div>
                )}
                <AreaChart data={chartData} subtitle={chartSubtitle} ui={ui} />
              </div>
            </Card>

            <Card ui={ui}>
              <DataTable
                chartData={chartData}
                chartTotals={chartTotals}
                breakdown={breakdown}
                chartSubtitle={chartSubtitle}
                chartLoading={chartLoading}
                onTableCellClick={handleTableCellClick}
                ui={ui}
              />
            </Card>
          </div>

          {/* Applications list */}
          <Card ui={ui} data-tour="dp-apps">
            <div style={{ padding: "14px 16px" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 10,
                  marginBottom: 12,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    flexWrap: "wrap",
                  }}
                >
                  <h4
                    style={{
                      margin: 0,
                      fontSize: "0.9rem",
                      fontWeight: 700,
                      color: ui.textPrimary,
                    }}
                  >
                    Applications
                  </h4>
                  <span style={{ fontSize: "0.74rem", color: ui.textMuted }}>
                    {listLoading
                      ? "Loading…"
                      : `${total.toLocaleString()} record${total !== 1 ? "s" : ""}`}
                  </span>
                  {period != null && (
                    <span
                      style={{
                        fontSize: "0.71rem",
                        fontWeight: 600,
                        color: accent,
                        padding: "3px 10px",
                        borderRadius: 99,
                        background: `${accent}15`,
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                      }}
                    >
                      📅 {period}
                      <button
                        onClick={() => {
                          setPeriod(null);
                          setPage(1);
                        }}
                        style={{
                          background: "none",
                          border: "none",
                          color: accent,
                          cursor: "pointer",
                          padding: 0,
                          fontSize: "0.7rem",
                        }}
                      >
                        ✕
                      </button>
                    </span>
                  )}
                  {entryTypes.length > 0 && (
                    <span
                      style={{
                        fontSize: "0.71rem",
                        fontWeight: 600,
                        color: "#0ea5e9",
                        padding: "3px 10px",
                        borderRadius: 99,
                        background: "#0ea5e915",
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                      }}
                    >
                      🏷️ {entryTypes.join(", ")}
                      <button
                        onClick={() => setEntryTypes([])}
                        style={{
                          background: "none",
                          border: "none",
                          color: "#0ea5e9",
                          cursor: "pointer",
                          padding: 0,
                          fontSize: "0.7rem",
                        }}
                      >
                        ✕
                      </button>
                    </span>
                  )}
                </div>

                <div
                  style={{
                    display: "flex",
                    gap: 2,
                    padding: 3,
                    borderRadius: 8,
                    background: ui.inputBg,
                    border: `1px solid ${ui.cardBorder}`,
                  }}
                >
                  {[
                    { key: "received", label: "Received", color: BLUE },
                    { key: "completed", label: "Completed", color: GREEN },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      onClick={() => {
                        setMetric(opt.key);
                        setPage(1);
                      }}
                      style={{
                        padding: "4px 12px",
                        borderRadius: 6,
                        border: "none",
                        background:
                          metric === opt.key ? opt.color : "transparent",
                        color: metric === opt.key ? "#fff" : ui.textSub,
                        fontSize: "0.76rem",
                        fontWeight: metric === opt.key ? 700 : 500,
                        cursor: "pointer",
                        fontFamily: "inherit",
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {listError && (
                <div style={{ color: "#e02020", fontSize: "0.82rem" }}>
                  ⚠️ {listError}{" "}
                  <button
                    onClick={fetchList}
                    style={{
                      background: "none",
                      border: "none",
                      color: FB,
                      cursor: "pointer",
                      fontWeight: 700,
                      fontFamily: "inherit",
                    }}
                  >
                    Retry
                  </button>
                </div>
              )}

              {!listError && !listLoading && rows.length === 0 && (
                <div
                  style={{
                    padding: "1.5rem",
                    textAlign: "center",
                    color: ui.textMuted,
                    fontSize: "0.84rem",
                  }}
                >
                  No records found.
                </div>
              )}

              {!listError && (listLoading || rows.length > 0) && (
                <div style={{ overflowX: "auto" }}>
                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      fontFamily: "inherit",
                      opacity: listLoading ? 0.5 : 1,
                    }}
                  >
                    <thead>
                      <tr>
                        {[
                          "DTN",
                          "Company",
                          "Brand Name",
                          "Entry Type",
                          "Step",
                          "Status",
                          "Start Date",
                          "Accomplished",
                          "Action",
                        ].map((h) => (
                          <th
                            key={h}
                            style={{
                              ...thStyle,
                              textAlign: h === "Action" ? "center" : "left",
                              width: h === "Action" ? 60 : "auto",
                            }}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => {
                        const badge = statusBadge(row.application_status, ui);
                        return (
                          <tr
                            key={row.log_id}
                            onClick={() => onRowClick && onRowClick(row)}
                            style={{
                              cursor: onRowClick ? "pointer" : "default",
                            }}
                            onMouseEnter={(e) =>
                              (e.currentTarget.style.background = ui.hoverBg)
                            }
                            onMouseLeave={(e) =>
                              (e.currentTarget.style.background = "transparent")
                            }
                          >
                            <td style={{ ...tdStyle, overflow: "visible" }}>
                              {row.dtn ? (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation(); // do not trigger the row click
                                    setDoctrackDtn(row.dtn);
                                  }}
                                  title="Open Doctrack"
                                  style={{
                                    background: "none",
                                    border: "none",
                                    padding: 0,
                                    fontFamily: "inherit",
                                    fontWeight: 700,
                                    color: accent,
                                    fontSize: "0.82rem",
                                    cursor: "pointer",
                                    textDecoration: "underline",
                                    textUnderlineOffset: 3,
                                    textDecorationColor: `${accent}66`,
                                  }}
                                >
                                  {row.dtn}
                                </button>
                              ) : (
                                <span style={{ color: accent }}>—</span>
                              )}
                            </td>
                            <td style={tdStyle} title={row.lto_company || ""}>
                              {row.lto_company || "—"}
                            </td>
                            <td
                              style={{ ...tdStyle, color: ui.textPrimary }}
                              title={row.brand_name || ""}
                            >
                              {row.brand_name || "—"}
                            </td>
                            <td style={tdStyle}>{row.entry_type || "—"}</td>
                            <td style={tdStyle}>{row.app_step || "—"}</td>
                            <td style={tdStyle}>
                              <span
                                style={{
                                  display: "inline-block",
                                  padding: "3px 10px",
                                  borderRadius: 99,
                                  fontSize: "0.72rem",
                                  fontWeight: 700,
                                  color: badge.color,
                                  background: badge.bg,
                                }}
                              >
                                {badge.label}
                              </span>
                            </td>
                            <td style={tdStyle}>
                              {fmtDateTime(row.start_date)}
                            </td>
                            <td
                              style={{
                                ...tdStyle,
                                color: row.end_date ? GREEN : ui.textMuted,
                              }}
                            >
                              {row.end_date ? fmtDateTime(row.end_date) : "—"}
                            </td>
                            <td
                              style={{ ...tdStyle, textAlign: "center" }}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const r =
                                    e.currentTarget.getBoundingClientRect();
                                  setMenu((prev) =>
                                    prev?.row.log_id === row.log_id
                                      ? null
                                      : {
                                          row,
                                          top: r.bottom + 4,
                                          left: Math.max(8, r.right - 150),
                                        },
                                  );
                                }}
                                style={{
                                  background: "none",
                                  border: `1px solid ${ui.cardBorder}`,
                                  borderRadius: 6,
                                  width: 28,
                                  height: 28,
                                  cursor: "pointer",
                                  color: ui.textMuted,
                                  fontSize: "1rem",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  fontFamily: "inherit",
                                }}
                              >
                                ⋯
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Pagination */}
              <div
                data-tour="dp-pages"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginTop: 12,
                  gap: 8,
                }}
              >
                <span style={{ fontSize: "0.74rem", color: ui.textMuted }}>
                  {total > 0
                    ? `${startRow}–${endRow} of ${total.toLocaleString()} records`
                    : ""}
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page <= 1 || listLoading}
                    style={{
                      padding: "5px 12px",
                      borderRadius: 7,
                      border: `1px solid ${ui.cardBorder}`,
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
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page >= totalPages || listLoading}
                    style={{
                      padding: "5px 12px",
                      borderRadius: 7,
                      border: `1px solid ${ui.cardBorder}`,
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
          </Card>
        </div>
      </div>

      {/* Row action menu (fixed so the table's scroll area cannot clip it) */}
      {menu && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            position: "fixed",
            top: menu.top,
            left: menu.left,
            zIndex: 1200,
            background: ui.cardBg,
            border: `1px solid ${ui.cardBorder}`,
            borderRadius: 8,
            boxShadow: "0 4px 16px rgba(0,0,0,0.18)",
            minWidth: 150,
            overflow: "hidden",
          }}
        >
          <button
            onClick={() => {
              const row = menu.row;
              setMenu(null);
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
              (e.currentTarget.style.background = ui.hoverBg)
            }
            onMouseLeave={(e) => (e.currentTarget.style.background = "none")}
          >
            📋 View Logs
          </button>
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
