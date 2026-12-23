// Button + preview popup for the monthly summary report.
// The preview shows exactly what will be written to the Excel file.
import { useEffect, useMemo, useState } from "react";
import { getAllTeams, getReleasedTasks } from "../../../api/targetAssignments";
import {
  buildSummary,
  downloadSummaryExcel,
  weeksNeeded,
} from "./monthlySummary.js";

// The last 12 months, newest first
const monthOptions = () =>
  Array.from({ length: 12 }, (_, i) => {
    const now = new Date();
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    return {
      value: `${d.getFullYear()}-${d.getMonth()}`,
      label: d.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
    };
  });

// Keeps every week column, but only the picked weeks get values.
// The others are left blank and are not counted in any total.
function applyWeeks(summary, picked) {
  const sum = (list) => list.reduce((s, n) => s + (n || 0), 0);
  const groups = summary.groups.map((g) => {
    const people = g.people.map((p) => {
      const counts = p.counts.map((v, i) => (picked.includes(i) ? v : null));
      return { ...p, counts, total: sum(counts) };
    });
    return { ...g, people, total: sum(people.map((p) => p.total)) };
  });
  const weekTotals = summary.weekTotals.map((v, i) =>
    picked.includes(i) ? v : null,
  );
  return { ...summary, groups, weekTotals, total: sum(weekTotals) };
}

