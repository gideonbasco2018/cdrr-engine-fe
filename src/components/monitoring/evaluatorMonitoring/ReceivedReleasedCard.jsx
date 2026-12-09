// src/components/monitoring/evaluatorMonitoring/ReceivedReleasedCard.jsx
// "Received and Released by Year" for the Analytics tab: the same card as on
// User Insights, but for every application (all document types) by default,
// counted like the rest of the tab: Released = status COMPLETED with a valid
// Date Released. A Document Type filter narrows it to some Types of Doc
// Released. A person can be picked to narrow it to the apps they handled
// (only for the groups allowed on User Insights; for everyone else the person
// box is not shown). With a person the card counts as User Insights does, and
// the Document Type filter is not used.
// Clicking a year opens its monthly breakdown; every number and bar part opens
// the list of the applications behind it.
import { useEffect, useMemo, useRef, useState } from "react";
import {
  searchEvaluators,
  getEvaluatorMonitoring,
  getEvaluatorPeriodRecords,
  getOfficeDocTypes,
  getOfficeEntryTypes,
} from "../../../api/evaluatorMonitoring";
import { getColorScheme } from "../../reports/utils.js";
import { makeUi, Icon, IconChip, MotionStyles, Skeleton } from "./ui";
import { PeriodsTable } from "./PeriodsTable";
import CheckList from "./CheckList";
import YearMonthsModal from "./YearMonthsModal";
import EvaluatorRecordsModal from "./EvaluatorRecordsModal";

const SOURCES = "cpr"; // the Analytics tab is CPR only

const ROLE_CHOICES = [
  { value: "evaluator,checker", label: "Evaluator + Checker" },
  { value: "evaluator", label: "Evaluator" },
  { value: "checker", label: "Checker" },
];

const NONE = "__NONE__"; // no Type of Doc Released / no Entry Type
const docName = (k) => (k === NONE ? "No document type" : k);
const entryName = (k) => (k === NONE ? "No entry type" : k);
const fmt = (n) => Number(n ?? 0).toLocaleString();

const errorText = (err, fallback) =>
  err?.response?.data?.detail || err?.message || fallback;

