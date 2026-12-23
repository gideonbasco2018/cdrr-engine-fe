// src/components/tour/PageTour.jsx
// Shared by every Monitoring tab: MonitoringPage opens it with the steps of
// the tab that is open (see ./index.js). A step whose part is not on the page
// when the tour opens is skipped.
// A guided tour of a page: the screen dims, one section at a time is lit up
// (a "spotlight") and a card next to it says what it shows, what to click and
// how its numbers are counted. Next / Back / Esc / arrow keys move through it.
//
// steps = [{ target, title, body, tips?, counted?, action?, section? }]
//   target  : the data-tour value of the element to light up (none = a card in
//             the middle of the screen, e.g. the welcome step)
//   body    : what the section shows, in plain words
//   tips    : what to click (a short list)
//   counted : how the numbers are counted (for supervisors), shown in a box
//   action  : "click" | "hover" | "type" | "pick": this step shows one control
//             (a button, a chart, a row ...) and how to use it. The control
//             gets a pulsing outline, and the step is skipped when the control
//             is not on the page (e.g. a box only some users have).
//   section : the section a control belongs to (shown above the title)
//   tryIt   : true = a "Try it" button: the tour steps aside, the real thing
//             is clicked (the part itself, or the first thing in it with a
//             pointer cursor, or `trySelector` inside it), and the tour comes
//             back when the popup that opened is closed (or with "Back to
//             tour"). Never on parts whose click downloads a file.
//   inside  : { title, steps, close?: "popup" | "menu", label? } = a "Show me
//             inside" button: the walkthrough clicks the part (like Try it),
//             waits for the popup or menu it opens, then walks through
//             `steps` over it (parts marked with data-tour inside the popup;
//             parts not there are left out). At the end, or with "Back to the
//             page", it closes the popup (close "popup": Esc, then a click on
//             its backdrop; "menu": a click outside it) and comes back to this
//             step.
// Sections and controls are marked in the page with data-tour="<target>".
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const PAD = 8; // space between a section and the edge of its spotlight
// how long the highlight takes to glide to the next part: not slow, not snappy
const GLIDE_MS = 450;
// when the page also has to scroll, the move takes a little longer so the
// highlight can reshape along with the scroll (not too slow)
const GLIDE_SCROLL_MS = 600;
// eases in and out (like cubic-bezier(.65,0,.35,1)), for moves drawn frame by frame
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
// the spotlight for a part's box: the part plus a little room, kept on screen
// and never past the edges of the area where the part can be seen, so it
// can't spill over the app's top bar or the side menu
function spotFor(rect) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const a = rect.area || { top: 0, left: 0, bottom: vh, right: vw };
  const top = Math.max(a.top + 2, 4, rect.top - PAD);
  const bottom = Math.min(a.bottom - 2, vh - 4, rect.top + rect.height + PAD);
  const left = Math.max(a.left + 2, 4, rect.left - PAD);
  const right = Math.min(a.right - 2, vw - 4, rect.left + rect.width + PAD);
  return { top, left, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
}

// A step with fitCard is a big part of the page that can leave no room for the
// card. dockWidth: if the strip left of it (over the side menu) is wide enough,
// the card goes there, this wide, and the whole part stays lit (0 = no). Only
// the strip's width decides, never the part's height or where it sits, so all
// such steps behave the same, short list or long.
const DOCK_MIN = 180;
function dockWidth(el, fit) {
  if (!fit || !el) return 0;
  const room = boxOf(el).left - PAD - 16;
  return room >= DOCK_MIN ? Math.min(CARD_W, room) : 0;
}
// With no such strip (side menu folded, a phone, a popup near the edge), the
// part is lit only as far as leaves room for the card under it.
function fitSpot(spot, fit, cardH, docked) {
  if (!fit || docked) return spot;
  const room = window.innerHeight - spot.top - GAP - cardH - 14;
  return spot.height > room && room >= 120 ? { ...spot, height: room } : spot;
}

// Which side of the part the card goes: below, else above, else to the
// right, else to the left (it may sit over the side menu), else
// the bottom-right corner (a part too big to fit the card around it).
function pickSide(spot, cardH, area) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const minLeft = 12; // the screen edge (the side menu is fine to cover)
  if (spot.top + spot.height + GAP + cardH < vh - 12) return "below";
  if (spot.top - GAP - cardH > 12) return "above";
  if (spot.left + spot.width + GAP + CARD_W < vw - 12) return "right";
  if (spot.left - GAP - CARD_W > minLeft) return "left";
  return "corner";
}

// does the card still fit on this side (without covering the part)?
function cardFits(side, spot, cardH, area) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const minLeft = 12; // the screen edge (the side menu is fine to cover)
  switch (side) {
    case "below":
      return spot.top + spot.height + GAP + cardH < vh - 12;
    case "above":
      return spot.top - GAP - cardH > 12;
    case "right":
      return spot.left + spot.width + GAP + CARD_W < vw - 12;
    case "left":
      return spot.left - GAP - CARD_W > minLeft;
    default:
      return false; // "corner" is only the last resort: try the others again
  }
}

// the card's spot on a given side, always kept fully on screen
function cardAt(side, spot, cardH) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const clampTop = (t) => Math.max(12, Math.min(t, vh - cardH - 12));
  const clampLeft = (l) => Math.max(16, Math.min(l, vw - CARD_W - 16));
  switch (side) {
    case "below":
      return { top: clampTop(spot.top + spot.height + GAP), left: clampLeft(spot.left) };
    case "above":
      return { top: clampTop(spot.top - GAP - cardH), left: clampLeft(spot.left) };
    case "right":
      return { top: clampTop(spot.top), left: clampLeft(spot.left + spot.width + GAP) };
    case "left":
      return { top: clampTop(spot.top), left: clampLeft(spot.left - GAP - CARD_W) };
    default:
      return { top: vh - cardH - 20, left: vw - CARD_W - 24 };
  }
}

const lerpBox = (a, b, e) => {
  const out = {};
  for (const k of Object.keys(b)) out[k] = a[k] == null ? b[k] : a[k] + (b[k] - a[k]) * e;
  return out;
};
const ACTION_COLOR = "#f59e0b"; // the outline of a control to use (amber)
const CARD_W = 360;
const WELCOME_W = 480; // the first card is bigger: "you are starting a tour"
const GAP = 14; // space between the spotlight and the card

