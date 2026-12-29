// src/components/tour/TourButton.jsx
// "How this page works": one round ? button floating in the bottom-right
// corner that opens the guided walkthrough of a page. Shared by every page.
//
// Use it on a page:
//   <TourButton steps={MY_STEPS} name="gmpQueue" label="FGMP Queue" darkMode={darkMode} />
// Optional: pick = something to choose first (see PageTour.jsx).
// Optional: onExit = run when the walkthrough closes (e.g. undo a sample it set up).
// `steps` = the page's steps (see PageTour.jsx for the step format; mark the
// page's parts with data-tour="..."). No steps = no button. `name` keeps the
// page's own record in this browser (visits, walkthrough used). The
// Monitoring tabs pass their tab key as the name (steps/monitoring/index.js).
//
// So people notice it, the button "pops out" its label ("How this page
// works") for about 6 seconds, then shrinks back to the ?. Per page (or tab):
//   - on entering the tab: every visit for the first 3 visits, then on the
//     first visit of each day (also after the tour has been used)
//   - after 2 and 5 minutes on the tab: only in the first 3 visits, and never
//     again once the tour of that tab has been opened
//   - on coming back to the browser tab after being away 30 seconds or more
// Minutes only count while the page is really in front of the user, and a
// pop waits while the tour or a popup is open. Every time the label is out
// (pop, hover, focus) the button shines; until the tab's tour has been opened
// it also hops. The rest of the time the corner is calm.
import { useCallback, useEffect, useRef, useState } from "react";
import PageTour, { TourStyles, openPopups } from "./PageTour";

const POP_MS = 6000; // how long the label stays out
const REMIND_AT = [120, 300]; // seconds on the tab: 2 and 5 minutes
const NEW_VISITS = 3; // visits that pop every time and get the reminders
const AWAY_S = 30; // away from the browser tab at least this long → pop on return
const SHINE_EVERY_S = 180; // the plain ? shines once every 3 minutes
const SHINE_MS = 1900; // one sweep of the shine

