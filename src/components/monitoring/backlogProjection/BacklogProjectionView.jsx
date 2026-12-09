// src/components/monitoring/backlogProjection/BacklogProjectionView.jsx
import { useEffect, useMemo, useState } from "react";
import { getBacklogProjectionBasis } from "../../../api/backlogProjection";
import {
  MAX_MONTHS,
  addMonths,
  durationText,
  getBaseline,
  monthDiff,
  monthLabel,
  project,
  staffNeeded,
} from "./projectionModel";

const FB = "#1877F2";
const RED = "#e02020";
const GREEN = "#36a420";
const STORAGE_KEY = "backlogProjection.settings";
const COLORS = ["#8a8d91", "#1877F2", "#8b5cf6", "#36a420", "#f97316"];

const DEFAULTS = {
  currentStaff: "",
  customAdded: "100",
  windowSize: "6",
  hireMonth: "",
  rampMonths: "3",
  productivity: "100",
  target: "0",
  excluded: [],
};

function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function loadSettings() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) };
  } catch {
    return DEFAULTS;
  }
}

const entryLabel = (key) => (key === "__NONE__" ? "No Entry Type" : key);

const toNumber = (v, min = 0) => Math.max(Number(v) || 0, min);

// Line chart of the projected backlog, one line per scenario
function ProjectionChart({ ui, startBacklog, startMonth, scenarios }) {
  const W = 900;
  const H = 280;
  const L = 56;
  const R = 14;
  const T = 12;
  const B = 28;
  // Show up to the slowest scenario that clears, capped at 5 years
  const cleared = scenarios.map((s) => s.result.clearedIn).filter(Boolean);
  const horizon = Math.min(
    scenarios.some((s) => s.result.clearedIn === null)
      ? 60
      : Math.max(...cleared, 12),
    60,
  );
  const lines = scenarios.map((s) => ({
    ...s,
    values: [startBacklog, ...s.result.points.map((p) => p.backlog)].slice(
      0,
      horizon + 1,
    ),
  }));
  const max = Math.max(...lines.flatMap((l) => l.values), 1) * 1.05;
  const x = (i) => L + (i / horizon) * (W - L - R);
  const y = (v) => T + (1 - v / max) * (H - T - B);
  const every = Math.max(1, Math.ceil(horizon / 10));

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", display: "block" }}>
      {[0, 0.25, 0.5, 0.75, 1].map((t) => (
        <g key={t}>
          <line
            x1={L}
            x2={W - R}
            y1={y(max * t)}
            y2={y(max * t)}
            stroke={ui.gridLine}
          />
          <text
            x={L - 8}
            y={y(max * t) + 4}
            textAnchor="end"
            fontSize="11"
            fill={ui.textMuted}
          >
            {Math.round(max * t).toLocaleString()}
          </text>
        </g>
      ))}
      {Array.from({ length: horizon + 1 }, (_, i) => i)
        .filter((i) => i % every === 0)
        .map((i) => (
          <text
            key={i}
            x={x(i)}
            y={H - 8}
            textAnchor="middle"
            fontSize="11"
            fill={ui.textMuted}
          >
            {i === 0 ? "Now" : monthLabel(addMonths(startMonth, i - 1))}
          </text>
        ))}
      {lines.map((l) => (
        <polyline
          key={l.label}
          points={l.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
          fill="none"
          stroke={l.color}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}

function BacklogProjectionView({ ui, darkMode }) {
  const [settings, setSettings] = useState(loadSettings);
  const [series, setSeries] = useState([]);
  // Current In Progress count, same source as the Analytics KPI card
  const [inProgress, setInProgress] = useState(null);
  const [entryTypes, setEntryTypes] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // The current month is incomplete, so it is excluded from the averages
  const lastMonth = addMonths(currentMonth(), -1);
  const startMonth = currentMonth();

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Storage is optional
    }
  }, [settings]);

  // "|" separated list, also used as the effect dependency
  const excludedKey = (settings.excluded ?? []).join("|");

  useEffect(() => {
    let cancelled = false;
    setRefreshing(true);
    setError("");
    getBacklogProjectionBasis({
      from: addMonths(lastMonth, -23),
      to: lastMonth,
      excludeEntryTypes: excludedKey,
    })
      .then((res) => {
        if (cancelled) return;
        setSeries(res.data ?? []);
        setInProgress(res.in_progress ?? null);
        setEntryTypes(res.entry_types ?? []);
      })
      .catch((e) => {
        if (cancelled) return;
        // Never keep numbers that belong to a different filter
        setSeries([]);
        setInProgress(null);
        setError(e.message);
      })
      .finally(() => {
        if (cancelled) return;
        setLoading(false);
        setRefreshing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [lastMonth, excludedKey]);

  const toggleEntryType = (key) =>
    setSettings((s) => {
      const list = s.excluded ?? [];
      return {
        ...s,
        excluded: list.includes(key)
          ? list.filter((k) => k !== key)
          : [...list, key],
      };
    });

  const excludedLabels = (settings.excluded ?? []).map(entryLabel);

  const set = (key) => (e) =>
    setSettings((s) => ({ ...s, [key]: e.target.value }));

  // Averages come from the monthly series; the starting backlog is the
  // current In Progress count
  const baseline = useMemo(
    () => ({
      ...getBaseline(series, Number(settings.windowSize)),
      backlog: inProgress ?? 0,
    }),
    [series, settings.windowSize, inProgress],
  );

  const currentStaff = Math.floor(toNumber(settings.currentStaff));
  const hireMonth = settings.hireMonth || addMonths(startMonth, 1);

  const params = useMemo(
    () => ({
      backlog: baseline.backlog,
      received: baseline.received,
      released: baseline.released,
      currentStaff,
      addedStaff: 0,
      startMonth,
      hireOffset: Math.max(monthDiff(startMonth, hireMonth), 0),
      rampMonths: Math.floor(toNumber(settings.rampMonths)),
      productivity: toNumber(settings.productivity) / 100,
      target: toNumber(settings.target),
    }),
    [baseline, currentStaff, startMonth, hireMonth, settings],
  );

  const ready = series.length > 0 && inProgress !== null && currentStaff > 0;

  const scenarios = useMemo(() => {
    if (!ready) return [];
    const custom = Math.floor(toNumber(settings.customAdded));
    return [
      { label: "No added staff", added: 0 },
      { label: "+20 staff", added: 20 },
      { label: "+50 staff", added: 50 },
      { label: `Double (+${currentStaff})`, added: currentStaff },
      { label: `Custom (+${custom})`, added: custom },
    ].map((s, i) => ({
      ...s,
      color: COLORS[i],
      result: project({ ...params, addedStaff: s.added }),
    }));
  }, [ready, params, currentStaff, settings.customAdded]);

  const targets = useMemo(
    () =>
      ready
        ? [6, 12, 24, 36].map((months) => ({
            months,
            added: staffNeeded(params, months),
          }))
        : [],
    [ready, params],
  );

  const handleExport = async () => {
    try {
      const { exportBacklogProjectionPdf } =
        await import("./exportBacklogProjectionPdf");
      exportBacklogProjectionPdf({
        baseline,
        params,
        scenarios,
        targets,
        hireMonth,
        excludedEntryTypes: excludedLabels,
      });
    } catch (e) {
      setError(e.message || "Failed to export PDF");
    }
  };

  const card = {
    background: ui.cardBg,
    border: `1px solid ${ui.cardBorder}`,
    borderRadius: 12,
    padding: "12px 14px",
    marginBottom: 12,
  };
  const input = {
    background: ui.inputBg,
    border: `1px solid ${ui.cardBorder}`,
    borderRadius: 7,
    padding: "6px 10px",
    fontSize: "0.8rem",
    color: ui.textPrimary,
    colorScheme: darkMode ? "dark" : "light",
    width: 150,
  };
  const label = {
    display: "block",
    fontSize: "0.67rem",
    fontWeight: 700,
    textTransform: "uppercase",
    color: ui.textMuted,
    marginBottom: 4,
  };
  const cell = {
    padding: "8px 12px",
    fontSize: "0.78rem",
    textAlign: "right",
    color: ui.textPrimary,
    borderBottom: `1px solid ${ui.gridLine}`,
    whiteSpace: "nowrap",
  };
  const title = {
    fontSize: "0.82rem",
    fontWeight: 700,
    color: ui.textPrimary,
    marginBottom: 8,
  };

  const fields = [
    ["currentStaff", "Current staff", { type: "number", min: 1 }],
    ["customAdded", "Custom added staff", { type: "number", min: 0 }],
    ["rampMonths", "Training months", { type: "number", min: 0 }],
    ["productivity", "New staff output %", { type: "number", min: 0 }],
    ["target", "Remaining backlog goal", { type: "number", min: 0 }],
  ];

  return (
    <div>
      <h2 style={{ margin: 0, fontSize: "1.05rem", color: ui.textPrimary }}>
        Backlog Projection
      </h2>
      <p
        style={{
          margin: "2px 0 14px",
          fontSize: "0.76rem",
          color: ui.textMuted,
        }}
      >
        Estimated month the backlog reaches the target under each staffing
        scenario
      </p>

      {error && (
        <div style={{ ...card, color: RED, fontSize: "0.82rem" }}>{error}</div>
      )}

      <div
        data-tour="bp-settings"
        style={{
          ...card,
          display: "flex",
          gap: 12,
          flexWrap: "wrap",
          alignItems: "flex-end",
        }}
      >
        {fields.map(([key, text, props]) => (
          <div key={key} data-tour={`bp-field-${key}`}>
            <label style={label}>{text}</label>
            <input
              {...props}
              value={settings[key]}
              onChange={set(key)}
              style={input}
            />
          </div>
        ))}
        <div data-tour="bp-field-hireMonth">
          <label style={label}>New staff start</label>
          <input
            type="month"
            min={startMonth}
            value={hireMonth}
            onChange={set("hireMonth")}
            style={input}
          />
        </div>
        <div data-tour="bp-field-window">
          <label style={label}>Average based on</label>
          <select
            value={settings.windowSize}
            onChange={set("windowSize")}
            style={input}
          >
            <option value="3">Last 3 months</option>
            <option value="6">Last 6 months</option>
            <option value="12">Last 12 months</option>
          </select>
        </div>
        <button
          data-tour="bp-export"
          onClick={handleExport}
          disabled={!ready || refreshing}
          style={{
            marginLeft: "auto",
            background: ready ? FB : ui.inputBg,
            color: ready ? "#fff" : ui.textMuted,
            border: "none",
            borderRadius: 7,
            padding: "7px 16px",
            fontSize: "0.8rem",
            fontWeight: 700,
            cursor: ready ? "pointer" : "not-allowed",
          }}
        >
          Export PDF
        </button>
      </div>

      <details data-tour="bp-entry-types" style={card}>
        <summary style={{ ...title, marginBottom: 0, cursor: "pointer" }}>
          Entry types:{" "}
          {excludedLabels.length
            ? `${excludedLabels.length} excluded (${excludedLabels.join(", ")})`
            : "all included"}
          {refreshing && " · updating…"}
        </summary>
        <p style={{ fontSize: "0.72rem", color: ui.textMuted }}>
          Uncheck the entry types that must not count. The number is the current
          In Progress count.
        </p>
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
          {entryTypes.map((t) => (
            <label
              key={t.key}
              style={{ fontSize: "0.78rem", color: ui.textPrimary }}
            >
              <input
                type="checkbox"
                checked={!(settings.excluded ?? []).includes(t.key)}
                onChange={() => toggleEntryType(t.key)}
              />{" "}
              {entryLabel(t.key)}{" "}
              <span style={{ color: ui.textMuted }}>
                ({t.in_progress.toLocaleString()})
              </span>
            </label>
          ))}
        </div>
      </details>

      {loading ? (
        <p style={{ color: ui.textMuted, textAlign: "center" }}>Loading…</p>
      ) : !ready ? (
        <p style={{ color: ui.textMuted, fontSize: "0.82rem" }}>
          {series.length && inProgress !== null
            ? "Enter the current number of staff to see the projection."
            : "No data available."}
        </p>
      ) : (
        <>
          <p data-tour="bp-baseline" style={{ fontSize: "0.8rem", color: ui.textSub }}>
            Current In Progress (backlog):{" "}
            <b>{baseline.backlog.toLocaleString()}</b>. Average of last{" "}
            {baseline.months} months:{" "}
            <b>{Math.round(baseline.received).toLocaleString()}</b> received and{" "}
            <b>{Math.round(baseline.released).toLocaleString()}</b> released per
            month.
          </p>

          {params.target >= baseline.backlog && (
            <div style={{ ...card, color: RED, fontSize: "0.8rem" }}>
              The remaining backlog goal is not lower than the current backlog.
              Set it to 0 to project when the backlog is cleared.
            </div>
          )}

          <div data-tour="bp-scenarios" style={{ ...card, overflowX: "auto" }}>
            <div style={title}>Scenarios</div>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  {[
                    "Scenario",
                    "Total staff",
                    "Capacity / month",
                    "Net reduction / month",
                    "Time needed",
                    "Target reached",
                  ].map((h, i) => (
                    <th
                      key={h}
                      style={{
                        ...cell,
                        color: ui.textMuted,
                        textAlign: i ? "right" : "left",
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {scenarios.map((s) => (
                  <tr key={s.label}>
                    <td style={{ ...cell, textAlign: "left", fontWeight: 700 }}>
                      <span style={{ color: s.color }}>● </span>
                      {s.label}
                    </td>
                    <td style={cell}>
                      {(currentStaff + s.added).toLocaleString()}
                    </td>
                    <td style={cell}>
                      {Math.round(s.result.monthlyCapacity).toLocaleString()}
                    </td>
                    <td
                      style={{
                        ...cell,
                        color: s.result.netReduction > 0 ? GREEN : RED,
                      }}
                    >
                      {Math.round(s.result.netReduction).toLocaleString()}
                    </td>
                    <td style={cell}>{durationText(s.result.clearedIn)}</td>
                    <td style={{ ...cell, fontWeight: 700 }}>
                      {s.result.clearedMonth
                        ? monthLabel(s.result.clearedMonth)
                        : s.result.clearedIn === 0
                          ? "Now"
                          : `Not within ${MAX_MONTHS / 12} years`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div data-tour="bp-chart" style={card}>
            <div style={title}>Projected backlog (up to 5 years)</div>
            <ProjectionChart
              ui={ui}
              startBacklog={baseline.backlog}
              startMonth={startMonth}
              scenarios={scenarios}
            />
          </div>

          <div data-tour="bp-targets" style={card}>
            <div style={title}>Added staff needed to reach the target</div>
            <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
              {targets.map((t) => (
                <div key={t.months}>
                  <div
                    style={{
                      fontSize: "1.3rem",
                      fontWeight: 700,
                      color: ui.textPrimary,
                    }}
                  >
                    {t.added === null
                      ? "Not possible"
                      : `+${t.added.toLocaleString()}`}
                  </div>
                  <div style={{ fontSize: "0.7rem", color: ui.textMuted }}>
                    within {t.months} months
                  </div>
                </div>
              ))}
            </div>
          </div>

          <p style={{ fontSize: "0.72rem", color: ui.textMuted }}>
            Estimate only. Assumes incoming applications and output per current
            staff stay at the average above, new staff add output in proportion
            to their number, and no other bottleneck limits releases.
          </p>
        </>
      )}
    </div>
  );
}

export default BacklogProjectionView;
