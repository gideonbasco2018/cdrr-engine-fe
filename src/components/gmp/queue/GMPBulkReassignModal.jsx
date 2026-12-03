// src/components/gmp/queue/GMPBulkReassignModal.jsx
// Bulk "Re-assignment" and "Re-route" for the FGMP Queue — the many-at-once
// version of GMPReassignmentModal / GMPRerouteModal. One popup, two modes:
//   mode="reassign" — each application keeps its step, gets a new person of the
//                     same level (one pick per application, or one per step).
//   mode="reroute"  — every application moves to one target step (and, when the
//                     step has a group, a person — one pick for all, or per row).
// Each application is sent on its own through the same single-record calls the
// one-at-a-time popups use, so every one gets its own log entry, and one that
// fails does not stop the others. The result list at the end says which is which.
import { useState, useEffect, useMemo, useRef } from "react";
import { getUsersByGroup } from "../../../api/auth";
import { getGMPRecordLogs, reassignGMPStep, rerouteGMPStep } from "../../../api/gmp";
import { GMP_STEPS, GMP_STEP_MAP, FONT } from "../shared/constants";
import AnimatedPopup from "../shared/AnimatedPopup";
import { REASSIGN_REASONS } from "./GMPReassignmentModal";
import { REROUTE_REASONS } from "./GMPRerouteModal";

const MODES = {
  reassign: {
    color: "#7c3aed", dark: "#5b21b6", icon: "🔄", title: "Bulk Re-assignment",
    sub: "Hand each application to someone else at the same step",
    reasonLabel: "Reason for Re-assignment", reasons: REASSIGN_REASONS, confirm: "Confirm Re-assignment",
    doneWord: "re-assigned",
  },
  reroute: {
    color: "#0891b2", dark: "#155e75", icon: "🔀", title: "Bulk Re-route",
    sub: "Move every application to one step in the workflow",
    reasonLabel: "Reason for Re-route", reasons: REROUTE_REASONS, confirm: "Confirm Re-route",
    doneWord: "re-routed",
  },
};

const userLine = (u) => {
  if (!u) return "—";
  const name = `${u.first_name ?? ""} ${u.surname ?? ""}`.trim();
  return [u.username, name || null, u.alias ? `(${u.alias})` : null].filter(Boolean).join(" · ");
};

// Who holds the open step now, from the backend-resolved assignee fields.
const holderLine = (log) => {
  if (!log) return null;
  const name = [log.assignee_first_name, log.assignee_surname].filter(Boolean).join(" ").trim();
  return [log.assignee_username || log.user_name, name || null, log.assignee_alias ? `(${log.assignee_alias})` : null]
    .filter(Boolean).join(" · ") || null;
};

const AVATAR_TONES = ["#6366f1", "#0ea5e9", "#10b981", "#f59e0b", "#ec4899", "#8b5cf6", "#14b8a6", "#f97316"];
const toneOf = (s) => AVATAR_TONES[[...String(s ?? "")].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_TONES.length];

