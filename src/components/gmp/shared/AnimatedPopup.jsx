// src/components/gmp/shared/AnimatedPopup.jsx
// Wraps a full-screen popup (a fixed backdrop whose first child is the panel) so
// that it grows out of the spot the user just clicked and shrinks back when it
// closes. It does not touch the popup's own code — the wrapper's CSS reaches the
// backdrop (`> div`) and the panel (`> div > div`) from outside, and overrides
// any open animation the popup already has.
//
//   <AnimatedPopup onClose={() => setOpen(false)}>
//     {(close) => <SomePopup onClose={close} />}
//   </AnimatedPopup>
//
// Pass the popup `close` as its onClose: it plays the exit animation, then calls
// the real onClose. Reduced-motion users get no animation and an instant close.
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

// Where the user last clicked (viewport px). A keyboard "click" has no position,
// so use the centre of the element that was activated.
let lastClick = null;
if (typeof window !== "undefined") {
  window.addEventListener(
    "click",
    (e) => {
      let x = e.clientX, y = e.clientY;
      if (!e.detail && e.target?.getBoundingClientRect) {
        const r = e.target.getBoundingClientRect();
        x = r.left + r.width / 2;
        y = r.top + r.height / 2;
      }
      lastClick = { x, y, at: Date.now() };
    },
    true,
  );
}

const EXIT_MS = 170;
const reduced = () =>
  typeof window !== "undefined" &&
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export const GQ_POPUP_CSS = `
@keyframes gqPopupBackIn { from { opacity: 0; } to { opacity: 1; } }
@keyframes gqPopupBackOut { from { opacity: 1; } to { opacity: 0; } }
@keyframes gqPopupIn {
  0% { opacity: 0; transform: scale(.55) translateY(10px); }
  60% { opacity: 1; }
  100% { opacity: 1; transform: none; }
}
@keyframes gqPopupOut { from { opacity: 1; transform: none; } to { opacity: 0; transform: scale(.88) translateY(6px); } }
.gq-popup > div { animation: gqPopupBackIn .2s ease both !important; }
.gq-popup > div > div {
  transform-origin: var(--gq-ox, 50%) var(--gq-oy, 50%);
  animation: gqPopupIn .36s cubic-bezier(.34,1.32,.64,1) both !important;
}
.gq-popup-out > div { animation: gqPopupBackOut .17s ease both !important; }
.gq-popup-out > div > div { animation: gqPopupOut .17s ease-in both !important; }
@media (prefers-reduced-motion: reduce) {
  .gq-popup > div, .gq-popup > div > div, .gq-popup-out > div, .gq-popup-out > div > div { animation: none !important; }
}
`;

export default function AnimatedPopup({ onClose, children }) {
  const ref = useRef(null);
  const [closing, setClosing] = useState(false);
  const timer = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Point the zoom at the click: transform-origin is measured inside the panel.
  // offsetLeft/Top ignore transforms, so the numbers are right even though the
  // panel is already mid-animation when this runs.
  useLayoutEffect(() => {
    const wrap = ref.current;
    const panel = wrap?.querySelector(":scope > div > div");
    if (!wrap || !panel) return;
    const click = lastClick && Date.now() - lastClick.at < 3000 ? lastClick : null;
    const w = panel.offsetWidth, h = panel.offsetHeight;
    const x = click ? click.x - panel.offsetLeft : w / 2;
    const y = click ? click.y - panel.offsetTop : h / 2;
    const clamp = (v, max) => Math.max(-120, Math.min(max + 120, v));
    wrap.style.setProperty("--gq-ox", `${clamp(x, w)}px`);
    wrap.style.setProperty("--gq-oy", `${clamp(y, h)}px`);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  const close = useCallback(() => {
    if (timer.current) return; // already closing
    if (reduced()) { onCloseRef.current?.(); return; }
    setClosing(true);
    timer.current = setTimeout(() => onCloseRef.current?.(), EXIT_MS);
  }, []);

  return (
    <div ref={ref} className={`gq-popup${closing ? " gq-popup-out" : ""}`}>
      <style>{GQ_POPUP_CSS}</style>
      {children(close)}
    </div>
  );
}
