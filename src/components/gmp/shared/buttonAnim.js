// src/components/gmp/shared/buttonAnim.js
// Button motion shared by the FGMP Queue and FGMP Tasks pages — one layer for
// every <button> under `.gq-anim` (the page root, plus any popup / menu that
// renders outside the page via a portal and carries the class itself). It only
// touches transform / filter / outline, so it never fights the colours each
// button sets inline. Inline `transition` / hover handlers on a button still
// win where they exist.
//   hover  → lifts 1px and brightens
//   press  → squeezes in, snaps back with a soft spring
//   focus  → clear ring for keyboard users
//   .gq-flat → list-style buttons (menu rows) press and brighten but don't lift
//   .gq-pop  → a menu / panel eases in instead of appearing instantly
// Everything is switched off for people who ask for reduced motion.
// Render it once per page: <style>{GQ_BUTTON_ANIM_CSS}</style>
export const GQ_BUTTON_ANIM_CSS = `
.gq-anim button:not(:disabled) {
  transition: transform .2s cubic-bezier(.34,1.56,.64,1), filter .16s ease,
    box-shadow .16s ease, background-color .16s ease, border-color .16s ease, color .16s ease;
}
.gq-anim button:not(:disabled):hover { transform: translateY(-1px); filter: brightness(1.07) saturate(1.05); }
.gq-anim button:not(:disabled):active {
  transform: translateY(0) scale(.96) !important; filter: brightness(.93);
  transition-duration: .06s;
}
.gq-anim button:focus-visible { outline: 2px solid rgba(99,102,241,.7); outline-offset: 2px; }
.gq-anim button:disabled { cursor: not-allowed; }
.gq-flat button:not(:disabled):hover { transform: none; }
/* Documents button (shared/DocumentsFileButton.jsx) — hover goes a shade DARKER
   gray (never brighter / whiter); colours come from the --gq-doc-* variables the
   button sets. */
.gq-anim button.gq-doc:not(:disabled):hover { filter: none; background: var(--gq-doc-hover) !important; }
.gq-anim button.gq-doc:not(:disabled):active { filter: none; background: var(--gq-doc-press) !important; }
@keyframes gqPop { from { opacity: 0; transform: translateY(-4px) scale(.97); } to { opacity: 1; transform: none; } }
.gq-pop { animation: gqPop .16s cubic-bezier(.22,.61,.36,1) both; transform-origin: top right; }
@media (prefers-reduced-motion: reduce) {
  .gq-anim button, .gq-pop { transition: none !important; animation: none !important; }
  .gq-anim button:hover, .gq-anim button:active { transform: none !important; }
}
`;
