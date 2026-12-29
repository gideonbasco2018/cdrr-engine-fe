// src/components/monitoring/releasedPerWeek/ReleasedPerWeekView.jsx
//
// Monitoring tab: applications RELEASED per week, with the evaluator.
// READ-ONLY. Week cards + evaluator × week matrix (heat shaded), every
// number opens a popup list (DTN → Doctrack, Details, Logs, Excel export).
//
// Each week now has TWO columns:
//   • Based on current Task        → tasks the person finished themselves
//                                    (their own step), released or not
//   • Based on Application Released → applications that were fully released

import { useState, useEffect, useMemo, useRef, Fragment } from "react";
import {
  getReleasedByWeek,
  getReleasedTasks,
  getCompletedTasks,
  getCompletedSummary,
  getReleasedFilterOptions,
} from "../../../api/targetAssignments";
import { getUploadReports } from "../../../api/reports.js";
import { mapDataItem } from "../../reports/utils.js";
import DoctrackModal from "../../reports/actions/DoctrackModal.jsx";
import ViewDetailsModal from "../../reports/actions/ViewDetailsModal.jsx";
import ApplicationLogsModal from "../../tasks/ApplicationLogsModal.jsx";
import { MultiSelect } from "../teamOverview/InProgressByYearView.jsx";
import { exportReleasedPdf } from "./releasedPdf.js";
import MonthlySummaryButton from "./MonthlySummaryButton.jsx";

function usePalette(darkMode) {
  return darkMode
    ? {
        pageBg: "#0a0a0a",
        cardBg: "#161616",
        cardBorder: "#2a2a2a",
        textPrimary: "#f5f5f5",
        textSecondary: "#a3a3a3",
        textTertiary: "#737373",
        headBg: "#facc15",
        headText: "#111111",
        rowHover: "#1f1f1f",
        inputBg: "#222222",
        accent: "#3b82f6",
        good: "#22c55e",
        bad: "#ef4444",
      }
    : {
        pageBg: "#f8f8f8",
        cardBg: "#ffffff",
        cardBorder: "#d1d5db",
        textPrimary: "#111827",
        textSecondary: "#374151",
        textTertiary: "#9ca3af",
        headBg: "#e5e7eb",
        headText: "#111827",
        rowHover: "#f3f4f6",
        inputBg: "#f7f8fa",
        accent: "#2563eb",
        good: "#16a34a",
        bad: "#dc2626",
      };
}

function useDebouncedValue(value, delayMs = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}

// MultiSelect + a "Select all" row at the top of the list.
// Checked = every option is selected; clicking it again clears all.
const SELECT_ALL = "__select_all__";

function MultiSelectWithAll({ options, selected, onChange, ...rest }) {
  const allValues = options.map((o) => o.value);
  const allChecked =
    allValues.length > 0 && allValues.every((v) => selected.includes(v));

  const handleChange = (next) => {
    const nextHasAll = next.includes(SELECT_ALL);
    const items = next.filter((v) => v !== SELECT_ALL);

    if (allChecked && !nextHasAll) {
      // "Select all" was unchecked -> clear everything
      onChange([]);
    } else if (!allChecked && nextHasAll) {
      // "Select all" was checked -> select everything
      onChange(allValues);
    } else {
      // a normal option was toggled. If one was unchecked while
      // "Select all" was on, only that one is removed.
      onChange(items);
    }
  };

  return (
    <MultiSelect
      {...rest}
      options={[{ value: SELECT_ALL, label: "Select all" }, ...options]}
      selected={allChecked ? [SELECT_ALL, ...selected] : selected}
      onChange={handleChange}
    />
  );
}

const STEP_OPTIONS = [
  "S&E",
  "Quality Evaluation",
  "Checking",
  "S&E Checker",
  "Supervisor",
  "S&E Supervisor",
  "PRSDD Compliance",
  "Compliance",
];

const WEEK_OPTIONS = [4, 8, 12, 26, 52];
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

const toDate = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const fmtWeek = (w) => {
  const a = toDate(w.start);
  const b = toDate(w.end);
  const m1 = a.toLocaleDateString("en-US", { month: "short" });
  const m2 = b.toLocaleDateString("en-US", { month: "short" });
  return m1 === m2
    ? `${m1} ${a.getDate()}–${b.getDate()}`
    : `${m1} ${a.getDate()} – ${m2} ${b.getDate()}`;
};

// Every page of a paginated list (released OR completed) for the given filters
async function fetchAllPages(fetcher, params) {
  const all = [];
  let pg = 1;
  let pages = 1;
  do {
    const res = await fetcher({ ...params, pageSize: 500, page: pg });
    all.push(...res.data);
    pages = res.total_pages || 1;
    pg += 1;
  } while (pg <= pages);
  return all;
}

// DTN is written as text so Excel doesn't show it in scientific notation
const releasedRowsForSheet = (all) =>
  all.map((t) => ({
    "Released date": String(t.released_at || "").slice(0, 10),
    DTN: String(t.dtn ?? ""),
    "Brand Name": t.brand_name || "",
    Evaluator: t.evaluator_name || "",
    "S&E": t.se_name || "",
    Checker: t.checker_name || "",
    Supervisor: t.supervisor_name || "",
    "App Type": t.app_type || "",
    "Entry Type": t.entry_type || "",
    "Product Class": t.prod_class_prescrip || "",
    "Processing Type": t.processing_type || "",
    "Date Received Central": t.date_received_center || "",
    "TAT (days)": t.tat_days ?? "",
  }));

const completedRowsForSheet = (all) =>
  all.map((t) => ({
    "Completed date": String(t.completed_at || "").slice(0, 10),
    DTN: String(t.dtn ?? ""),
    "Brand Name": t.brand_name || "",
    Person: t.user_name || "",
    Step: t.step || "",
    Action: t.action || "",
    "App Type": t.app_type || "",
    "Entry Type": t.entry_type || "",
    "Product Class": t.prod_class_prescrip || "",
    "Processing Type": t.processing_type || "",
    "Application Status": t.app_status || "",
    "Current Step": t.current_step || "",
    "Date Received Central": t.date_received_center || "",
  }));