const TOUR_CSS = `
@keyframes pt-in { from { opacity: 0; transform: translateY(8px) scale(.98); } to { opacity: 1; transform: none; } }
@keyframes pt-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes pt-ring { 0% { box-shadow: 0 0 0 0 rgba(24,119,242,.45); } 100% { box-shadow: 0 0 0 14px rgba(24,119,242,0); } }
@keyframes pt-halo { 0% { opacity: .9; transform: scale(1); } 100% { opacity: 0; transform: scale(1.06); } }
/* a control to use: its outline breathes (a soft glow that grows and fades)
   and rings ripple out of it, one after another */
@keyframes pt-breathe {
  0%, 100% { box-shadow: 0 0 0 0 rgba(245,158,11,.55), 0 0 10px 2px rgba(245,158,11,.35); }
  50%      { box-shadow: 0 0 0 6px rgba(245,158,11,.18), 0 0 22px 8px rgba(245,158,11,.45); }
}
@keyframes pt-ripple {
  0%   { opacity: .85; transform: scale(1); }
  100% { opacity: 0; transform: scale(1.18); }
}
.pt-breathe { animation: pt-breathe 1.6s ease-in-out infinite; }
.pt-ripple { animation: pt-ripple 1.8s cubic-bezier(.2,.6,.3,1) infinite; }
.pt-card { animation: pt-in .28s cubic-bezier(.2,.75,.2,1) both; position: relative; }
/* a new step's text: a short fade and lift, a touch after the move starts */
@keyframes pt-swap { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
.pt-swap { animation: pt-swap .3s ease-out .08s both; }
/* (the highlight is always drawn: on the welcome card it is a closed point in
   the middle of the screen, and it opens out of there; no fade, so the page
   never flashes undimmed between the cards) */
.pt-x { position: absolute; z-index: 2; top: 10px; right: 10px; width: 28px; height: 28px; border: none; border-radius: 8px; background: transparent; font-size: 1.15rem; line-height: 1; cursor: pointer; }
.pt-x:hover { background: rgba(127,127,127,.14); }
.pt-link { display: inline-flex; align-items: center; gap: 5px; padding: 0; border: none; background: none; font: inherit; font-size: .74rem; font-weight: 600; cursor: pointer; }
.pt-link:hover { text-decoration: underline; }
.pt-x:focus-visible, .pt-link:focus-visible { outline: 2px solid #1877F2; outline-offset: 2px; }
@keyframes pt-reveal { from { opacity: 0; transform: translateY(-3px); } to { opacity: 1; transform: none; } }
.pt-reveal { animation: pt-reveal .2s ease-out both; }
/* the legend's sample boxes: the same outlines the tour draws */
.pt-sample { width: 34px; height: 22px; border-radius: 6px; flex-shrink: 0; }
.pt-sample-action { animation: pt-breathe 1.6s ease-in-out infinite; }
.pt-shade { animation: pt-fade .25s ease-out both; }
.pt-pulse { animation: pt-ring 1.8s ease-out infinite; }
/* a control to use: a ring keeps growing out of its outline */
.pt-halo { animation: pt-halo 1.4s ease-out infinite; }
/* progress line: a piece fills left to right (empties on Back) */
.pt-seg-fill { height: 100%; transition: width .55s ease-out; }
@media (prefers-reduced-motion: reduce) {
  .pt-card, .pt-shade, .pt-pulse, .pt-halo, .pt-breathe, .pt-ripple, .pt-reveal, .pt-sample-action, .pt-swap, .pt-spot { animation: none !important; }
  .pt-spot, .pt-card, .pt-seg-fill { transition: none !important; }
}
`;

export function TourStyles() {
  return <style>{TOUR_CSS}</style>;
}

const findTarget = (key) =>
  key ? document.querySelector(`[data-tour="${key}"]`) : null;

// The box of a lit part. A table row's own box is always as wide as the
// whole table (also under cells from the row above), so for a row it runs
// from its first cell to its last one instead.
function boxOf(el) {
  const r = el.getBoundingClientRect();
  if (el.tagName !== "TR" || !el.cells.length) return r;
  const a = el.cells[0].getBoundingClientRect();
  const b = el.cells[el.cells.length - 1].getBoundingClientRect();
  const left = Math.min(a.left, b.left);
  const right = Math.max(a.right, b.right);
  return { top: r.top, bottom: r.bottom, height: r.height, left, right, width: right - left };
}

// The part of the screen where `el` can actually be seen: the screen, cut
// down by every box around it that hides what scrolls out of it (the page's
// content area starts below the app's top bar, so something scrolled above
// that edge is hidden even though it is still "on screen").
function visibleArea(el) {
  let top = 0;
  let left = 0;
  let bottom = window.innerHeight;
  let right = window.innerWidth;
  for (let p = el?.parentElement; p && p !== document.body; p = p.parentElement) {
    const cs = getComputedStyle(p);
    if (/(auto|scroll|hidden|clip)/.test(cs.overflowY + cs.overflowX)) {
      const r = p.getBoundingClientRect();
      top = Math.max(top, r.top);
      left = Math.max(left, r.left);
      bottom = Math.min(bottom, r.bottom);
      right = Math.min(right, r.right);
    }
  }
  return { top, left, bottom, right };
}

// Scroll by `delta` pixels so `el` moves up (delta > 0) or down. Uses the
// outermost box around it that still has room to scroll that way (the page
// itself when it can), because scrolling an inner box does not move a row
// that is "sticky" inside it. Returns false when nothing can scroll.
function scrollBy(el, delta) {
  const boxes = [];
  for (let p = el.parentElement; p; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY;
    if ((oy === "auto" || oy === "scroll") && p.scrollHeight > p.clientHeight) boxes.push(p);
  }
  const page = document.scrollingElement || document.documentElement;
  boxes.push(page);
  for (let k = boxes.length - 1; k >= 0; k--) {
    const b = boxes[k];
    const room = delta > 0 ? b.scrollHeight - b.clientHeight - b.scrollTop : b.scrollTop;
    if (room > 1) {
      b.scrollBy({ top: Math.sign(delta) * Math.min(Math.abs(delta), room), behavior: "smooth" });
      return true;
    }
  }
  return false;
}

// ── "Try it": click the real thing, then come back ──────────────
// The element to click inside a step's part: `trySelector` when the step
// gives one, else the part itself or the first thing in it that shows a
// pointer cursor (a tile, a row, a number, a button).
function findClickable(root, selector) {
  if (!root) return null;
  if (selector) return root.querySelector(selector);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
  const pointer = (el) => !!el && getComputedStyle(el).cursor === "pointer";
  let n = root;
  let first = null; // the old pick: the first thing with a hand cursor at all
  for (let k = 0; n && k < 3000; k++, n = walker.nextNode()) {
    const r = n.getBoundingClientRect();
    if (!(r.width > 0 && r.height > 0) || !pointer(n)) continue;
    first = first || n;
    // A hand cursor only passed down from around it (e.g. a row you can
    // double-click) doesn't make a cell clickable: keep looking inside it
    // for its own button. Real buttons and links always count.
    const own = !pointer(n.parentElement) || n.matches("button, a[href], [role='button']");
    if (own) return n;
  }
  return first;
}