const FAB_CSS = `
.pt-fab {
  position: fixed; z-index: 850;
  height: 46px; min-width: 46px; padding: 0; border: none; border-radius: 23px;
  display: inline-flex; align-items: center; justify-content: flex-end;
  color: #fff; cursor: pointer; overflow: visible;
  font-family: -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;
  box-shadow: 0 8px 22px -6px rgba(24,119,242,.65), 0 2px 6px rgba(0,0,0,.18);
  transition: transform .15s, box-shadow .15s;
}
.pt-fab:hover, .pt-fab:focus-visible { transform: translateY(-2px); box-shadow: 0 12px 26px -6px rgba(24,119,242,.75), 0 2px 6px rgba(0,0,0,.2); }
.pt-fab:focus-visible { outline: 3px solid rgba(24,119,242,.45); outline-offset: 3px; }
.pt-fab-icon { width: 46px; height: 46px; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; font-size: 1.25rem; font-weight: 800; }
/* the label slides out to the left of the ? (on hover, keyboard focus, or a pop) */
.pt-fab-label {
  max-width: 0; overflow: hidden; white-space: nowrap; opacity: 0;
  font-size: .78rem; font-weight: 700; padding-left: 0;
  transition: max-width .35s ease, opacity .25s ease, padding .35s ease;
}
.pt-fab:hover .pt-fab-label, .pt-fab:focus-visible .pt-fab-label,
.pt-fab-open .pt-fab-label { max-width: 200px; opacity: 1; padding-left: 16px; }
/* Every time the label is out (a pop, hover, keyboard focus), not while dragged:
   - always: a streak of light slides across the button (shine)
   - tour of this tab not opened yet (.pt-fab-new): it also hops and sends
     out one soft wave */
.pt-fab-shine { position: absolute; inset: 0; border-radius: 23px; overflow: hidden; pointer-events: none; }
.pt-fab:is(.pt-fab-open, :hover, :focus-visible):not(.pt-fab-drag) .pt-fab-shine::after {
  content: ""; position: absolute; top: -20%; bottom: -20%; width: 40%; left: -50%;
  background: linear-gradient(100deg, transparent, rgba(255,255,255,.65), transparent);
  transform: skewX(-20deg); animation: pt-fab-shine 1.9s ease-in-out infinite;
}
@keyframes pt-fab-shine { 0% { left: -50%; } 60%, 100% { left: 120%; } }
/* the plain ? (label in) shines once every 3 minutes, a single sweep */
.pt-fab-blink:not(.pt-fab-drag) .pt-fab-shine::after {
  content: ""; position: absolute; top: -20%; bottom: -20%; width: 40%; left: -50%;
  background: linear-gradient(100deg, transparent, rgba(255,255,255,.65), transparent);
  transform: skewX(-20deg); animation: pt-fab-shine 1.9s ease-in-out 1;
}
.pt-fab-new:is(.pt-fab-open, :hover, :focus-visible):not(.pt-fab-drag) { animation: pt-fab-hop 1.8s ease-in-out infinite; }
.pt-fab-new:is(.pt-fab-open, :hover, :focus-visible):not(.pt-fab-drag)::before {
  content: ""; position: absolute; inset: 0; border-radius: 23px; z-index: -1;
  background: inherit; pointer-events: none; animation: pt-fab-wave 1.8s ease-out infinite;
}
@keyframes pt-fab-hop {
  0%, 100% { transform: translateY(0); } 12% { transform: translateY(-7px); } 22% { transform: translateY(0); }
  30% { transform: translateY(-3px); } 38% { transform: translateY(0); }
}
@keyframes pt-fab-wave { 0% { opacity: .45; transform: scale(1); } 60%, 100% { opacity: 0; transform: scale(1.5, 1.9); } }
/* being dragged: no lift or slide, follow the pointer at once */
.pt-fab { touch-action: none; }
.pt-fab-drag, .pt-fab-drag:hover { cursor: grabbing; transform: scale(1.06); transition: none; }
/* the small × that hides the button (shows after resting on it 1 second) */
.pt-fab-x {
  position: fixed; z-index: 851; width: 20px; height: 20px; padding: 0;
  border-radius: 50%; border: 1px solid rgba(0,0,0,.12);
  display: inline-flex; align-items: center; justify-content: center;
  font-size: .7rem; font-weight: 700; line-height: 1; cursor: pointer;
  box-shadow: 0 2px 6px rgba(0,0,0,.25);
  animation: pt-fab-x-in .18s ease-out;
}
.pt-fab-x:hover, .pt-fab-x:focus-visible { background: #ef4444 !important; color: #fff !important; border-color: #ef4444; }
.pt-fab-x:focus-visible { outline: 2px solid rgba(239,68,68,.45); outline-offset: 2px; }
@keyframes pt-fab-x-in { from { opacity: 0; transform: scale(.6); } to { opacity: 1; transform: scale(1); } }
@media print { .pt-fab, .pt-fab-x { display: none; } }
@media (prefers-reduced-motion: reduce) {
  .pt-fab, .pt-fab-label { transition: none; }
  .pt-fab, .pt-fab::before, .pt-fab-shine::after { animation: none !important; }
  .pt-fab-shine::after, .pt-fab::before { display: none; }
}
`;

// ── what this browser remembers per page (or Monitoring tab) ─────
// { visits, day: "YYYY-MM-DD" of the last visit, used: walkthrough opened once }
const recKey = (tab) => `pageTour:${tab}`;
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
function readRec(tab) {
  try {
    const rec = JSON.parse(localStorage.getItem(recKey(tab)) || "null");
    return rec || { visits: 0, day: null, used: false };
  } catch {
    return null; // storage blocked: behave as a first visit each time
  }
}
function writeRec(tab, rec) {
  try {
    localStorage.setItem(recKey(tab), JSON.stringify(rec));
  } catch {
    /* storage blocked: fine */
  }
}

