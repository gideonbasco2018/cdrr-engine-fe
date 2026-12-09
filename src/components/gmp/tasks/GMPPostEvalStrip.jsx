// src/components/gmp/tasks/GMPPostEvalStrip.jsx
// Small "Post-Evaluation Status" summary for the FGMP Tasks page — sits on the
// right side of the step tabs. Same numbers as the card on the FGMP Dashboard
// (same endpoint); "See all" opens the same full list popup.
//
// One fixed-height line: two total pills (Returned to me / Moved forward) so the
// strip never grows however many steps there are. Hovering or tabbing to a pill
// shows its per-step breakdown.
import React, { useEffect, useLayoutEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { getGMPPostEvalStatusSummary } from "../../../api/dashboard";
import { POST_EVAL_GROUP_RETURNED, postEvalChipTone } from "../../dashboard/constants";
import { FONT } from "../shared/constants";

// The backend's "every return at once" bucket (see BUCKET_RETURNED in
// app/crud/gmp_post_eval_status.py). The "Returned to me" pill uses it as its
// filter key.
export const POST_EVAL_ALL_RETURNS = "returned";
// …and "everything that moved forward": what the "Moved forward" pill opens the
// See-all popup on (BUCKET_FORWARD in the same file / the popup).
export const POST_EVAL_ALL_FORWARD = "forward";
// …and the user's released applications: what the "Released" badge opens the
// See-all popup on (BUCKET_RELEASED in the popup / the backend).
export const POST_EVAL_RELEASED = "released";

// Motion for the strip, the "Showing …" note and the table rows on the Tasks
// page. Render once next to GQ_BUTTON_ANIM_CSS: <style>{GQ_POST_EVAL_ANIM_CSS}</style>
//   pills      → fade/slide in one after another when the numbers first load
//   active pill→ a ring bursts out once when it is picked; the ✕ pops in
//   count      → bumps whenever the number changes (key={count} remounts it)
//   loading    → the picked pill breathes while its list loads
//   tooltip    → the per-step breakdown eases in under the pill
//   note       → slides down under the tabs
//   rows       → rows that appear (filter change, page change) fade in
// "backwards" fill (not "both") so a finished animation never holds a transform
// — otherwise it would fight the hover lift from GQ_BUTTON_ANIM_CSS.
export const GQ_POST_EVAL_ANIM_CSS = `
@keyframes gqChipIn { from { opacity: 0; transform: translateY(5px) scale(.92); } to { opacity: 1; transform: none; } }
@keyframes gqRing { 0% { box-shadow: 0 0 0 0 currentColor; } 100% { box-shadow: 0 0 0 9px transparent; } }
@keyframes gqPopX { from { opacity: 0; transform: scale(0) rotate(-90deg); } to { opacity: 1; transform: none; } }
@keyframes gqBump { 0% { transform: scale(1); } 40% { transform: scale(1.45); } 100% { transform: scale(1); } }
@keyframes gqBusy { 0%, 100% { opacity: 1; } 50% { opacity: .5; } }
@keyframes gqNoteIn { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } }
@keyframes gqRowIn { from { opacity: 0; } to { opacity: 1; } }
/* Every state keeps gqChipIn first in its animation list: an animation that stays
   in the list (same name) is not restarted, so picking / un-picking a pill never
   replays the entrance. The stagger delay comes in through --gq-d. */
.gq-chip { animation: gqChipIn .3s cubic-bezier(.34,1.56,.64,1) var(--gq-d, 0ms) backwards; }
.gq-chip-on { animation: gqChipIn .3s cubic-bezier(.34,1.56,.64,1) var(--gq-d, 0ms) backwards, gqRing .55s ease-out 0ms; }
.gq-chip-busy { animation: gqChipIn .3s cubic-bezier(.34,1.56,.64,1) var(--gq-d, 0ms) backwards, gqBusy .8s ease-in-out 0ms infinite; }
.gq-chip-x { display: inline-block; animation: gqPopX .26s cubic-bezier(.34,1.56,.64,1) backwards; }
.gq-bump { display: inline-block; animation: gqBump .38s cubic-bezier(.34,1.56,.64,1); }
.gq-note-in { animation: gqNoteIn .24s ease-out backwards; }
.gq-tasks-page tbody tr { animation: gqRowIn .22s ease-out backwards; }
.gq-pe-wrap { display: inline-flex; flex-shrink: 0; }
/* The panel is drawn on <body> (a portal) and placed under the pill with
   position: fixed, so no card with overflow around the tabs can clip it. It starts
   right at the pill's bottom edge (the 8px of padding is part of it), so the mouse
   never crosses a gap and the panel stays open while it moves in. */
.gq-pe-panel {
  position: fixed; top: 0; left: 0; z-index: 1200; padding-top: 8px;
  opacity: 0; visibility: hidden; transform: translateY(-4px); pointer-events: none;
  transition: opacity .06s ease, transform .06s ease, visibility .06s;
}
.gq-pe-panel[data-open="true"] {
  opacity: 1; visibility: visible; transform: none; pointer-events: auto;
  transition: opacity .15s ease, transform .15s ease, visibility .15s;
}
.gq-pe-box {
  display: flex; flex-wrap: wrap; gap: 6px; width: max-content; max-width: min(420px, 90vw);
  border-radius: 12px; padding: 9px 10px; box-shadow: 0 8px 24px rgba(0,0,0,.22);
}
.gq-pe-hint { flex-basis: 100%; font-size: .62rem; font-weight: 500; opacity: .75; }
@media (prefers-reduced-motion: reduce) {
  .gq-chip, .gq-chip-on, .gq-chip-x, .gq-chip-busy, .gq-bump, .gq-note-in, .gq-tasks-page tbody tr { animation: none !important; }
  .gq-pe-panel { transition: none; }
}
`;

const sum = (items) => items.reduce((n, b) => n + b.count, 0);

const CHIP = {
  display: "inline-flex",
  alignItems: "center",
  gap: 4,
  fontSize: "0.66rem",
  fontWeight: 700,
  padding: "2px 8px",
  borderRadius: 99,
  whiteSpace: "nowrap",
  fontFamily: FONT,
};

// One total pill. Hovering it (or tabbing to it) opens a panel of one pill per
// step, and each of those is clickable too (`onPickItem(step)`).
//   `onClick` runs when the total pill itself is clicked; `toggle` makes it an
//   on/off button (aria-pressed, ring, ✕) — the "Returned to me" pill, which
//   filters the table. `activeStep` / `busyStep` mark the step pill whose filter
//   is on / loading. `open` / `setOpen` come from the strip, which keeps one panel
//   open at a time (opening one closes the other at once).
function SummaryPill({
  icon, label, items, background, color, onClick, toggle, on, busy, delay, panelAlign, hint,
  isReturn, onPickItem, activeStep, busyStep, colors, open, setOpen,
}) {
  const total = sum(items);
  const closeTimer = useRef(null);
  // After a click inside the panel it stays shut until the mouse has left and
  // come back, so the panel never hangs over the table the click just changed.
  const quiet = useRef(false);

  const show = () => {
    clearTimeout(closeTimer.current);
    if (!quiet.current) setOpen(true);
  };
  const hide = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpen(false), 120);
  };
  useEffect(() => () => clearTimeout(closeTimer.current), []);

  // Put the panel under the pill, then slide it sideways so it stays inside the
  // window (this strip sits at the right edge of the page). Redone on scroll and
  // resize while it is open.
  const btnRef = useRef(null);
  const panelRef = useRef(null);
  const place = useCallback(() => {
    const btn = btnRef.current, el = panelRef.current;
    if (!btn || !el) return;
    const b = btn.getBoundingClientRect();
    const w = el.offsetWidth;
    let left = panelAlign === "right" ? b.right - w : b.left;
    left = Math.max(8, Math.min(left, window.innerWidth - 8 - w));
    el.style.top = `${b.bottom}px`;
    el.style.left = `${left}px`;
  }, [panelAlign]);
  useLayoutEffect(() => {
    if (!open) return undefined;
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, items.length, place]);

  return (
    <span
      className="gq-pe-wrap"
      onMouseEnter={show}
      onMouseLeave={() => { quiet.current = false; hide(); }}
      onFocus={show}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) hide(); }}
      onKeyDown={(e) => { if (e.key === "Escape") { setOpen(false); } }}
    >
      <button
        ref={btnRef}
        type="button"
        className={`gq-chip gq-pe-pill${on ? " gq-chip-on" : ""}${busy ? " gq-chip-busy" : ""}`}
        aria-pressed={toggle ? !!on : undefined}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={`${label} ${total}. ${hint}`}
        onClick={() => { quiet.current = true; setOpen(false); onClick?.(); }}
        style={{
          ...CHIP,
          gap: 6,
          fontSize: "0.72rem",
          padding: "3px 11px",
          background,
          color,
          border: `1.5px solid ${on ? color : "transparent"}`,
          boxShadow: on ? `0 0 0 2px ${color}33` : "none",
          cursor: busy ? "progress" : "pointer",
          "--gq-d": `${delay}ms`,
        }}
      >
        <span aria-hidden="true">{icon}</span>
        {label}
        <b className="gq-bump" key={total} style={{ fontVariantNumeric: "tabular-nums", fontWeight: 800 }}>
          {total}
        </b>
        {on && (
          <span className="gq-chip-x" aria-hidden="true" style={{ fontWeight: 800 }}>
            ✕
          </span>
        )}
      </button>

      {createPortal(
      <span
        ref={panelRef}
        className="gq-pe-panel gq-anim"
        data-open={open}
        role="group"
        aria-label={`${label} by step`}
      >
        <span
          className="gq-pe-box"
          style={{
            background: colors.cardBg,
            border: `1px solid ${colors.cardBorder}`,
            color: colors.textTertiary,
            fontFamily: FONT, // the panel lives on <body>, outside the page's font
          }}
        >
          {items.map((b) => {
            const tone = postEvalChipTone(b.step, isReturn);
            const isOn = activeStep === b.step;
            const isBusy = busyStep === b.step;
            const chipColor = tone.color ?? colors.textTertiary;
            return (
              <button
                key={b.step}
                type="button"
                className={`${isOn ? "gq-chip-on" : ""}${isBusy ? " gq-chip-busy" : ""}`}
                aria-pressed={isReturn ? isOn : undefined}
                tabIndex={open ? 0 : -1}
                title={
                  isReturn
                    ? isOn ? "Click to show all tasks again" : `Show only "${b.step}" in the table`
                    : `See the applications that moved forward to "${b.step}"`
                }
                onClick={() => { quiet.current = true; setOpen(false); onPickItem?.(b.step); }}
                style={{
                  ...CHIP,
                  background: tone.background ?? colors.badgeBg,
                  color: chipColor,
                  border: `1.5px solid ${isOn ? chipColor : "transparent"}`,
                  boxShadow: isOn ? `0 0 0 2px ${chipColor}33` : "none",
                  cursor: isBusy ? "progress" : "pointer",
                }}
              >
                {tone.icon} {b.step}{" "}
                <b style={{ fontVariantNumeric: "tabular-nums", fontWeight: 800 }}>{b.count}</b>
                {isOn && (
                  <span className="gq-chip-x" aria-hidden="true" style={{ marginLeft: 2, fontWeight: 800 }}>
                    ✕
                  </span>
                )}
              </button>
            );
          })}
          <span className="gq-pe-hint">{hint}</span>
        </span>
      </span>,
      document.body,
      )}
    </span>
  );
}