// Popups in this app are boxes fixed over the screen (most set it inline).
// A "popup" here = a fixed box at least 40% of the screen wide, not part of
// the tour itself. Used to see when the popup opened by "Try it" closes.
export function openPopups() {
  const minW = window.innerWidth * 0.4;
  return Array.from(document.querySelectorAll('[style*="position: fixed"]')).filter(
    (el) => !el.closest("[data-pt-ui]") && el.getBoundingClientRect().width >= minW,
  );
}

// resolves once ok() is true, or after ms
function waitFor(ok, ms) {
  return new Promise((resolve) => {
    const t0 = performance.now();
    const tick = () => (ok() || performance.now() - t0 > ms ? resolve() : setTimeout(tick, 80));
    tick();
  });
}

// one row of the welcome card's legend: a sample box with the real outline
function LegendRow({ c, label, kind }) {
  const action = kind === "action";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: "0.78rem", color: c.ink }}>
      <span
        aria-hidden="true"
        className={`pt-sample${action ? " pt-sample-action" : ""}`}
        style={{
          border: `2px solid ${action ? ACTION_COLOR : "#1877F2"}`,
          background: action ? "rgba(245,158,11,0.10)" : "rgba(24,119,242,0.08)",
        }}
      />
      {label}
    </div>
  );
}

// a small keyboard key
function Key({ c, children }) {
  return (
    <kbd
      style={{
        display: "inline-block",
        minWidth: 16,
        padding: "0 4px",
        border: `1px solid ${c.line}`,
        borderBottomWidth: 2,
        borderRadius: 4,
        fontFamily: "inherit",
        fontSize: "0.66rem",
        lineHeight: "15px",
        textAlign: "center",
        color: c.ink,
      }}
    >
      {children}
    </kbd>
  );
}

const ACTIONS = {
  click: { icon: "👆", label: "Clickable" },
  hover: { icon: "🖱️", label: "Point with the mouse" },
  type: { icon: "⌨️", label: "Type" },
  pick: { icon: "☑️", label: "Choose" },
};

