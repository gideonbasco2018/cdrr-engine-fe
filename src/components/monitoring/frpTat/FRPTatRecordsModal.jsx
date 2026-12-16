// src/components/monitoring/frpTat/FRPTatRecordsModal.jsx
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { getAnalyticsFRPTATRecords } from "../../../api/analytics";

const PAGE_SIZE = 25;
const COLUMNS = [
  "DTN",
  "Brand / Generic name",
  "Entry type",
  "Doc type released",
  "Date received",
  "Date released",
  "TAT (working days)",
];

// Clickable value used by the table and cards
export function ClickValue({ onClick, children, title = "View applications" }) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      style={{
        background: "none",
        border: "none",
        padding: 0,
        font: "inherit",
        color: "inherit",
        cursor: "pointer",
        textDecoration: "underline dotted",
        textUnderlineOffset: 3,
      }}
    >
      {children}
    </button>
  );
}

// params: query filters for /frp-tat-trend/records
export default function FRPTatRecordsModal({
  title,
  params,
  target,
  ui,
  darkMode,
  onClose,
}) {
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState(params.sort ?? "received");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [result, setResult] = useState({ total: 0, data: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const isMobile = window.innerWidth < 640;
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    getAnalyticsFRPTATRecords({
      ...params,
      sort,
      page,
      page_size: PAGE_SIZE,
      search: search || undefined,
    })
      .then((res) => !cancelled && setResult(res))
      .catch(() => !cancelled && setError("Failed to load applications."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [params, sort, page, search]);

  const totalPages = Math.max(1, Math.ceil(result.total / PAGE_SIZE));

  const control = {
    background: ui.inputBg,
    border: `1px solid ${ui.cardBorder}`,
    borderRadius: 7,
    padding: "6px 10px",
    fontSize: "0.78rem",
    color: ui.textPrimary,
    colorScheme: darkMode ? "dark" : "light",
    outline: "none",
  };
  const cell = {
    padding: "8px 12px",
    fontSize: "0.78rem",
    color: ui.textPrimary,
    borderBottom: `1px solid ${ui.cardBorder}`,
    textAlign: "left",
    verticalAlign: "top",
  };
  const message = (text) => (
    <tr>
      <td
        colSpan={COLUMNS.length}
        style={{ ...cell, textAlign: "center", padding: 32 }}
      >
        {text}
      </td>
    </tr>
  );
  const pageBtn = (label, disabled, onClick) => (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      style={{ ...control, cursor: "pointer", opacity: disabled ? 0.4 : 1 }}
    >
      {label}
    </button>
  );

  const cardList = (
    <div style={{ padding: "0 12px" }}>
      {loading || error || !result.data.length ? (
        <p
          style={{
            textAlign: "center",
            color: ui.textMuted,
            fontSize: "0.8rem",
          }}
        >
          {loading ? "Loading…" : error || "No applications found."}
        </p>
      ) : (
        result.data.map((r) => (
          <div
            key={r.db_id}
            style={{
              border: `1px solid ${ui.cardBorder}`,
              borderRadius: 8,
              padding: 10,
              marginBottom: 8,
              fontSize: "0.75rem",
              color: ui.textPrimary,
              overflowWrap: "anywhere",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <strong>{r.dtn ?? "—"}</strong>
              <strong
                style={{
                  color:
                    target != null && r.tat_days > Number(target)
                      ? "#ef4444"
                      : "#22c55e",
                  whiteSpace: "nowrap",
                }}
              >
                {r.tat_days ?? "—"} days
              </strong>
            </div>
            <div style={{ marginTop: 4 }}>{r.brand_name ?? "—"}</div>
            <div style={{ color: ui.textMuted }}>{r.generic_name}</div>
            <div style={{ color: ui.textMuted, marginTop: 4 }}>
              {r.entry_type || "ORIGINAL"} · {r.type_doc_released ?? "—"}
              <br />
              {r.date_received_cent} → {r.date_released}
            </div>
          </div>
        ))
      )}
    </div>
  );

  // Portal to body: the FadeIn transform would break position: fixed
  return createPortal(
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.6)",
        zIndex: 100000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: isMobile ? 0 : 16,
        fontFamily:
          "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif",
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(1100px, 100%)",
          height: isMobile ? "100dvh" : undefined,
          maxHeight: isMobile ? "100dvh" : "90vh",
          display: "flex",
          flexDirection: "column",
          background: ui.cardBg,
          border: `1px solid ${ui.cardBorder}`,
          borderRadius: 12,
          overflow: "hidden",
        }}
      >
        <div
          data-tour="fr-header"
          style={{
            padding: "12px 16px",
            display: "flex",
            justifyContent: "space-between",
            gap: 12,
            borderBottom: `1px solid ${ui.cardBorder}`,
          }}
        >
          <div>
            <p
              style={{
                margin: 0,
                fontSize: "0.9rem",
                fontWeight: 700,
                color: ui.textPrimary,
              }}
            >
              {title}
            </p>
            <p
              style={{
                margin: "2px 0 0",
                fontSize: "0.72rem",
                color: ui.textMuted,
              }}
            >
              {loading
                ? "Loading…"
                : `${result.total.toLocaleString()} application(s)`}
            </p>
          </div>
          <button
            type="button"
            data-tour="fr-close"
            onClick={onClose}
            aria-label="Close"
            style={{ ...control, cursor: "pointer" }}
          >
            ✕
          </button>
        </div>

        <div
          data-tour="fr-tools"
          style={{
            padding: "10px 16px",
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          <input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search DTN…"
            style={{ ...control, flex: "1 1 160px", minWidth: 0 }}
          />
          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            style={{ ...control, flex: isMobile ? "1 1 160px" : undefined }}
          >
            <option value="received">Date received (oldest first)</option>
            <option value="tat_desc">TAT (longest first)</option>
            <option value="tat_asc">TAT (shortest first)</option>
          </select>
        </div>

        <div data-tour="fr-table" style={{ overflow: "auto", flex: 1 }}>
          {isMobile ? (
            cardList
          ) : (
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                minWidth: 800,
              }}
            >
              <thead>
                <tr>
                  {COLUMNS.map((c) => (
                    <th
                      key={c}
                      style={{
                        ...cell,
                        position: "sticky",
                        top: 0,
                        background: ui.cardBg,
                        color: ui.textMuted,
                        fontSize: "0.66rem",
                        textTransform: "uppercase",
                      }}
                    >
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading
                  ? message("Loading…")
                  : error
                    ? message(error)
                    : !result.data.length
                      ? message("No applications found.")
                      : result.data.map((r) => (
                          <tr key={r.db_id}>
                            <td style={cell}>{r.dtn ?? "—"}</td>
                            <td style={cell}>
                              {r.brand_name ?? "—"}
                              <div
                                style={{
                                  color: ui.textMuted,
                                  fontSize: "0.7rem",
                                }}
                              >
                                {r.generic_name}
                              </div>
                            </td>
                            <td style={cell}>{r.entry_type || "ORIGINAL"}</td>
                            <td style={cell}>{r.type_doc_released ?? "—"}</td>
                            <td style={cell}>{r.date_received_cent ?? "—"}</td>
                            <td style={cell}>{r.date_released ?? "—"}</td>
                            <td
                              style={{
                                ...cell,
                                fontWeight: 700,
                                color:
                                  target != null && r.tat_days > Number(target)
                                    ? "#ef4444"
                                    : "#22c55e",
                              }}
                            >
                              {r.tat_days ?? "—"}
                            </td>
                          </tr>
                        ))}
              </tbody>
            </table>
          )}
        </div>

        <div
          data-tour="fr-pages"
          style={{
            padding: "10px 16px",
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            gap: 8,
          }}
        >
          {pageBtn("‹ Prev", page <= 1, () => setPage((p) => p - 1))}
          <span style={{ fontSize: "0.75rem", color: ui.textMuted }}>
            {page} / {totalPages}
          </span>
          {pageBtn("Next ›", page >= totalPages, () => setPage((p) => p + 1))}
        </div>
      </div>
    </div>,
    document.body,
  );
}