// ── where the button sits: two spots only ────────────────────────
// "bottom" = bottom-right corner (the default), "top" = top-right, just under
// the top bar. The user drags it a little up or down and on letting go it
// snaps to the nearer spot. One choice for every page.
const SPOT_KEY = "pageTourFabSpot";
const EDGE = 22; // gap from the right edge / bottom edge
const FAB = 46; // button size
const DRAG_PX = 5; // moved less than this = a click, not a drag
const TOP_BAR = 56; // the app's top bar (Navbar.jsx: 55px + 1px border)
const TOP_GAP = 14; // gap under the top bar for the "top" spot
// the bottom offset of each spot (only `bottom` is used, so the move between
// the two spots can slide smoothly)
function spotBottom(spot) {
  if (spot !== "top") return EDGE;
  return Math.max(EDGE, window.innerHeight - TOP_BAR - TOP_GAP - FAB);
}
// ── hidden until the next login ──────────────────────────────────
// Resting the mouse on the button for 1 second shows a small ×; clicking it
// hides the button on THIS page (or Monitoring tab) only. The key holds the
// list of hidden pages (their `name`s). LoginPage.jsx removes the key on a
// successful login, so the button comes back everywhere.
const HIDE_KEY = "pageTourHidden";
const HIDE_AFTER_MS = 1000; // rest on the button this long for the × to show
const X_LEAVE_MS = 250; // time to move from the button onto the ×
function readHiddenList() {
  try {
    const v = JSON.parse(localStorage.getItem(HIDE_KEY) || "[]");
    return Array.isArray(v) ? v : []; // an old "1" (all pages) counts as none
  } catch {
    return [];
  }
}

function readSpot() {
  try {
    return localStorage.getItem(SPOT_KEY) === "top" ? "top" : "bottom";
  } catch {
    return "bottom";
  }
}