// `refreshKey` — change it (e.g. pass the tasks array) to re-fetch the numbers
// after the user forwards or claims something.
// `onPickReturn(POST_EVAL_ALL_RETURNS)` / `activeReturn` / `busyReturn` — the
// "Returned to me" pill filters the Tasks table to every return (see
// GMPTasksPage). `onOpenForward()` — the "Moved forward" pill opens the See-all
// list (those applications are with other people, so the Tasks table cannot
// show them).
export default function GMPPostEvalStrip({
  colors, refreshKey, onSeeAll, onPickReturn, activeReturn, busyReturn, onOpenForward, onOpenReleased,
}) {
  const [breakdown, setBreakdown] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  // Released applications the user worked on (each counted once) — see
  // get_released_count in app/crud/gmp_post_eval_status.py.
  const [released, setReleased] = useState(0);
  // Which hover panel is open: "returned" | "forward" | null.
  const [openPanel, setOpenPanel] = useState(null);
  const panelState = (key) => ({
    open: openPanel === key,
    setOpen: (v) => setOpenPanel((cur) => (v ? key : cur === key ? null : cur)),
  });

  const load = useCallback(async () => {
    setError(false);
    try {
      const summary = await getGMPPostEvalStatusSummary();
      setBreakdown(summary?.breakdown ?? []);
      setReleased(summary?.released ?? 0);
    } catch (e) {
      console.error("Failed to load Post-Evaluation Status", e);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const returned = breakdown.filter((b) => b.group === POST_EVAL_GROUP_RETURNED);
  const forward = breakdown.filter((b) => b.group !== POST_EVAL_GROUP_RETURNED);

  // If what the filter is on runs out (the last return was handled — for the
  // total pill, every return; for a step pill, that step's), clear the filter —
  // otherwise there would be no pill left to click it off. Picking the active
  // key again is the "clear" toggle.
  useEffect(() => {
    if (loading || error || !activeReturn || !onPickReturn) return;
    const stillThere =
      activeReturn === POST_EVAL_ALL_RETURNS
        ? returned.length > 0
        : returned.some((b) => b.step === activeReturn);
    if (!stillThere) onPickReturn(activeReturn);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [breakdown, loading, error, activeReturn]);

  const filterOn = activeReturn === POST_EVAL_ALL_RETURNS;

  return (
    <div
      data-tour="gt-posteval"
      style={{
        display: "flex",
        alignItems: "center",
        flexWrap: "nowrap", // one line, always
        gap: 10,
        padding: "4px 10px",
        borderRadius: 10,
        border: `1px solid ${colors.cardBorder}`,
        background: colors.pageBg,
        fontFamily: FONT,
        minWidth: 0,
        maxWidth: "100%",
        whiteSpace: "nowrap",
      }}
    >
      <span
        style={{
          fontSize: "0.72rem",
          fontWeight: 700,
          color: colors.textPrimary,
          whiteSpace: "nowrap",
        }}
      >
        Post-Evaluation
      </span>

      {loading ? (
        <span style={{ fontSize: "0.68rem", color: colors.textTertiary }}>Loading…</span>
      ) : error ? (
        <span style={{ fontSize: "0.68rem", color: "#e02020" }}>
          ⚠ Couldn't load{" "}
          <button
            onClick={load}
            style={{
              background: "none",
              border: "none",
              color: "#2196F3",
              cursor: "pointer",
              fontSize: "0.68rem",
              fontWeight: 600,
              fontFamily: FONT,
              padding: 0,
            }}
          >
            Retry
          </button>
        </span>
      ) : breakdown.length === 0 && released === 0 ? (
        <span style={{ fontSize: "0.68rem", color: colors.textTertiary }}>
          Nothing waiting on another step.
        </span>
      ) : (
        <>
          {returned.length > 0 && (
            <SummaryPill
              {...panelState("returned")}
              icon="↩"
              label="Returned to me"
              items={returned}
              background="#0f766e"
              color="#fff"
              toggle
              on={filterOn}
              busy={busyReturn === POST_EVAL_ALL_RETURNS}
              onClick={() => onPickReturn?.(POST_EVAL_ALL_RETURNS)}
              delay={0}
              panelAlign="left"
              isReturn
              onPickItem={(step) => onPickReturn?.(step)}
              activeStep={activeReturn}
              busyStep={busyReturn}
              hint={filterOn ? "Click the pill to show all tasks again" : "Click a pill to show only those in the table"}
              colors={colors}
            />
          )}
          {forward.length > 0 && (
            <SummaryPill
              {...panelState("forward")}
              icon="➜"
              label="Moved forward"
              items={forward}
              background="rgba(245,158,11,0.18)"
              color="#d9791a"
              onClick={() => onOpenForward?.(POST_EVAL_ALL_FORWARD)}
              delay={55}
              panelAlign="right"
              onPickItem={(step) => onOpenForward?.(step)}
              hint="Click a pill to open that list"
              colors={colors}
            />
          )}
          {released > 0 && (
            // Applications you worked on that have been released, each counted
            // once however many steps or times you handled it. Click: the list.
            <button
              type="button"
              className="gq-chip gq-pe-released"
              title="Released applications you worked on (each counted once). Click to see the list."
              aria-label={`Released ${released}. Applications you worked on that are released, each counted once. Click to see the list.`}
              onClick={() => onOpenReleased?.(POST_EVAL_RELEASED)}
              style={{
                ...CHIP,
                gap: 6,
                fontSize: "0.72rem",
                padding: "3px 11px",
                flexShrink: 0,
                background: "rgba(16,185,129,0.16)",
                color: "#0d9a6b",
                border: "1.5px solid transparent",
                cursor: "pointer",
                "--gq-d": "110ms",
              }}
            >
              <span aria-hidden="true">✔</span>
              Released
              <b className="gq-bump" key={released} style={{ fontVariantNumeric: "tabular-nums", fontWeight: 800 }}>
                {released}
              </b>
            </button>
          )}
        </>
      )}

      <button
        onClick={onSeeAll}
        style={{
          background: "none",
          border: "none",
          color: "#2196F3",
          fontSize: "0.72rem",
          fontWeight: 600,
          fontFamily: FONT,
          cursor: "pointer",
          padding: 0,
          whiteSpace: "nowrap",
          flexShrink: 0,
        }}
      >
        See all
      </button>
    </div>
  );
}