// Clickable horizontal ranking bars (used for By action / By step)
function RankBars({ title, items, selected, onToggle, colors, go }) {
  const total = items.reduce((s, x) => s + x.count, 0);
  const max = items[0]?.count || 0;
  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          marginBottom: 8,
        }}
      >
        <span
          style={{
            fontSize: "0.68rem",
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.03em",
            color: colors.textTertiary,
          }}
        >
          {title}
        </span>
        <span
          style={{
            fontSize: "0.72rem",
            fontWeight: 700,
            color: colors.textPrimary,
          }}
        >
          {total} total
        </span>
      </div>
      {items.length === 0 && (
        <div style={{ fontSize: "0.74rem", color: colors.textTertiary }}>
          No data.
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {items.map((s, i) => {
          const active = selected.includes(s.label);
          const pct = max ? Math.round((s.count / max) * 100) : 0;
          return (
            <div
              key={s.label}
              onClick={() => onToggle(s.label)}
              title="Click to filter the table"
              style={{
                cursor: "pointer",
                padding: "4px 6px",
                borderRadius: 6,
                border: `1px solid ${active ? colors.accent : "transparent"}`,
                background: active ? "rgba(59,130,246,0.12)" : "transparent",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 8,
                  fontSize: "0.72rem",
                  marginBottom: 3,
                }}
              >
                <span
                  style={{
                    color: active ? colors.accent : colors.textSecondary,
                    fontWeight: active ? 700 : 500,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {s.label}
                </span>
                <span style={{ fontWeight: 800, color: colors.textPrimary }}>
                  {s.count}
                </span>
              </div>
              <div
                style={{
                  height: 6,
                  borderRadius: 4,
                  background: colors.rowHover,
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: go ? `${pct}%` : 0,
                    height: "100%",
                    borderRadius: 4,
                    background: i === 0 ? "#eb6834" : colors.accent,
                    transition: `width 0.8s cubic-bezier(.2,.8,.2,1) ${i * 0.05}s`,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
// Month calendar with the number of finished logs per day (badge).
// Clicking a day filters the table to that day; click again to clear.
function DayCalendar({
  dailyCounts,
  selected,
  onSelect,
  colors,
  title = "By completed date",
  unit = "finished",
}) {
  const counts = useMemo(
    () => new Map((dailyCounts || []).map((d) => [d.day, d.count])),
    [dailyCounts],
  );
  const dayKeys = useMemo(() => [...counts.keys()].sort(), [counts]);
  const first = dayKeys[0];
  const last = dayKeys[dayKeys.length - 1];
  const maxCount = Math.max(1, ...counts.values());

  const [view, setView] = useState(null); // { y, m } (m = 0-11)
  useEffect(() => {
    if (!last) return;
    const [y, m] = last.split("-").map(Number);
    setView({ y, m: m - 1 });
  }, [last]);

  if (!view || !first) return null;

  const ym = (k) => {
    const [y, m] = k.split("-").map(Number);
    return y * 12 + (m - 1);
  };
  const cur = view.y * 12 + view.m;
  const canPrev = cur > ym(first);
  const canNext = cur < ym(last);
  const shift = (delta) => {
    const t = view.y * 12 + view.m + delta;
    setView({ y: Math.floor(t / 12), m: t % 12 });
  };

  const pad = (n) => String(n).padStart(2, "0");
  const lead = new Date(view.y, view.m, 1).getDay(); // Sunday first
  const daysInMonth = new Date(view.y, view.m + 1, 0).getDate();
  const cells = [
    ...Array(lead).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  const keyOf = (d) => `${view.y}-${pad(view.m + 1)}-${pad(d)}`;
  const monthTotal = Array.from(
    { length: daysInMonth },
    (_, i) => counts.get(keyOf(i + 1)) || 0,
  ).reduce((s, n) => s + n, 0);
  const monthName = new Date(view.y, view.m, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const navBtn = (enabled) => ({
    width: 24,
    height: 24,
    borderRadius: 6,
    border: `1px solid ${colors.cardBorder}`,
    background: "transparent",
    color: colors.textSecondary,
    cursor: enabled ? "pointer" : "default",
    opacity: enabled ? 1 : 0.35,
  });

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          marginBottom: 8,
        }}
      >
        <span
          style={{
            fontSize: "0.68rem",
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.03em",
            color: colors.textTertiary,
          }}
        >
          {title}
        </span>
        <span
          style={{
            fontSize: "0.72rem",
            fontWeight: 700,
            color: colors.textPrimary,
          }}
        >
          {monthTotal} in month
        </span>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 6,
        }}
      >
        <button
          type="button"
          disabled={!canPrev}
          onClick={() => shift(-1)}
          style={navBtn(canPrev)}
        >
          ‹
        </button>
        <span
          style={{
            fontSize: "0.78rem",
            fontWeight: 700,
            color: colors.textPrimary,
          }}
        >
          {monthName}
        </span>
        <button
          type="button"
          disabled={!canNext}
          onClick={() => shift(1)}
          style={navBtn(canNext)}
        >
          ›
        </button>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(7, 1fr)",
          gap: 3,
        }}
      >
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <div
            key={i}
            style={{
              textAlign: "center",
              fontSize: "0.6rem",
              fontWeight: 700,
              color: colors.textTertiary,
            }}
          >
            {d}
          </div>
        ))}
        {cells.map((d, i) => {
          if (d === null) return <div key={`e${i}`} />;
          const k = keyOf(d);
          const n = counts.get(k) || 0;
          const active = selected === k;
          return (
            <button
              key={k}
              type="button"
              disabled={!n}
              onClick={() => onSelect(k)}
              title={n ? `${k}: ${n} ${unit}` : k}
              style={{
                position: "relative",
                height: 38,
                borderRadius: 6,
                padding: 0,
                cursor: n ? "pointer" : "default",
                border: `1px solid ${active ? colors.accent : "transparent"}`,
                background: n
                  ? `rgba(34,197,94,${0.1 + 0.4 * (n / maxCount)})`
                  : "transparent",
                color: n ? colors.textPrimary : colors.textTertiary,
              }}
            >
              <span
                style={{
                  position: "absolute",
                  top: 3,
                  left: 5,
                  fontSize: "0.62rem",
                  fontWeight: 600,
                }}
              >
                {d}
              </span>
              {n > 0 && (
                <span
                  style={{
                    position: "absolute",
                    bottom: 3,
                    right: 4,
                    minWidth: 16,
                    padding: "0 4px",
                    borderRadius: 9999,
                    fontSize: "0.62rem",
                    fontWeight: 800,
                    lineHeight: "14px",
                    background: active ? colors.accent : "#facc15",
                    color: active ? "#fff" : "#111",
                  }}
                >
                  {n}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {selected && (
        <button
          type="button"
          onClick={() => onSelect(selected)}
          style={{
            marginTop: 8,
            padding: "3px 10px",
            borderRadius: 6,
            border: `1px solid ${colors.cardBorder}`,
            background: "transparent",
            color: colors.accent,
            fontSize: "0.68rem",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          ✕ Clear day ({selected})
        </button>
      )}
    </div>
  );
}

// Date shown in the table: completed date or released date
const rowDay = (t, isCompleted) =>
  String((isCompleted ? t.completed_at : t.released_at) || "").slice(0, 10);

// Owner of a row: the log user (completed) or the evaluator (released)
const personIdOf = (t, isCompleted) =>
  (isCompleted ? t.user_id : t.evaluator_id) ?? "none";
const personNameOf = (t, isCompleted) =>
  (isCompleted ? t.user_name : t.evaluator_name) || "Unknown";

// Sidebar table: count per user, highest first, with the overall total.
// Clicking a user filters the main table; clicking again clears it.
function UserSummary({
  rows,
  isCompleted,
  loading,
  day,
  colors,
  selected,
  onSelect,
}) {
  const people = useMemo(() => {
    const map = new Map();
    for (const t of rows) {
      const id = personIdOf(t, isCompleted);
      const name = personNameOf(t, isCompleted);
      if (!map.has(id)) map.set(id, { id, name, count: 0, dtns: new Set() });
      const p = map.get(id);
      p.count += 1;
      p.dtns.add(String(t.dtn));
    }
    return [...map.values()].sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name),
    );
  }, [rows, isCompleted]);

  const uniqueDtns = new Set(rows.map((t) => String(t.dtn))).size;
  const cell = {
    padding: "5px 6px",
    borderBottom: `1px solid ${colors.cardBorder}`,
    textAlign: "left",
  };
  const num = { ...cell, textAlign: "right", whiteSpace: "nowrap" };
  const link = { color: colors.accent, textDecoration: "underline" };
  const totalCell = {
    fontWeight: 800,
    color: colors.headText,
    background: colors.headBg,
  };

  return (
    <div>
      <div
        style={{
          fontSize: "0.68rem",
          fontWeight: 700,
          textTransform: "uppercase",
          letterSpacing: "0.03em",
          color: colors.textTertiary,
          marginBottom: 8,
        }}
      >
        Summary per user{day ? ` · ${day}` : ""}
      </div>

      {selected && (
        <button
          type="button"
          onClick={() => onSelect(null)}
          style={{
            marginBottom: 8,
            padding: "3px 10px",
            borderRadius: 6,
            border: `1px solid ${colors.cardBorder}`,
            background: "transparent",
            color: colors.accent,
            fontSize: "0.68rem",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          ✕ Clear user ({selected.name})
        </button>
      )}

      {loading ? (
        <div style={{ fontSize: "0.74rem", color: colors.textTertiary }}>
          Loading…
        </div>
      ) : people.length === 0 ? (
        <div style={{ fontSize: "0.74rem", color: colors.textTertiary }}>
          No data.
        </div>
      ) : (
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: "0.72rem",
            color: colors.textSecondary,
          }}
        >
          <thead>
            <tr style={{ color: colors.textPrimary }}>
              <th style={cell}>#</th>
              <th style={cell}>User</th>
              <th style={num}>{isCompleted ? "Logs" : "Released"}</th>
              {isCompleted && <th style={num}>DTNs</th>}
            </tr>
          </thead>
          <tbody>
            {people.map((p, i) => (
              <tr
                key={p.id}
                onClick={() => onSelect(p)}
                title={`Show only ${p.name}`}
                style={{
                  cursor: "pointer",
                  background:
                    selected?.id === p.id
                      ? "rgba(59,130,246,0.18)"
                      : "transparent",
                }}
              >
                <td style={cell}>{i + 1}</td>
                <td style={cell}>{p.name}</td>
                <td style={{ ...num, ...link, fontWeight: 800 }}>{p.count}</td>
                {isCompleted && (
                  <td style={{ ...num, ...link }}>{p.dtns.size}</td>
                )}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr
              onClick={() => onSelect(null)}
              title="Show all users"
              style={{ cursor: "pointer" }}
            >
              <td colSpan={2} style={{ ...cell, ...totalCell }}>
                Total
              </td>
              <td style={{ ...num, ...totalCell }}>{rows.length}</td>
              {isCompleted && (
                <td style={{ ...num, ...totalCell }}>{uniqueDtns}</td>
              )}
            </tr>
          </tfoot>
        </table>
      )}
    </div>
  );
}

const receivedYearOf = (t) =>
  String(t.date_received_center || "").slice(0, 4) || "No date";

// Released applications grouped by the year they were received by center.
// Clicking a year filters the main table; clicking again clears it.
function ReceivedYearSummary({ rows, loading, colors, selected, onSelect }) {
  const items = useMemo(() => {
    const map = new Map();
    for (const t of rows) {
      const year =
        String(t.date_received_center || "").slice(0, 4) || "No date";
      map.set(year, (map.get(year) || 0) + 1);
    }
    return [...map]
      .map(([year, count]) => ({ year, count }))
      .sort((a, b) => a.year.localeCompare(b.year));
  }, [rows]);

  const total = rows.length;
  const max = Math.max(1, ...items.map((x) => x.count));
  const cell = {
    padding: "5px 6px",
    borderBottom: `1px solid ${colors.cardBorder}`,
    textAlign: "left",
  };
  const num = { ...cell, textAlign: "right", whiteSpace: "nowrap" };
  const totalCell = {
    fontWeight: 800,
    color: colors.headText,
    background: colors.headBg,
  };

  return (
    <div>
      <div
        style={{
          fontSize: "0.68rem",
          fontWeight: 700,
          textTransform: "uppercase",
          letterSpacing: "0.03em",
          color: colors.textTertiary,
          marginBottom: 8,
        }}
      >
        Released by year received
      </div>

      {selected && (
        <button
          type="button"
          onClick={() => onSelect(null)}
          style={{
            marginBottom: 8,
            padding: "3px 10px",
            borderRadius: 6,
            border: `1px solid ${colors.cardBorder}`,
            background: "transparent",
            color: colors.accent,
            fontSize: "0.68rem",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          ✕ Clear year ({selected})
        </button>
      )}

      {loading || items.length === 0 ? (
        <div style={{ fontSize: "0.74rem", color: colors.textTertiary }}>
          {loading ? "Loading…" : "No data."}
        </div>
      ) : (
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: "0.72rem",
            color: colors.textSecondary,
          }}
        >
          <thead>
            <tr style={{ color: colors.textPrimary }}>
              <th style={cell}>Year</th>
              <th style={{ ...cell, width: "55%" }}>Graph</th>
              <th style={num}>Released</th>
              <th style={num}>%</th>
            </tr>
          </thead>
          <tbody>
            {items.map((x) => (
              <tr
                key={x.year}
                onClick={() => onSelect(x.year)}
                title={`Show only received in ${x.year}`}
                style={{
                  cursor: "pointer",
                  background:
                    selected === x.year
                      ? "rgba(59,130,246,0.18)"
                      : "transparent",
                }}
              >
                <td style={{ ...cell, whiteSpace: "nowrap" }}>{x.year}</td>
                <td style={cell}>
                  <div
                    style={{
                      width: `${(x.count / max) * 100}%`,
                      minWidth: 3,
                      height: 10,
                      borderRadius: 4,
                      background: colors.accent,
                      transition: "width 0.5s ease",
                    }}
                  />
                </td>
                <td
                  style={{
                    ...num,
                    fontWeight: 800,
                    color: colors.accent,
                    textDecoration: "underline",
                  }}
                >
                  {x.count}
                </td>
                <td style={num}>{Math.round((x.count / total) * 100)}%</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr
              onClick={() => onSelect(null)}
              title="Show all years"
              style={{ cursor: "pointer" }}
            >
              <td colSpan={2} style={{ ...cell, ...totalCell }}>
                Total
              </td>
              <td style={{ ...num, ...totalCell }}>{total}</td>
              <td style={{ ...num, ...totalCell }}>100%</td>
            </tr>
          </tfoot>
        </table>
      )}
    </div>
  );
}

// Unique applications still in progress, grouped by their current step
function InProgressStepSummary({ rows, loading, colors, onSelect }) {
  const { steps, inProgress, completed, cancelled } = useMemo(() => {
    // one entry per application, even if it has several logs
    const apps = new Map();
    for (const t of rows) apps.set(t.main_db_id, t);

    const byStep = new Map();
    const result = { inProgress: 0, completed: 0, cancelled: 0 };
    for (const t of apps.values()) {
      if (t.app_status === "COMPLETED") result.completed += 1;
      else if (t.app_status === "CANCELLED") result.cancelled += 1;
      else if (t.app_status === "IN PROGRESS") {
        result.inProgress += 1;
        const label = t.current_step || "Unspecified";
        const key = label.toUpperCase();
        const item = byStep.get(key) || { label, count: 0 };
        item.count += 1;
        byStep.set(key, item);
      }
    }
    return {
      ...result,
      steps: [...byStep.values()].sort(
        (a, b) => b.count - a.count || a.label.localeCompare(b.label),
      ),
    };
  }, [rows]);

  const cell = {
    padding: "5px 6px",
    borderBottom: `1px solid ${colors.cardBorder}`,
    textAlign: "left",
  };
  const num = { ...cell, textAlign: "right", whiteSpace: "nowrap" };
  const totalCell = {
    fontWeight: 800,
    color: colors.headText,
    background: colors.headBg,
  };

  return (
    <div>
      <div
        style={{
          fontSize: "0.68rem",
          fontWeight: 700,
          textTransform: "uppercase",
          letterSpacing: "0.03em",
          color: colors.textTertiary,
          marginBottom: 4,
        }}
      >
        In progress by current step
      </div>

      {loading ? (
        <div style={{ fontSize: "0.74rem", color: colors.textTertiary }}>
          Loading…
        </div>
      ) : (
        <>
          <div
            style={{
              fontSize: "0.68rem",
              color: colors.textTertiary,
              marginBottom: 8,
            }}
          >
            Unique applications · {completed} completed · {cancelled} cancelled
          </div>
          {steps.length === 0 ? (
            <div style={{ fontSize: "0.74rem", color: colors.textTertiary }}>
              No applications in progress.
            </div>
          ) : (
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: "0.72rem",
                color: colors.textSecondary,
              }}
            >
              <thead>
                <tr style={{ color: colors.textPrimary }}>
                  <th style={cell}>Current Step</th>
                  <th style={num}>Apps</th>
                  <th style={num}>%</th>
                </tr>
              </thead>
              <tbody>
                {steps.map((s) => (
                  <tr
                    key={s.label}
                    onClick={() => onSelect(s.label)}
                    title="Click to view these applications"
                    style={{ cursor: "pointer" }}
                  >
                    <td style={cell}>{s.label}</td>
                    <td
                      style={{
                        ...num,
                        fontWeight: 800,
                        color: colors.textPrimary,
                      }}
                    >
                      {s.count}
                    </td>
                    <td style={num}>
                      {Math.round((s.count / inProgress) * 100)}%
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td style={{ ...cell, ...totalCell }}>Total in progress</td>
                  <td style={{ ...num, ...totalCell }}>{inProgress}</td>
                  <td style={{ ...num, ...totalCell }}>100%</td>
                </tr>
              </tfoot>
            </table>
          )}
        </>
      )}
    </div>
  );
}

// Nested popup: one row per application sitting at the selected step
function CurrentStepModal({
  stepLabel,
  rows,
  colors,
  onClose,
  onDoctrack,
  onDetails,
  onLogs,
  suspendKeys,
}) {
  const [error, setError] = useState(null);

  // same rule as the report, so the row count matches the clicked number
  const apps = useMemo(() => {
    const key = stepLabel.toUpperCase();
    const map = new Map();
    for (const t of rows) {
      if (t.app_status !== "IN PROGRESS") continue;
      if ((t.current_step || "Unspecified").toUpperCase() !== key) continue;
      const prev = map.get(t.main_db_id);
      if (!prev || String(t.completed_at) > String(prev.completed_at))
        map.set(t.main_db_id, t);
    }
    // oldest received first
    return [...map.values()].sort((a, b) =>
      String(a.date_received_center || "9999").localeCompare(
        String(b.date_received_center || "9999"),
      ),
    );
  }, [rows, stepLabel]);

  const daysSince = (value) => {
    const time = new Date(String(value || "").slice(0, 10)).getTime();
    return Number.isNaN(time) ? null : Math.floor((Date.now() - time) / 864e5);
  };

  useEffect(() => {
    if (suspendKeys) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, suspendKeys]);

  const exportExcel = async () => {
    try {
      const XLSX = await import("xlsx");
      const ws = XLSX.utils.json_to_sheet(
        apps.map((t) => ({
          DTN: String(t.dtn ?? ""),
          "Brand Name": t.brand_name || "",
          "Current Step": t.current_step || "",
          "App Type": t.app_type || "",
          "Entry Type": t.entry_type || "",
          "Product Class": t.prod_class_prescrip || "",
          "Processing Type": t.processing_type || "",
          "Date Received Central": t.date_received_center || "",
          "Days Since Received": daysSince(t.date_received_center) ?? "",
          "Latest Log Date": String(t.completed_at || "").slice(0, 10),
          "Latest Log Person": t.user_name || "",
          "Latest Log Step": t.step || "",
          "Latest Log Action": t.action || "",
        })),
      );
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "In progress");
      XLSX.writeFile(
        wb,
        `in_progress_${stepLabel.replace(/[^\w]+/g, "_")}.xlsx`,
      );
    } catch (err) {
      console.error("Excel export failed:", err);
      setError("Failed to export Excel.");
    }
  };

  const cell = {
    padding: "8px 12px",
    color: colors.textSecondary,
    verticalAlign: "top",
  };
  const button = {
    padding: "3px 10px",
    borderRadius: 6,
    border: `1px solid ${colors.cardBorder}`,
    background: "transparent",
    color: colors.accent,
    fontSize: "0.7rem",
    fontWeight: 700,
    cursor: "pointer",
    whiteSpace: "nowrap",
  };

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.55)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 5,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 1300,
          maxWidth: "92vw",
          maxHeight: "75vh",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          background: colors.cardBg,
          border: `1px solid ${colors.accent}`,
          borderRadius: 12,
          boxShadow: "0 20px 60px rgba(0,0,0,0.4)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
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
              In progress at {stepLabel} ({apps.length})
            </div>
            <div style={{ fontSize: "0.72rem", color: colors.textTertiary }}>
              One row per application · oldest received first
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              onClick={exportExcel}
              disabled={apps.length === 0}
              style={button}
            >
              ⬇ Export Excel
            </button>
            <button type="button" onClick={onClose} style={button}>
              ✕
            </button>
          </div>
        </div>

        {error && (
          <div style={{ padding: "0.5rem 1rem", color: colors.bad }}>
            ⚠️ {error}
          </div>
        )}

        <div style={{ overflow: "auto" }}>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: "0.78rem",
              textAlign: "left",
            }}
          >
            <thead>
              <tr>
                {[
                  "#",
                  "DTN",
                  "App Type",
                  "Entry Type",
                  "Product Class",
                  "Processing Type",
                  "Received",
                  "Days",
                  "Latest log in this view",
                  "Actions",
                ].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: "8px 12px",
                      position: "sticky",
                      top: 0,
                      background: colors.rowHover,
                      color: colors.textPrimary,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {apps.map((t, i) => (
                <tr
                  key={t.main_db_id}
                  style={{ borderTop: `1px solid ${colors.cardBorder}` }}
                >
                  <td style={cell}>{i + 1}</td>
                  <td style={cell}>
                    <button
                      type="button"
                      onClick={() => onDoctrack(t)}
                      title="Open Doctrack"
                      style={{
                        background: "transparent",
                        border: "none",
                        padding: 0,
                        color: colors.accent,
                        fontWeight: 600,
                        textDecoration: "underline",
                        cursor: "pointer",
                      }}
                    >
                      {t.dtn}
                    </button>
                    <div style={{ fontSize: "0.7rem" }}>{t.brand_name}</div>
                  </td>
                  <td style={cell}>{t.app_type || "—"}</td>
                  <td style={cell}>{t.entry_type || "—"}</td>
                  <td style={cell}>{t.prod_class_prescrip || "—"}</td>
                  <td style={cell}>{t.processing_type || "—"}</td>
                  <td style={{ ...cell, whiteSpace: "nowrap" }}>
                    {t.date_received_center || "—"}
                  </td>
                  <td style={{ ...cell, fontWeight: 700 }}>
                    {daysSince(t.date_received_center) ?? "—"}
                  </td>
                  <td style={cell}>
                    <div style={{ color: colors.textPrimary }}>
                      {t.user_name} · {t.step || "—"}
                    </div>
                    <div style={{ fontSize: "0.7rem" }}>
                      {String(t.completed_at || "").slice(0, 10)} · {t.action}
                    </div>
                  </td>
                  <td style={{ ...cell, whiteSpace: "nowrap" }}>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        onClick={() => onDetails(t)}
                        style={button}
                      >
                        👁 Details
                      </button>
                      <button
                        type="button"
                        onClick={() => onLogs(t)}
                        style={button}
                      >
                        📋 Logs
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
// Popup: applications behind a clicked number
//   drill = { mode?: "completed", weekStart?, evaluatorId?, evaluatorName?,
//             label, weeks, appType, entryType, credit }
//   mode "completed" → "Based on current Task" list
//   otherwise        → "Based on Application Released" list
// ══════════════════════════════════════════════════════════════════
function ReleasedModal({
  drill,
  colors,
  onClose,
  onDoctrack,
  onDetails,
  onLogs,
  suspendKeys,
}) {
  const [search, setSearch] = useState("");
  const [showDownload, setShowDownload] = useState(false);
  const debouncedSearch = useDebouncedValue(search, 350);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [serverRows, setServerRows] = useState([]);
  const [serverTotal, setServerTotal] = useState(0);
  const [serverPages, setServerPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [exporting, setExporting] = useState(false);

  const isCompleted = drill.mode === "completed";
  const fetchPage = isCompleted ? getCompletedTasks : getReleasedTasks;

  // completed mode only: Action / Step filters + the two graphs
  const [actionSel, setActionSel] = useState([]);
  const [stepSel, setStepSel] = useState([]);
  const [daySel, setDaySel] = useState(null); // "YYYY-MM-DD" or null
  // released mode only: also credit re-routed Quality Evaluation logs
  const [includeRerouted, setIncludeRerouted] = useState(false);
  const actionParam = actionSel.join("|");
  const stepParam = stepSel.join("|");
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(false);

  // every row in scope (no day filter): used by the calendar and summary
  const [allRows, setAllRows] = useState([]);
  const [allLoading, setAllLoading] = useState(true);

  const dayRows = useMemo(
    () =>
      daySel
        ? allRows.filter((t) => rowDay(t, isCompleted) === daySel)
        : allRows,
    [allRows, daySel, isCompleted],
  );

  const releasedDailyCounts = useMemo(() => {
    const m = new Map();
    for (const t of allRows) {
      const d = rowDay(t, false);
      m.set(d, (m.get(d) || 0) + 1);
    }
    return [...m].map(([day, count]) => ({ day, count }));
  }, [allRows]);

  // current step opened in the nested popup
  const [stepModal, setStepModal] = useState(null);

  // user picked in the summary table: { id, name } or null
  const [personSel, setPersonSel] = useState(null);
  const personRows = useMemo(
    () =>
      personSel
        ? dayRows.filter((t) => personIdOf(t, isCompleted) === personSel.id)
        : dayRows,
    [dayRows, personSel, isCompleted],
  );
  const togglePerson = (p) => {
    setPersonSel((prev) =>
      p && prev?.id !== p.id ? { id: p.id, name: p.name } : null,
    );
    setPage(1);
  };

  // year received picked in the sidebar (released mode), or null
  const [yearSel, setYearSel] = useState(null);
  const yearRows = useMemo(
    () =>
      yearSel
        ? personRows.filter((t) => receivedYearOf(t) === yearSel)
        : personRows,
    [personRows, yearSel],
  );
  const toggleYear = (year) => {
    setYearSel((prev) => (prev === year ? null : year));
    setPage(1);
  };

  // filters the server can't apply here are paginated locally
  const useLocalPage = !!personSel || !!yearSel || (!isCompleted && !!daySel);
  const rows = useLocalPage
    ? yearRows.slice((page - 1) * pageSize, page * pageSize)
    : serverRows;
  const total = useLocalPage ? yearRows.length : serverTotal;
  const totalPages = useLocalPage
    ? Math.ceil(yearRows.length / pageSize)
    : serverPages;
  // Duplicate-DTN highlight (completed mode)
  const [highlightDup, setHighlightDup] = useState(false);
  // key = "<user_id>-<dtn>", so only the SAME person's repeated logs count
  const dupMap = useMemo(() => {
    const m = new Map();
    for (const g of summary?.duplicates || [])
      for (const d of g.items) m.set(`${g.user_id}-${d.dtn}`, d.count);
    return m;
  }, [summary]);
  const dupDtnCount = (summary?.duplicates || []).reduce(
    (s, g) => s + g.items.length,
    0,
  );
  const dupLogs = (summary?.duplicates || []).reduce(
    (s, g) => s + g.total_logs,
    0,
  );
  const dupCountOf = (t) =>
    highlightDup && isCompleted ? dupMap.get(`${t.user_id}-${t.dtn}`) || 0 : 0;
  const [go, setGo] = useState(false);
  const toggleIn = (setter) => (label) => {
    setter((prev) =>
      prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label],
    );
    setPage(1);
  };

  useEffect(() => {
    if (suspendKeys || stepModal) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, suspendKeys, stepModal]);

  // scope of the clicked number (the graphs depend only on this)
  const scopeParams = {
    weeks: drill.weeks,
    weekStart: drill.weekStart,
    userId: drill.evaluatorId,
    credit: drill.credit,
    appType: drill.appType || undefined,
    entryType: drill.entryType || undefined,
  };
  const baseParams = isCompleted
    ? {
        ...scopeParams,
        action: actionParam || undefined,
        step: stepParam || undefined,
        day: daySel || undefined,
      }
    : {
        weeks: drill.weeks,
        weekStart: drill.weekStart,
        evaluatorId: drill.evaluatorId,
        credit: drill.credit,
        appType: drill.appType || undefined,
        entryType: drill.entryType || undefined,
        sortBy: "released_at",
        sortDir: "desc",
        includeRerouted,
      };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchPage({
          ...baseParams,
          page,
          pageSize,
          dtn: debouncedSearch,
        });
        if (cancelled) return;
        setServerRows(res.data);
        setServerTotal(res.total);
        setServerPages(res.total_pages);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    drill,
    page,
    pageSize,
    debouncedSearch,
    actionParam,
    stepParam,
    daySel,
    includeRerouted,
  ]);

  useEffect(() => {
    let cancelled = false;
    setAllLoading(true);
    fetchAllPages(fetchPage, {
      ...baseParams,
      day: undefined,
      dtn: debouncedSearch,
    })
      .then((all) => {
        if (!cancelled) setAllRows(all);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setAllLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drill, debouncedSearch, actionParam, stepParam, includeRerouted]);

  // Graph data (completed mode)
  useEffect(() => {
    if (!isCompleted) return;
    let cancelled = false;
    (async () => {
      setSummaryLoading(true);
      try {
        const s = await getCompletedSummary(scopeParams);
        if (!cancelled) setSummary(s);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setSummaryLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drill]);

  // re-run the bar animation when the graph data changes
  useEffect(() => {
    setGo(false);
    const id = setTimeout(() => setGo(true), 40);
    return () => clearTimeout(id);
  }, [summary]);

  const download = async (format) => {
    setShowDownload(false);
    setExporting(true);
    setError(null);
    try {
      const all = useLocalPage
        ? yearRows
        : await fetchAllPages(fetchPage, {
            ...baseParams,
            dtn: debouncedSearch,
          });
      if (all.length === 0) {
        setError("Nothing to download.");
        return;
      }
      const sheetRows = isCompleted
        ? completedRowsForSheet(all)
        : releasedRowsForSheet(all);
      const who = personSel?.name || drill.evaluatorName;
      const slug = (s) => String(s).replace(/[^\w]+/g, "_");
      const fileBase = `${isCompleted ? "completed" : "released"}_${slug(who || "all")}_${slug(drill.label)}_${new Date()
        .toISOString()
        .slice(0, 10)}`;

      if (format === "pdf") {
        await exportReleasedPdf({
          rows: sheetRows,
          isCompleted,
          title: `${who || "All evaluators"} - ${isCompleted ? "Completed Tasks" : "Released Applications"}`,
          subtitle: [
            subtitle,
            yearSel ? `Year received: ${yearSel}` : null,
            daySel ? `Day: ${daySel}` : null,
            debouncedSearch ? `Search: ${debouncedSearch}` : null,
            includeRerouted ? "Re-routed included" : null,
          ]
            .filter(Boolean)
            .join(" · "),
          filename: `${fileBase}.pdf`,
        });
        return;
      }

      const XLSX = await import("xlsx");
      const ws = XLSX.utils.json_to_sheet(sheetRows);
      ws["!cols"] = Object.keys(sheetRows[0]).map(() => ({ wch: 20 }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(
        wb,
        ws,
        isCompleted ? "Completed" : "Released",
      );
      XLSX.writeFile(wb, `${fileBase}.xlsx`);
    } catch (err) {
      console.error("Download failed:", err);
      setError("Failed to download the file.");
    } finally {
      setExporting(false);
    }
  };

  const subtitle = [
    drill.label,
    drill.credit && drill.credit !== "all"
      ? `Steps: ${drill.credit
          .replace(/^step:/i, "")
          .split("|")
          .join(", ")}`
      : null,
    drill.appType ? `App type: ${drill.appType.split("|").join(", ")}` : null,
    drill.entryType
      ? `Entry type: ${drill.entryType.split("|").join(", ")}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const headers = isCompleted
    ? [
        "Completed",
        "DTN",
        "Person",
        "Step",
        "Action",
        "App Type",
        "Entry Type",
        "Product Class",
        "Processing Type",
        "Application Status",
        "Current Step",
        "Actions",
      ]
    : [
        "Released",
        "DTN",
        "Evaluator",
        "S&E",
        "Checker",
        "Supervisor",
        "App Type",
        "Entry Type",
        "Product Class",
        "Processing Type",
        "TAT (days)",
        "Actions",
      ];

  const cell = { padding: "8px 12px", color: colors.textSecondary };
  const actionBtn = {
    padding: "3px 10px",
    borderRadius: 6,
    border: `1px solid ${colors.cardBorder}`,
    background: "transparent",
    color: colors.accent,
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
          background: colors.cardBg,
          border: `1px solid ${colors.cardBorder}`,
          borderRadius: 12,
          width: 1600,
          maxWidth: "96vw",
          maxHeight: "96vh",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
        }}
      >
        {/* Header */}
        <div
          data-tour="rq-header"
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
              {personSel?.name || drill.evaluatorName || "All evaluators"} —{" "}
              {isCompleted ? "completed (current task)" : "released"} ({total})
            </div>
            <div style={{ fontSize: "0.72rem", color: colors.textTertiary }}>
              {subtitle}
            </div>
          </div>
          {isCompleted && (
            <button
              type="button"
              data-tour="rq-dup"
              onClick={() => setHighlightDup((v) => !v)}
              disabled={!summary}
              title="Highlight rows that share the same DTN"
              style={{
                padding: "5px 12px",
                borderRadius: 6,
                border: `1px solid ${highlightDup ? "#facc15" : colors.cardBorder}`,
                background: highlightDup
                  ? "rgba(250,204,21,0.15)"
                  : "transparent",
                color: highlightDup ? "#facc15" : colors.textSecondary,
                fontSize: "0.74rem",
                fontWeight: 700,
                cursor: summary ? "pointer" : "default",
                whiteSpace: "nowrap",
              }}
            >
              {highlightDup ? "✓ " : ""}Highlight duplicates ({dupDtnCount})
            </button>
          )}
          <div data-tour="rq-tools" style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
            {!isCompleted && (
              <button
                data-tour="rq-rerouted"
                type="button"
                role="switch"
                aria-checked={includeRerouted}
                onClick={() => {
                  setIncludeRerouted((v) => !v);
                  setPage(1);
                }}
                title="Show and count the evaluator of re-routed applications"
                style={{
                  ...actionBtn,
                  padding: "5px 12px",
                  fontSize: "0.74rem",
                  border: `1px solid ${includeRerouted ? colors.accent : colors.cardBorder}`,
                  background: includeRerouted ? colors.accent : "transparent",
                  color: includeRerouted ? "#fff" : colors.textSecondary,
                }}
              >
                Include re-routed: {includeRerouted ? "ON" : "OFF"}
              </button>
            )}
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
                background: colors.inputBg,
                color: colors.textPrimary,
                width: 190,
              }}
            />
            {isCompleted && (
              <MultiSelect
                allLabel="All actions"
                noun="actions"
                options={(summary?.by_action || []).map((a) => ({
                  value: a.label,
                  label: `${a.label} (${a.count})`,
                }))}
                selected={actionSel}
                onChange={(v) => {
                  setActionSel(v);
                  setPage(1);
                }}
                colors={colors}
                buttonStyle={{
                  padding: "5px 12px",
                  borderRadius: 6,
                  border: `1px solid ${colors.cardBorder}`,
                  background: "transparent",
                  color: colors.textSecondary,
                  fontSize: "0.74rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              />
            )}
            <div
              data-tour="rq-download"
              style={{ position: "relative" }}
              onMouseLeave={() => setShowDownload(false)}
            >
              <button
                type="button"
                onClick={() => setShowDownload((v) => !v)}
                disabled={exporting || total === 0}
                style={{
                  ...actionBtn,
                  padding: "5px 12px",
                  fontSize: "0.74rem",
                  border: `1px solid ${colors.accent}`,
                  background: colors.accent,
                  color: "#fff",
                  opacity: exporting || total === 0 ? 0.6 : 1,
                }}
              >
                {exporting ? "Preparing…" : `⬇ Download (${total}) ▾`}
              </button>
              {showDownload && (
                <div
                  style={{
                    position: "absolute",
                    top: "100%",
                    right: 0,
                    zIndex: 10,
                    minWidth: 160,
                    padding: 4,
                    borderRadius: 8,
                    border: `1px solid ${colors.cardBorder}`,
                    background: colors.cardBg,
                    boxShadow: "0 10px 30px rgba(0,0,0,0.35)",
                  }}
                >
                  {[
                    ["pdf", "📄 PDF report"],
                    ["excel", "📊 Excel file"],
                  ].map(([format, label]) => (
                    <button
                      key={format}
                      type="button"
                      onClick={() => download(format)}
                      style={{
                        display: "block",
                        width: "100%",
                        padding: "7px 10px",
                        border: "none",
                        background: "transparent",
                        color: colors.textPrimary,
                        fontSize: "0.76rem",
                        textAlign: "left",
                        cursor: "pointer",
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              data-tour="rq-close"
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
              color: colors.bad,
              fontSize: "0.8rem",
            }}
          >
            ⚠️ {error}
          </div>
        )}

        {/* Table (+ graphs on the right in completed mode) */}
        <div style={{ flex: 1, minHeight: 0, display: "flex" }}>
          <div style={{ flex: 1, minWidth: 0, minHeight: 0, overflow: "auto" }}>
            {loading && rows.length === 0 ? (
              <div
                style={{
                  padding: "1.5rem",
                  textAlign: "center",
                  color: colors.textTertiary,
                  fontSize: "0.82rem",
                }}
              >
                Loading…
              </div>
            ) : (
              <div
                style={{
                  opacity: loading ? 0.5 : 1,
                  transition: "opacity 0.15s",
                }}
              >
                <table
                  data-tour="rq-table"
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
                    {rows.map((t, i) => (
                      <tr
                        key={`${t.main_db_id}-${i}`}
                        style={{
                          borderTop: `1px solid ${colors.cardBorder}`,
                          background:
                            dupCountOf(t) > 0
                              ? "rgba(250,204,21,0.14)"
                              : "transparent",
                        }}
                      >
                        <td style={{ ...cell, whiteSpace: "nowrap" }}>
                          {String(
                            (isCompleted ? t.completed_at : t.released_at) ||
                              "",
                          ).slice(0, 10)}
                        </td>
                        <td style={{ padding: "8px 12px", fontWeight: 600 }}>
                          <button
                            type="button"
                            data-tour={i === 0 ? "rq-dtn" : undefined}
                            onClick={() => onDoctrack(t)}
                            title="Open Doctrack"
                            style={{
                              background: "transparent",
                              border: "none",
                              padding: 0,
                              font: "inherit",
                              fontWeight: 600,
                              color: colors.accent,
                              cursor: "pointer",
                              textDecoration: "underline",
                            }}
                          >
                            {t.dtn}
                          </button>
                          {dupCountOf(t) > 0 && (
                            <span
                              style={{
                                marginLeft: 6,
                                padding: "0 6px",
                                borderRadius: 9999,
                                fontSize: "0.62rem",
                                fontWeight: 800,
                                background: "#facc15",
                                color: "#111",
                              }}
                            >
                              ×{dupCountOf(t)}
                            </span>
                          )}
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

                        {isCompleted ? (
                          <>
                            <td
                              style={{
                                ...cell,
                                fontWeight: 600,
                                color: colors.textPrimary,
                              }}
                            >
                              {t.user_name}
                            </td>
                            <td style={cell}>{t.step || "—"}</td>
                            <td style={cell}>{t.action || "—"}</td>
                            <td style={cell}>{t.app_type || "—"}</td>
                            <td style={cell}>{t.entry_type || "—"}</td>
                            <td style={cell}>{t.prod_class_prescrip || "—"}</td>
                            <td style={cell}>{t.processing_type || "—"}</td>
                            <td style={{ ...cell, whiteSpace: "nowrap" }}>
                              {t.app_status ? (
                                <span
                                  style={{
                                    padding: "2px 8px",
                                    borderRadius: 9999,
                                    fontSize: "0.66rem",
                                    fontWeight: 800,
                                    border: "1px solid currentColor",
                                    color:
                                      t.app_status === "COMPLETED"
                                        ? colors.good
                                        : t.app_status === "CANCELLED"
                                          ? colors.bad
                                          : colors.accent,
                                  }}
                                >
                                  {t.app_status}
                                </span>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td style={cell}>{t.current_step || "—"}</td>
                          </>
                        ) : (
                          <>
                            <td
                              style={{
                                ...cell,
                                fontWeight: 600,
                                color:
                                  t.evaluator_id == null
                                    ? colors.textTertiary
                                    : colors.textPrimary,
                              }}
                            >
                              {t.evaluator_name}
                            </td>
                            <td style={cell}>{t.se_name || "—"}</td>
                            <td style={cell}>{t.checker_name || "—"}</td>
                            <td style={cell}>{t.supervisor_name || "—"}</td>
                            <td style={cell}>{t.app_type || "—"}</td>
                            <td style={cell}>{t.entry_type || "—"}</td>
                            <td style={cell}>{t.prod_class_prescrip || "—"}</td>
                            <td style={cell}>{t.processing_type || "—"}</td>
                            <td style={cell}>{t.tat_days ?? "—"}</td>
                          </>
                        )}

                        <td
                          style={{ padding: "8px 12px", whiteSpace: "nowrap" }}
                        >
                          <div
                            data-tour={i === 0 ? "rq-actions" : undefined}
                            style={{ display: "flex", gap: 6 }}
                          >
                            <button
                              type="button"
                              onClick={() => onDetails(t)}
                              style={actionBtn}
                            >
                              👁 Details
                            </button>
                            <button
                              type="button"
                              onClick={() => onLogs(t)}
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
                          {isCompleted
                            ? "No completed tasks found."
                            : "No released applications found."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {isCompleted && (
            <aside
              data-tour="rq-side"
              style={{
                width: 300,
                flexShrink: 0,
                overflowY: "auto",
                borderLeft: `1px solid ${colors.cardBorder}`,
                padding: "0.8rem 0.9rem",
                background: colors.pageBg,
                display: "flex",
                flexDirection: "column",
                gap: "1.3rem",
              }}
            >
              {summaryLoading && !summary && (
                <div
                  style={{ fontSize: "0.74rem", color: colors.textTertiary }}
                >
                  Loading…
                </div>
              )}
              <RankBars
                title="By action"
                items={summary?.by_action || []}
                selected={actionSel}
                onToggle={toggleIn(setActionSel)}
                colors={colors}
                go={go}
              />
              <RankBars
                title="By step"
                items={summary?.by_step || []}
                selected={stepSel}
                onToggle={toggleIn(setStepSel)}
                colors={colors}
                go={go}
              />

              {highlightDup && (
                <div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "baseline",
                      marginBottom: 8,
                    }}
                  >
                    <span
                      style={{
                        fontSize: "0.68rem",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        letterSpacing: "0.03em",
                        color: colors.textTertiary,
                      }}
                    >
                      Duplicate DTNs
                    </span>
                    <span
                      style={{
                        fontSize: "0.72rem",
                        fontWeight: 700,
                        color: colors.textPrimary,
                      }}
                    >
                      {dupDtnCount} DTNs · {dupLogs} logs
                    </span>
                  </div>
                  {(summary?.duplicates || []).length === 0 && (
                    <div
                      style={{
                        fontSize: "0.74rem",
                        color: colors.textTertiary,
                      }}
                    >
                      No duplicate DTNs.
                    </div>
                  )}
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                    }}
                  >
                    {(summary?.duplicates || []).map((g) => (
                      <div key={g.user_id ?? "none"}>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            gap: 8,
                            marginBottom: 4,
                            fontSize: "0.74rem",
                            fontWeight: 800,
                            color: colors.textPrimary,
                          }}
                        >
                          <span>{g.user_name}</span>
                          <span style={{ color: colors.textTertiary }}>
                            {g.items.length} DTN · {g.total_logs} logs
                          </span>
                        </div>
                        <div
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: 4,
                          }}
                        >
                          {g.items.map((d) => (
                            <div
                              key={d.dtn}
                              onClick={() => {
                                setSearch(String(d.dtn));
                                setPage(1);
                              }}
                              title="Click to show only this DTN"
                              style={{
                                cursor: "pointer",
                                display: "flex",
                                justifyContent: "space-between",
                                gap: 8,
                                padding: "4px 6px",
                                borderRadius: 6,
                                fontSize: "0.72rem",
                                background: "rgba(250,204,21,0.10)",
                                border: "1px solid rgba(250,204,21,0.35)",
                              }}
                            >
                              <span
                                style={{
                                  color: colors.textSecondary,
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {d.dtn}
                                {d.brand_name ? ` · ${d.brand_name}` : ""}
                              </span>
                              <span
                                style={{
                                  fontWeight: 800,
                                  color: colors.textPrimary,
                                }}
                              >
                                ×{d.count}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <DayCalendar
                dailyCounts={summary?.daily_counts || []}
                selected={daySel}
                onSelect={(d) => {
                  setDaySel((prev) => (prev === d ? null : d));
                  setPage(1);
                }}
                colors={colors}
              />
              <UserSummary
                rows={dayRows}
                isCompleted
                loading={allLoading}
                day={daySel}
                colors={colors}
                selected={personSel}
                onSelect={togglePerson}
              />
              <InProgressStepSummary
                rows={personRows}
                loading={allLoading}
                colors={colors}
                onSelect={setStepModal}
              />
            </aside>
          )}

          {!isCompleted && (
            <aside
              data-tour="rq-side"
              style={{
                width: 300,
                flexShrink: 0,
                overflowY: "auto",
                borderLeft: `1px solid ${colors.cardBorder}`,
                padding: "0.8rem 0.9rem",
                background: colors.pageBg,
              }}
            >
              {allLoading && allRows.length === 0 && (
                <div
                  style={{ fontSize: "0.74rem", color: colors.textTertiary }}
                >
                  Loading…
                </div>
              )}
              <DayCalendar
                title="By released date"
                unit="released"
                dailyCounts={releasedDailyCounts}
                selected={daySel}
                onSelect={(d) => {
                  setDaySel((prev) => (prev === d ? null : d));
                  setPage(1);
                }}
                colors={colors}
              />
              <div style={{ marginTop: "1.3rem" }}>
                <ReceivedYearSummary
                  rows={personRows}
                  loading={allLoading}
                  colors={colors}
                  selected={yearSel}
                  onSelect={toggleYear}
                />
              </div>
              <div style={{ marginTop: "1.3rem" }}>
                <UserSummary
                  rows={dayRows}
                  isCompleted={false}
                  loading={allLoading}
                  day={daySel}
                  colors={colors}
                  selected={personSel}
                  onSelect={togglePerson}
                />
              </div>
            </aside>
          )}
        </div>

        {/* Pagination */}
        {total > 0 && (
          <div
            data-tour="rq-pages"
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
      {stepModal && (
        <CurrentStepModal
          stepLabel={stepModal}
          rows={personRows}
          colors={colors}
          onClose={() => setStepModal(null)}
          onDoctrack={onDoctrack}
          onDetails={onDetails}
          onLogs={onLogs}
          suspendKeys={suspendKeys}
        />
      )}
    </div>
  );
}

// Loading styles shared by the skeleton and the refresh bar
const LOADING_CSS = `
@keyframes rpwSpin { to { transform: rotate(360deg); } }
@keyframes rpwShimmer { to { background-position: -200% 0; } }
@keyframes rpwSlide {
  from { transform: translateX(-100%); }
  to { transform: translateX(350%); }
}
`;

// Thin moving bar, shown while old data is still on screen
function LoadingBar({ colors }) {
  return (
    <div
      role="progressbar"
      aria-label="Refreshing data"
      style={{
        height: 3,
        borderRadius: 3,
        overflow: "hidden",
        background: colors.rowHover,
      }}
    >
      <style>{LOADING_CSS}</style>
      <div
        style={{
          width: "30%",
          height: "100%",
          background: colors.accent,
          animation: "rpwSlide 1.2s ease-in-out infinite",
        }}
      />
    </div>
  );
}

// First load: placeholder shaped like the real report
function LoadingSkeleton({ colors, weeks }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const card = {
    background: colors.cardBg,
    border: `1px solid ${colors.cardBorder}`,
    borderRadius: 12,
    padding: "0.8rem 1rem",
  };
  const bone = (width, height, delay = 0) => (
    <div
      style={{
        width,
        height,
        borderRadius: 6,
        background: `linear-gradient(90deg, ${colors.rowHover} 25%, ${colors.cardBorder} 50%, ${colors.rowHover} 75%)`,
        backgroundSize: "200% 100%",
        animation: `rpwShimmer 1.4s linear ${delay}s infinite`,
      }}
    />
  );

  return (
    <div
      role="status"
      style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}
    >
      <style>{LOADING_CSS}</style>

      {/* Spinner + message */}
      <div style={{ ...card, display: "flex", alignItems: "center", gap: 12 }}>
        <div
          style={{
            width: 26,
            height: 26,
            flexShrink: 0,
            borderRadius: "50%",
            border: `3px solid ${colors.cardBorder}`,
            borderTopColor: colors.accent,
            animation: "rpwSpin 0.8s linear infinite",
          }}
        />
        <div>
          <div
            style={{
              fontSize: "0.85rem",
              fontWeight: 700,
              color: colors.textPrimary,
            }}
          >
            Loading released per week…
          </div>
          <div style={{ fontSize: "0.72rem", color: colors.textTertiary }}>
            Last {weeks} weeks · {seconds}s elapsed
          </div>
        </div>
      </div>

      {/* KPI tiles */}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} style={{ ...card, flex: "1 1 180px" }}>
            {bone("50%", 10, i * 0.1)}
            <div style={{ margin: "10px 0" }}>{bone("35%", 26, i * 0.1)}</div>
            {bone("65%", 9, i * 0.1)}
          </div>
        ))}
      </div>

      {/* Week cards */}
      <div style={{ ...card, display: "flex", gap: 10, overflow: "hidden" }}>
        {Array.from({ length: Math.min(weeks, 12) }, (_, i) => (
          <div key={i} style={{ flex: "0 0 118px" }}>
            {bone("100%", 72, i * 0.07)}
          </div>
        ))}
      </div>

      {/* Table rows */}
      <div
        style={{ ...card, display: "flex", flexDirection: "column", gap: 10 }}
      >
        {bone("100%", 30)}
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} style={{ display: "flex", gap: 12 }}>
            {bone(220, 18, i * 0.1)}
            <div style={{ flex: 1 }}>{bone("100%", 18, i * 0.1)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
// ══════════════════════════════════════════════════════════════════
// MAIN
// ══════════════════════════════════════════════════════════════════
export default function ReleasedPerWeekView({ darkMode }) {
  const colors = usePalette(darkMode);

  // APPLIED filters: these drive the fetch
  const [weeks, setWeeks] = useState(12);
  const [stepFilter, setStepFilter] = useState([]);
  const [appTypeFilter, setAppTypeFilter] = useState([]);
  const [entryTypeFilter, setEntryTypeFilter] = useState([]);
  const appTypeParam = appTypeFilter.join("|");
  const entryTypeParam = entryTypeFilter.join("|");
  // "all" or "step:A|B|C"
  const credit = stepFilter.length ? `step:${stepFilter.join("|")}` : "all";

  // DRAFT filters: what is picked in the toolbar. Nothing runs until
  // the Search button is clicked.
  const [draftWeeks, setDraftWeeks] = useState(12);
  const [draftSteps, setDraftSteps] = useState([]);
  const [draftAppTypes, setDraftAppTypes] = useState([]);
  const [draftEntryTypes, setDraftEntryTypes] = useState([]);

  const sameList = (a, b) => a.join("|") === b.join("|");
  const filtersDirty =
    draftWeeks !== weeks ||
    !sameList(draftSteps, stepFilter) ||
    !sameList(draftAppTypes, appTypeFilter) ||
    !sameList(draftEntryTypes, entryTypeFilter);

  const applyFilters = () => {
    setWeeks(draftWeeks);
    setStepFilter(draftSteps);
    setAppTypeFilter(draftAppTypes);
    setEntryTypeFilter(draftEntryTypes);
    setHasSearched(true);
  };

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  // nothing is fetched until the Search button is clicked once
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState(null);
  // dropdown options are loaded on mount, independent of Search
  const [filterOptions, setFilterOptions] = useState({
    app_types: [],
    entry_types: [],
  });

  useEffect(() => {
    let cancelled = false;
    getReleasedFilterOptions()
      .then((res) => {
        if (!cancelled) setFilterOptions(res);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const [exporting, setExporting] = useState(false);
  const [drill, setDrill] = useState(null);
  const [go, setGo] = useState(false);
  const loadSeq = useRef(0);

  // reused modals
  const [doctrackRow, setDoctrackRow] = useState(null);
  const [logsRow, setLogsRow] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const childModalOpen = !!(doctrackRow || logsRow || detail);

  const fetchFullRecord = async (t) => {
    if (!t.dtn) throw new Error("This record has no DTN.");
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
      items.find((x) => String(x.id) === String(t.main_db_id)) ||
      (items.length === 1 ? items[0] : null);
    if (!match) throw new Error("Full record not found.");
    return match;
  };

  const openDetails = async (t) => {
    setDetail({
      dtn: t.dtn,
      entryType: t.entry_type,
      dateReceivedCent: t.date_received_center,
      appStatus: "RELEASED",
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

  const load = async () => {
    const seq = ++loadSeq.current;
    setLoading(true);
    setError(null);
    try {
      const res = await getReleasedByWeek({
        weeks,
        appType: appTypeParam,
        entryType: entryTypeParam,
        credit,
      });
      if (seq === loadSeq.current) setData(res);
    } catch (err) {
      if (seq === loadSeq.current) setError(err.message);
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (!hasSearched) return;
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasSearched, weeks, appTypeParam, entryTypeParam, credit]);

  // re-run the bar animation whenever new data arrives
  useEffect(() => {
    setGo(false);
    const id = setTimeout(() => setGo(true), 40);
    return () => clearTimeout(id);
  }, [data]);

  // newest week first (the backend sends oldest -> newest)
  const ordered = useMemo(() => [...(data?.weeks || [])].reverse(), [data]);
  const totals = data?.week_totals || {};
  const completedTotals = data?.completed_week_totals || {};
  const maxWeek = Math.max(1, ...ordered.map((w) => totals[w.start] || 0));
  const maxCell = Math.max(
    1,
    ...(data?.evaluators || []).flatMap((e) =>
      ordered.map((w) => e.counts[w.start] || 0),
    ),
  );
  const maxDone = Math.max(
    1,
    ...(data?.evaluators || []).flatMap((e) =>
      ordered.map((w) => e.completed_counts?.[w.start] || 0),
    ),
  );

  const thisWeek = ordered[0] ? totals[ordered[0].start] || 0 : 0;
  const lastWeek = ordered[1] ? totals[ordered[1].start] || 0 : 0;
  const fullWeeks = ordered.slice(1);
  const avgWeek = fullWeeks.length
    ? Math.round(
        fullWeeks.reduce((s, w) => s + (totals[w.start] || 0), 0) /
          fullWeeks.length,
      )
    : 0;
  const pctVsLast =
    lastWeek > 0 ? Math.round(((thisWeek - lastWeek) / lastWeek) * 100) : null;

  const openDrill = (d) =>
    setDrill({
      weeks,
      appType: appTypeParam,
      entryType: entryTypeParam,
      credit,
      ...d,
    });
  const rangeLabel = `Last ${weeks} weeks`;

  const exportExcel = async () => {
    if (!data) return;
    setExporting(true);
    setError(null);
    try {
      const XLSX = await import("xlsx");
      const all = await fetchAllPages(getReleasedTasks, {
        weeks,
        appType: appTypeParam,
        entryType: entryTypeParam,
        credit,
        sortBy: "released_at",
        sortDir: "desc",
      });
      const aoa = [
        [
          "Person",
          ...ordered.flatMap((w) => [
            `${fmtWeek(w)} (Current Task)`,
            `${fmtWeek(w)} (Released)`,
          ]),
          "Total (Current Task)",
          "Total (Released)",
        ],
        ...data.evaluators.map((e) => [
          `${e.evaluator_name}${e.roles?.length ? ` (${e.roles.join(", ")})` : ""}`,
          ...ordered.flatMap((w) => [
            e.completed_counts?.[w.start] || "",
            e.counts[w.start] || "",
          ]),
          e.completed_total || "",
          e.total,
        ]),
        [
          "Total",
          ...ordered.flatMap((w) => [
            completedTotals[w.start] || "",
            totals[w.start] || "",
          ]),
          data.completed_total || "",
          data.total,
        ],
      ];
      const wsWeek = XLSX.utils.aoa_to_sheet(aoa);
      wsWeek["!cols"] = [
        { wch: 32 },
        ...ordered.flatMap(() => [{ wch: 14 }, { wch: 14 }]),
        { wch: 14 },
        { wch: 14 },
      ];

      const sheetRows = releasedRowsForSheet(all);
      const wsList = XLSX.utils.json_to_sheet(
        sheetRows.length ? sheetRows : [{}],
      );
      if (sheetRows.length)
        wsList["!cols"] = Object.keys(sheetRows[0]).map(() => ({ wch: 20 }));

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, wsWeek, "Per week");
      XLSX.utils.book_append_sheet(wb, wsList, "Released");
      XLSX.writeFile(
        wb,
        `released_per_week_${weeks}w_${new Date().toISOString().slice(0, 10)}.xlsx`,
      );
    } catch (err) {
      console.error("Excel export failed:", err);
      setError("Failed to export Excel.");
    } finally {
      setExporting(false);
    }
  };

  // ── styles ──
  const card = {
    background: colors.cardBg,
    border: `1px solid ${colors.cardBorder}`,
    borderRadius: 12,
  };
  const btn = {
    padding: "5px 12px",
    borderRadius: 6,
    border: `1px solid ${colors.cardBorder}`,
    background: "transparent",
    color: colors.textSecondary,
    fontSize: "0.74rem",
    fontWeight: 700,
    cursor: "pointer",
  };
  const th = {
    background: colors.headBg,
    color: colors.headText,
    border: `1px solid ${colors.cardBorder}`,
    padding: "6px 12px",
    fontSize: "0.76rem",
    fontWeight: 700,
    textAlign: "center",
    whiteSpace: "nowrap",
    position: "sticky",
    top: 0,
    zIndex: 3,
  };
  // second header row (sub-columns). Adjust SUB_TOP if the first header
  // row's height differs on your screen.
  const SUB_TOP = 30;
  const subTh = {
    ...th,
    top: SUB_TOP,
    whiteSpace: "normal",
    fontSize: "0.64rem",
    lineHeight: 1.15,
    minWidth: 84,
    padding: "4px 6px",
  };
  const td = {
    border: `1px solid ${colors.cardBorder}`,
    padding: "6px 12px",
    fontSize: "0.8rem",
    color: colors.textSecondary,
    textAlign: "center",
  };

  const NumBtn = ({ n, onClick, title, bold, color }) =>
    n ? (
      <button
        type="button"
        onClick={onClick}
        title={title}
        style={{
          background: "transparent",
          border: "none",
          padding: "0 4px",
          font: "inherit",
          fontWeight: bold ? 800 : 600,
          color: color || colors.textPrimary,
          cursor: "pointer",
          textDecoration: "underline",
          textUnderlineOffset: 2,
        }}
      >
        {n}
      </button>
    ) : null;

  const tile = (label, value, sub, subColor) => (
    <div style={{ ...card, padding: "0.8rem 1rem", flex: "1 1 180px" }}>
      <div style={{ fontSize: "0.68rem", color: colors.textTertiary }}>
        {label}
      </div>
      <div
        style={{
          fontSize: "1.7rem",
          fontWeight: 800,
          color: colors.textPrimary,
          lineHeight: 1.15,
        }}
      >
        {value}
      </div>
      <div
        style={{ fontSize: "0.68rem", color: subColor || colors.textTertiary }}
      >
        {sub || "\u00A0"}
      </div>
    </div>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
      {/* Toolbar */}
      <div
        data-tour="rw-toolbar"
        style={{
          ...card,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "0.6rem",
          padding: "0.7rem 1rem",
        }}
      >
        <span
          style={{
            fontSize: "0.85rem",
            fontWeight: 700,
            color: colors.textPrimary,
          }}
        >
          ✅ Released per Week — {data?.total ?? 0} released (
          {rangeLabel.toLowerCase()})
        </span>
        <div
          style={{
            display: "flex",
            gap: "0.5rem",
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <select
            data-tour="rw-weeks"
            value={draftWeeks}
            onChange={(e) => setDraftWeeks(Number(e.target.value))}
            style={{
              ...btn,
              background: colors.cardBg,
              color: colors.textPrimary,
            }}
          >
            {WEEK_OPTIONS.map((n) => (
              <option key={n} value={n}>
                Last {n} weeks
              </option>
            ))}
          </select>
          <MultiSelectWithAll
            allLabel="All steps"
            noun="steps"
            options={STEP_OPTIONS.map((s) => ({ value: s, label: s }))}
            selected={draftSteps}
            onChange={setDraftSteps}
            colors={colors}
            buttonStyle={btn}
          />
          <MultiSelectWithAll
            allLabel="All app types"
            noun="app types"
            options={filterOptions.app_types.map((t) => ({
              value: t,
              label: t,
            }))}
            selected={draftAppTypes}
            onChange={setDraftAppTypes}
            colors={colors}
            buttonStyle={btn}
          />
          <MultiSelectWithAll
            allLabel="All entry types"
            noun="entry types"
            options={filterOptions.entry_types.map((t) => ({
              value: t,
              label: t,
            }))}
            selected={draftEntryTypes}
            onChange={setDraftEntryTypes}
            colors={colors}
            buttonStyle={btn}
          />
          <button
            data-tour="rw-search"
            onClick={applyFilters}
            disabled={loading || (hasSearched && !filtersDirty)}
            title={
              !hasSearched || filtersDirty
                ? "Apply the selected filters"
                : "No filter changes"
            }
            style={{
              ...btn,
              background:
                !hasSearched || filtersDirty ? colors.accent : "transparent",
              borderColor:
                !hasSearched || filtersDirty
                  ? colors.accent
                  : colors.cardBorder,
              color:
                !hasSearched || filtersDirty ? "#fff" : colors.textSecondary,
              opacity: loading || (hasSearched && !filtersDirty) ? 0.6 : 1,
            }}
          >
            🔍 Search
          </button>
          <button
            data-tour="rw-refresh"
            onClick={load}
            disabled={loading || !hasSearched}
            style={btn}
          >
            {loading ? "Refreshing…" : "↻ Refresh"}
          </button>
          <MonthlySummaryButton
            appType={appTypeParam}
            entryType={entryTypeParam}
            colors={colors}
            style={btn}
          />
          <button
            data-tour="rw-export"
            onClick={exportExcel}
            disabled={exporting || !data || data.total === 0}
            style={{
              ...btn,
              background: colors.accent,
              borderColor: colors.accent,
              color: "#fff",
              opacity: exporting || !data || data.total === 0 ? 0.6 : 1,
            }}
          >
            {exporting ? "Exporting…" : "⬇ Export Excel"}
          </button>
        </div>
      </div>

      {error && (
        <div style={{ color: colors.bad, fontSize: "0.8rem" }}>⚠️ {error}</div>
      )}

      {loading && data && <LoadingBar colors={colors} />}

      {!hasSearched ? (
        <div
          data-tour="rw-empty"
          style={{
            padding: "2rem",
            textAlign: "center",
            color: colors.textTertiary,
          }}
        >
          Choose your filters, then click Search to load the data.
        </div>
      ) : loading && !data ? (
        <LoadingSkeleton colors={colors} weeks={weeks} />
      ) : (
        data && (
          <>
            {/* KPI tiles */}
            <div
              data-tour="rw-tiles"
              style={{ display: "flex", gap: 10, flexWrap: "wrap" }}
            >
              {tile(
                "This week (so far)",
                thisWeek,
                pctVsLast === null
                  ? null
                  : `${pctVsLast >= 0 ? "▲" : "▼"} ${Math.abs(pctVsLast)}% vs last week`,
                pctVsLast === null
                  ? null
                  : pctVsLast >= 0
                    ? colors.good
                    : colors.bad,
              )}
              {tile(
                "Last week",
                lastWeek,
                ordered[1] ? fmtWeek(ordered[1]) : null,
              )}
              {tile(
                "Average per week",
                avgWeek,
                `last ${fullWeeks.length} full weeks`,
              )}
              {tile("Total released", data.total, rangeLabel)}
            </div>

            {/* Week cards */}
            <div
              data-tour="rw-cards"
              style={{ ...card, padding: "0.8rem 1rem" }}
            >
              <div
                style={{
                  fontSize: "0.74rem",
                  fontWeight: 700,
                  color: colors.textPrimary,
                  marginBottom: 8,
                }}
              >
                Per week{" "}
                <span style={{ fontWeight: 400, color: colors.textTertiary }}>
                  — click a week to see what was released
                </span>
              </div>
              <div
                style={{
                  display: "flex",
                  gap: 10,
                  overflowX: "auto",
                  paddingBottom: 4,
                }}
              >
                {ordered.map((w, i) => {
                  const n = totals[w.start] || 0;
                  const prev = ordered[i + 1]
                    ? totals[ordered[i + 1].start] || 0
                    : 0;
                  const delta =
                    prev > 0 ? Math.round(((n - prev) / prev) * 100) : null;
                  const cur = i === 0;
                  return (
                    <div
                      key={w.start}
                      onClick={() =>
                        n > 0 &&
                        openDrill({
                          weekStart: w.start,
                          label: `${fmtWeek(w)}${cur ? " (this week)" : ""}`,
                        })
                      }
                      title={`${fmtWeek(w)}: ${n}`}
                      style={{
                        flex: "0 0 auto",
                        minWidth: 118,
                        padding: "8px 10px",
                        borderRadius: 10,
                        border: `1px solid ${cur ? colors.accent : colors.cardBorder}`,
                        background: colors.pageBg,
                        cursor: n > 0 ? "pointer" : "default",
                      }}
                    >
                      <div
                        style={{
                          fontSize: "0.66rem",
                          color: colors.textTertiary,
                        }}
                      >
                        {fmtWeek(w)}
                        {cur ? " · now" : ""}
                      </div>
                      <div
                        style={{
                          fontSize: "1.35rem",
                          fontWeight: 800,
                          color: n ? colors.textPrimary : colors.textTertiary,
                          lineHeight: 1.2,
                        }}
                      >
                        {n}
                      </div>
                      <div
                        style={{
                          fontSize: "0.62rem",
                          fontWeight: 700,
                          minHeight: 14,
                          color:
                            delta === null
                              ? colors.textTertiary
                              : delta >= 0
                                ? colors.good
                                : colors.bad,
                        }}
                      >
                        {delta === null
                          ? "—"
                          : `${delta >= 0 ? "▲" : "▼"} ${Math.abs(delta)}%`}
                      </div>
                      <div
                        style={{
                          height: 5,
                          borderRadius: 3,
                          background: colors.rowHover,
                          overflow: "hidden",
                          marginTop: 4,
                        }}
                      >
                        <div
                          style={{
                            width: go ? `${(n / maxWeek) * 100}%` : 0,
                            height: "100%",
                            borderRadius: 3,
                            background: cur ? colors.accent : colors.good,
                            transition: `width 0.8s cubic-bezier(.2,.8,.2,1) ${i * 0.05}s`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {credit === "all" && (
              <div style={{ fontSize: "0.7rem", color: colors.textTertiary }}>
                Counting total applications.
              </div>
            )}

            {/* Evaluator × week matrix */}
            <div data-tour="rw-matrix" style={{ ...card, overflow: "hidden" }}>
              <div style={{ maxHeight: 480, overflow: "auto" }}>
                <table style={{ borderCollapse: "collapse", width: "100%" }}>
                  <thead>
                    <tr>
                      <th
                        rowSpan={2}
                        style={{ ...th, textAlign: "left", minWidth: 260 }}
                      >
                        Person
                      </th>
                      {ordered.map((w, i) => (
                        <th
                          key={w.start}
                          colSpan={2}
                          style={{
                            ...th,
                            borderBottom:
                              i === 0
                                ? `3px solid ${colors.accent}`
                                : th.border,
                          }}
                        >
                          {fmtWeek(w)}
                          {i === 0 ? " ●" : ""}
                        </th>
                      ))}
                      <th colSpan={2} style={th}>
                        Total
                      </th>
                    </tr>
                    <tr>
                      {[...ordered.map((w) => w.start), "total"].map((k) => (
                        <Fragment key={k}>
                          <th style={subTh}>Based on current Task</th>
                          <th style={subTh}>Based on Application Released</th>
                        </Fragment>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {data.evaluators.length === 0 && (
                      <tr>
                        <td
                          colSpan={ordered.length * 2 + 3}
                          style={{
                            ...td,
                            padding: "1.5rem",
                            color: colors.textTertiary,
                          }}
                        >
                          No released applications in this range.
                        </td>
                      </tr>
                    )}
                    {data.evaluators.map((e) => {
                      const evId =
                        e.evaluator_id == null
                          ? "none"
                          : String(e.evaluator_id);
                      const drillDone = (extra) =>
                        openDrill({
                          mode: "completed",
                          evaluatorId: evId,
                          evaluatorName: e.evaluator_name,
                          ...extra,
                        });
                      return (
                        <tr key={evId}>
                          <td
                            style={{
                              ...td,
                              textAlign: "left",
                              fontWeight: 600,
                              color:
                                e.evaluator_id == null
                                  ? colors.textTertiary
                                  : colors.textPrimary,
                              fontStyle:
                                e.evaluator_id == null ? "italic" : "normal",
                            }}
                          >
                            {e.evaluator_name}
                            {(e.roles || []).map((r) => (
                              <span
                                key={r}
                                style={{
                                  marginLeft: 6,
                                  padding: "1px 6px",
                                  borderRadius: 9999,
                                  fontSize: "0.58rem",
                                  fontWeight: 700,
                                  fontStyle: "normal",
                                  background: colors.rowHover,
                                  border: `1px solid ${colors.cardBorder}`,
                                  color: colors.textSecondary,
                                }}
                              >
                                {r}
                              </span>
                            ))}
                          </td>

                          {ordered.map((w) => {
                            const n = e.counts[w.start] || 0;
                            const done = e.completed_counts?.[w.start] || 0;
                            return (
                              <Fragment key={w.start}>
                                {/* Based on current Task */}
                                <td
                                  style={{
                                    ...td,
                                    background: done
                                      ? `rgba(34,197,94,${0.08 + 0.42 * (done / maxDone)})`
                                      : "transparent",
                                  }}
                                >
                                  <NumBtn
                                    n={done}
                                    title={`${e.evaluator_name} — ${fmtWeek(w)} · current task`}
                                    onClick={() =>
                                      drillDone({
                                        weekStart: w.start,
                                        label: `${fmtWeek(w)} · Current Task`,
                                      })
                                    }
                                  />
                                </td>
                                {/* Based on Application Released */}
                                <td
                                  style={{
                                    ...td,
                                    background: n
                                      ? `rgba(59,130,246,${0.08 + 0.42 * (n / maxCell)})`
                                      : "transparent",
                                  }}
                                >
                                  <NumBtn
                                    n={n}
                                    title={`${e.evaluator_name} — ${fmtWeek(w)} · released`}
                                    onClick={() =>
                                      openDrill({
                                        weekStart: w.start,
                                        evaluatorId: evId,
                                        evaluatorName: e.evaluator_name,
                                        label: `${fmtWeek(w)} · Released`,
                                      })
                                    }
                                  />
                                </td>
                              </Fragment>
                            );
                          })}

                          <td style={td}>
                            <NumBtn
                              n={e.completed_total}
                              bold
                              title={`${e.evaluator_name} — ${rangeLabel} · current task`}
                              onClick={() =>
                                drillDone({
                                  label: `${rangeLabel} · Current Task`,
                                })
                              }
                            />
                          </td>
                          <td style={td}>
                            <NumBtn
                              n={e.total}
                              bold
                              title={`${e.evaluator_name} — ${rangeLabel} · released`}
                              onClick={() =>
                                openDrill({
                                  evaluatorId: evId,
                                  evaluatorName: e.evaluator_name,
                                  label: `${rangeLabel} · Released`,
                                })
                              }
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>

                  {data.evaluators.length > 0 && (
                    <tfoot>
                      <tr>
                        <td
                          style={{
                            ...td,
                            textAlign: "left",
                            fontWeight: 800,
                            background: colors.headBg,
                            color: colors.headText,
                          }}
                        >
                          Total
                        </td>
                        {ordered.map((w) => (
                          <Fragment key={w.start}>
                            <td
                              style={{
                                ...td,
                                fontWeight: 800,
                                background: colors.headBg,
                              }}
                            >
                              <NumBtn
                                n={completedTotals[w.start] || 0}
                                bold
                                color={colors.headText}
                                title={`All — ${fmtWeek(w)} · current task`}
                                onClick={() =>
                                  openDrill({
                                    mode: "completed",
                                    weekStart: w.start,
                                    label: `${fmtWeek(w)} · Current Task`,
                                  })
                                }
                              />
                            </td>
                            <td
                              style={{
                                ...td,
                                fontWeight: 800,
                                background: colors.headBg,
                              }}
                            >
                              <NumBtn
                                n={totals[w.start] || 0}
                                bold
                                color={colors.headText}
                                title={`All — ${fmtWeek(w)} · released`}
                                onClick={() =>
                                  openDrill({
                                    weekStart: w.start,
                                    label: `${fmtWeek(w)} · Released`,
                                  })
                                }
                              />
                            </td>
                          </Fragment>
                        ))}
                        <td
                          style={{
                            ...td,
                            fontWeight: 800,
                            background: colors.headBg,
                          }}
                        >
                          <NumBtn
                            n={data.completed_total}
                            bold
                            color={colors.headText}
                            title={`All — ${rangeLabel} · current task`}
                            onClick={() =>
                              openDrill({
                                mode: "completed",
                                label: `${rangeLabel} · Current Task`,
                              })
                            }
                          />
                        </td>
                        <td
                          style={{
                            ...td,
                            fontWeight: 800,
                            background: colors.headBg,
                          }}
                        >
                          <NumBtn
                            n={data.total}
                            bold
                            color={colors.headText}
                            title={`All — ${rangeLabel} · released`}
                            onClick={() =>
                              openDrill({ label: `${rangeLabel} · Released` })
                            }
                          />
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          </>
        )
      )}

      {drill && (
        <ReleasedModal
          drill={drill}
          colors={colors}
          onClose={() => setDrill(null)}
          onDoctrack={setDoctrackRow}
          onDetails={openDetails}
          onLogs={setLogsRow}
          suspendKeys={childModalOpen}
        />
      )}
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