// pick (optional) = a page that needs something chosen before there is
// anything to walk: { needed(), done(), focus(), text, resumeAt }. When
// needed(), "Begin Walkthrough" steps aside (a small pill says `text`) until
// done(), then the walk goes on at the step whose target is `resumeAt`.
export default function PageTour({ steps: allSteps, open, onClose, darkMode, startAt = 0, pick }) {
  const [waiting, setWaiting] = useState(false); // stepped aside for `pick`
  const pickRef = useRef(pick);
  pickRef.current = pick;
  const [i, setI] = useState(startAt);
  const [steps, setSteps] = useState(allSteps);
  const [rect, setRect] = useState(null); // the lit section, in screen pixels
  const [cardH, setCardH] = useState(260);
  const [showCounted, setShowCounted] = useState(false); // "How it's counted" open
  const [glide, setGlide] = useState(false); // the highlight is moving to a new part
  // the move to a new part, done frame by frame: { spotFrom, cardFrom, t0, dur }
  const morph = useRef(null);
  const shown = useRef({ spot: null, card: null }); // what was last drawn
  const side = useRef(null); // the card's side of the part, kept for the step
  const [, setFrame] = useState(0); // a redraw, for moves with nothing to measure
  // "Try it": the tour steps aside while the real popup is open
  const [trying, setTrying] = useState(false);
  const [tryOpened, setTryOpened] = useState(false); // a popup did open
  const tryBase = useRef(new Set()); // popups already open before the click
  const cardRef = useRef(null);
  // "Show me inside": the walks over popups / menus the walkthrough opened,
  // one level per opening (page → Actions menu → the popup an action opens).
  // Each: { title, steps, parent: the step to come back to, close, base, reopen }
  const [levels, setLevels] = useState([]);
  const inner = levels.length ? levels[levels.length - 1] : null; // the one walked now
  const outer = levels.length > 1 ? levels[levels.length - 2] : null; // the one under it
  const [opening, setOpening] = useState(false); // waiting for it to open
  const [openFailed, setOpenFailed] = useState(false); // "Open it" opened nothing
  const list = inner ? inner.steps : steps; // the steps being walked now
  const step = list[i];
  // the first card, with nothing to light up, gets the short welcome layout
  const welcome = !inner && i === 0 && !step?.target;
  // the welcome card is not counted: "1 of N" starts at the first real step,
  // and the progress line has one piece per real step
  const skip = !inner && !list[0]?.target ? 1 : 0;
  const total = list.length - skip;
  const pos = i - skip + 1; // 0 on the welcome card
  // where the line was before this step, so the pieces in between fill (or
  // empty) one after another; a new list (opening a popup walk) starts at 0
  const segPrev = useRef({ list, pos: 0 });
  const prevPos = segPrev.current.list === list ? segPrev.current.pos : 0;
  useEffect(() => {
    segPrev.current = { list, pos };
  }, [list, pos]);
  // why this step's "Show me inside" can't be used right now (null = it can)
  const insideOff = (step?.target && step.inside?.unavailable?.()) || null;

  // on opening: leave out every part that is not on the page right now (a box
  // only some users have, the other inner tab of a page, a list not loaded
  // yet). Steps with no target (welcome, notes) always stay, and so do steps
  // with a `before`: it may bring their part on screen (e.g. a sample), and
  // goTo() skips them if it doesn't.
  useEffect(() => {
    if (!open) return;
    setSteps(allSteps.filter((s) => !s.target || s.before || findTarget(s.target)));
    setWaiting(false);
    setI(startAt);
    setLevels([]);
    setOpening(false);
  }, [open, startAt, allSteps]);

  // where the section is on screen right now
  const measure = useCallback(() => {
    const el = findTarget(step?.target);
    if (!el) {
      setRect(null);
      return;
    }
    const r = boxOf(el);
    setRect({ top: r.top, left: r.left, width: r.width, height: r.height, area: visibleArea(el), of: step?.target });
  }, [step]);

  // Moving to another part:
  //   1. scroll it into view (only when it isn't comfortably on screen)
  //   2. at the same time, the highlight and the card move and reshape from
  //      where they were to where the part is RIGHT NOW, frame by frame, so
  //      they travel along with the scroll (eased in and out)
  //   3. keep watching until the scroll has stopped (and fix a short stop)
  // After that, normal scrolling makes the highlight follow at once.
  useEffect(() => {
    if (!open) {
      // closed: the next opening starts fresh, not from the old spot
      morph.current = null;
      shown.current = { spot: null, card: null };
      return undefined;
    }
    const el = findTarget(step?.target);
    if (!el) {
      // a card with no part (the welcome card, e.g. after Back): the
      // highlight closes into the middle and the card slides there too,
      // drawn frame by frame like any other move
      setRect(null);
      const calm0 = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      const t = performance.now();
      const d = calm0 ? 0 : GLIDE_MS;
      morph.current = { spotFrom: shown.current.spot, cardFrom: shown.current.card, t0: t, dur: d, cardT0: t, cardDur: d };
      setGlide(true);
      let raf0;
      const tick = () => {
        if (performance.now() - t < d) {
          setFrame((n) => n + 1); // redraw this frame
          raf0 = requestAnimationFrame(tick);
        } else {
          morph.current = null;
          setGlide(false);
          setFrame((n) => n + 1);
        }
      };
      raf0 = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(raf0);
    }
    const r0 = boxOf(el);
    const a0 = visibleArea(el); // the edges that count (not just the screen's)
    const vh = a0.bottom - a0.top;
    const cardNow = cardRef.current?.offsetHeight || cardH;
    // (a fitCard part also goes to the top when the card would not fit beside it)
    const tall = r0.height > vh * 0.7 || (!!step.fitCard && r0.height > vh - cardNow - GAP - 50);
    const inView = tall
      // (a tall fitCard part always goes right to the top, to show all it can)
      ? r0.top >= a0.top && r0.top < a0.top + (step.fitCard ? 40 : vh * 0.4)
      : r0.top >= a0.top + 40 && r0.bottom <= a0.bottom - 40;
    if (!inView) el.scrollIntoView({ behavior: "smooth", block: tall ? "start" : "center" });

    // start the move from what is on screen now
    const t0 = performance.now();
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const dur = calm ? 0 : inView ? GLIDE_MS : GLIDE_SCROLL_MS;
    morph.current = {
      spotFrom: shown.current.spot,
      cardFrom: shown.current.card,
      t0,
      dur,
      cardT0: t0,
      cardDur: dur,
    };
    setGlide(true);

    // Pick the card's side from where the part WILL be once scrolled (not
    // from where it is mid-scroll), so the card heads straight there.
    const endTop = inView ? r0.top : tall ? a0.top : a0.top + (vh - r0.height) / 2;
    const h = cardNow;
    const endSpot = fitSpot(spotFor({ top: endTop, left: r0.left, width: r0.width, height: r0.height, area: a0 }), step.fitCard, h, dockWidth(el, step.fitCard));
    side.current = pickSide(endSpot, h, a0);
    // once the scroll has stopped: the real end spot can differ (page ends,
    // a sticky row, the new card's height); if the side must change, the
    // card slides over to it instead of jumping
    const recheckSide = () => {
      const r = boxOf(el);
      const a = visibleArea(el);
      const hh = cardRef.current?.offsetHeight || cardH;
      const s = fitSpot(spotFor({ top: r.top, left: r.left, width: r.width, height: r.height, area: a }), step.fitCard, hh, dockWidth(el, step.fitCard));
      const fits = (sd) => sd === pickSide(s, hh, a) || cardFits(sd, s, hh, a);
      if (fits(side.current)) return;
      side.current = pickSide(s, hh, a);
      if (morph.current && shown.current.card) {
        morph.current = { ...morph.current, cardFrom: shown.current.card, cardT0: performance.now(), cardDur: GLIDE_MS };
      }
    };

    let raf;
    let following = false;
    let last = null;
    let still = 0;
    let fixes = 0;
    let startAt = t0;
    let settled = false;
    const settle = () => {
      measure(); // redraw at the part's live spot (the move eases toward it)
      const m = morph.current;
      const nowT = performance.now();
      const moving = m && (nowT - m.t0 < m.dur || nowT - m.cardT0 < m.cardDur);
      if (settled) {
        if (moving) {
          raf = requestAnimationFrame(settle);
          return;
        }
        morph.current = null;
        setGlide(false);
        following = true;
        return;
      }
      const r = boxOf(el);
      const same = last && Math.abs(r.top - last.top) < 0.5 && Math.abs(r.left - last.left) < 0.5;
      still = same ? still + 1 : 0;
      last = r;
      // stopped (a few still frames), or give up waiting after 900 ms
      const stopped = (inView && still >= 1) || still >= 4 || performance.now() - startAt > 900;
      // The browser can stop short, e.g. for a "sticky" row pinned to the
      // bottom of its own scroll box (the Total line). If the part is still
      // not fully on screen, scroll the rest of the way (twice at most).
      if (stopped && !tall && fixes < 2) {
        const margin = 16;
        const a = visibleArea(el);
        const delta =
          r.top < a.top + margin
            ? r.top - (a.top + margin)
            : r.bottom > a.bottom - margin
              ? r.bottom - (a.bottom - margin)
              : 0;
        if (Math.abs(delta) > 2 && scrollBy(el, delta)) {
          fixes += 1;
          still = 0;
          last = null;
          startAt = performance.now();
          raf = requestAnimationFrame(settle);
          return;
        }
      }
      if (stopped) {
        settled = true; // the move may still be finishing
        recheckSide();
      }
      raf = requestAnimationFrame(settle);
    };
    raf = requestAnimationFrame(settle);

    const follow = () => following && measure();
    // a new window size: pick the card's side again
    const onResize = () => {
      side.current = null;
      follow();
    };
    window.addEventListener("scroll", follow, true); // any scrolling box
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", follow, true);
      window.removeEventListener("resize", onResize);
    };
  }, [open, i, step, measure]);

  useLayoutEffect(() => {
    if (cardRef.current) setCardH(cardRef.current.offsetHeight);
  }, [i, open, showCounted]);
  // keep the card's height up to date while it changes size (the welcome card
  // shrinking to the normal card, or growing back), so it is placed right
  useEffect(() => {
    const node = cardRef.current;
    if (!open || !node || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(() => setCardH(node.offsetHeight));
    ro.observe(node);
    return () => ro.disconnect();
  }, [open, trying, waiting]);

  const last = i === list.length - 1;

  // ── "Show me inside" ──
  // Close what the walkthrough opened: a menu closes on a click outside it;
  // a popup on Esc, else on a click on its dark backdrop (the same as
  // "Back to tour" below). Resolves once it is closed (or after trying).
  const closeOpened = useCallback((how, base) => new Promise((resolve) => {
    if (how === "menu") {
      document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
      setTimeout(resolve, 120);
      return;
    }
    const fresh = () => openPopups().filter((el) => !base.has(el));
    if (!fresh().length) return resolve();
    const esc = { key: "Escape", code: "Escape", keyCode: 27, which: 27, bubbles: true, cancelable: true };
    document.dispatchEvent(new KeyboardEvent("keydown", esc));
    setTimeout(() => {
      const still = fresh();
      still.forEach((el) => el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })));
      setTimeout(resolve, 200);
    }, 200);
  }), []);

  // open the popup / menu and walk through it
  const startInside = () => {
    const spec = step?.inside;
    if (!spec || opening || spec.unavailable?.()) return;
    setOpenFailed(false);
    // spec.open = the step's own way to open it (e.g. double-click a row);
    // else click the part (or the first clickable thing in it)
    const findEl = () => (spec.open ? null : findClickable(findTarget(step?.target), spec.clickSelector));
    if (!spec.open && !findEl()) return;
    const reopen = () => (spec.open ? spec.open() : findEl()?.click());
    const base = new Set(openPopups());
    const parent = i;
    const below = inner; // the level it opens from (none = the page)
    setOpening(true);
    reopen();
    // wait (up to 2.5 s, or spec.waitMs) for its parts to appear, then keep those there. A
    // step with `before` (it changes what the popup shows first, e.g. presses
    // its Next) is kept: its part appears only after `before` runs.
    const t0 = performance.now();
    const wait = () => {
      if (spec.steps.some((s) => s.target && findTarget(s.target))) {
        setOpening(false);
        const there = spec.steps.filter((s) => !s.target || s.before || findTarget(s.target));
        // spec.onLeave: run when this walk is left (e.g. undo a sample it set up)
        setLevels((ls) => [...ls, { title: spec.title, steps: there, parent, close: spec.close || "popup", base, reopen, onLeave: spec.onLeave }]);
        setI(0);
        return;
      }
      if (performance.now() - t0 > (spec.waitMs || 2500)) {
        // nothing opened: stay on this step and say so. A menu closes when
        // one of its items is clicked, so open it again.
        setOpening(false);
        setOpenFailed(true);
        if (below?.close === "menu" && !findTarget(step?.target)) below.reopen();
        return;
      }
      setTimeout(wait, 100);
    };
    setTimeout(wait, 150);
  };

  // Move to step n of the walk. A step's `before` runs first (it may press a
  // button in the popup); if its part is still not there after that, the
  // step is skipped, carrying on in the same direction.
  const busyRef = useRef(false);
  const goTo = useCallback(async (n, dir = 1) => {
    if (busyRef.current) return;
    busyRef.current = true;
    try {
      let k = n;
      while (k >= 0 && k < list.length) {
        const s = list[k];
        if (s.before) {
          setOpening(true);
          let ok;
          try {
            ok = await s.before();
          } catch {
            /* the step just gets skipped below */
          }
          setOpening(false);
          // `before` returned false: skip this step even if its part is there
          if (ok === false) {
            k += dir;
            continue;
          }
        }
        if (!s.target || findTarget(s.target)) {
          setI(k);
          return true;
        }
        k += dir;
      }
      return false; // nothing left that way
    } finally {
      busyRef.current = false;
    }
  }, [list]);

  // close it and come back to the step that opened it. Coming back into a
  // menu (e.g. from the popup of one of its actions): the menu closed when the
  // action was clicked, so it is opened again first.
  const leaveInside = useCallback(async () => {
    if (!inner || busyRef.current) return;
    busyRef.current = true;
    try {
      const { parent, close, base, onLeave } = inner;
      setOpening(true);
      await closeOpened(close, base);
      if (onLeave) {
        try {
          await onLeave();
        } catch {
          /* leaving must never get stuck */
        }
      }
      if (outer?.close === "menu") {
        const back = outer.steps[parent]?.target;
        if (back && !findTarget(back)) {
          outer.reopen();
          await waitFor(() => findTarget(back), 1500);
        }
      }
      setOpening(false);
      setLevels((ls) => ls.slice(0, -1));
      setI(parent);
    } finally {
      busyRef.current = false;
    }
  }, [inner, outer, closeOpened]);

  // leaving the whole walkthrough: close everything it opened, top first
  const exitAll = useCallback(async () => {
    for (let k = levels.length - 1; k >= 0; k--) {
      await closeOpened(levels[k].close, levels[k].base);
      if (levels[k].onLeave) {
        try {
          await levels[k].onLeave();
        } catch {
          /* closing must never get stuck */
        }
      }
    }
    setLevels([]);
    onClose();
  }, [levels, closeOpened, onClose]);

  const next = useCallback(async () => {
    // "Begin Walkthrough", but nothing is chosen yet: let the user choose
    if (welcome && pickRef.current?.needed()) {
      setWaiting(true);
      setTimeout(() => pickRef.current?.focus?.(), 80);
      return;
    }
    if (!last && (await goTo(i + 1, 1))) return;
    if (inner) leaveInside();
    else if (last) onClose();
  }, [last, i, goTo, inner, leaveInside, onClose, welcome]);

  // waiting for the choice: once it is on the page, look for the parts again
  useEffect(() => {
    if (!open || !waiting) return undefined;
    let later;
    const check = setInterval(() => {
      if (!pickRef.current?.done()) return;
      clearInterval(check);
      // a moment for the new sections to finish sliding in
      later = setTimeout(() => {
        const there = allSteps.filter((s) => !s.target || findTarget(s.target));
        const at = there.findIndex((s) => s.target === pickRef.current?.resumeAt);
        setSteps(there);
        setI(at > 0 ? at : Math.min(1, there.length - 1));
        setWaiting(false);
      }, 900);
    }, 250);
    return () => {
      clearInterval(check);
      clearTimeout(later);
    };
  }, [open, waiting, allSteps]);
  const back = useCallback(async () => {
    if (i > 0 && (await goTo(i - 1, -1))) return;
    if (inner) leaveInside();
  }, [i, goTo, inner, leaveInside]);

  // "Try it": hide the tour, click the real thing for the user
  const startTry = () => {
    const el = findClickable(findTarget(step?.target), step?.trySelector);
    if (!el) return;
    tryBase.current = new Set(openPopups());
    setTryOpened(false);
    setTrying(true);
    // after the tour has stepped aside, so the click lands on the page
    setTimeout(() => el.click(), 60);
  };
  const endTry = useCallback(() => {
    setTrying(false);
    setTryOpened(false);
  }, []);
  const [closeFailed, setCloseFailed] = useState(false);

  // "Back to tour": first close the popup that "Try it" opened (the tour must
  // never come back on top of it), then come back. Tries what the popups
  // here listen to: Esc first, then a click on their dark backdrop. If it is
  // still open after that, ask the user to close it; the tour then comes back
  // by itself (see the watcher below).
  const backToTour = () => {
    const fresh = () => openPopups().filter((el) => !tryBase.current.has(el));
    if (!fresh().length) {
      endTry();
      return;
    }
    const esc = { key: "Escape", code: "Escape", keyCode: 27, which: 27, bubbles: true, cancelable: true };
    // sent on the page; it also reaches popups that listen on window
    document.dispatchEvent(new KeyboardEvent("keydown", esc));
    setTimeout(() => {
      const still = fresh();
      if (!still.length) return endTry();
      // a click on the backdrop itself (not on the box inside it)
      still.forEach((el) => el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })));
      setTimeout(() => {
        if (!fresh().length) endTry();
        else setCloseFailed(true);
      }, 250);
    }, 250);
  };

  // while trying: notice the popup opening, and come back when it closes.
  // If nothing opens (e.g. a filter that changes the table), the user comes
  // back with the "Back to tour" button.
  useEffect(() => {
    if (!trying) return undefined;
    let seen = false;
    const id = setInterval(() => {
      const fresh = openPopups().filter((el) => !tryBase.current.has(el));
      if (fresh.length) {
        if (!seen) setTryOpened(true);
        seen = true;
      } else if (seen) {
        endTry();
      }
    }, 250);
    return () => clearInterval(id);
  }, [trying, endTry]);

  // a new step or a closed tour: never stay stepped aside
  useEffect(() => {
    setTrying(false);
    setTryOpened(false);
  }, [i, open]);
  useEffect(() => setOpenFailed(false), [i, open, levels.length]);
  useEffect(() => {
    if (!trying) setCloseFailed(false);
  }, [trying]);

  useEffect(() => {
    if (!open || trying || waiting) return undefined; // the page owns the keys meanwhile
    const onKey = (e) => {
      // keys the walkthrough sends itself (Esc to close a popup) are not the user's
      if (!e.isTrusted || opening) return;
      if (e.key === "Escape") (inner ? leaveInside() : onClose());
      else if (e.key === "ArrowRight" || e.key === "Enter") next();
      else if (e.key === "ArrowLeft") back();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, next, back, onClose, trying, inner, leaveInside, opening, waiting]);

  if (!open || !step) return null;

  // stepped aside: only a small pill at the bottom, above any popup
  if (trying || waiting) {
    return createPortal(
      <div
        data-pt-ui
        role="status"
        className="pt-card"
        style={{
          position: "fixed",
          left: "50%",
          bottom: "calc(22px + env(safe-area-inset-bottom, 0px))",
          transform: "translateX(-50%)",
          zIndex: 1000001,
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "7px 7px 7px 16px",
          borderRadius: 999,
          background: "#1c1e21",
          color: "#fff",
          boxShadow: "0 10px 28px -8px rgba(0,0,0,0.55)",
          fontFamily:
            "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif",
          fontSize: "0.78rem",
          whiteSpace: "nowrap",
        }}
      >
        <span>
          {waiting
            ? pick?.text
            : closeFailed
            ? "Close the popup with its × to return to the walkthrough."
            : tryOpened
              ? "This is what opens. Close it to go back."
              : "Try it out, then return to the walkthrough."}
        </span>
        {!waiting && <button
          type="button"
          onClick={backToTour}
          style={{
            border: "none",
            borderRadius: 999,
            padding: "6px 13px",
            background: "#1877F2",
            color: "#fff",
            font: "inherit",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          Return to Walkthrough
        </button>}
        <button
          type="button"
          onClick={onClose}
          aria-label="Exit the walkthrough"
          style={{
            border: "none",
            background: "transparent",
            color: "rgba(255,255,255,0.7)",
            fontSize: "1rem",
            lineHeight: 1,
            cursor: "pointer",
            padding: "4px 6px",
          }}
        >
          ×
        </button>
      </div>,
      document.body,
    );
  }

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  // No part to light up (the welcome card): the highlight is a closed point
  // in the middle of the screen, so the whole page is dimmed. Moving to or
  // from a part, it opens out of / closes into that point.
  const closed = !rect;
  // from the part itself, so the card has the right width from the first frame
  const dock = rect ? dockWidth(findTarget(step.target), step.fitCard) : 0;
  let spot = rect ? fitSpot(spotFor(rect), step.fitCard, cardH, dock) : { top: vh / 2, left: vw / 2, width: 0, height: 0 };

  // the card: on the side picked for this step (see pickSide), placed next
  // to the part where it is now. The side is kept for the whole step, so the
  // card never flips around while the page scrolls.
  let card;
  if (dock) {
    card = { top: Math.max(8, Math.min(spot.top, vh - cardH - 8)), left: 8 };
  } else if (closed) {
    const w = Math.min(welcome ? WELCOME_W : CARD_W, vw - 32);
    card = { top: Math.max(16, (vh - cardH) / 2), left: (vw - w) / 2 };
  } else {
    if (!side.current) side.current = pickSide(spot, cardH, rect.area);
    card = cardAt(side.current, spot, cardH);
  }

  // mid-move: draw part of the way from where they were to where the part is
  // now (the end point moves with the scroll, so they travel along with it)
  const m = morph.current;
  if (m) {
    const now = performance.now();
    if (m.spotFrom) spot = lerpBox(m.spotFrom, spot, easeInOut(Math.min(1, (now - m.t0) / m.dur)));
    if (m.cardFrom) card = lerpBox(m.cardFrom, card, easeInOut(Math.min(1, (now - m.cardT0) / m.cardDur)));
  }
  // Just moved to another step and its part is not measured yet: the numbers
  // are still the last part's. Stay where we were (else the card jumps off to
  // one side for a moment and the move starts from there).
  const stale = !!rect && rect.of !== step.target && !!shown.current.card;
  if (stale) ({ spot, card } = shown.current);
  shown.current = { spot, card };

  const c = darkMode
    ? {
        bg: "#1c1c1f",
        ink: "#f4f4f5",
        ink2: "#a1a1aa",
        line: "rgba(255,255,255,0.12)",
        soft: "rgba(56,189,248,0.10)",
        softLine: "rgba(125,211,252,0.35)",
        softInk: "#7dd3fc",
        dot: "rgba(255,255,255,0.22)",
      }
    : {
        bg: "#ffffff",
        ink: "#0f0f10",
        ink2: "#5b5b63",
        line: "rgba(15,15,16,0.10)",
        soft: "rgba(24,119,242,0.07)",
        softLine: "rgba(24,119,242,0.25)",
        softInk: "#1460c4",
        dot: "rgba(15,15,16,0.15)",
      };
  const accent = "#1877F2";
  const btn = {
    height: 32,
    padding: "0 14px",
    borderRadius: 9,
    fontSize: "0.76rem",
    fontWeight: 600,
    cursor: "pointer",
    fontFamily: "inherit",
  };

  return createPortal(
    <div
      data-pt-ui
      role="dialog"
      aria-modal="true"
      aria-label={welcome ? `Guided walkthrough: ${step.title}` : `Guided walkthrough, step ${pos} of ${total}: ${step.title}`}
      style={{ position: "fixed", inset: 0, zIndex: 100000 }}
    >
      <TourStyles />
      {/* the dimmed page; clicking it does nothing (the tour stays open) */}
      <div className="pt-shade" style={{ position: "absolute", inset: 0 }}>
        <div
          className="pt-spot"
          style={{
            position: "absolute",
            ...spot,
            borderRadius: Math.min(16, spot.width / 2, spot.height / 2),
            boxShadow: `0 0 0 9999px ${darkMode ? "rgba(0,0,0,0.72)" : "rgba(15,23,42,0.55)"}`,
            // no outline on the closed point (welcome card)
            outline: `2px solid ${closed ? "transparent" : step.action ? ACTION_COLOR : accent}`,
            outlineOffset: 0,
            // its moves are drawn frame by frame (see the move loop); only
            // the outline color (blue section / amber control) blends over
            transition: "outline-color .3s ease",
            pointerEvents: "none",
          }}
        />
        {!closed && step.action && (
          /* the pulse rides along with the highlight, and is hidden while it
             moves: it fades back in once the highlight has landed */
          <div
            style={{
              position: "absolute",
              ...spot,
              pointerEvents: "none",
              opacity: glide ? 0 : 1,
              transition: glide ? "opacity .12s ease" : "opacity .3s ease .05s",
            }}
          >
            {/* the outline breathes (glow in and out) */}
            <div
              className="pt-breathe"
              style={{ position: "absolute", inset: 0, borderRadius: 16, border: `2px solid ${ACTION_COLOR}` }}
            />
            {/* two rings ripple outward, half a beat apart */}
            {[0, 0.9].map((delay) => (
              <div
                key={delay}
                className="pt-ripple"
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: 16,
                  border: `2px solid ${ACTION_COLOR}`,
                  animationDelay: `${delay}s`,
                }}
              />
            ))}
          </div>
        )}
      </div>

      <div
        ref={cardRef}
        className="pt-card"
        style={{
          position: "absolute",
          top: card.top,
          left: card.left,
          width: dock || (welcome ? WELCOME_W : CARD_W), // new width at once: its height is measured next
          maxWidth: "calc(100vw - 32px)",
          maxHeight: "calc(100vh - 32px)",
          overflowY: "auto",
          boxSizing: "border-box",
          padding: welcome ? "28px 28px 20px" : dock ? "14px 12px 12px" : "16px 18px 14px",
          background: c.bg,
          color: c.ink,
          border: `1px solid ${c.line}`,
          borderRadius: welcome ? 18 : 14,
          boxShadow: welcome ? "0 30px 80px -14px rgba(0,0,0,0.5)" : "0 24px 60px -12px rgba(0,0,0,0.45)",
          fontFamily:
            "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif",
          // moves together with the highlight, frame by frame; its text
          // cross-fades (below). Leaving the big welcome card, it shrinks
          // smoothly to the normal size.
          // only next to the welcome card: elsewhere a half-changed width would
          // give the card the wrong height while its place is being picked
          transition: !inner && i <= 1
            ? "width .45s cubic-bezier(.65,0,.35,1), padding .45s ease, border-radius .45s ease"
            : "none",
        }}
      >
        {/* close (top-right, out of the reading line) */}
        <button
          type="button"
          onClick={exitAll}
          aria-label="Exit the walkthrough"
          className="pt-x"
          style={{ color: c.ink2 }}
        >
          ×
        </button>

        {/* the step's text: fades in on each new step while the card moves */}
        <div key={i} className="pt-swap">
        {welcome ? (
          /* ── the first card: short, with a picture legend ── */
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 16 }}>
              <div
                aria-hidden="true"
                style={{
                  width: 56,
                  height: 56,
                  flexShrink: 0,
                  borderRadius: 16,
                  background: c.soft,
                  border: `1px solid ${c.softLine}`,
                  color: accent,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "1.6rem",
                  fontWeight: 800,
                }}
              >
                ?
              </div>
              {/* says plainly that this is a walkthrough */}
              <div
                style={{
                  fontSize: "0.7rem",
                  fontWeight: 700,
                  letterSpacing: ".08em",
                  textTransform: "uppercase",
                  color: accent,
                }}
              >
                Guided Walkthrough
                <div style={{ fontSize: "0.74rem", fontWeight: 500, letterSpacing: 0, textTransform: "none", color: c.ink2, marginTop: 2 }}>
                  {pick?.needed() ? "" : `${steps.length - 1} steps · `}walks you through this page
                </div>
              </div>
            </div>
            <h3 style={{ margin: "0 0 6px", fontSize: "1.4rem", fontWeight: 700, paddingRight: 24, textWrap: "balance", lineHeight: 1.25 }}>
              {step.title}
            </h3>
            <p style={{ margin: 0, fontSize: "0.92rem", lineHeight: 1.55, color: c.ink2 }}>
              {step.body}
            </p>
            {/* what the two outlines mean, shown instead of told */}
            <div
              style={{
                display: "grid",
                gap: 10,
                marginTop: 18,
                padding: "12px 14px",
                borderRadius: 12,
                border: `1px solid ${c.line}`,
              }}
            >
              <div style={{ fontSize: "0.7rem", fontWeight: 600, color: c.ink2 }}>During the walkthrough you'll see:</div>
              <LegendRow c={c} label="A part of the page" kind="section" />
              <LegendRow c={c} label="Something you can click or use" kind="action" />
            </div>
          </>
        ) : (
          /* ── every other card ── */
          <>
            {(step.section || step.action) && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  flexWrap: "wrap",
                  marginBottom: 6,
                  paddingRight: 24,
                }}
              >
                {step.section && (
                  <span
                    style={{
                      fontSize: "0.66rem",
                      fontWeight: 600,
                      color: c.ink2,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      maxWidth: "100%",
                    }}
                  >
                    {step.section}
                  </span>
                )}
                {step.action && ACTIONS[step.action] && (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      padding: "1px 8px",
                      borderRadius: 999,
                      background: "rgba(245,158,11,0.14)",
                      color: darkMode ? "#fbbf24" : "#b45309",
                      fontSize: "0.64rem",
                      fontWeight: 700,
                    }}
                  >
                    <span aria-hidden="true">{ACTIONS[step.action].icon}</span>
                    {ACTIONS[step.action].label}
                  </span>
                )}
              </div>
            )}
            <h3 style={{ margin: "0 0 4px", fontSize: "1rem", fontWeight: 700, paddingRight: step.section || step.action ? 0 : 24, textWrap: "balance" }}>
              {step.title}
            </h3>
            <p style={{ margin: 0, fontSize: "0.82rem", lineHeight: 1.5, color: c.ink2 }}>
              {step.body}
            </p>

            {step.tips?.length > 0 && (
              <div style={{ display: "grid", gap: 5, marginTop: 10 }}>
                {step.tips.map((tip) => (
                  <div
                    key={tip}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "14px 1fr",
                      gap: 6,
                      fontSize: "0.78rem",
                      lineHeight: 1.45,
                      color: c.ink,
                    }}
                  >
                    <span aria-hidden="true" style={{ color: accent, fontWeight: 800 }}>›</span>
                    <span>{tip}</span>
                  </div>
                ))}
              </div>
            )}

            {/* how the numbers are made: folded away; once opened it stays
                open on the next cards too (whoever wants it, wants it on all) */}
            {step.counted && (
              <div style={{ marginTop: 10 }}>
                <button
                  type="button"
                  onClick={() => setShowCounted((v) => !v)}
                  aria-expanded={showCounted}
                  className="pt-link"
                  style={{ color: c.softInk }}
                >
                  How it's counted
                  <span
                    aria-hidden="true"
                    style={{
                      display: "inline-block",
                      transition: "transform .2s",
                      transform: showCounted ? "rotate(90deg)" : "none",
                    }}
                  >
                    ›
                  </span>
                </button>
                {showCounted && (
                  <div
                    className="pt-reveal"
                    style={{
                      marginTop: 6,
                      padding: "8px 10px",
                      background: c.soft,
                      borderRadius: 9,
                      fontSize: "0.74rem",
                      lineHeight: 1.5,
                      color: c.ink,
                    }}
                  >
                    {step.counted}
                  </div>
                )}
              </div>
            )}
          </>
        )}
        </div>

        {/* "Show me inside" / "Try it": a line of its own above the footer,
            so the count, Back and Next always stay on one line */}
        {((step.inside && step.target) || (step.tryIt && step.target)) && (
          <div style={{ display: "grid", gap: 8, marginTop: 14 }}>
          {/* can't be opened right now (e.g. a task not claimed yet): say why */}
          {insideOff && (
            <div role="note" style={{ fontSize: "0.76rem", lineHeight: 1.45, padding: "8px 10px", borderRadius: 8, background: darkMode ? "rgba(148,163,184,0.12)" : "#f1f5f9", color: c.ink2 }}>
              {insideOff}
            </div>
          )}
          {/* walk through the popup / menu this part opens */}
          {step.inside && step.target && !insideOff && (
            <button
              type="button"
              onClick={startInside}
              disabled={opening}
              aria-label={`${step.inside.label || "Show me inside"}: opens it and walks you through it`}
              style={{
                ...btn,
                width: "100%",
                height: 34,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                cursor: opening ? "wait" : "pointer",
                background: darkMode ? "rgba(245,158,11,0.14)" : "#fff7e6",
                border: "1px solid rgba(245,158,11,0.55)",
                color: darkMode ? "#fbbf24" : "#b45309",
              }}
            >
              <span aria-hidden="true" style={{ fontSize: "0.62rem" }}>▶</span>
              {opening ? "Opening…" : step.inside.label || "Show me inside"}
            </button>
          )}
          {openFailed && !insideOff && (
            <div role="status" style={{ fontSize: "0.74rem", color: darkMode ? "#fca5a5" : "#b91c1c" }}>
              {step.inside?.failText || "It didn't open. Close any open window and try again."}
            </div>
          )}
          {step.tryIt && step.target && (
            <button
              type="button"
              onClick={startTry}
              aria-label="Try it: open it for real, then return to the walkthrough"
              style={{
                ...btn,
                width: "100%",
                height: 34,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                background: darkMode ? "rgba(245,158,11,0.14)" : "#fff7e6",
                border: "1px solid rgba(245,158,11,0.55)",
                color: darkMode ? "#fbbf24" : "#b45309",
              }}
            >
              <span aria-hidden="true" style={{ fontSize: "0.62rem" }}>▶</span>
              Try it
            </button>
          )}
          </div>
        )}

        {/* footer: the progress line (one piece per step), the count, and the buttons */}
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={pos}
          aria-label="Walkthrough progress"
          onClick={(e) => {
            // nothing chosen yet: a jump would skip past the choosing
            if (welcome && pickRef.current?.needed()) return next();
            const r = e.currentTarget.getBoundingClientRect();
            const n = Math.floor(((e.clientX - r.left) / r.width) * total);
            const to = Math.min(total - 1, Math.max(0, n)) + skip;
            goTo(to, to >= i ? 1 : -1);
          }}
          style={{
            display: "flex",
            height: 3,
            margin: "16px 0 10px",
            borderRadius: 2,
            overflow: "hidden",
            cursor: "pointer",
          }}
        >
          {Array.from({ length: total }, (_, k) => {
            // pieces between the old and new spot go one after another
            const order = pos >= prevPos ? k - prevPos : prevPos - 1 - k;
            return (
              <div
                key={k}
                title={`${k + 1}. ${list[k + skip]?.title ?? ""}`}
                style={{
                  flex: 1,
                  minWidth: 0,
                  height: "100%",
                  background: c.dot,
                  overflow: "hidden",
                }}
              >
                <div
                  className="pt-seg-fill"
                  style={{
                    width: k < pos ? "100%" : "0%",
                    background: accent,
                    transitionDelay: `${Math.min(Math.max(order, 0), 12) * 45}ms`,
                  }}
                />
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", fontSize: "0.7rem", color: c.ink2, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
            {welcome ? (
              <>
                Use <Key c={c}>←</Key> <Key c={c}>→</Key> to move
              </>
            ) : inner ? (
              `${inner.title} · ${pos} of ${total}`
            ) : (
              `${pos} of ${total}`
            )}
          </span>
          {welcome ? (
            <button type="button" onClick={onClose} className="pt-link" style={{ color: c.ink2, marginRight: 4 }}>
              Skip
            </button>
          ) : (
            (i > 0 || inner) && (
              <button
                type="button"
                onClick={back}
                style={{ ...btn, flexShrink: 0, whiteSpace: "nowrap", background: "transparent", border: `1px solid ${c.line}`, color: c.ink }}
              >
                {inner && i === 0 ? `◀ Back to ${outer ? outer.title : "the page"}` : "Back"}
              </button>
            )
          )}
          <button
            type="button"
            onClick={next}
            autoFocus
            style={{
              ...btn,
              flexShrink: 0,
              whiteSpace: "nowrap",
              ...(welcome ? { height: 40, padding: "0 20px", fontSize: "0.86rem", borderRadius: 10 } : null),
              background: accent,
              border: `1px solid ${accent}`,
              color: "#fff",
            }}
          >
            {last ? (inner ? `Back to ${outer ? outer.title : "the page"}` : "Done") : welcome ? "Begin Walkthrough  →" : "Next"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