const CSS = `
@keyframes gbmPop   { 0% { transform: scale(.4); opacity: 0; } 60% { transform: scale(1.12); opacity: 1; } 100% { transform: scale(1); } }
@keyframes gbmRise  { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
@keyframes gbmShine { from { background-position: 200% 0; } to { background-position: -200% 0; } }
.gbm { --accent: var(--gbm-a); }
.gbm-body::-webkit-scrollbar, .gbm-scroll::-webkit-scrollbar { width: 8px; height: 8px; }
.gbm-body::-webkit-scrollbar-thumb, .gbm-scroll::-webkit-scrollbar-thumb { background: var(--gbm-line); border-radius: 99px; }
.gbm-sel, .gbm-in {
  width: 100%; box-sizing: border-box; font-family: inherit; font-size: .78rem; color: var(--gbm-text);
  background: var(--gbm-soft); border: 1px solid var(--gbm-line); border-radius: 10px; padding: .55rem .8rem;
  outline: none; transition: border-color .15s, box-shadow .15s, background .15s;
}
.gbm-sel {
  appearance: none; -webkit-appearance: none; padding-right: 2rem; cursor: pointer;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E");
  background-repeat: no-repeat; background-position: right .7rem center;
}
.gbm-sel:hover:not(:disabled), .gbm-in:hover:not(:disabled) { border-color: var(--gbm-a); }
.gbm-sel:focus, .gbm-in:focus { border-color: var(--gbm-a); box-shadow: 0 0 0 3px var(--gbm-ring); background-color: var(--gbm-card); }
.gbm-sel:disabled, .gbm-in:disabled { opacity: .55; cursor: not-allowed; }
.gbm-sel.picked { border-color: var(--gbm-a); background-color: var(--gbm-ring); font-weight: 600; }
.gbm-row { transition: background .12s; animation: gbmRise .28s ease both; }
.gbm-row:hover { background: var(--gbm-soft); }
.gbm-btn { transition: transform .12s, box-shadow .15s, filter .15s; }
.gbm-btn:not(:disabled):hover { transform: translateY(-1px); filter: brightness(1.07); }
.gbm-btn:not(:disabled):active { transform: translateY(0); filter: brightness(.96); }
.gbm-bar { background-size: 200% 100%; animation: gbmShine 1.4s linear infinite; }
@media (prefers-reduced-motion: reduce) { .gbm *, .gbm { animation: none !important; transition: none !important; } }
`;

function Chip({ step }) {
  const s = GMP_STEP_MAP[step];
  const c = s?.color ?? "#64748b";
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 9px", borderRadius: 99,
      fontSize: "0.7rem", fontWeight: 700, whiteSpace: "nowrap", color: c,
      background: `${c}1a`, border: `1px solid ${c}33`,
    }}>
      <span style={{ fontSize: "0.78rem" }}>{s?.icon ?? "•"}</span>{step}
    </span>
  );
}