function PreviewModal({ appType, entryType, colors, onClose }) {
  const options = useMemo(monthOptions, []);
  const [monthKey, setMonthKey] = useState(options[0].value);
  const [fullSummary, setSummary] = useState(null);
  // indexes of the picked weeks; null means all weeks
  const [pickedWeeks, setPickedWeeks] = useState(null);
  const available = (fullSummary?.weeks || [])
    .map((w, i) => (w.future ? null : i))
    .filter((i) => i !== null);
  const picked = pickedWeeks ?? available;
  const summary = useMemo(
    () =>
      fullSummary && pickedWeeks
        ? applyWeeks(fullSummary, pickedWeeks)
        : fullSummary,
    [fullSummary, pickedWeeks],
  );
  const toggleWeek = (i) =>
    setPickedWeeks(
      picked.includes(i) ? picked.filter((x) => x !== i) : [...picked, i],
    );
  const [error, setError] = useState(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setSummary(null);
    setPickedWeeks(null);
    setError(null);

    (async () => {
      const [year, month] = monthKey.split("-").map(Number);
      const members = await getAllTeams();
      const rows = [];
      let page = 1;
      let pages = 1;
      do {
        const res = await getReleasedTasks({
          weeks: weeksNeeded(year, month),
          appType: appType || undefined,
          entryType: entryType || undefined,
          credit: "all",
          sortBy: "released_at",
          sortDir: "desc",
          page,
          pageSize: 500,
        });
        if (cancelled) return;
        rows.push(...res.data);
        pages = res.total_pages || 1;
        page += 1;
      } while (page <= pages);
      setSummary(buildSummary(rows, members, year, month));
    })().catch((err) => {
      if (!cancelled) setError(err.message);
    });

    return () => {
      cancelled = true;
    };
  }, [monthKey, appType, entryType]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const download = async () => {
    setDownloading(true);
    setError(null);
    try {
      await downloadSummaryExcel(summary);
    } catch (err) {
      console.error("Excel export failed:", err);
      setError("Failed to export Excel.");
    } finally {
      setDownloading(false);
    }
  };

  const button = {
    padding: "5px 12px",
    borderRadius: 6,
    border: `1px solid ${colors.cardBorder}`,
    background: "transparent",
    color: colors.textPrimary,
    fontSize: "0.74rem",
    fontWeight: 700,
    cursor: "pointer",
  };

  // The sheet is always black on white, like the printed file
  const cell = {
    border: "1px solid #000",
    padding: "3px 6px",
    textAlign: "center",
    color: "#000",
  };
  const bold = { ...cell, fontWeight: 700 };
  const left = { ...cell, textAlign: "left" };

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(0,0,0,0.6)",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 900,
          maxWidth: "95vw",
          maxHeight: "94vh",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          background: colors.cardBg,
          border: `1px solid ${colors.cardBorder}`,
          borderRadius: 12,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 8,
            padding: "0.8rem 1rem",
            borderBottom: `1px solid ${colors.cardBorder}`,
          }}
        >
          <strong style={{ color: colors.textPrimary, fontSize: "0.9rem" }}>
            Monthly summary preview
          </strong>
          <div style={{ display: "flex", gap: 8 }}>
            <select
              value={monthKey}
              onChange={(e) => setMonthKey(e.target.value)}
              style={{ ...button, background: colors.cardBg }}
            >
              {options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={download}
              disabled={!summary || picked.length === 0 || downloading}
              style={{
                ...button,
                background: colors.accent,
                borderColor: colors.accent,
                color: "#fff",
                opacity:
                  !summary || picked.length === 0 || downloading ? 0.6 : 1,
              }}
            >
              {downloading ? "Exporting…" : "⬇ Download Excel"}
            </button>
            <button type="button" onClick={onClose} style={button}>
              ✕
            </button>
          </div>
        </div>

        {summary && (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: 12,
              padding: "0.5rem 1rem",
              borderBottom: `1px solid ${colors.cardBorder}`,
              color: colors.textPrimary,
              fontSize: "0.75rem",
            }}
          >
            <strong>Show results for:</strong>
            {summary.weeks.map((w, i) => (
              <label
                key={w.label}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  cursor: w.future ? "default" : "pointer",
                  opacity: w.future ? 0.4 : 1,
                }}
              >
                <input
                  type="checkbox"
                  checked={picked.includes(i)}
                  disabled={w.future}
                  onChange={() => toggleWeek(i)}
                />
                {w.label} {w.range}
              </label>
            ))}
            <button
              type="button"
              onClick={() => setPickedWeeks(null)}
              style={button}
            >
              All weeks
            </button>
          </div>
        )}

        {error && (
          <div style={{ padding: "0.5rem 1rem", color: colors.bad }}>
            ⚠️ {error}
          </div>
        )}
        {summary?.noLead.length > 0 && (
          <div
            style={{
              padding: "0.5rem 1rem",
              color: colors.bad,
              fontSize: "0.75rem",
            }}
          >
            ⚠️ No team lead assigned: {summary.noLead.join(", ")}
          </div>
        )}

        <div style={{ overflow: "auto", padding: "1rem" }}>
          {!summary ? (
            <div style={{ color: colors.textTertiary }}>
              {error ? "No preview." : "Loading…"}
            </div>
          ) : (
            <div style={{ background: "#fff", padding: 12 }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontFamily: "Arial, sans-serif",
                  fontSize: 11,
                }}
              >
                <thead>
                  <tr>
                    <th
                      colSpan={summary.weeks.length + 4}
                      style={{ ...bold, background: "#ffff00", height: 40 }}
                    >
                      {summary.title}
                    </th>
                  </tr>
                  <tr>
                    <th rowSpan={2} style={bold}>
                      Supervisor
                    </th>
                    <th rowSpan={2} style={bold}>
                      Evaluator
                    </th>
                    <th colSpan={summary.weeks.length} style={bold}>
                      Applications Released
                    </th>
                    <th rowSpan={2} style={bold}>
                      Total
                    </th>
                    <th rowSpan={2} style={bold}>
                      Grand Total
                    </th>
                  </tr>
                  <tr>
                    {summary.weeks.map((w) => (
                      <th key={w.label} style={bold}>
                        {w.label}
                        <br />
                        {w.range}
                      </th>
                    ))}
                  </tr>
                </thead>
                {summary.groups.map((g) => (
                  <tbody
                    key={g.supervisor}
                    style={{ borderBottom: "3px solid #000" }}
                  >
                    {g.people.map((p, i) => (
                      <tr key={p.id}>
                        {i === 0 && (
                          <td rowSpan={g.people.length} style={bold}>
                            {g.supervisor}
                          </td>
                        )}
                        <td style={left}>{p.name}</td>
                        {p.counts.map((v, w) => (
                          <td key={w} style={cell}>
                            {v}
                          </td>
                        ))}
                        <td style={cell}>{p.total}</td>
                        {i === 0 && (
                          <td
                            rowSpan={g.people.length}
                            style={{ ...bold, fontSize: 13 }}
                          >
                            {g.total}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                ))}
                <tfoot>
                  <tr>
                    <td colSpan={2} style={{ ...bold, height: 28 }}>
                      TOTAL
                    </td>
                    {summary.weekTotals.map((v, i) => (
                      <td key={i} style={bold}>
                        {v}
                      </td>
                    ))}
                    <td style={bold}>{summary.total}</td>
                    <td style={bold}>{summary.total}</td>
                  </tr>
                </tfoot>
              </table>
              <div
                style={{
                  marginTop: 4,
                  textAlign: "center",
                  color: "#000",
                  fontSize: 11,
                }}
              >
                {summary.note}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function MonthlySummaryButton({
  appType,
  entryType,
  colors,
  style,
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} style={style}>
        📋 Monthly Summary
      </button>
      {open && (
        <PreviewModal
          appType={appType}
          entryType={entryType}
          colors={colors}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