export default function ReceivedReleasedCard({ darkMode }) {
  const ui = makeUi(darkMode);
  const { t } = ui;
  const colors = getColorScheme(darkMode);

  // ── person (optional) ──
  const [canPick, setCanPick] = useState(false); // allowed to pick a person
  const [person, setPerson] = useState(null); // { user_id, full_name, code }
  const [role, setRole] = useState("evaluator,checker");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);

  // ── document type filter (all applications only); [] = every type ──
  const [docOptions, setDocOptions] = useState([]); // [{ key, count }]
  const [docTypes, setDocTypes] = useState([]);
  useEffect(() => {
    getOfficeDocTypes()
      .then((res) => setDocOptions(res?.data || []))
      .catch(() => setDocOptions([]));
  }, []);
  const toggleDoc = (k) => {
    setDocTypes((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]));
    setMonthsYear(null);
    setPeriodTarget(null);
  };
  const docLabel =
    docTypes.length === 0
      ? "All document types"
      : docTypes.length <= 2
        ? docTypes.map(docName).join(" + ")
        : `${docTypes.length} document types`;

  // ── entry type filter (all applications only); [] = every entry type ──
  const [entryOptions, setEntryOptions] = useState([]); // [{ key, count }]
  const [entryTypes, setEntryTypes] = useState([]);
  useEffect(() => {
    getOfficeEntryTypes()
      .then((res) => setEntryOptions(res?.data || []))
      .catch(() => setEntryOptions([]));
  }, []);
  const toggleEntry = (k) => {
    setEntryTypes((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]));
    setMonthsYear(null);
    setPeriodTarget(null);
  };
  const entryLabel =
    entryTypes.length === 0
      ? "All entry types"
      : entryTypes.length <= 2
        ? entryTypes.map(entryName).join(" + ")
        : `${entryTypes.length} entry types`;

  // what the filters narrow to, for the pill and the list titles
  const filterParts = [
    docTypes.length ? docLabel : null,
    entryTypes.length ? entryLabel : null,
  ].filter(Boolean);
  const allLabel = (sep) =>
    `All applications${filterParts.length ? `${sep}${filterParts.join(sep)}` : ""}`;

  // ── data ──
  const [periods, setPeriods] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [monthsYear, setMonthsYear] = useState(null);
  const [periodTarget, setPeriodTarget] = useState(null);

  // The person box shows only for users allowed on User Insights (the search
  // answers 403 for everyone else).
  useEffect(() => {
    searchEvaluators("", 1, "evaluator", SOURCES)
      .then(() => setCanPick(true))
      .catch(() => setCanPick(false));
  }, []);

  // search as the user types (short wait so not every key is a request)
  useEffect(() => {
    if (!open || !canPick) return undefined;
    let cancelled = false;
    const id = setTimeout(() => {
      searchEvaluators(query.trim(), 50, role, SOURCES)
        .then((res) => !cancelled && setResults(res?.data || []))
        .catch(() => !cancelled && setResults([]));
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [query, open, role, canPick]);

  // close the list on a click outside or Esc
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const userId = person?.user_id;
  const roleParam = person ? role : undefined;
  // the filter only applies to all applications (see the top of the file)
  const docParam = !person && docTypes.length ? docTypes.join("|") : undefined;
  const entryParam = !person && entryTypes.length ? entryTypes.join("|") : undefined;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    getEvaluatorMonitoring({
      user_id: userId,
      year: "All",
      month: "All",
      role: roleParam,
      sources: SOURCES,
      doc_types: docParam,
      entry_types: entryParam,
    })
      .then((res) => !cancelled && setPeriods(res?.periods || []))
      .catch((err) => {
        if (cancelled) return;
        setPeriods(null);
        setError(errorText(err, "Could not load the Received and Released card."));
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [userId, roleParam, docParam, entryParam]);

  // oldest year at the top, like User Insights
  const rows = useMemo(
    () => [...(periods || [])].sort((a, b) => a.key - b.key),
    [periods],
  );

  const pick = (p) => {
    setPerson(p);
    setQuery("");
    setOpen(false);
    setMonthsYear(null);
    setPeriodTarget(null);
  };
  const clearPerson = () => pick(null);

  const openPeriod = (side, p, seg) =>
    setPeriodTarget({ side, bucket: p.key, label: p.label, seg });
  const openMonthPeriod = (side, p, seg, extra = null) =>
    setPeriodTarget({ side, bucket: p.key, label: p.label, seg, year: monthsYear, extra });

  // shown on the lists and in their Excel file
  const who = person
    ? { full_name: person.full_name, code: person.code }
    : { full_name: allLabel(" - ") };

  return (
    // overflow visible: the person list drops below the card head
    <div className="em-root" style={{ ...ui.card, overflow: "visible", color: t.ink }}>
      <MotionStyles />
      <div style={{ ...ui.cardHead, flexWrap: "wrap" }}>
        <h3 style={ui.cardTitle}>
          <IconChip name="calendar" t={t} tone="green" />
          Received and Released by Year
        </h3>
        <span style={ui.pillGreen}>open and closed apps</span>
        <span style={ui.pillAccent}>
          {person
            ? `${person.full_name} · ${ROLE_CHOICES.find((r) => r.value === role)?.label}`
            : allLabel(" · ")}
        </span>

        <div
          style={{ marginLeft: "auto", display: "flex", gap: 8, alignItems: "center" }}
        >
          {!person && docOptions.length > 0 && (
            <div data-tour="rr-doctype">
            <CheckList
              label={docLabel}
              ariaLabel="Document type"
              heading="Type of Doc Released"
              options={docOptions.map((o) => ({
                value: o.key,
                label: docName(o.key),
                hint: `${fmt(o.count)} applications`,
              }))}
              values={docTypes}
              onToggle={toggleDoc}
              allOption={{
                label: "All document types",
                hint: "Every application, with or without a type",
                on: docTypes.length === 0,
                onClick: () => {
                  setDocTypes([]);
                  setMonthsYear(null);
                  setPeriodTarget(null);
                },
              }}
              footnote="Most applications still in progress have no document type yet."
              allowEmpty
              maxHeight={380}
              minWidth={170}
              ui={ui}
            />
            </div>
          )}
          {!person && entryOptions.length > 0 && (
            <div data-tour="rr-entrytype">
            <CheckList
              label={entryLabel}
              ariaLabel="Entry type"
              heading="Entry Type"
              options={entryOptions.map((o) => ({
                value: o.key,
                label: entryName(o.key),
                hint: `${fmt(o.count)} applications`,
              }))}
              values={entryTypes}
              onToggle={toggleEntry}
              allOption={{
                label: "All entry types",
                hint: "Every application, with or without an entry type",
                on: entryTypes.length === 0,
                onClick: () => {
                  setEntryTypes([]);
                  setMonthsYear(null);
                  setPeriodTarget(null);
                },
              }}
              footnote="Many applications have no entry type recorded."
              allowEmpty
              maxHeight={380}
              minWidth={150}
              ui={ui}
            />
            </div>
          )}
          {canPick && (
            <div ref={boxRef} data-tour="rr-person" style={{ position: "relative" }}>
              <div style={{ position: "relative" }}>
                <span
                  style={{
                    position: "absolute",
                    left: 10,
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: t.ink3,
                    display: "inline-flex",
                  }}
                >
                  <Icon name="search" size={13} />
                </span>
                <input
                  type="text"
                  value={query}
                  placeholder={
                    person ? `${person.full_name} — type to change` : "All people — type a name to narrow"
                  }
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setOpen(true);
                  }}
                  onFocus={(e) => {
                    ui.focusOn(e);
                    setOpen(true);
                  }}
                  onBlur={ui.focusOff}
                  style={{ ...ui.field, width: 270, padding: "0 30px 0 30px" }}
                />
                {person && (
                  <button
                    type="button"
                    onClick={clearPerson}
                    title="Back to all applications"
                    aria-label="Back to all applications"
                    style={{
                      position: "absolute",
                      right: 6,
                      top: "50%",
                      transform: "translateY(-50%)",
                      width: 22,
                      height: 22,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: "transparent",
                      border: "none",
                      borderRadius: 6,
                      color: t.ink2,
                      cursor: "pointer",
                    }}
                  >
                    <Icon name="close" size={12} />
                  </button>
                )}
              </div>
              {open && (
                <div
                  className="em-pop"
                  style={{
                    position: "absolute",
                    top: 40,
                    right: 0,
                    width: 320,
                    maxHeight: 320,
                    overflowY: "auto",
                    zIndex: 50,
                    background: t.surface,
                    border: `1px solid ${t.lineStrong}`,
                    borderRadius: 10,
                    boxShadow: t.shadowPop,
                    padding: 4,
                  }}
                >
                  {person && (
                    <ResultRow t={t} onClick={clearPerson} title="All applications" sub="Everyone · no person" />
                  )}
                  {results.length === 0 ? (
                    <div style={{ padding: "0.6rem 0.7rem", fontSize: "0.72rem", color: t.ink3 }}>
                      No one found.
                    </div>
                  ) : (
                    results.map((p) => (
                      <ResultRow
                        key={p.user_id}
                        t={t}
                        active={person?.user_id === p.user_id}
                        onClick={() => pick(p)}
                        title={p.full_name}
                        sub={[p.code, p.position].filter(Boolean).join(" · ")}
                      />
                    ))
                  )}
                </div>
              )}
            </div>
          )}
          {person && (
              <select
                value={role}
                onChange={(e) => {
                  setRole(e.target.value);
                  setMonthsYear(null);
                  setPeriodTarget(null);
                }}
                onFocus={ui.focusOn}
                onBlur={ui.focusOff}
                title="Which of the person's steps to count"
                style={{ ...ui.field, padding: "0 10px", cursor: "pointer" }}
              >
                {ROLE_CHOICES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
          )}
        </div>
      </div>

      <div
        style={{
          padding: "0.45rem 1.1rem",
          fontSize: "0.68rem",
          color: t.ink3,
          borderBottom: `1px solid ${t.line}`,
        }}
      >
        Click a year to see its monthly breakdown. Each bar splits its number:
        Received by the year it was released, Released by the year it was received.
      </div>

      {error ? (
        <div role="alert" style={{ padding: "1rem 1.1rem", fontSize: "0.76rem", color: t.amberText }}>
          {error}
        </div>
      ) : loading && !periods ? (
        <div aria-busy="true" style={{ padding: "1.1rem" }}>
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} t={t} h={34} i={i} style={{ marginBottom: 16 }} />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div style={{ padding: "2rem 1.1rem", textAlign: "center", fontSize: "0.78rem", color: t.ink3 }}>
          No applications on record.
        </div>
      ) : (
        <div style={{ opacity: loading ? 0.5 : 1, transition: "opacity .15s" }}>
          <PeriodsTable
            periods={rows}
            mode="year"
            compact
            onOpen={openPeriod}
            onRowClick={(p) => setMonthsYear(p.key)}
            ui={ui}
            t={t}
          />
        </div>
      )}

      {monthsYear && (
        <YearMonthsModal
          year={monthsYear}
          userId={userId}
          role={roleParam}
          sources={SOURCES}
          docTypes={docParam}
          entryTypes={entryParam}
          personName={person ? person.full_name : allLabel(" · ")}
          darkMode={darkMode}
          blocked={!!periodTarget}
          onOpenList={openMonthPeriod}
          onClose={() => setMonthsYear(null)}
        />
      )}

      {periodTarget &&
        (() => {
          const { side, bucket, seg } = periodTarget;
          const sideWord =
            side === "received" ? "Received" : side === "released" ? "Released" : "Month";
          const listYear = periodTarget.year ?? "All";
          const label = periodTarget.year
            ? `${periodTarget.label} ${listYear}`
            : periodTarget.label;
          const listTitle =
            (side === "either" ? `Received or released in ${label}` : `${sideWord} in ${label}`) +
            (periodTarget.extra ? ` · ${periodTarget.extra.name}` : "");
          return (
            <EvaluatorRecordsModal
              kind="period"
              eyebrow={sideWord}
              iconName="calendar"
              title={listTitle}
              context={
                person ? null : allLabel(" · ")
              }
              loadKey={`period|${side}|${bucket}|${seg?.key ?? "all"}|${periodTarget.extra?.name ?? ""}|${userId ?? "all"}|${listYear}|${roleParam ?? ""}|${docParam ?? ""}|${entryParam ?? ""}`}
              loader={() =>
                getEvaluatorPeriodRecords({
                  user_id: userId,
                  side,
                  bucket,
                  year: listYear,
                  other_year: seg && seg.key !== "rest" ? seg.year : undefined,
                  other_month: seg && seg.key !== "rest" ? seg.month : undefined,
                  rest: seg?.key === "rest" ? true : undefined,
                  company_key: periodTarget.extra?.company_key,
                  drug_key: periodTarget.extra?.drug_key,
                  doc_type: periodTarget.extra?.doc_type,
                  page: 1,
                  page_size: 2000,
                  role: roleParam,
                  sources: SOURCES,
                  doc_types: docParam,
                  entry_types: entryParam,
                }).then((res) => (periodTarget.extra ? { ...res, name: listTitle } : res))
              }
              evaluator={who}
              colors={colors}
              darkMode={darkMode}
              onClose={() => setPeriodTarget(null)}
            />
          );
        })()}
    </div>
  );
}

function ResultRow({ t, onClick, title, sub, active = false }) {
  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()} // keep the input focused
      onClick={onClick}
      style={{
        display: "block",
        width: "100%",
        textAlign: "left",
        padding: "0.45rem 0.65rem",
        background: active ? t.blueSoft : "transparent",
        border: "none",
        borderRadius: 7,
        color: t.ink,
        cursor: "pointer",
      }}
      onMouseEnter={(e) => !active && (e.currentTarget.style.background = t.hover)}
      onMouseLeave={(e) => !active && (e.currentTarget.style.background = "transparent")}
    >
      <div style={{ fontSize: "0.76rem", fontWeight: 500 }}>{title}</div>
      {sub && <div style={{ fontSize: "0.64rem", color: t.ink3, marginTop: 1 }}>{sub}</div>}
    </button>
  );
}
