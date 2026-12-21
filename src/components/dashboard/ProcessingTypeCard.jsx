import { useState, useEffect, useCallback } from "react";
import { Card } from "./CardPrimitives";
import { getDashboardProcessingTypeSummary } from "../../api/dashboard";

const BLUE = "#1877F2";
const GREEN = "#36a420";
const fmt = (n) => (typeof n === "number" ? n.toLocaleString() : "—");

// onCellClick(processingType | null, "received" | "completed", entryType?)
// processingType === null means the Total row.
export default function ProcessingTypeCard({
  ui,
  dateParams,
  subtitle,
  onCellClick,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await getDashboardProcessingTypeSummary(dateParams));
    } catch (err) {
      setError(err?.response?.data?.detail || err.message || "Failed to load");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [dateParams]);

  useEffect(() => {
    load();
  }, [load]);

  const rows = data?.rows ?? [];

  const numCell = (value, color, onClick) => (
    <td
      style={{ padding: "8px 12px", textAlign: "right", verticalAlign: "top" }}
    >
      <button
        onClick={onClick}
        disabled={!value}
        style={{
          background: "none",
          border: "none",
          padding: 0,
          fontFamily: "inherit",
          fontWeight: 700,
          fontSize: "0.82rem",
          color: value ? color : ui.textMuted,
          cursor: value ? "pointer" : "default",
          textDecoration: value ? "underline" : "none",
          textUnderlineOffset: 3,
        }}
      >
        {fmt(value)}
      </button>
    </td>
  );

  const thStyle = {
    padding: "8px 12px",
    fontSize: "0.69rem",
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    borderBottom: `1px solid ${ui.cardBorder}`,
    whiteSpace: "nowrap",
    position: "sticky",
    top: 0,
    background: ui.cardBg,
    zIndex: 1,
  };

  return (
    <Card ui={ui} data-tour="db-ptype">
      <div style={{ padding: "14px 16px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "baseline",
            gap: 8,
          }}
        >
          <h3
            style={{
              margin: 0,
              fontSize: "0.95rem",
              fontWeight: 700,
              color: ui.textPrimary,
            }}
          >
            Processing Type Summary
          </h3>
          {subtitle && (
            <span style={{ fontSize: "0.72rem", color: ui.textMuted }}>
              {subtitle}
            </span>
          )}
        </div>
        <p
          style={{
            margin: "2px 0 12px",
            fontSize: "0.72rem",
            color: ui.textMuted,
          }}
        >
          Applications you received and completed, per processing type. Entry
          type chips show{" "}
          <span style={{ color: BLUE, fontWeight: 700 }}>received</span> /{" "}
          <span style={{ color: GREEN, fontWeight: 700 }}>completed</span>.
        </p>

        {loading && (
          <div
            style={{
              padding: "1rem 0",
              color: ui.textMuted,
              fontSize: "0.82rem",
            }}
          >
            ⏳ Loading…
          </div>
        )}

        {!loading && error && (
          <div style={{ color: "#e02020", fontSize: "0.82rem" }}>
            ⚠️ {error}{" "}
            <button
              onClick={load}
              style={{
                background: "none",
                border: "none",
                color: BLUE,
                cursor: "pointer",
                fontWeight: 700,
                fontFamily: "inherit",
              }}
            >
              Retry
            </button>
          </div>
        )}

        {!loading && !error && rows.length === 0 && (
          <span style={{ fontSize: "0.82rem", color: ui.textMuted }}>
            No data for this period.
          </span>
        )}

        {!loading && !error && rows.length > 0 && (
          <div style={{ overflowX: "auto", maxHeight: 420, overflowY: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontFamily: "inherit",
              }}
            >
              <thead>
                <tr>
                  <th
                    style={{
                      ...thStyle,
                      textAlign: "left",
                      color: ui.textMuted,
                    }}
                  >
                    Processing Type
                  </th>
                  <th style={{ ...thStyle, textAlign: "right", color: BLUE }}>
                    Received
                  </th>
                  <th style={{ ...thStyle, textAlign: "right", color: GREEN }}>
                    Completed
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.processing_type}
                    style={{ borderBottom: `1px solid ${ui.divider}` }}
                  >
                    <td style={{ padding: "8px 12px", verticalAlign: "top" }}>
                      <div
                        style={{
                          fontSize: "0.8rem",
                          fontWeight: 600,
                          color: ui.textPrimary,
                        }}
                      >
                        {r.processing_type}
                      </div>
                      {(r.entry_types ?? []).length > 0 && (
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: 6,
                            marginTop: 6,
                          }}
                        >
                          {r.entry_types.map((e) => (
                            <button
                              key={e.entry_type}
                              onClick={() =>
                                onCellClick?.(
                                  r.processing_type,
                                  "received",
                                  e.entry_type,
                                )
                              }
                              title={`${e.entry_type}: ${e.received} received, ${e.completed} completed`}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 5,
                                padding: "2px 8px",
                                borderRadius: 99,
                                border: `1px solid ${ui.cardBorder}`,
                                background: ui.inputBg,
                                color: ui.textSub,
                                fontSize: "0.68rem",
                                fontWeight: 600,
                                fontFamily: "inherit",
                                cursor: "pointer",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {e.entry_type}
                              <span style={{ color: BLUE, fontWeight: 700 }}>
                                {fmt(e.received)}
                              </span>
                              <span style={{ color: ui.textMuted }}>/</span>
                              <span style={{ color: GREEN, fontWeight: 700 }}>
                                {fmt(e.completed)}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </td>
                    {numCell(r.received, BLUE, () =>
                      onCellClick?.(r.processing_type, "received"),
                    )}
                    {numCell(r.completed, GREEN, () =>
                      onCellClick?.(r.processing_type, "completed"),
                    )}
                  </tr>
                ))}
                <tr style={{ background: ui.pageBg }}>
                  <td
                    style={{
                      padding: "8px 12px",
                      fontSize: "0.8rem",
                      fontWeight: 700,
                      color: ui.textPrimary,
                    }}
                  >
                    Total
                  </td>
                  {numCell(data.total_received, BLUE, () =>
                    onCellClick?.(null, "received"),
                  )}
                  {numCell(data.total_completed, GREEN, () =>
                    onCellClick?.(null, "completed"),
                  )}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Card>
  );
}
