// src/components/monitoring/teamOverview/LrdTasksModal.jsx
//
// Drill-down for the LRD Accomplishment report: lists the applications
// behind a clicked number. READ-ONLY. DTN opens Doctrack; Actions open
// View Details / Application Logs (same modals as Team Overview).
//   drill = { metric: "received" | "accomplished", unitId, unitName,
//             bucket, appType, month, period, subtitle }
//   params = the date params the report was last applied with.

import { useState, useEffect } from "react";
import { getLrdAccomplishmentTasks } from "../../../api/targetAssignments";
import { getUploadReports } from "../../../api/reports.js";
import { mapDataItem } from "../../reports/utils.js";
import DoctrackModal from "../../reports/actions/DoctrackModal.jsx";
import ViewDetailsModal from "../../reports/actions/ViewDetailsModal.jsx";
import ApplicationLogsModal from "../../tasks/ApplicationLogsModal.jsx";

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

const BUCKET_COLORS = {
  CDR: "#3b82f6",
  Variation: "#f59e0b",
  "Cert - COPP": "#22c55e",
  GLE: "#a855f7",
  Others: "#9ca3af",
};

function useDebouncedValue(value, delayMs = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}

export default function LrdTasksModal({
  drill,
  params,
  colors,
  darkMode,
  onClose,
}) {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 350);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Reused modals
  const [doctrackRow, setDoctrackRow] = useState(null);
  const [logsRow, setLogsRow] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const childModalOpen = !!(doctrackRow || logsRow || detail);

  const isReceived = drill.metric === "received";
  const showTeam = !drill.unitId; // "All teams" scope

  // Escape closes this popup, unless a child modal is open on top of it
  useEffect(() => {
    if (childModalOpen) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, childModalOpen]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await getLrdAccomplishmentTasks({
          ...params,
          metric: drill.metric,
          unitId: drill.unitId,
          bucket: drill.bucket,
          appType: drill.appType,
          month: drill.month,
          period: drill.period,
          dtn: debouncedSearch,
          page,
          pageSize,
        });
        if (cancelled) return;
        setRows(res.data);
        setTotal(res.total);
        setTotalPages(res.total_pages);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [drill, params, page, pageSize, debouncedSearch]);

  // ── Details (partial record first, then the full one) ──
  const fetchFullRecord = async (t) => {
    if (!t.dtn)
      throw new Error("This record has no DTN, so it cannot be loaded.");
    const res = await getUploadReports({
      page: 1,
      pageSize: 20,
      search: "",
      status: "",
      sortBy: "DB_DATE_EXCEL_UPLOAD",
      sortOrder: "desc",
      dtn: parseInt(t.dtn, 10),
    });
    const items = (res?.data ?? []).map(mapDataItem);
    const match =
      t.main_db_id != null
        ? items.find((x) => String(x.id) === String(t.main_db_id))
        : items.length === 1
          ? items[0]
          : null;
    if (!match) throw new Error("Full record not found.");
    return match;
  };

  const openDetails = async (t) => {
    setDetail({
      dtn: t.dtn,
      entryType: t.entry_type,
      dateReceivedCent: t.date_received_center,
      prodBrName: t.brand_name,
    });
    setDetailLoading(true);
    try {
      setDetail(await fetchFullRecord(t));
    } catch (err) {
      console.error("Load full record failed:", err);
    } finally {
      setDetailLoading(false);
    }
  };

  // ── Styles ──
  const cell = { padding: "8px 12px", color: colors.textSecondary };
  const actionBtn = {
    padding: "3px 10px",
    borderRadius: 6,
    border: `1px solid ${colors.cardBorder}`,
    background: "transparent",
    color: colors.selectedBorder,
    fontSize: "0.68rem",
    fontWeight: 700,
    cursor: "pointer",
    whiteSpace: "nowrap",
  };
  const pagerBtn = (disabled) => ({
    padding: "4px 10px",
    borderRadius: 6,
    border: `1px solid ${colors.cardBorder}`,
    background: "transparent",
    color: colors.textSecondary,
    fontSize: "0.72rem",
    cursor: disabled ? "default" : "pointer",
    opacity: disabled ? 0.4 : 1,
  });

  const headers = [
    ...(showTeam ? ["Team"] : []),
    "DTN",
    "Date Received Central",
    "App Type",
    "Group",
    "Entry Type",
    ...(isReceived ? [] : ["Date Completed"]),
    "Evaluator",
    "Actions",
  ];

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
        // above the report modal (1000); the reused modals open above this
        zIndex: 1001,
        backdropFilter: "blur(4px)",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: colors.cardBg,
          border: `1px solid ${colors.cardBorder}`,
          borderRadius: 12,
          width: 1300,
          maxWidth: "96vw",
          maxHeight: "85vh",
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
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.75rem",
            flexWrap: "wrap",
            padding: "0.8rem 1rem",
            borderBottom: `1px solid ${colors.cardBorder}`,
          }}
        >
          <div>
            <div
              style={{
                fontSize: "0.9rem",
                fontWeight: 700,
                color: colors.textPrimary,
              }}
            >
              {drill.unitName} — {isReceived ? "received" : "accomplished"} (
              {total.toLocaleString()})
            </div>
            <div style={{ fontSize: "0.72rem", color: colors.textTertiary }}>
              {drill.subtitle}
            </div>
          </div>
          <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search DTN / brand…"
              style={{
                padding: "5px 10px",
                fontSize: "0.76rem",
                borderRadius: 6,
                border: `1px solid ${colors.cardBorder}`,
                background: colors.cardBg,
                color: colors.textPrimary,
                width: 190,
              }}
            />
            <button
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

        {error && (
          <div
            style={{
              padding: "0.75rem 1rem",
              color: "#dc2626",
              fontSize: "0.8rem",
            }}
          >
            ⚠️ {error}
          </div>
        )}

        {/* Table */}
        <div style={{ flex: 1, minHeight: 0, overflow: "auto" }}>
          {loading && rows.length === 0 ? (
            <div
              style={{
                padding: "1.5rem",
                textAlign: "center",
                color: colors.textTertiary,
                fontSize: "0.82rem",
              }}
            >
              Loading tasks…
            </div>
          ) : (
            <div
              style={{
                opacity: loading ? 0.5 : 1,
                transition: "opacity 0.15s",
              }}
            >
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: "0.8rem",
                }}
              >
                <thead>
                  <tr
                    style={{
                      background: colors.rowHover,
                      textAlign: "left",
                      position: "sticky",
                      top: 0,
                      zIndex: 1,
                    }}
                  >
                    {headers.map((h) => (
                      <th
                        key={h}
                        style={{
                          padding: "8px 12px",
                          whiteSpace: "nowrap",
                          color: colors.textPrimary,
                        }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((t) => (
                    <tr
                      key={`${t.unit_id}-${t.main_db_id}`}
                      style={{ borderTop: `1px solid ${colors.cardBorder}` }}
                    >
                      {showTeam && <td style={cell}>{t.unit_name}</td>}
                      <td style={{ padding: "8px 12px", fontWeight: 600 }}>
                        <button
                          type="button"
                          onClick={() => setDoctrackRow(t)}
                          title="Open Doctrack"
                          style={{
                            background: "transparent",
                            border: "none",
                            padding: 0,
                            font: "inherit",
                            fontWeight: 600,
                            color: colors.selectedBorder,
                            cursor: "pointer",
                            textDecoration: "underline",
                          }}
                        >
                          {t.dtn}
                        </button>
                        <div
                          style={{
                            fontSize: "0.7rem",
                            fontWeight: 400,
                            color: colors.textSecondary,
                          }}
                        >
                          {t.brand_name}
                        </div>
                      </td>
                      <td style={cell}>{t.date_received_center || "—"}</td>
                      <td style={cell}>{t.app_type || "—"}</td>
                      <td
                        style={{
                          ...cell,
                          fontWeight: 700,
                          color: BUCKET_COLORS[t.bucket],
                        }}
                      >
                        {t.bucket}
                      </td>
                      <td style={cell}>{t.entry_type || "—"}</td>
                      {!isReceived && (
                        <td style={cell}>{t.date_accomplished || "—"}</td>
                      )}
                      <td style={cell}>{t.member_name}</td>
                      <td style={{ padding: "8px 12px", whiteSpace: "nowrap" }}>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button
                            type="button"
                            onClick={() => openDetails(t)}
                            title="View Details"
                            style={actionBtn}
                          >
                            👁 Details
                          </button>
                          <button
                            type="button"
                            onClick={() => setLogsRow(t)}
                            title="View Application Logs"
                            style={actionBtn}
                          >
                            📋 Logs
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {rows.length === 0 && !loading && (
                    <tr>
                      <td
                        colSpan={headers.length}
                        style={{
                          padding: "1.25rem",
                          textAlign: "center",
                          color: colors.textTertiary,
                        }}
                      >
                        No tasks found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pagination */}
        {total > 0 && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "0.5rem",
              padding: "0.6rem 1rem",
              borderTop: `1px solid ${colors.cardBorder}`,
            }}
          >
            <div
              style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}
            >
              <span
                style={{ fontSize: "0.72rem", color: colors.textSecondary }}
              >
                Page {page} of {Math.max(totalPages, 1)} · {total} total
              </span>
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.35rem",
                  fontSize: "0.72rem",
                  color: colors.textTertiary,
                }}
              >
                Show
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  style={{
                    padding: "3px 8px",
                    borderRadius: 6,
                    border: `1px solid ${colors.cardBorder}`,
                    background: colors.cardBg,
                    color: colors.textSecondary,
                    fontSize: "0.72rem",
                  }}
                >
                  {PAGE_SIZE_OPTIONS.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {totalPages > 1 && (
              <div style={{ display: "flex", gap: "0.35rem" }}>
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  style={pagerBtn(page === 1)}
                >
                  ‹ Prev
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  style={pagerBtn(page === totalPages)}
                >
                  Next ›
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Rendered after the list so they stack on top of it */}
      {doctrackRow && (
        <DoctrackModal
          record={{ dtn: doctrackRow.dtn }}
          onClose={() => setDoctrackRow(null)}
          colors={colors}
        />
      )}
      {logsRow && (
        <ApplicationLogsModal
          record={{ dtn: logsRow.dtn, mainDbId: logsRow.main_db_id }}
          onClose={() => setLogsRow(null)}
          colors={colors}
          darkMode={darkMode}
        />
      )}
      {detail && (
        <ViewDetailsModal
          record={detail}
          loading={detailLoading}
          onClose={() => setDetail(null)}
          colors={colors}
          darkMode={darkMode}
        />
      )}
    </div>
  );
}