export function TourButton({ steps, name, label, darkMode, pick, onExit }) {
  const [open, setOpen] = useState(false);
  const [spot, setSpot] = useState(readSpot); // "bottom" | "top"
  const [dragPos, setDragPos] = useState(null); // { right, bottom } while dragging
  const [, setResized] = useState(0); // redraw on resize ("top" depends on height)
  const dragging = !!dragPos;
  const drag = useRef(null); // { x, y, right, bottom, moved }
  const justDragged = useRef(false);
  const [popped, setPopped] = useState(false); // the label is out
  const [used, setUsed] = useState(false); // this tab's tour was opened before: shine only
  const [blink, setBlink] = useState(false); // the 3-minute shine of the plain ?
  const poppedRef = useRef(false);
  poppedRef.current = popped;
  const openRef = useRef(false);
  openRef.current = open;
  const popTimer = useRef(null);
  const waitTimer = useRef(null);
  const rec = useRef(null); // this tab's record, for the reminders
  // the pages / tabs hidden until the next login; this one is hidden if listed
  const [hiddenList, setHiddenList] = useState(readHiddenList);
  const hidden = hiddenList.includes(name);
  const [showX, setShowX] = useState(false); // the × is out
  const xTimer = useRef(null); // the 1-second rest
  const xLeave = useRef(null); // the short wait after leaving the button / ×

  // resting on the button: the × comes out after 1 second. Leaving the
  // button (and not going onto the ×) puts it away and starts the count over.
  const restStart = () => {
    clearTimeout(xLeave.current);
    if (showX || drag.current) return;
    clearTimeout(xTimer.current);
    xTimer.current = setTimeout(() => setShowX(true), HIDE_AFTER_MS);
  };
  const restEnd = () => {
    clearTimeout(xTimer.current);
    clearTimeout(xLeave.current);
    xLeave.current = setTimeout(() => setShowX(false), X_LEAVE_MS);
  };
  const keepX = () => clearTimeout(xLeave.current);
  const hide = () => {
    clearTimeout(xTimer.current);
    clearTimeout(xLeave.current);
    setShowX(false);
    // read again first: another page may have been hidden since this one loaded
    const next = [...new Set([...readHiddenList(), name])];
    setHiddenList(next);
    try {
      localStorage.setItem(HIDE_KEY, JSON.stringify(next));
    } catch {
      /* storage blocked: hidden until this page is left */
    }
  };
  // a new page or tab: no × left out from the one before
  useEffect(() => {
    clearTimeout(xTimer.current);
    clearTimeout(xLeave.current);
    setShowX(false);
  }, [name]);
  useEffect(
    () => () => {
      clearTimeout(xTimer.current);
      clearTimeout(xLeave.current);
    },
    [],
  );

  // Pop the label out for POP_MS. If the tour or a popup is open, wait until
  // it is closed (checked every second).
  const pop = useCallback(() => {
    clearTimeout(waitTimer.current);
    const tryPop = () => {
      if (openRef.current || openPopups().length) {
        waitTimer.current = setTimeout(tryPop, 1000);
        return;
      }
      clearTimeout(popTimer.current);
      setPopped(true);
      popTimer.current = setTimeout(() => setPopped(false), POP_MS);
    };
    tryPop();
  }, []);

  // entering a tab: count the visit, pop on new visits or the day's first
  useEffect(() => {
    clearTimeout(popTimer.current);
    clearTimeout(waitTimer.current);
    setPopped(false);
    if (!steps) return undefined;
    const old = readRec(name) || { visits: 0, day: null, used: false };
    // the same visit counted again within a moment (React runs this twice
    // while developing) is not a new visit
    const again = old.at && Date.now() - old.at < 1500;
    const next = again
      ? old
      : { ...old, visits: (old.visits || 0) + 1, day: today(), at: Date.now(), prevDay: old.day };
    if (!again) writeRec(name, next);
    rec.current = next;
    setUsed(!!next.used);
    const firstToday = next.prevDay !== next.day;
    // a short wait so the tab has drawn before the label slides out
    const id = setTimeout(() => {
      if (next.visits <= NEW_VISITS || firstToday) pop();
    }, 600);
    return () => clearTimeout(id);
  }, [name, steps, pop]);

  // the 2 and 5 minute reminders, counting only time the page is in front
  useEffect(() => {
    if (!steps) return undefined;
    let seconds = 0;
    const id = setInterval(() => {
      if (document.visibilityState !== "visible") return; // paused while away
      seconds += 1;
      const r = rec.current;
      if (r && !r.used && r.visits <= NEW_VISITS && REMIND_AT.includes(seconds)) pop();
    }, 1000);
    return () => clearInterval(id);
  }, [name, steps, pop]);

  // every 3 minutes on the tab (only time the page is in front): the plain ?
  // shines once. Skipped when the label is out, or the tour / a popup is open.
  useEffect(() => {
    if (!steps) return undefined;
    let seconds = 0;
    let off;
    const id = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      seconds += 1;
      if (seconds % SHINE_EVERY_S !== 0) return;
      if (openRef.current || poppedRef.current || openPopups().length) return;
      setBlink(true);
      clearTimeout(off);
      off = setTimeout(() => setBlink(false), SHINE_MS + 100);
    }, 1000);
    return () => {
      clearInterval(id);
      clearTimeout(off);
      setBlink(false);
    };
  }, [name, steps]);

  // back to this browser tab (or the window) after a while away: pop
  useEffect(() => {
    if (!steps) return undefined;
    let awaySince = null;
    const onVis = () => {
      if (document.visibilityState === "hidden") awaySince = Date.now();
      else if (awaySince && Date.now() - awaySince >= AWAY_S * 1000) {
        awaySince = null;
        pop();
      } else awaySince = null;
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [name, steps, pop]);

  useEffect(
    () => () => {
      clearTimeout(popTimer.current);
      clearTimeout(waitTimer.current);
    },
    [],
  );

  // the "top" spot depends on the window height: redraw on resize
  useEffect(() => {
    const onResize = () => setResized((n) => n + 1);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  if (!steps || hidden) return null;

  // ── drag up or down; on letting go it snaps to the nearer spot ──
  const onPointerDown = (e) => {
    if (e.button !== 0) return;
    clearTimeout(xTimer.current); // pressing / dragging is not resting
    setShowX(false);
    drag.current = { y: e.clientY, bottom: spotBottom(spot), moved: false };
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const dy = e.clientY - d.y;
    if (!d.moved) {
      if (Math.abs(dy) < DRAG_PX) return;
      d.moved = true;
      setPopped(false); // the label would jump around while moving
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    // follows the pointer, but only along the right edge, between the spots
    const lo = spotBottom("bottom");
    const hi = spotBottom("top");
    setDragPos({ bottom: Math.min(Math.max(lo, d.bottom - dy), hi) });
  };
  const onPointerUp = (e) => {
    const d = drag.current;
    drag.current = null;
    if (!d || !d.moved) return; // a plain click: onClick opens the tour
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    justDragged.current = true; // the click that follows a drag is not a click
    const lo = spotBottom("bottom");
    const hi = spotBottom("top");
    const at = dragPos ? dragPos.bottom : d.bottom;
    const next = at - lo > (hi - lo) / 2 ? "top" : "bottom";
    setDragPos(null); // slides the rest of the way to the spot
    setSpot(next);
    try {
      localStorage.setItem(SPOT_KEY, next);
    } catch {
      /* storage blocked: it just won't be remembered */
    }
  };
  const onClick = () => {
    if (justDragged.current) {
      justDragged.current = false;
      return;
    }
    start();
  };

  const start = () => {
    clearTimeout(popTimer.current);
    clearTimeout(waitTimer.current);
    clearTimeout(xTimer.current);
    setShowX(false);
    setPopped(false);
    setOpen(true);
    setUsed(true); // from now on: shine only
    // used: no more 2/5-minute reminders on this tab (visit pops stay)
    const r = readRec(name) || rec.current || { visits: 1, day: today() };
    if (!r.used) {
      const next = { ...r, used: true };
      writeRec(name, next);
      rec.current = next;
    }
  };

  // A round ? floating in the bottom-right corner, over the page, so it takes
  // no room and nothing on the tab moves. It sits under popups (z-index 850;
  // the Monitoring popups use 900 and up), so it never covers a list or a
  // dialog.
  return (
    <>
      <TourStyles />
      <style>{FAB_CSS}</style>
      <button
        type="button"
        data-tour="tour-button"
        onClick={onClick}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerEnter={restStart}
        onPointerLeave={restEnd}
        className={`pt-fab${popped ? " pt-fab-open" : ""}${dragging ? " pt-fab-drag" : ""}${used ? "" : " pt-fab-new"}${blink && !popped ? " pt-fab-blink" : ""}`}
        aria-label={`How this page works: ${label}`}
        style={{
          right: `calc(${EDGE}px + env(safe-area-inset-right, 0px))`,
          bottom: dragPos ? dragPos.bottom : spotBottom(spot),
          // slides into its spot after a drag; follows the pointer at once while dragging
          transition: dragging
            ? "none"
            : "bottom .35s cubic-bezier(.65,0,.35,1), transform .15s, box-shadow .15s",
          background: darkMode ? "#2d88ff" : "#1877F2",
        }}
      >
        <span aria-hidden="true" className="pt-fab-shine" />
        <span className="pt-fab-label">How this page works</span>
        <span aria-hidden="true" className="pt-fab-icon">?</span>
      </button>
      {/* the × on the ?'s top-right corner (a separate button: a button can't
          hold another button); it hides the ? until the next login */}
      {showX && !open && !dragging && (
        <button
          type="button"
          className="pt-fab-x"
          onClick={hide}
          onPointerEnter={keepX}
          onPointerLeave={restEnd}
          aria-label="Hide the walkthrough button until you log in again"
          style={{
            right: `calc(${EDGE - 6}px + env(safe-area-inset-right, 0px))`,
            bottom: spotBottom(spot) + FAB - 14,
            background: darkMode ? "#3a3b3c" : "#fff",
            color: darkMode ? "#e4e6eb" : "#475569",
          }}
        >
          ✕
        </button>
      )}
      <PageTour
        key={name} // a fresh tour for each tab
        steps={steps}
        open={open}
        onClose={() => {
          setOpen(false);
          // undo anything the walkthrough set up on the page; never get stuck
          Promise.resolve()
            .then(() => onExit?.())
            .catch(() => {});
        }}
        pick={pick}
        darkMode={darkMode}
      />
    </>
  );
}