const Arrow = ({ color = "#94a3b8", size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

function Inner({ mode, records, finish, colors, darkMode }) {
  const M = MODES[mode];
  const isReroute = mode === "reroute";

  // info[recordId] = { step, holder, error }
  const [info, setInfo] = useState({});
  const [usersByGroup, setUsersByGroup] = useState({}); // group_id -> users[] (missing while loading)
  const [picks, setPicks] = useState({});               // recordId -> user id  (new assignee)
  const [targetStep, setTargetStep] = useState("");     // reroute only
  const [reason, setReason] = useState("");
  const [remarks, setRemarks] = useState("");
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState(null);         // [{ id, ok, message }]

  // ── Find each application's open step and holder (a few at a time) ─────────
  useEffect(() => {
    let alive = true;
    const queue = [...records];
    const next = async () => {
      while (alive && queue.length) {
        const rec = queue.shift();
        try {
          const logs = await getGMPRecordLogs(rec.id);
          const open = logs.find((l) => l.application_status === "IN PROGRESS");
          if (!alive) return;
          setInfo((p) => ({ ...p, [rec.id]: { step: open?.application_step ?? null, holder: holderLine(open), error: open ? null : "No active step" } }));
        } catch {
          if (!alive) return;
          setInfo((p) => ({ ...p, [rec.id]: { step: null, holder: null, error: "Couldn't read its steps" } }));
        }
      }
    };
    Promise.all([next(), next(), next(), next()]);
    return () => { alive = false; };
  }, [records]);

  const loaded = records.every((r) => info[r.id]);
  const eligible = useMemo(() => records.filter((r) => info[r.id]?.step), [records, info]);
  const skipped = useMemo(() => records.filter((r) => info[r.id] && !info[r.id].step), [records, info]);

  // ── The people each step's group can offer ────────────────────────────────
  const groupIds = useMemo(() => {
    const ids = new Set();
    if (isReroute) {
      const g = GMP_STEP_MAP[targetStep]?.group_id;
      if (g) ids.add(g);
    } else {
      eligible.forEach((r) => { const g = GMP_STEP_MAP[info[r.id].step]?.group_id; if (g) ids.add(g); });
    }
    return [...ids];
  }, [isReroute, targetStep, eligible, info]);

  const asked = useRef(new Set());
  useEffect(() => {
    groupIds.forEach((g) => {
      if (asked.current.has(g)) return;
      asked.current.add(g);
      getUsersByGroup(g).then((u) => setUsersByGroup((p) => ({ ...p, [g]: u ?? [] })))
        .catch(() => setUsersByGroup((p) => ({ ...p, [g]: [] })));
    });
  }, [groupIds]);

  // A new target step means the old picks may belong to another group.
  useEffect(() => { if (isReroute) setPicks({}); }, [targetStep, isReroute]);

  // For each row: the group whose people it can be given to (none = no person needed).
  const groupOf = (rec) => {
    const step = isReroute ? targetStep : info[rec.id]?.step;
    return GMP_STEP_MAP[step]?.group_id ?? null;
  };
  const usersFor = (rec) => usersByGroup[groupOf(rec)] ?? [];
  const usersLoading = (rec) => { const g = groupOf(rec); return !!g && usersByGroup[g] == null; };
  const needPerson = (rec) => !!groupOf(rec);

  const setPick = (id, v) => setPicks((p) => ({ ...p, [id]: v }));
  const setAllPicks = (rowsToSet, v) => setPicks((p) => { const n = { ...p }; rowsToSet.forEach((r) => { n[r.id] = v; }); return n; });

  // Reassign: rows that share a step can be set together.
  const stepGroups = useMemo(() => {
    const m = new Map();
    eligible.forEach((r) => { const s = info[r.id].step; m.set(s, [...(m.get(s) ?? []), r]); });
    return [...m.entries()];
  }, [eligible, info]);

  const rowsReady = eligible.length > 0
    && (!isReroute || !!targetStep)
    && eligible.every((r) => !needPerson(r) || picks[r.id] != null);
  const isComplete = loaded && !running && !!reason && rowsReady;
  const pickedCount = eligible.filter((r) => picks[r.id] != null).length;
  const needCount = eligible.filter(needPerson).length;

  const anyBackward = isReroute && !!targetStep && eligible.some((r) => {
    const cur = GMP_STEPS.findIndex((s) => s.id === info[r.id].step);
    const tgt = GMP_STEPS.findIndex((s) => s.id === targetStep);
    return cur > -1 && tgt > -1 && tgt < cur;
  });

  // ── Send them one by one ──────────────────────────────────────────────────
  const submit = async () => {
    if (!isComplete) return;
    setRunning(true); setProgress(0);
    const out = [];
    for (const rec of eligible) {
      try {
        if (isReroute) {
          await rerouteGMPStep(rec.id, {
            reroute_from_step: info[rec.id].step,
            reroute_target_step: targetStep,
            target_user_id: picks[rec.id] ?? null,
            reroute_reason: reason,
            reroute_remarks: remarks || null,
          });
        } else {
          await reassignGMPStep(rec.id, {
            application_step: info[rec.id].step,
            reassigned_to_user_id: picks[rec.id],
            reassignment_reason: reason,
            reassignment_remarks: remarks || null,
          });
        }
        out.push({ id: rec.id, ok: true });
      } catch (e) {
        out.push({ id: rec.id, ok: false, message: e?.response?.data?.detail ?? e?.message ?? "Failed" });
      }
      setProgress(out.length);
    }
    setResults(out);
    setRunning(false);
  };

  // Failed ones stay selected so they can be tried again.
  const close = () => {
    if (running) return;
    finish(results ? { done: true, failed: results.filter((r) => !r.ok).map((r) => r.id) } : { done: false });
  };

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  const okCount = results?.filter((r) => r.ok).length ?? 0;
  const failed = results?.filter((r) => !r.ok) ?? [];
  const byId = Object.fromEntries(records.map((r) => [r.id, r]));
  const targetGroup = GMP_STEP_MAP[targetStep]?.group_id ?? null;

  // Colours / tokens handed to the CSS above.
  const vars = {
    "--gbm-a": M.color,
    "--gbm-ring": `${M.color}22`,
    "--gbm-text": colors.textPrimary,
    "--gbm-muted": colors.textTertiary,
    "--gbm-card": colors.cardBg,
    "--gbm-line": colors.cardBorder,
    "--gbm-soft": darkMode ? "rgba(255,255,255,0.045)" : "#f6f7fb",
  };

  const label = { display: "flex", alignItems: "center", gap: 7, fontSize: "0.68rem", fontWeight: 700, color: colors.textTertiary, textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 7 };
  // Required fields: a red dot and a red asterisk instead of the purple dot.
  const RED = "#ef4444";
  const reqDot = <span style={{ width: 6, height: 6, borderRadius: 99, background: RED, boxShadow: `0 0 0 3px ${RED}22` }} />;
  const star = <span style={{ color: RED, fontWeight: 800, marginLeft: 3 }} aria-hidden="true">*</span>;
  const th = { textAlign: "left", fontSize: "0.63rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", color: colors.textTertiary, padding: "10px 12px", position: "sticky", top: 0, background: colors.cardBg, zIndex: 1, borderBottom: `1px solid ${colors.cardBorder}` };
  const td = { padding: "10px 12px", fontSize: "0.78rem", color: colors.textPrimary, borderBottom: `1px solid ${colors.cardBorder}`, verticalAlign: "middle" };

  const stat = (n, text, tone, flex = "1 1 110px") => (
    <div style={{ flex, display: "flex", alignItems: "baseline", gap: 8, padding: "5px 12px", borderRadius: 10, background: `${tone}12`, border: `1px solid ${tone}30` }}>
      <span style={{ fontSize: "1.05rem", fontWeight: 800, color: tone, lineHeight: 1.2, fontVariantNumeric: "tabular-nums" }}>{n}</span>
      <span style={{ fontSize: "0.64rem", fontWeight: 600, color: colors.textTertiary, textTransform: "uppercase", letterSpacing: "0.06em" }}>{text}</span>
    </div>
  );

  const personSelect = (rec) => (
    <select
      className={`gbm-sel${picks[rec.id] != null ? " picked" : ""}`}
      value={picks[rec.id] ?? ""} onChange={(e) => setPick(rec.id, e.target.value ? Number(e.target.value) : null)}
      disabled={running || usersLoading(rec)} style={{ minWidth: 200 }}
      aria-label={`New assignee for ${rec.dtn}`}
    >
      <option value="">{usersLoading(rec) ? "Loading…" : "— Select user —"}</option>
      {usersFor(rec).map((u) => <option key={u.id} value={u.id}>{userLine(u)}</option>)}
    </select>
  );

  return (
    <div onClick={close} style={{ position: "fixed", inset: 0, background: "rgba(8,10,20,0.62)", backdropFilter: "blur(5px)", WebkitBackdropFilter: "blur(5px)", zIndex: 10000, display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem" }}>
      <style>{CSS}</style>
      <div className="gbm" onClick={(e) => e.stopPropagation()} style={{
        ...vars,
        background: colors.cardBg, border: `1px solid ${colors.cardBorder}`, borderRadius: 20,
        width: "100%", maxWidth: 980, maxHeight: "92vh", height: results ? "auto" : "min(92vh, 790px)", display: "flex", flexDirection: "column",
        overflow: "hidden", boxShadow: `0 30px 80px rgba(0,0,0,0.45), 0 0 0 1px ${M.color}1f`, fontFamily: FONT,
      }}>
        {/* ── Header ── */}
        <div style={{
          position: "relative", padding: "0.65rem 1.25rem", flexShrink: 0, overflow: "hidden",
          background: `radial-gradient(120% 160% at 0% 0%, ${M.color} 0%, ${M.dark} 70%)`,
          display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14,
        }}>
          <div aria-hidden="true" style={{ position: "absolute", right: -50, top: -110, width: 200, height: 200, borderRadius: "50%", background: "rgba(255,255,255,0.09)" }} />
          <div aria-hidden="true" style={{ position: "absolute", right: 90, bottom: -110, width: 140, height: 140, borderRadius: "50%", background: "rgba(255,255,255,0.06)" }} />
          <div style={{ display: "flex", alignItems: "center", gap: 11, position: "relative" }}>
            <div style={{
              width: 34, height: 34, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.05rem",
              background: "rgba(255,255,255,0.16)", border: "1px solid rgba(255,255,255,0.28)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.25)",
            }}>{M.icon}</div>
            <div>
              <div style={{ fontSize: "0.92rem", fontWeight: 800, color: "#fff", letterSpacing: "-0.01em", lineHeight: 1.2 }}>{M.title}</div>
              <div style={{ fontSize: "0.7rem", color: "rgba(255,255,255,0.78)", marginTop: 1 }}>
                {records.length} selected application{records.length === 1 ? "" : "s"}
                <span style={{ opacity: 0.55, margin: "0 7px" }}>•</span>{M.sub}
              </div>
            </div>
          </div>
          <button onClick={close} disabled={running} aria-label="Close" className="gbm-btn" style={{
            position: "relative", background: "rgba(255,255,255,0.16)", border: "1px solid rgba(255,255,255,0.25)", color: "#fff",
            borderRadius: 9, width: 28, height: 28, cursor: running ? "not-allowed" : "pointer", fontSize: "1rem", lineHeight: 1, flexShrink: 0,
          }}>×</button>
        </div>

        <div className="gbm-body" style={{ padding: "1.3rem 1.5rem", overflowY: "auto", flex: 1 }}>
          {results ? (
            /* ── Result ── */
            <div style={{ animation: "gbmRise .3s ease both" }}>
              <div style={{ textAlign: "center", padding: "0.6rem 0 1.3rem" }}>
                <div style={{
                  width: 72, height: 72, borderRadius: "50%", margin: "0 auto 14px", display: "flex", alignItems: "center", justifyContent: "center",
                  animation: "gbmPop .5s cubic-bezier(.34,1.4,.64,1) both",
                  background: failed.length ? "linear-gradient(135deg,#f59e0b,#d97706)" : "linear-gradient(135deg,#34d399,#059669)",
                  boxShadow: failed.length ? "0 10px 28px rgba(245,158,11,0.4)" : "0 10px 28px rgba(16,185,129,0.4)",
                }}>
                  {failed.length ? (
                    <span style={{ fontSize: "2rem", color: "#fff", fontWeight: 800, lineHeight: 1 }}>!</span>
                  ) : (
                    <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                  )}
                </div>
                <div data-testid="bulk-result" style={{ fontSize: "1.15rem", fontWeight: 800, color: colors.textPrimary, letterSpacing: "-0.01em" }}>
                  {okCount} of {results.length} {M.doneWord}
                </div>
                {failed.length > 0 && <div style={{ fontSize: "0.8rem", color: "#ef4444", marginTop: 5 }}>{failed.length} failed — they stay selected so you can try again.</div>}
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
                {stat(okCount, "Done", "#10b981")}
                {stat(failed.length, "Failed", failed.length ? "#ef4444" : "#94a3b8")}
                {stat(skipped.length, "Left as is", "#94a3b8")}
              </div>
              {failed.length > 0 && (
                <div style={{ border: `1px solid ${colors.cardBorder}`, borderRadius: 12, overflow: "hidden", marginBottom: 14 }}>
                  {failed.map((f) => (
                    <div key={f.id} style={{ display: "flex", gap: 12, alignItems: "center", padding: "10px 14px", borderBottom: `1px solid ${colors.cardBorder}`, fontSize: "0.78rem" }}>
                      <span style={{ fontFamily: "ui-monospace,monospace", fontWeight: 700, fontSize: "0.74rem", color: "#ef4444", background: "rgba(239,68,68,0.1)", padding: "2px 8px", borderRadius: 6 }}>{byId[f.id]?.dtn}</span>
                      <span style={{ color: colors.textTertiary }}>{f.message}</span>
                    </div>
                  ))}
                </div>
              )}
              {skipped.length > 0 && <div style={{ fontSize: "0.76rem", color: colors.textTertiary, marginBottom: 14 }}>{skipped.length} not changed (no active step).</div>}
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button onClick={close} className="gbm-btn" style={{ padding: "0.65rem 1.7rem", background: `linear-gradient(135deg,${M.color},${M.dark})`, border: "none", borderRadius: 11, color: "#fff", fontSize: "0.84rem", fontWeight: 700, cursor: "pointer", boxShadow: `0 6px 18px ${M.color}59` }}>Close</button>
              </div>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              {/* ── Summary strip ── */}
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "stretch" }}>
                {stat(records.length, "Selected", M.color, "0 0 auto")}
                {stat(loaded ? eligible.length : "…", "Will change", "#10b981", "0 0 auto")}
                {stat(loaded ? skipped.length : "…", "Skipped", skipped.length ? "#f59e0b" : "#94a3b8", "0 0 auto")}
                <div style={{ flex: "1 1 260px", minWidth: 0, padding: "4px 12px", borderRadius: 10, background: "var(--gbm-soft)", border: `1px solid ${colors.cardBorder}`, display: "flex", alignItems: "center", gap: 9, flexWrap: "wrap" }}>
                  {!loaded ? <span style={{ fontSize: "0.76rem", color: colors.textTertiary }}>Reading each application's steps…</span> : (
                    <>
                      {stepGroups.map(([step, rows]) => (
                        <span key={step} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                          <Chip step={step} /><span style={{ fontSize: "0.72rem", fontWeight: 700, color: colors.textTertiary }}>×{rows.length}</span>
                        </span>
                      ))}
                      {isReroute && (
                        <>
                          <Arrow color={M.color} size={18} />
                          {targetStep ? <Chip step={targetStep} /> : <span style={{ fontSize: "0.74rem", color: colors.textTertiary, fontStyle: "italic" }}>pick a target step</span>}
                        </>
                      )}
                      {!isReroute && <span style={{ fontSize: "0.72rem", color: colors.textTertiary, whiteSpace: "nowrap" }}>→ same step, new person</span>}
                    </>
                  )}
                </div>
              </div>

              {isReroute && (
                <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
                  <div style={{ flex: "1 1 260px" }}>
                    <label style={label}>{reqDot}<span>Target step · for all{star}</span></label>
                    <select className="gbm-sel" value={targetStep} onChange={(e) => setTargetStep(e.target.value)} disabled={running} aria-label="Target step">
                      <option value="">— Select target step —</option>
                      {GMP_STEPS.map((s) => <option key={s.id} value={s.id}>{s.icon} {s.label}</option>)}
                    </select>
                  </div>
                  {targetGroup && (
                    <div style={{ flex: "1 1 260px" }}>
                      <label style={label}>{reqDot}<span>Assign all to{star}</span></label>
                      <select
                        className="gbm-sel" value="" disabled={running || usersByGroup[targetGroup] == null}
                        onChange={(e) => e.target.value && setAllPicks(eligible, Number(e.target.value))}
                        aria-label="Assign all to"
                      >
                        <option value="">{usersByGroup[targetGroup] == null ? "Loading…" : "— Pick one person for every row —"}</option>
                        {(usersByGroup[targetGroup] ?? []).map((u) => <option key={u.id} value={u.id}>{userLine(u)}</option>)}
                      </select>
                    </div>
                  )}
                </div>
              )}
              {isReroute && targetStep && !targetGroup && (
                <div style={{ fontSize: "0.76rem", color: colors.textTertiary, padding: "9px 12px", borderRadius: 10, background: "var(--gbm-soft)", border: `1px dashed ${colors.cardBorder}` }}>
                  {GMP_STEP_MAP[targetStep]?.label} has no assignee group — the applications are re-routed without a specific person.
                </div>
              )}

              {!isReroute && stepGroups.length > 0 && (
                <div>
                  <label style={label}>{reqDot}<span>Set a whole step at once{star}</span></label>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    {stepGroups.map(([step, rows]) => {
                      const list = usersByGroup[GMP_STEP_MAP[step]?.group_id];
                      return (
                        <select key={step} className="gbm-sel" value="" disabled={running || list == null}
                          onChange={(e) => e.target.value && setAllPicks(rows, Number(e.target.value))}
                          style={{ width: "auto", minWidth: 250 }} aria-label={`Set all ${step}`}>
                          <option value="">{list == null ? "Loading…" : `All ${rows.length} at ${step} → pick a person`}</option>
                          {(list ?? []).map((u) => <option key={u.id} value={u.id}>{userLine(u)}</option>)}
                        </select>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ── Applications ── */}
              <div>
                <label style={{ ...label, justifyContent: "space-between" }}>
                  <span>Applications</span>
                  {loaded && needCount > 0 && (
                    <span style={{ textTransform: "none", letterSpacing: 0, fontWeight: 600, color: pickedCount === needCount ? "#10b981" : colors.textTertiary }}>
                      {pickedCount} of {needCount} assigned
                    </span>
                  )}
                </label>
                <div className="gbm-scroll" style={{ border: `1px solid ${colors.cardBorder}`, borderRadius: 14, maxHeight: 300, overflow: "auto", background: colors.cardBg }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr>
                        <th style={th}>DTN</th><th style={th}>Establishment</th><th style={th}>Current step</th><th style={th}>Held by</th>
                        <th style={th}>{isReroute && targetStep ? `New assignee at ${targetStep}` : "New assignee"}{star}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {records.map((rec, ri) => {
                        const i = info[rec.id];
                        const who = i?.holder ?? null;
                        return (
                          <tr key={rec.id} data-row={rec.id} className="gbm-row" style={{ animationDelay: `${Math.min(ri, 10) * 25}ms`, opacity: i && !i.step ? 0.6 : 1 }}>
                            <td style={td}>
                              <span style={{ fontFamily: "ui-monospace,monospace", fontWeight: 700, fontSize: "0.72rem", color: M.color, background: `${M.color}12`, padding: "3px 9px", borderRadius: 7 }}>{rec.dtn}</span>
                            </td>
                            <td style={{ ...td, maxWidth: 210, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={rec.name_of_establishment}>{rec.name_of_establishment ?? "—"}</td>
                            <td style={td}>{!i ? <span style={{ color: colors.textTertiary }}>Loading…</span> : i.step ? <Chip step={i.step} /> : <span style={{ color: "#ef4444", fontWeight: 600 }}>{i.error}</span>}</td>
                            <td style={td}>
                              {!i ? <span style={{ color: colors.textTertiary }}>…</span> : who ? (
                                <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                                  <span style={{ width: 24, height: 24, borderRadius: "50%", background: toneOf(who), color: "#fff", fontSize: "0.62rem", fontWeight: 800, display: "inline-flex", alignItems: "center", justifyContent: "center", textTransform: "uppercase", flexShrink: 0 }}>{who.slice(0, 2)}</span>
                                  <span style={{ color: colors.textTertiary, fontSize: "0.76rem" }}>{who}</span>
                                </span>
                              ) : <span style={{ color: colors.textTertiary }}>—</span>}
                            </td>
                            <td style={td}>
                              {!i || !i.step ? <span style={{ color: colors.textTertiary }}>{i ? "Skipped" : "…"}</span>
                                : isReroute && !targetStep ? <span style={{ color: colors.textTertiary, fontStyle: "italic" }}>Pick a target step</span>
                                : needPerson(rec) ? (
                                  <span style={{ display: "inline-flex", alignItems: "center", gap: 8, width: "100%" }}>
                                    <Arrow color={picks[rec.id] != null ? M.color : "#94a3b8"} size={15} />{personSelect(rec)}
                                  </span>
                                ) : <span style={{ color: colors.textTertiary }}>No person needed</span>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {loaded && skipped.length > 0 && (
                  <div style={{ marginTop: 9, fontSize: "0.76rem", color: "#b45309", background: "rgba(245,158,11,0.1)", border: "1px solid rgba(245,158,11,0.3)", padding: "8px 12px", borderRadius: 10 }}>
                    ⚠️ {skipped.length} selected application{skipped.length === 1 ? " has" : "s have"} no active step and will be left as they are.
                  </div>
                )}
              </div>

              <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
                <div style={{ flex: "1 1 260px" }}>
                  <label style={label}>{reqDot}<span>{M.reasonLabel}{star}</span></label>
                  <select className="gbm-sel" value={reason} onChange={(e) => setReason(e.target.value)} disabled={running} aria-label="Reason">
                    <option value="">— Select reason —</option>
                    {M.reasons.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div style={{ flex: "2 1 320px" }}>
                  <label style={label}>Additional Remarks</label>
                  <input className="gbm-in" value={remarks} onChange={(e) => setRemarks(e.target.value)} disabled={running} placeholder="Optional — applies to every application" />
                </div>
              </div>

              {anyBackward && (
                <div style={{ padding: "0.7rem 0.95rem", background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: 12, fontSize: "0.78rem", color: "#ef4444" }}>
                  ⚠️ Some of these are being re-routed <strong>backward</strong>. This may require supervisory approval.
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── Footer (sticky) ── */}
        {!results && (
          <div style={{ flexShrink: 0, borderTop: `1px solid ${colors.cardBorder}`, background: "var(--gbm-soft)", position: "relative" }}>
            {running && (
              <div style={{ position: "absolute", left: 0, right: 0, top: -1, height: 3, background: `${M.color}22` }}>
                <div className="gbm-bar" style={{
                  height: "100%", width: `${eligible.length ? (progress / eligible.length) * 100 : 0}%`, transition: "width .25s ease",
                  background: `linear-gradient(90deg,${M.color},#fff8,${M.color})`, backgroundSize: "200% 100%",
                }} />
              </div>
            )}
            <div style={{ padding: "0.5rem 1.25rem", display: "flex", gap: 12, justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" }}>
              <span style={{ fontSize: "0.74rem", color: colors.textTertiary }}>
                {running ? `Sending ${progress} of ${eligible.length}…`
                  : !loaded ? "Loading…"
                  : isComplete ? `Ready — ${eligible.length} application${eligible.length === 1 ? "" : "s"} will be ${M.doneWord}.`
                  : "Fill in everything above to continue."}
              </span>
              <div style={{ display: "flex", gap: 10 }}>
                <button onClick={close} disabled={running} className="gbm-btn" style={{ padding: "0.45rem 1.1rem", background: "transparent", border: `1px solid ${colors.cardBorder}`, borderRadius: 10, color: colors.textPrimary, fontSize: "0.8rem", fontWeight: 600, cursor: running ? "not-allowed" : "pointer" }}>Cancel</button>
                <button onClick={submit} disabled={!isComplete} className="gbm-btn" style={{
                  padding: "0.45rem 1.25rem", background: !isComplete ? (darkMode ? "#3a3d48" : "#cbd0da") : `linear-gradient(135deg,${M.color},${M.dark})`,
                  border: "none", borderRadius: 10, color: "#fff", fontSize: "0.82rem", fontWeight: 700,
                  cursor: !isComplete ? "not-allowed" : "pointer", boxShadow: isComplete ? `0 6px 18px ${M.color}66` : "none",
                }}>
                  {running ? "Sending…" : `${M.icon} ${M.confirm} (${eligible.length})`}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function GMPBulkReassignModal({ mode, records, onClose, onDone, colors, darkMode }) {
  // What the user decided, kept until the exit animation ends and the real
  // onClose / onDone can run (a finished run reloads the Queue; a cancel does not).
  const outcome = useRef({ done: false });
  return (
    <AnimatedPopup onClose={() => (outcome.current.done ? onDone?.(outcome.current.failed) : onClose?.())}>
      {(animClose) => (
        <Inner
          mode={mode} records={records} colors={colors} darkMode={darkMode}
          finish={(o) => { outcome.current = o; animClose(); }}
        />
      )}
    </AnimatedPopup>
  );
}
