// src/components/gmp/tasks/WorkflowModal.jsx
// 4-step GMP workflow modal
// Step 1: Details — record info + application details (editable), including
//         DTN, Reference No, Related DTN, and Status all up front
// Step 2: Upload Documents
// Step 3: Application logs timeline
// Step 4: Action form (advance the workflow)
import React, { useState, useEffect, useCallback, useMemo, useRef, useLayoutEffect, useId } from "react";
import { createPortal } from "react-dom";
import {
  getGMPRecord,
  getGMPRecordLogs,
  advanceStep,
  updateGMPRecord,
  addGMPIssuance,
  getGMPSiblings,
  updateGMPIssuanceFields,
  getGMPLogSteps,
} from "../../../api/gmp";
import { createDoctrackLogByRsn } from "../../../api/doctrack";
import { getUsersByGroup, getUser } from "../../../api/auth";
import { FONT, GMP_STEPS, GMP_STATUS_COLORS, GMP_TRANSACTION_TYPE_OPTIONS } from "../shared/constants";
import ApplicationDocumentsPanel from "../shared/ApplicationDocumentsPanel";
import { categoryTimelineDays } from "../shared/StatusTimelineBadge";

const ACCENT = "#10b981";
const MODAL_CSS = `
@keyframes gmpModalIn {
  from { opacity:0; transform:scale(0.95) translateY(12px); }
  to   { opacity:1; transform:scale(1) translateY(0); }
}
@keyframes gmpBackdropIn {
  from { opacity:0; }
  to   { opacity:1; }
}
/* Exit is faster than entry and eases *in* (slow start, quick finish) — the
   reverse of the entry curve. A modal arriving wants to be noticed; a modal
   leaving should get out of the way, so it never overshoots or bounces. */
@keyframes gmpModalOut {
  from { opacity:1; transform:scale(1) translateY(0); }
  to   { opacity:0; transform:scale(0.97) translateY(6px); }
}
@keyframes gmpBackdropOut {
  from { opacity:1; }
  to   { opacity:0; }
}
@keyframes spin {
  to { transform: rotate(360deg); }
}
.gmpTabScroll {
  scrollbar-width: thin;
  scrollbar-color: rgba(0,0,0,0.15) transparent;
}
.gmpTabScroll::-webkit-scrollbar {
  height: 5px;
}
.gmpTabScroll::-webkit-scrollbar-track {
  background: transparent;
}
.gmpTabScroll::-webkit-scrollbar-thumb {
  background: rgba(0,0,0,0.15);
  border-radius: 99px;
}
.gmpTabScroll::-webkit-scrollbar-thumb:hover {
  background: rgba(0,0,0,0.28);
}
.wfFieldBox {
  transition: box-shadow 0.18s ease, transform 0.18s ease;
}
.wfFieldBox:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 18px -8px rgba(16,185,129,0.4);
}
.wfFieldBox:focus-within {
  box-shadow: 0 0 0 2px rgba(16,185,129,0.35), 0 6px 18px -8px rgba(16,185,129,0.4);
}
.wfLogCard {
  transition: box-shadow 0.18s ease, transform 0.18s ease;
}
.wfLogCard:hover {
  transform: translateY(-1px);
}
/* Full-screen toggle: the icon is remounted on each flip (key={isFullScreen}),
   so this replays as a quick twist-in instead of a hard SVG swap. */
@keyframes gmpFsIconIn {
  from { opacity:0; transform:scale(0.55) rotate(-60deg); }
  to   { opacity:1; transform:scale(1) rotate(0deg); }
}
.gmpFsIcon {
  animation: gmpFsIconIn 0.3s cubic-bezier(0.34,1.4,0.64,1);
}
.gmpIconBtn {
  transition: background 0.18s ease, color 0.18s ease,
              transform 0.2s cubic-bezier(0.34,1.4,0.64,1);
}
.gmpIconBtn:hover  { transform: scale(1.09); }
.gmpIconBtn:active { transform: scale(0.9); }
@media (prefers-reduced-motion: reduce) {
  [data-gmp-modal-card],
  [data-gmp-modal-backdrop] { transition: none !important; animation: none !important; }
  .gmpFsIcon, .gmpIconBtn { animation: none !important; transition: none !important; }
}`;

// Shared timing for the full-screen morph. Ease-out-quint: leaves fast, settles
// gently, and — unlike a springy curve — never overshoots past the viewport
// edge, which would clip the card while it's already at 100vw/100vh.
const MORPH_MS = 420;
const MORPH = `${MORPH_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`;

// How long the unmount is held back so the exit animation can play. Short on
// purpose: this delay sits between the click and the parent's refresh, so
// anything longer starts to feel like lag rather than polish.
const CLOSE_MS = 190;

function prefersReducedMotion() {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch { return false; }
}

// ── helpers ───────────────────────────────────────────────────────────────────
const fmt = (v) => (!v || v === "N/A" ? "—" : v);
const fmtDT = (raw) => {
  if (!raw) return "—";
  try {
    const d = new Date(raw);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
      + " " + d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
  } catch { return raw; }
};

// A record's GMP_APP_STATUS can be stale/empty while it's actively moving
// through the workflow — mirrors getEffectiveStatus() in QueueTable.jsx so
// the status shown here always agrees with the Queue table.
const GMP_TERMINAL_STATUSES_WM = new Set([
  "COMPLETED", "RELEASED", "DISAPPROVED", "CANCELLED APPLICATION", "CANCELLED",
]);
function getEffectiveStatusWM(record) {
  if (!record) return "";
  const raw = (record.GMP_APP_STATUS || "").trim().toUpperCase();
  if (raw && GMP_TERMINAL_STATUSES_WM.has(raw)) return record.GMP_APP_STATUS;
  if (record.GMP_CURRENT_STEP) return "IN PROGRESS";
  return record.GMP_APP_STATUS ?? "";
}


// `colors.inputBg`/`colors.badgeBg` (getColorScheme.js) are very subtle tints —
// barely different from the modal's own card background, so editable fields
// didn't read as clearly editable. Two-tone hierarchy: the outer card (label
// + box) gets a light tint just to mark "this is a field", and the actual
// input/select control inside it is lighter still — so the control itself
// pops out as "this is what you click into", instead of the label and the
// control blending into one flat block. Reads `colors.cardBg` (always the
// literal "#ffffff" in light mode per colorScheme.js) rather than threading
// a separate darkMode prop through every field component.
function isDarkColors(colors) {
  return colors.cardBg !== "#ffffff";
}
function editableFieldBg(colors) {
  return isDarkColors(colors) ? "rgba(255,255,255,0.045)" : "#ffffff";
}
function editableFieldInnerBg(colors) {
  return isDarkColors(colors) ? "rgba(255,255,255,0.09)" : "#f6faf8";
}
// Soft-modern field-card shadow — replaces the old flat 1px border as the
// primary surface cue, so cards read as gently lifted rather than boxed in.
// Previously layered a hairline inset highlight/shade on top of the drop
// shadow as a faux-emboss, but that inset rendered as a hard 1px line along
// the bottom of every card instead of a soft edge — dropped it in favor of
// a plain, wider-blurred drop shadow that actually reads as a shadow.
function fieldCardShadow(colors, isDirty) {
  const dark = isDarkColors(colors);
  if (isDirty) return dark
    ? "0 6px 18px -6px rgba(245,158,11,0.4)"
    : "0 6px 18px -6px rgba(245,158,11,0.35)";
  return dark
    ? "0 4px 14px -4px rgba(0,0,0,0.45)"
    : "0 4px 14px -4px rgba(16,60,40,0.16)";
}

// Same hash-to-color idea as FieldAuditModal's avatarColor — a name always
// gets the same color, so "Handled By" reads at a glance without needing an
// avatar shape, just the colored username itself.
const AVATAR_PALETTE = ["#6366f1", "#0891b2", "#d97706", "#059669", "#db2777", "#7c3aed"];
function avatarColor(name) {
  if (!name) return "#94a3b8";
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

// Strips time from any date/datetime string down to YYYY-MM-DD, which is the
// only format <input type="date"> will actually display as selected.
function toDateInputValue(value) {
  if (!value) return "";
  const str = String(value);
  const match = str.match(/^\d{4}-\d{2}-\d{2}/);
  if (match) return match[0];
  const d = new Date(str);
  return isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

// ── GmpDatePicker date helpers (all local-time, YYYY-MM-DD strings) ──────────
const _pad2 = (n) => String(n).padStart(2, "0");
const isoToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${_pad2(d.getMonth() + 1)}-${_pad2(d.getDate())}`;
};
const isoParts = (iso) => {
  const [y, m, d] = String(iso).split("-").map(Number);
  return { y, m: m - 1, d };
};
const isoFromDate = (dt) =>
  `${dt.getFullYear()}-${_pad2(dt.getMonth() + 1)}-${_pad2(dt.getDate())}`;
const shiftMonth = ({ y, m }, delta) => {
  const d = new Date(y, m + delta, 1);
  return { y: d.getFullYear(), m: d.getMonth() };
};
const monthGrid = ({ y, m }) => {
  const start = new Date(y, m, 1);
  start.setDate(1 - start.getDay()); // rewind to the Sunday of that week
  return Array.from({ length: 42 }, (_, i) => {
    const dt = new Date(start);
    dt.setDate(start.getDate() + i);
    return dt;
  });
};
const fmtDateLong = (iso) => {
  const { y, m, d } = isoParts(iso);
  return new Date(y, m, d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const DOW = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function isWeekendDateWM(d) {
  const day = d.getDay();
  return day === 0 || day === 6;
}
// Same working-day definition as the Compliance Deadline widget itself and
// AppLogModal's banner, kept in sync so "Xd left" always matches what was
// set at submission time.
function workingDaysUntilWM(deadlineStr) {
  if (!deadlineStr) return null;
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const end = new Date(deadlineStr); end.setHours(0, 0, 0, 0);
  const forward = end > start;
  let count = 0;
  const d = new Date(forward ? start : end);
  const stop = forward ? end : start;
  while (d < stop) { d.setDate(d.getDate() + 1); if (!isWeekendDateWM(d)) count += 1; }
  return forward ? count : -count;
}
function formatShortDateWM(raw) {
  if (!raw) return "—";
  try {
    return new Date(raw).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch { return raw; }
}

const GMP_DOCTRACK_REMARKS = {
  "Forwarded to Evaluator": "Forwarded to FGMP Evaluator for evaluation",
  "Disapprove":                     "FGMP Application disapproved",
  "Endorsed to QA Admin":           "Endorsed to FGMP QA Admin",
  "Return to Checker":              "Returned to FGMP Checker",
  "Endorsed to LRD Chief Admin":    "Endorsed to LRD Chief Admin for signing",
  "Return to Evaluator":            "Returned to FGMP Evaluator",
  "Forwarded to OD Receiving":      "Signed by LRD Chief and forwarded to CDRR Director for signing",
  "Return to QA Admin":             "Returned to FGMP QA Admin",
  "Endorsed to CDRR Director for signature": "Received by CDRR - OD; Forwarded to CDRR Director for Signature",
  "Endorsed to OD Releasing":       "Signed by CDRR Director, forwarded to OD-Releasing",
  "Return to LRD Chief Admin":      "Returned to LRD Chief Admin",
  "Forwarded to CDRR FGMP":          "Reviewed by FROO; Returned to FGMP Evaluator",
};

// Workflow: Decking → Evaluator → Checker → Evaluator → QA Admin
//           → LRD Chief Admin (For Signing) → OD Receiving (For Signing of Director)
//           → OD Releasing, which is the end of the workflow for every
//           issuance type.
// The "FGMP Supervisor" group/step has been removed — the Evaluator now
// endorses directly to QA Admin after being cleared by the Checker.
//
// The per-step Action lists are NOT hardcoded here any more — they are fetched
// from GET /api/gmp/log-steps (backend GMP_ACTION_ROUTES), so the dropdown can
// never offer an action advance-step will reject. See `stepActions` in the
// WorkflowModal component. The Evaluator ⇄ Checker path still uses its own
// GMP_EVAL_CHECKER_ACTIONS below for field-form ordering — a dev-mode check
// asserts it stays a subset of the fetched list.

// ── Evaluator ⇄ Checker loop ─────────────────────────────────────────
// The Checker can now send the application back to the Evaluator instead of
// always moving forward, so these two steps get a 3-field Step 5 form instead
// of the single generic Decision dropdown:
//   1. Action   — routing (where this goes next)
//   2. Decision — approval status (hidden entirely when Action = "For Compliance")
//   3. Remarks preset — scoped to the selected Action. Sets the Doctrack (FIS)
//      remarks and determines whether the log stays open on the same step or
//      advances per the selected Action. The freeform "Remarks (optional)"
//      box is a separate, manually-typed field for the application log only —
//      it is never auto-filled by the preset.
// The Checker's "send it back without checking it" action — Doctrack
// defaults OFF when this is picked (see handleActionChange) since nothing
// was actually checked/updated in FIS yet.
const GMP_CHECKER_RETURN_FOR_REVIEW_ACTION = "Return to evaluator for review (Not Checked, Doctrack Remarks Off)";

const GMP_EVAL_CHECKER_ACTIONS = {
  // "Endorsed to Supervisor" removed — FGMP Supervisor group no longer exists.
  // Printed/for-signature applications now go straight from the Evaluator to QA Admin.
  "Evaluator": ["Endorsed to Checker", "For Compliance", "Endorsed to QA Admin"],
  // The Checker's single "Endorsed to Evaluator" action was split into two —
  // both still route back to the Evaluator (see GMP_ACTION_ROUTES on the
  // backend and GMP_ACTION_ASSIGNEE_GROUPS / GMP_SEND_BACK_ACTIONS below),
  // they just distinguish "done checking, forward it" from "sending it back
  // for the evaluator to take another look" (which isn't a checked outcome,
  // hence the label — see GMP_CHECKER_RETURN_FOR_REVIEW_ACTION).
  "Checker": ["Checked and returned to evaluator", GMP_CHECKER_RETURN_FOR_REVIEW_ACTION],
};

// Recommendation options are scoped per step — the Evaluator's is an early,
// non-final recommendation, the Checker's reflects the outcome of checking.
const GMP_RECOMMENDATION_OPTIONS = {
  "Evaluator": ["For Approval", "For Disapproval", "For Cancellation"],
  "Checker": ["For Re-evaluation", "For E-NOD", "For Printing (Approval)", "For Printing (Disapproval)"],
};

// Per-step value that locks Type of Issuance to "Letter of Disapproval" (see
// needsTypeOfIssuance / handleApprovalDecisionChange below). Mirrors whichever
// GMP_RECOMMENDATION_OPTIONS entry represents "disapproved" for that step.
const GMP_DISAPPROVAL_RECOMMENDATION = {
  "Evaluator": "For Disapproval",
  "Checker": "For Printing (Disapproval)",
};

// ── Acknowledgement Letter — a narrower Evaluator flow ──────────────────────
// When this is the record's Type of Issuance, Action/Recommendation swap to
// this smaller set instead of the normal GMP_EVAL_CHECKER_ACTIONS /
// GMP_RECOMMENDATION_OPTIONS lists (see actionOptions/recommendationOptions
// in WorkflowModal). "Denial" is a distinct outcome from "For Disapproval" —
// it never requires (or auto-fills) a separate Type of Issuance the way a
// real disapproval does, since it's already fixed as Acknowledgement Letter.
// "Endorsed to QA Admin" + "Denial" routes to QA Admin exactly like any
// other "Endorsed to QA Admin" — a normal open task, not auto-released.
// QA Admin is expected to be the last step for this combo, but that's
// handled by whatever QA Admin does there themselves, not by anything
// special on submit here.
const GMP_ACK_LETTER_ISSUANCE_TYPE = "Acknowledgement Letter";
const GMP_ACK_LETTER_ACTIONS = ["Endorsed to Checker", "Endorsed to QA Admin"];
const GMP_ACK_LETTER_RECOMMENDATIONS = ["For Approval", "Denial"];
const GMP_ACK_LETTER_QA_ADMIN_ACTION = "Endorsed to QA Admin";
const GMP_ACK_LETTER_DENIAL_RECOMMENDATION = "Denial";
const GMP_ACK_LETTER_DENIAL_REMARKS_PRESET = "Evaluated; Emailed Response/ Recommendation/ Advise";

// staysOpen: true  -> log stays open on the same step/assignee; only the app
//                      log + Doctrack are updated, no advanceStep call.
// staysOpen: false -> log completes and forwards per the selected Action.
// Presets are scoped PER ACTION — picking an Action filters the preset list.
// NOTE: "For clarification with FROO" wasn't assigned an Action bucket in the
// spec I was given, so I placed it under "For Compliance" (it's a stays-open
// compliance-loop remark like the others there) — flag me if it belongs elsewhere.
const GMP_REMARKS_PRESETS = {
  "Evaluator": {
    "Endorsed to Checker": [
      { value: "Evaluated; Forwarded to Checker",            staysOpen: false },
      { value: "Evaluated compliance; Forwarded to checker", staysOpen: false },
    ],
    "For Compliance": [
      { value: "Evaluated; e-NOD",                      staysOpen: true },
      { value: "Re-evaluated; e-NOD",                   staysOpen: true },
      { value: "For clarification with FROO",           staysOpen: true },
      { value: "Acknowledged request for cancellation", staysOpen: true },
      { value: "Acknowledged Notification Letter",      staysOpen: true },
    ],
    "Endorsed to QA Admin": [
      { value: "Printed; For Signature", staysOpen: false },
      // Acknowledgement Letter's own outcome — paired with the Denial
      // recommendation, this is what triggers the auto-release branch in
      // handleSubmit (see GMP_ACK_LETTER_* above). remarksPresetOptions
      // below narrows the list to ONLY this one when Action is this and
      // Recommendation is Denial — "Printed; For Signature" doesn't apply
      // once the application is being auto-released instead of printed.
      { value: GMP_ACK_LETTER_DENIAL_REMARKS_PRESET, staysOpen: false },
    ],
  },
  "Checker": {
    "Checked and returned to evaluator": [
      { value: "Checked; Returned to evaluator for Printing", staysOpen: false },
      { value: "Checked; Returned to Evaluator",              staysOpen: false },
    ],
    [GMP_CHECKER_RETURN_FOR_REVIEW_ACTION]: [
      { value: "Returned to Evaluator for review", staysOpen: false },
    ],
  },
};

// ── Auto-dated fields triggered by specific Remarks Presets ────────────────────
// "Evaluated; e-NOD" / "Re-evaluated; e-NOD" -> fill the next empty NOD date
// slot (1st -> 2nd -> 3rd -> 4th -> 5th) with today's date, editable.
// "Printed; For Signature" -> fill GMP_DATE_PRINTED with today's date, editable.
const GMP_NOD_TRIGGER_PRESETS = ["Evaluated; e-NOD", "Re-evaluated; e-NOD"];
const GMP_PRINTED_TRIGGER_PRESET = "Printed; For Signature";
const NOD_DATE_FIELDS = ["GMP_NOD_DATE_1", "GMP_NOD_DATE_2", "GMP_NOD_DATE_3", "GMP_NOD_DATE_4", "GMP_NOD_DATE_5"];
const NOD_DATE_LABELS = ["1st Date of NOD", "2nd Date of NOD", "3rd Date of NOD", "4th Date of NOD", "5th Date of NOD"];
const todayInputDate = () => new Date().toISOString().slice(0, 10);

// ── Compliance Deadline (Evaluator "For Compliance" action) ────────────────
const GMP_COMPLIANCE_DAY_PRESETS = [5, 10, 15];
const GMP_COMPLIANCE_DEFAULT_DAYS = 5;
const GMP_COMPLIANCE_WARN_THRESHOLD = 3; // working days remaining -> "Due Soon"

function isWeekend(d) {
  const day = d.getDay();
  return day === 0 || day === 6;
}
// Adds N working days (Mon–Fri) to a date, returning a new Date.
function addWorkingDays(startDate, n) {
  const d = new Date(startDate);
  let added = 0;
  while (added < n) {
    d.setDate(d.getDate() + 1);
    if (!isWeekend(d)) added += 1;
  }
  return d;
}
// Working days strictly between two dates — used both to turn "N working
// days" into a deadline date and to turn a picked deadline date back into a
// working-day count, so the two inputs stay in sync with each other.
function workingDaysBetween(startDate, endDate) {
  const start = new Date(startDate); start.setHours(0, 0, 0, 0);
  const end = new Date(endDate); end.setHours(0, 0, 0, 0);
  const forward = end > start;
  let count = 0;
  const d = new Date(forward ? start : end);
  const stop = forward ? end : start;
  while (d < stop) {
    d.setDate(d.getDate() + 1);
    if (!isWeekend(d)) count += 1;
  }
  return forward ? count : -count;
}
function toISODate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// ── Steps requiring a Decision Authority signer ────────────────────────────────
const GMP_AUTHORITY_STEPS = ["LRD Chief Admin", "OD Releasing"];
// LRD Chief Admin's signer is pulled from the QA group (id 6) — this is for
// record-keeping in the Application Logs / Doctrack only and does NOT change
// where the application is actually routed.
const GMP_AUTHORITY_GROUP_ID = { "LRD Chief Admin": 6, "OD Releasing": 7 };

// ── LRD Chief Admin: Action → optional Decision ("Signed") ───────────────────
const GMP_LRD_SIGN_TRIGGER_ACTION = "Forwarded to OD Receiving";
const GMP_LRD_DECISION_OPTIONS = ["Signed"];

// ── OD Receiving: Action → optional Decision ("For Signature") ──────────────
// Mirrors the LRD Chief Admin pattern above: picking the forwarding Action
// ("Endorsed to CDRR Director for signature") reveals a required Decision
// confirmation and a required assignee picker scoped to the Signature
// Facilitator group. Action text matches CPR's identical step exactly.
const GMP_OD_RECEIVING_SIGN_TRIGGER_ACTION = "Endorsed to CDRR Director for signature";
const GMP_OD_RECEIVING_DECISION_OPTIONS = ["For Signature"];

// ── OD Releasing: single Action → single Decision ("Signed") ────────────────
const GMP_OD_RELEASING_ACTION = "Stamped and Forwarded to ICTMD Records";
const GMP_OD_RELEASING_DECISION_OPTIONS = ["Signed"];

// ── Required "assign to next group" dropdown for every forwarding action ────
// Fully replaces the old freeform "Assign Next Step To (optional)" input.
// Keyed by the exact action string (unique across the whole workflow), so
// the same lookup works for Decking, Evaluator, Checker, QA Admin, and
// LRD Chief Admin / OD Receiving's forwarding actions alike. Any action not
// in this map (Disapprove, OD Releasing's final action, and the Evaluator's
// "For Compliance" self-loop) gets no assignee picker.
//
// The "send back" actions ARE in the map now — they get a picker too, and
// GMP_SEND_BACK_ACTIONS below makes it pre-fill with whoever last held the
// step it's going back to (editable).
const GMP_ACTION_ASSIGNEE_GROUPS = {
  "Forwarded to Evaluator":      { groupId: 31, shortLabel: "Evaluator",        groupLabel: "Evaluator Group" },
  "Endorsed to Checker":         { groupId: 32, shortLabel: "Checking",         groupLabel: "Checking Group" },
  "Endorsed to QA Admin":        { groupId: 34, shortLabel: "QA Admin",         groupLabel: "QA Admin Group" },
  // The Checker's two forwarding-back-to-Evaluator actions (split from the
  // former single "Endorsed to Evaluator") — same target group either way.
  "Checked and returned to evaluator": { groupId: 31, shortLabel: "Evaluator", groupLabel: "Evaluator Group" },
  [GMP_CHECKER_RETURN_FOR_REVIEW_ACTION]: { groupId: 31, shortLabel: "Evaluator", groupLabel: "Evaluator Group" },
  "Endorsed to LRD Chief Admin": { groupId: 17, shortLabel: "LRD Chief Admin",  groupLabel: "LRD Chief Admin Group" },
  "Forwarded to OD Receiving":   { groupId: 18, shortLabel: "OD Receiving",     groupLabel: "OD Receiving Group" },
  // Routes to the Signature Facilitator step (not straight to OD Releasing
  // anymore) — several people can be picked at once; whoever completes it
  // first wins (see GMP_MULTI_ASSIGNEE_STEPS, app/crud/gmp_record.py).
  "Endorsed to CDRR Director for signature": { groupId: 40, shortLabel: "CDRR-OD Signature Facilitator", groupLabel: "CDRR-OD Signature Facilitator Group", multi: true },
  // CDRR-OD Signature Facilitator's own single forwarding action, on to OD Releasing.
  "Endorsed to OD Releasing":    { groupId: 19, shortLabel: "OD Releasing",     groupLabel: "OD Releasing Group" },
  // FROO hands the NFI back to the Evaluator — same target group as the
  // Checker's return-to-Evaluator actions, different action string.
  "Forwarded to CDRR FGMP":       { groupId: 31, shortLabel: "Evaluator",        groupLabel: "Evaluator Group" },
  // ── Send-back actions ────────────────────────────────────────────────────
  "Return to Evaluator":         { groupId: 31, shortLabel: "Evaluator",        groupLabel: "Evaluator Group" },
  "Return to QA Admin":          { groupId: 34, shortLabel: "QA Admin",         groupLabel: "QA Admin Group" },
  "Return to LRD Chief Admin":   { groupId: 17, shortLabel: "LRD Chief Admin",  groupLabel: "LRD Chief Admin Group" },
};

// Forwarding actions whose NEXT step is an "Unclaimed" pool (CPR's OD-Receiving
// / OD-Releasing, same two offices): nobody is picked — the task waits in that
// step's Unclaimed tab and any member of its group claims it. Mirrors
// GMP_UNCLAIMED_STEP_GROUPS in app/crud/gmp_record.py. The value is the step the
// task lands in.
const GMP_UNCLAIMED_NEXT_ACTIONS = {
  "Forwarded to OD Receiving": "OD Receiving",
  "Endorsed to OD Releasing":  "OD Releasing",
};

// Actions that send the application BACKWARD. Their assignee dropdown
// pre-fills with the most recent holder of the step being returned to (the
// shortLabel above is that step's name), so a bounced application defaults
// back to the person who was working it. Still editable.
const GMP_SEND_BACK_ACTIONS = new Set([
  "Return to Evaluator",
  "Return to QA Admin",
  "Return to LRD Chief Admin",
  "Checked and returned to evaluator",     // the Checker's return to the Evaluator
  GMP_CHECKER_RETURN_FOR_REVIEW_ACTION,    // the Checker's return to the Evaluator
]);
// Resolves task.applicationStep to the canonical "Evaluator" / "Checker" key used
// by GMP_EVAL_CHECKER_ACTIONS / GMP_REMARKS_PRESETS below. Accepts both the new
// "Evaluator" name and the legacy "Quality Evaluator" (in case the backend hasn't
// renamed every stored value yet), case/whitespace-insensitively, so the rich
// Action/Decision/Remarks-preset form doesn't silently disappear on a mismatch.
const GMP_EVAL_CHECKER_STEP_ALIASES = {
  "evaluator": "Evaluator",
  "quality evaluator": "Evaluator",
  "checker": "Checker",
};
function resolveEvalCheckerStep(step) {
  return GMP_EVAL_CHECKER_STEP_ALIASES[String(step || "").trim().toLowerCase()] ?? null;
}
// ── Type of Issuance options — shown when Decision = "Approved" (full list)
// or "Disapproved" (locked to "Letter of Disapproval" only). Persisted to
// GMP_TYPE_OF_ISSUANCE on the record and to decision_result on the log.
const GMP_TYPE_OF_ISSUANCE_APPROVED_OPTIONS = [
  "CGMP Clearance",
  "CGMP Clearance - COC",
  "Notice for Inspection - Fresh Application",
  "Notice for Inspection - Renewal Application",
  "NFI due to Non-compliance",
  "Extension of Validity",
  "Permit to Register",
  "Acknowledgement Letter",
];
const GMP_DISAPPROVED_TYPE_OF_ISSUANCE = "Letter of Disapproval";

// Mirrors GMP_NO_CERT_ISSUANCE_TYPES / GMP_NO_SECPA_ONLY_TYPES in
// app/crud/gmp_record.py — kept in sync purely for informational UI notes;
// the backend is the actual source of truth for blanking these fields.
const GMP_NO_CERT_ISSUANCE_TYPES = new Set([
  "Notice for Inspection - Fresh Application",
  "Notice for Inspection - Renewal Application",
  "NFI due to Non-compliance",
  "Permit to Register",
  "Letter of Disapproval",
  "Acknowledgement Letter",
]);
const GMP_NO_SECPA_ONLY_TYPES = new Set(["Extension of Validity"]);
function certNoteFor(type) {
  if (!type) return null;
  if (GMP_NO_CERT_ISSUANCE_TYPES.has(type)) {
    return "This issuance type has no Certificate Number, Certificate Validity, or SECPA Number.";
  }
  if (GMP_NO_SECPA_ONLY_TYPES.has(type)) {
    return "This issuance type has a Certificate Number and Certificate Validity, but no SECPA Number.";
  }
  return null;
}



// Details step dropdown options
const GMP_CATEGORY_OPTIONS = ["PIC/S", "NON PIC/S", "LETTER and CORRECTION"];

const FIELD_LABELS = {
  GMP_LTO_COMPANY: "Name of Establishment", GMP_LTO_NUMBER: "LTO Number",
  GMP_TRANSACTION_TYPE: "Transaction Type", GMP_EST_CATEGORY: "Category",
  GMP_PRODUCT_LINE: "Product Line / Manufacturing Operation", GMP_DATE_RECEIVED: "Date Received",
  GMP_FOREIGN_MANUFACTURER: "Foreign Manufacturer", GMP_PICS_NONPICS: "PIC/S",
  GMP_TIMELINE: "Timeline", GMP_REMARKS: "Remarks",
  GMP_CERTIFICATE_NUMBER: "Certificate Number", GMP_TYPE_OF_ISSUANCE: "Type of Issuance",
  GMP_CERTIFICATE_VALIDITY: "Certificate Validity", GMP_SECPA_NUMBER: "SECPA Number",
  GMP_DECISION: "Recommendation", GMP_RELEASED_DATE: "Released Date", GMP_DATE_PRINTED: "Date Printed",
  GMP_END_DATE: "End Date", GMP_PROCESSED_TIME: "Processed Time", GMP_RELATED_DTN: "Related DTN",
  GMP_NOD_DATE_1: "1st Date of NOD", GMP_NOD_DATE_2: "2nd Date of NOD",
  GMP_NOD_DATE_3: "3rd Date of NOD", GMP_NOD_DATE_4: "4th Date of NOD", GMP_NOD_DATE_5: "5th Date of NOD",
  GMP_COMPLIANCE_DOCS_DATE_RECEIVED: "Compliance / Additional Docs Date Received",
  GMP_FOREIGN_MANUFACTURER_ADDRESS: "Foreign Manufacturer Address", GMP_LTO_ADDRESS: "Address",
};

// ── Step tab bar (display only — navigation is via Back/Next buttons only,
//    so users can't skip a step) ─────────────────────────────────────────────
const GMP_MODAL_STEP_LABELS = ["Details", "Documents", "Logs", "Action"];

// Full-width connected stepper — steps are spaced by flexible connector
// lines (not fixed-width pills), so the row always spans the modal instead
// of bunching up on the left when there are only a few steps. Kept deliberately
// thin (small circles, tight padding) so it doesn't eat into the step content
// area below it.
function StepTabs({ active, colors, darkMode }) {
  return (
    <div data-tour="wf-steps" style={{
      flexShrink: 0, padding: "7px 20px",
      background: darkMode ? "rgba(255,255,255,0.02)" : "rgba(16,185,129,0.03)",
      borderBottom: `1px solid ${colors.cardBorder}`,
      display: "flex", alignItems: "center",
    }}>
      {GMP_MODAL_STEP_LABELS.map((label, i) => {
        const id = i + 1;
        const isActive = active === id;
        const isDone = active > id;
        return (
          <React.Fragment key={id}>
            <div style={{
              display: "flex", alignItems: "center", gap: 7, flexShrink: 0,
              padding: "3px 9px 3px 3px", borderRadius: 999,
              background: isActive ? (darkMode ? "rgba(16,185,129,0.14)" : "#e7f8f0") : "transparent",
              transition: "background 0.18s",
            }}>
              <span style={{
                width: 18, height: 18, borderRadius: "50%", flexShrink: 0,
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: "0.6rem", fontWeight: 700,
                background: isActive
                  ? `linear-gradient(145deg,${ACCENT},#059669)`
                  : isDone ? `${ACCENT}18` : (darkMode ? "rgba(255,255,255,0.06)" : "#eef1f6"),
                color: isActive ? "#fff" : isDone ? ACCENT : colors.textTertiary,
                boxShadow: isActive ? `0 3px 8px -2px ${ACCENT}70` : "none",
                transition: "all 0.18s",
              }}>{isDone ? "✓" : id}</span>
              <span style={{
                fontSize: "0.7rem", fontWeight: isActive ? 700 : 500,
                color: isActive ? colors.textPrimary : colors.textTertiary,
                whiteSpace: "nowrap",
              }}>{label}</span>
            </div>
            {id < GMP_MODAL_STEP_LABELS.length && (
              <div style={{
                flex: 1, height: 1, margin: "0 10px", minWidth: 16, borderRadius: 1,
                background: isDone ? `${ACCENT}60` : colors.cardBorder,
                transition: "background 0.15s",
              }} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

// ── Custom dropdown ────────────────────────────────────────────────────────
// Replaces the native <select> for the action/decision fields so the OPEN
// list matches the modal (rounded panel, hover highlight, checkmark on the
// selected row, full theming) instead of the OS chrome. The panel is
// portalled to <body> so it isn't clipped by the modal's scroll area or
// shifted by the .wfFieldBox:hover transform.
//
//  props: value (string), onChange(value) → same as the old e.target.value,
//         options (string[] OR {value,label}[]), placeholder, colors,
//         disabled, invalid.
function GmpSelect({
  value,
  onChange,
  options,
  placeholder = "Select…",
  colors,
  disabled = false,
  invalid = false,
  allowClear = true, // show the placeholder as a selectable "clear" row
  ariaLabel,
  // Small auto-width pill trigger (not the full-width field row) — for
  // dropping this picker next to another control instead of its own
  // labeled field. Everything else about the component (options, keyboard
  // nav, the popover panel) behaves identically; only the trigger button's
  // own look/text changes. With triggerLabel set, the button always shows
  // that fixed text (e.g. "Remarks Preset") rather than the current
  // selection — it reads as an action ("pick a preset"), not a value field.
  compact = false,
  triggerLabel = null,
}) {
  const norm = options.map((o) =>
    o && typeof o === "object"
      ? { value: String(o.value), label: o.label }
      : { value: String(o), label: String(o) },
  );
  const strValue = String(value ?? "");
  const selected = norm.find((o) => o.value === strValue) || null;

  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [rect, setRect] = useState(null);
  const [hovered, setHovered] = useState(false); // compact+triggerLabel hover lift only
  const btnRef = useRef(null);
  const panelRef = useRef(null);
  const typeBuf = useRef({ str: "", t: 0 });
  const listId = useId();
  const dark = isDarkColors(colors);

  const place = useCallback(() => {
    const el = btnRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) {
      setOpen(false);
      return;
    }
    // A compact (icon-only or small-chip) trigger doesn't have a sensible
    // width/position of its own to hang a menu off — anchor the whole
    // panel (position AND size) to the textarea/input inside the same
    // marked field card (data-gmp-field-card) instead, e.g. the Doctrack
    // Remarks box, so it lines up with that field's own border and drops
    // directly below/above IT rather than the small trigger button.
    const fieldCardEl = el.closest("[data-gmp-field-card]");
    const fieldControlRect = compact
      ? fieldCardEl?.querySelector("textarea, input")?.getBoundingClientRect()
      : null;
    const anchor = fieldControlRect || r;
    // Keep the panel inside the modal card, not spilling onto the page behind it.
    const card = el.closest("[data-gmp-modal-card]")?.getBoundingClientRect();
    const topLimit = Math.max(8, card ? card.top + 8 : 8);
    const bottomLimit = Math.min(window.innerHeight - 8, card ? card.bottom - 8 : window.innerHeight - 8);
    const GAP = 4;
    const spaceBelow = bottomLimit - anchor.bottom - GAP;
    const spaceAbove = anchor.top - topLimit - GAP;
    const up = spaceBelow < 180 && spaceAbove > spaceBelow;
    const room = up ? spaceAbove : spaceBelow;
    setRect({
      left: Math.round(anchor.left),
      width: Math.round(anchor.width),
      top: up ? undefined : Math.round(anchor.bottom + GAP),
      bottom: up ? Math.round(window.innerHeight - anchor.top + GAP) : undefined,
      maxHeight: Math.max(120, Math.min(320, Math.round(room))),
    });
  }, [compact]);

  useLayoutEffect(() => {
    if (!open) return;
    place();
    const onDocDown = (e) => {
      if (btnRef.current?.contains(e.target) || panelRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    document.addEventListener("mousedown", onDocDown);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      document.removeEventListener("mousedown", onDocDown);
    };
  }, [open, place]);

  useEffect(() => {
    if (open) setActiveIdx(norm.findIndex((o) => o.value === strValue));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || activeIdx < 0) return;
    panelRef.current
      ?.querySelector(`[data-idx="${activeIdx}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [activeIdx, open]);

  const commit = (opt, refocus = true) => {
    onChange(opt.value);
    setOpen(false);
    if (refocus) btnRef.current?.focus();
  };

  const onKeyDown = (e) => {
    if (disabled) return;
    if (!open) {
      if (["Enter", " ", "ArrowDown", "ArrowUp"].includes(e.key)) {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      btnRef.current?.focus();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => Math.min(norm.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => Math.max(allowClear ? -1 : 0, i - 1));
    } else if (e.key === "Home") {
      e.preventDefault();
      setActiveIdx(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActiveIdx(norm.length - 1);
    } else if (e.key === "Enter" || e.key === "Tab") {
      const keepFocus = e.key === "Enter"; // Tab must be free to move focus on
      if (e.key === "Enter") e.preventDefault();
      if (activeIdx === -1) {
        if (allowClear) commit({ value: "" }, keepFocus);
        else setOpen(false);
      } else if (activeIdx >= 0) commit(norm[activeIdx], keepFocus);
      else setOpen(false);
    } else if (e.key.length === 1 && /\S/.test(e.key)) {
      const now = Date.now();
      typeBuf.current.str = now - typeBuf.current.t > 700 ? e.key : typeBuf.current.str + e.key;
      typeBuf.current.t = now;
      const q = typeBuf.current.str.toLowerCase();
      const hit = norm.findIndex((o) => String(o.label).toLowerCase().startsWith(q));
      if (hit >= 0) setActiveIdx(hit);
    }
  };

  const trigger = compact ? (triggerLabel ? {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    padding: "5px 12px",
    fontFamily: FONT,
    fontSize: "0.7rem",
    fontWeight: 700,
    whiteSpace: "nowrap",
    background: "#dcfce7",
    border: "1px solid #bbf7d0",
    borderRadius: 10,
    color: "#15803d",
    outline: "none",
    boxSizing: "border-box",
    flexShrink: 0,
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.55 : 1,
    transform: hovered && !disabled ? "translateY(-1px)" : "none",
    boxShadow: hovered && !disabled ? "0 4px 12px -4px rgba(21,128,61,0.5)" : "0 2px 5px -2px rgba(21,128,61,0.28)",
    transition: "transform 0.12s, box-shadow 0.12s",
  } : {
    width: 24,
    height: 24,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 0,
    background: "transparent",
    border: "none",
    borderRadius: 6,
    color: colors.textTertiary,
    outline: "none",
    boxSizing: "border-box",
    flexShrink: 0,
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.55 : 1,
  }) : {
    width: "100%",
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "0.35rem 0.5rem",
    fontFamily: FONT,
    fontSize: "0.8rem",
    textAlign: "left",
    background: editableFieldInnerBg(colors),
    border: `1px solid ${invalid ? "#ef4444" : "transparent"}`,
    borderRadius: 8,
    color: selected ? colors.textPrimary : colors.textTertiary,
    outline: "none",
    boxSizing: "border-box",
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.55 : 1,
    boxShadow: open ? `0 0 0 2px ${ACCENT}55` : "none",
    transition: "box-shadow 0.12s",
  };

  return (
    <>
      <button
        type="button"
        ref={btnRef}
        disabled={disabled}
        onClick={() => !disabled && setOpen((o) => !o)}
        onKeyDown={onKeyDown}
        onMouseEnter={() => compact && triggerLabel && setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={ariaLabel}
        style={trigger}
      >
        {!compact && (
          <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {selected ? selected.label : placeholder}
          </span>
        )}
        {compact && triggerLabel && (
          <>
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden style={{
              flexShrink: 0, transition: "transform 0.15s", transform: open ? "rotate(180deg)" : "none",
            }}>
              <path d="M2 3.5L5 6.5L8 3.5" stroke="currentColor" strokeWidth="1.5" fill="none"
                strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>{triggerLabel}</span>
          </>
        )}
        {/* triggerLabel already carries its own leading chevron above —
            skip this trailing one for that variant so the chip isn't
            doubled up on dropdown affordance. */}
        {!(compact && triggerLabel) && (
          <span
            aria-hidden
            title={compact ? (ariaLabel || "Presets") : undefined}
            style={{
              flexShrink: 0,
              transition: "transform 0.15s",
              transform: open ? "rotate(180deg)" : "none",
              color: colors.textTertiary,
              fontSize: compact ? "0.72rem" : "0.62rem",
              lineHeight: 1,
            }}
          >
            ▼
          </span>
        )}
      </button>

      {open && rect &&
        createPortal(
          <div
            ref={panelRef}
            id={listId}
            role="listbox"
            className="gmpTabScroll"
            style={{
              position: "fixed",
              left: rect.left,
              width: rect.width,
              top: rect.top,
              bottom: rect.bottom,
              maxHeight: rect.maxHeight,
              overflowY: "auto",
              zIndex: 11000,
              background: colors.cardBg,
              border: `1px solid ${colors.cardBorder}`,
              borderRadius: 10,
              boxShadow: dark
                ? "0 18px 44px -12px rgba(0,0,0,0.6)"
                : "0 18px 44px -12px rgba(15,23,42,0.28)",
              padding: 4,
              fontFamily: FONT,
              animation: "gmpBackdropIn 0.1s ease",
            }}
          >
            {allowClear && (
              <GmpSelectRow
                idx={-1}
                label={placeholder}
                muted
                selected={strValue === ""}
                active={activeIdx === -1}
                onMouseEnter={() => setActiveIdx(-1)}
                onSelect={() => commit({ value: "" })}
                colors={colors}
              />
            )}
            {norm.map((o, i) => (
              <GmpSelectRow
                key={o.value || i}
                idx={i}
                label={o.label}
                selected={o.value === strValue}
                active={i === activeIdx}
                onMouseEnter={() => setActiveIdx(i)}
                onSelect={() => commit(o)}
                colors={colors}
              />
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}

function GmpSelectRow({ idx, label, muted, selected, active, onSelect, onMouseEnter, colors }) {
  return (
    <div
      role="option"
      data-idx={idx}
      aria-selected={selected}
      onMouseEnter={onMouseEnter}
      onClick={onSelect}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "0.45rem 0.55rem",
        borderRadius: 7,
        fontSize: "0.8rem",
        cursor: "pointer",
        color: muted && !selected ? colors.textTertiary : colors.textPrimary,
        fontWeight: selected ? 700 : 500,
        background: active ? `${ACCENT}22` : selected ? `${ACCENT}12` : "transparent",
      }}
    >
      <span
        aria-hidden
        style={{
          flexShrink: 0,
          width: 13,
          color: ACCENT,
          fontSize: "0.72rem",
          visibility: selected ? "visible" : "hidden",
        }}
      >
        ✓
      </span>
      <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {label}
      </span>
    </div>
  );
}

// ── Custom date picker ─────────────────────────────────────────────────────
// Same idea as GmpSelect: replaces <input type="date"> so the calendar
// matches the modal instead of the OS chrome. Value in / out is the same
// "YYYY-MM-DD" string the native input used, so it's a drop-in.
function GmpDatePicker({
  value,
  onChange,
  colors,
  placeholder = "Pick a date…",
  disabled = false,
  fullWidth = false,
  ariaLabel,
  // When true the trigger is a real text field — you can type the date
  // (YYYY-MM-DD, or "Feb 16, 2026", or 2/16/2026) instead of only clicking
  // the calendar. Value in/out stays the same "YYYY-MM-DD" string.
  typable = false,
}) {
  const iso = toDateInputValue(value);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => {
    const p = isoParts(iso || isoToday());
    return { y: p.y, m: p.m };
  });
  const [focusISO, setFocusISO] = useState(iso || isoToday());
  const [rect, setRect] = useState(null);
  const btnRef = useRef(null);
  const inputRef = useRef(null);
  const panelRef = useRef(null);
  const dark = isDarkColors(colors);
  const today = isoToday();

  // Typable-mode local text state — only live while the field has focus;
  // otherwise the input shows the formatted (MM/DD/YYYY) saved value.
  const [text, setText] = useState("");
  const [editing, setEditing] = useState(false);
  const [badText, setBadText] = useState(false);

  // "YYYY-MM-DD" -> "MM/DD/YYYY" for display / seeding the editable text.
  const isoToMDY = (isoStr) => {
    if (!isoStr) return "";
    const { y, m, d } = isoParts(isoStr); // m is 0-based
    return `${_pad2(m + 1)}/${_pad2(d)}/${y}`;
  };

  const parseTyped = (raw) => {
    const s = String(raw).trim();
    if (!s) return "";
    let mm, dd, yy;
    let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);   // MM/DD/YYYY
    if (m) { mm = +m[1]; dd = +m[2]; yy = +m[3]; }
    else {
      m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);          // ISO fallback
      if (m) { yy = +m[1]; mm = +m[2]; dd = +m[3]; }
    }
    if (mm != null) {
      if (yy < 100) yy += 2000;
      const dt = new Date(yy, mm - 1, dd);
      return (dt.getFullYear() === yy && dt.getMonth() === mm - 1 && dt.getDate() === dd)
        ? isoFromDate(dt) : null;
    }
    const dt = new Date(s);                                   // "Feb 16, 2026" etc.
    return isNaN(dt.getTime()) ? null : isoFromDate(dt);
  };
  const restoreFocus = () => (typable ? inputRef.current : btnRef.current)?.focus();
  const commitText = () => {
    const parsed = parseTyped(text);
    if (parsed === null) { setBadText(true); return; }
    setBadText(false);
    setEditing(false);
    onChange(parsed);
  };

  useEffect(() => {
    if (!open) return;
    const base = iso || isoToday();
    const p = isoParts(base);
    setView({ y: p.y, m: p.m });
    setFocusISO(base);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const place = useCallback(() => {
    const el = btnRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) {
      setOpen(false);
      return;
    }
    const card = el.closest("[data-gmp-modal-card]")?.getBoundingClientRect();
    const topLimit = Math.max(8, card ? card.top + 8 : 8);
    const bottomLimit = Math.min(
      window.innerHeight - 8,
      card ? card.bottom - 8 : window.innerHeight - 8,
    );
    const cardLeft = card ? card.left + 8 : 8;
    const cardRight = card ? card.right - 8 : window.innerWidth - 8;
    const W = 260;
    const PANEL_H = 316;
    const GAP = 4;
    const below = bottomLimit - r.bottom - GAP;
    const above = r.top - topLimit - GAP;
    const up = below < PANEL_H && above > below;
    setRect({
      left: Math.round(Math.max(cardLeft, Math.min(r.left, cardRight - W))),
      width: W,
      top: up ? undefined : Math.round(r.bottom + GAP),
      bottom: up ? Math.round(window.innerHeight - r.top + GAP) : undefined,
      maxHeight: Math.max(240, Math.min(PANEL_H, Math.round(up ? above : below))),
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    place();
    const onDocDown = (e) => {
      if (btnRef.current?.contains(e.target) || panelRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    document.addEventListener("mousedown", onDocDown);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      document.removeEventListener("mousedown", onDocDown);
    };
  }, [open, place]);

  const pick = (dISO) => {
    onChange(dISO);
    setOpen(false);
    setEditing(false);
    setBadText(false);
    // In typable mode, leave focus off the input after a calendar pick so it
    // settles on the formatted value instead of snapping back into edit mode.
    if (!typable) restoreFocus();
  };

  const onKeyDown = (e) => {
    if (disabled) return;
    if (!open) {
      if (["Enter", " ", "ArrowDown"].includes(e.key)) {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    const p = isoParts(focusISO);
    const move = (days) => {
      e.preventDefault();
      const ni = isoFromDate(new Date(p.y, p.m, p.d + days));
      setFocusISO(ni);
      const np = isoParts(ni);
      setView({ y: np.y, m: np.m });
    };
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      restoreFocus();
    } else if (e.key === "ArrowLeft") move(-1);
    else if (e.key === "ArrowRight") move(1);
    else if (e.key === "ArrowUp") move(-7);
    else if (e.key === "ArrowDown") move(7);
    else if (e.key === "PageUp") {
      e.preventDefault();
      setView((v) => shiftMonth(v, e.shiftKey ? -12 : -1));
    } else if (e.key === "PageDown") {
      e.preventDefault();
      setView((v) => shiftMonth(v, e.shiftKey ? 12 : 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      pick(focusISO);
    }
  };

  const navBtn = {
    border: "none",
    background: "transparent",
    color: colors.textSecondary,
    cursor: "pointer",
    fontSize: "1rem",
    lineHeight: 1,
    padding: "4px 8px",
    borderRadius: 7,
    fontFamily: FONT,
  };
  const footBtn = {
    flex: 1,
    border: `1px solid ${colors.cardBorder}`,
    background: "transparent",
    color: colors.textSecondary,
    cursor: "pointer",
    fontSize: "0.72rem",
    fontWeight: 600,
    padding: "5px 0",
    borderRadius: 7,
    fontFamily: FONT,
  };

  const shellBorder = badText ? "#ef4444" : "transparent";
  const shellShadow = badText
    ? "0 0 0 2px rgba(239,68,68,0.45)"
    : (open || editing) ? `0 0 0 2px ${ACCENT}55` : "none";

  return (
    <>
      {typable ? (
        <div
          ref={btnRef}
          style={{
            width: fullWidth ? "100%" : "auto",
            minWidth: fullWidth ? undefined : 150,
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            padding: "0.15rem 0.2rem 0.15rem 0.5rem",
            background: editableFieldInnerBg(colors),
            border: `1px solid ${shellBorder}`,
            borderRadius: 8,
            boxSizing: "border-box",
            opacity: disabled ? 0.55 : 1,
            boxShadow: shellShadow,
            transition: "box-shadow 0.12s",
          }}
        >
          <input
            ref={inputRef}
            type="text"
            inputMode="numeric"
            disabled={disabled}
            aria-label={ariaLabel}
            placeholder={placeholder}
            value={editing ? text : isoToMDY(iso)}
            onFocus={() => { setEditing(true); setText(isoToMDY(iso)); setBadText(false); }}
            onChange={(e) => { setText(e.target.value); setBadText(false); }}
            onBlur={commitText}
            onKeyDown={(e) => {
              if (e.key === "Enter") { e.preventDefault(); commitText(); }
              else if (e.key === "Escape") {
                setEditing(false); setBadText(false);
                if (open) setOpen(false);
                inputRef.current?.blur();
              } else if (e.key === "ArrowDown" && !open) {
                e.preventDefault(); setOpen(true);
              }
            }}
            style={{
              flex: 1, minWidth: 0,
              border: "none", outline: "none", background: "transparent",
              padding: "0.2rem 0",
              fontFamily: FONT, fontSize: "0.8rem",
              color: iso || editing ? colors.textPrimary : colors.textTertiary,
              fontWeight: iso ? 600 : 400,
            }}
          />
          <button
            type="button"
            tabIndex={-1}
            disabled={disabled}
            onClick={() => !disabled && setOpen((o) => !o)}
            onKeyDown={onKeyDown}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-label="Open calendar to pick a date"
            style={{
              flexShrink: 0, border: "none", background: "transparent",
              cursor: disabled ? "not-allowed" : "pointer",
              color: colors.textSecondary, fontSize: "0.9rem", lineHeight: 1,
              padding: "4px 5px", borderRadius: 6,
            }}
          >
            📅
          </button>
        </div>
      ) : (
      <button
        type="button"
        ref={btnRef}
        disabled={disabled}
        onClick={() => !disabled && setOpen((o) => !o)}
        onKeyDown={onKeyDown}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={ariaLabel}
        style={{
          width: fullWidth ? "100%" : "auto",
          minWidth: fullWidth ? undefined : 150,
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          padding: "0.35rem 0.5rem",
          fontFamily: FONT,
          fontSize: "0.8rem",
          textAlign: "left",
          background: editableFieldInnerBg(colors),
          border: "1px solid transparent",
          borderRadius: 8,
          color: iso ? colors.textPrimary : colors.textTertiary,
          fontWeight: iso ? 600 : 400,
          outline: "none",
          boxSizing: "border-box",
          cursor: disabled ? "not-allowed" : "pointer",
          opacity: disabled ? 0.55 : 1,
          boxShadow: open ? `0 0 0 2px ${ACCENT}55` : "none",
          transition: "box-shadow 0.12s",
        }}
      >
        <span aria-hidden style={{ flexShrink: 0, fontSize: "0.82rem", lineHeight: 1 }}>📅</span>
        <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {iso ? fmtDateLong(iso) : placeholder}
        </span>
      </button>
      )}

      {open && rect &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label={ariaLabel || "Choose date"}
            onKeyDown={onKeyDown}
            style={{
              position: "fixed",
              left: rect.left,
              width: rect.width,
              top: rect.top,
              bottom: rect.bottom,
              maxHeight: rect.maxHeight,
              overflowY: "auto",
              zIndex: 11000,
              background: colors.cardBg,
              border: `1px solid ${colors.cardBorder}`,
              borderRadius: 12,
              padding: 10,
              fontFamily: FONT,
              boxShadow: dark
                ? "0 18px 44px -12px rgba(0,0,0,0.6)"
                : "0 18px 44px -12px rgba(15,23,42,0.28)",
              animation: "gmpBackdropIn 0.1s ease",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
              <button type="button" tabIndex={-1} aria-label="Previous month"
                onClick={() => setView((v) => shiftMonth(v, -1))} style={navBtn}>‹</button>
              <div style={{ fontSize: "0.78rem", fontWeight: 700, color: colors.textPrimary }}>
                {MONTH_NAMES[view.m]} {view.y}
              </div>
              <button type="button" tabIndex={-1} aria-label="Next month"
                onClick={() => setView((v) => shiftMonth(v, 1))} style={navBtn}>›</button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 2, marginBottom: 2 }}>
              {DOW.map((d) => (
                <div key={d} style={{
                  textAlign: "center", fontSize: "0.58rem", fontWeight: 700,
                  color: colors.textTertiary, padding: "2px 0",
                }}>{d}</div>
              ))}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 2 }}>
              {monthGrid(view).map((dt) => {
                const cellISO = isoFromDate(dt);
                const inMonth = dt.getMonth() === view.m;
                const isSel = !!iso && cellISO === iso;
                const isToday = cellISO === today;
                const isFocus = cellISO === focusISO;
                return (
                  <button
                    key={cellISO}
                    type="button"
                    tabIndex={-1}
                    onClick={() => pick(cellISO)}
                    onMouseEnter={() => setFocusISO(cellISO)}
                    aria-current={isToday ? "date" : undefined}
                    aria-selected={isSel}
                    style={{
                      border: "none",
                      borderRadius: 7,
                      padding: "6px 0",
                      fontFamily: FONT,
                      fontSize: "0.74rem",
                      cursor: "pointer",
                      fontWeight: isSel || isToday ? 700 : 500,
                      color: isSel ? "#fff" : inMonth ? colors.textPrimary : colors.textTertiary,
                      opacity: inMonth ? 1 : 0.45,
                      background: isSel
                        ? ACCENT
                        : isFocus
                          ? `${ACCENT}22`
                          : isToday
                            ? `${ACCENT}14`
                            : "transparent",
                    }}
                  >
                    {dt.getDate()}
                  </button>
                );
              })}
            </div>

            <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
              <button type="button" tabIndex={-1} onClick={() => pick(today)} style={footBtn}>Today</button>
              {iso && (
                <button type="button" tabIndex={-1} onClick={() => pick("")} style={footBtn}>Clear</button>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

// ── Editable dropdown field helper (Step 1) ─────────────────────────────────
function ESelectField({ label, fieldKey, value, originalValue, options, onChange, colors, fullWidth }) {
  const isDirty = String(value ?? "") !== String(originalValue ?? "");
  const rawValue = value ?? "";
  // Match the stored value against the option list case/whitespace-insensitively —
  // a <select> only shows a value as "selected" on an exact string match, so a DB
  // value like "initial" (or "Initial") against options like "INITIAL" would
  // otherwise silently render blank even though data is actually there.
  const matchedOption = options.find(
    (o) => o.trim().toLowerCase() === String(rawValue).trim().toLowerCase()
  );
  // If it's set but doesn't match any known option (legacy/unexpected data),
  // still show it — as its own option — rather than hiding it as blank.
  const hasUnknownValue = rawValue !== "" && !matchedOption;
  const selectValue = matchedOption ?? rawValue;
  return (
    <div className="wfFieldBox" style={{
      gridColumn: fullWidth ? "1 / -1" : undefined,
      padding: "0.6rem 0.75rem",
      background: editableFieldBg(colors),
      border: `1px solid ${isDirty ? "rgba(245,158,11,0.4)" : "transparent"}`,
      borderRadius: 12,
      boxShadow: fieldCardShadow(colors, isDirty),
      display: "flex", flexDirection: "column", gap: 5,
      transition: "box-shadow 0.15s, transform 0.15s",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <span style={{ fontSize: "0.58rem", fontWeight: 700, textTransform: "uppercase",
          letterSpacing: "0.07em", color: colors.textTertiary }}>{label}</span>
        {isDirty && (
          <span style={{
            fontSize: "0.55rem", fontWeight: 700, color: "#b45309",
            background: "rgba(245,158,11,0.14)", padding: "0.05rem 0.4rem", borderRadius: 99,
          }}>✎ edited</span>
        )}
      </div>
      <GmpSelect
        value={selectValue}
        onChange={(v) => onChange(fieldKey, v)}
        placeholder="Select…"
        options={
          hasUnknownValue
            ? [{ value: rawValue, label: `${rawValue} (current)` }, ...options]
            : options
        }
        colors={colors}
        ariaLabel={label}
      />
      {isDirty && (
        <span style={{ fontSize: "0.62rem", color: colors.textTertiary, fontStyle: "italic" }}>
          Original: {originalValue || "empty"}
        </span>
      )}
    </div>
  );
}
// ── Editable field helper (Step 1 / Step 2) ────────────────────────────────────
function EField({ label, fieldKey, value, originalValue, onChange, colors, fullWidth, placeholder, hint, multiline, rows = 4 }) {
  const isDirty = String(value ?? "") !== String(originalValue ?? "");
  const controlStyle = {
    width: "100%", padding: "0.35rem 0.5rem", background: editableFieldInnerBg(colors),
    border: "none",
    borderRadius: 8, color: colors.textPrimary, fontSize: "0.8rem",
    fontWeight: 600, outline: "none", boxSizing: "border-box", fontFamily: FONT,
  };
  return (
    <div className="wfFieldBox" style={{
      gridColumn: fullWidth ? "1 / -1" : undefined,
      padding: "0.6rem 0.75rem",
      background: editableFieldBg(colors),
      border: `1px solid ${isDirty ? "rgba(245,158,11,0.4)" : "transparent"}`,
      borderRadius: 12,
      boxShadow: fieldCardShadow(colors, isDirty),
      display: "flex", flexDirection: "column", gap: 5,
      transition: "box-shadow 0.15s, transform 0.15s",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <span style={{ fontSize: "0.58rem", fontWeight: 700, textTransform: "uppercase",
          letterSpacing: "0.07em", color: colors.textTertiary }}>{label}</span>
        {isDirty && (
          <span style={{
            fontSize: "0.55rem", fontWeight: 700, color: "#b45309",
            background: "rgba(245,158,11,0.14)", padding: "0.05rem 0.4rem", borderRadius: 99,
          }}>✎ edited</span>
        )}
      </div>
      {multiline ? (
        <textarea
          value={value ?? ""}
          placeholder={placeholder}
          rows={rows}
          onChange={(e) => onChange(fieldKey, e.target.value)}
          style={{ ...controlStyle, resize: "vertical", lineHeight: 1.45, minHeight: 72 }}
        />
      ) : (
        <input
          type="text"
          value={value ?? ""}
          placeholder={placeholder}
          onChange={(e) => onChange(fieldKey, e.target.value)}
          style={controlStyle}
        />
      )}
      {hint && !isDirty && (
        <span style={{ fontSize: "0.62rem", color: colors.textTertiary, fontStyle: "italic" }}>
          {hint}
        </span>
      )}
      {isDirty && (
        <span style={{ fontSize: "0.62rem", color: colors.textTertiary, fontStyle: "italic" }}>
          Original: {originalValue || "empty"}
        </span>
      )}
    </div>
  );
}

// ── Editable date field helper (Step 1 / Step 2) ────────────────────────────
function EDateField({ label, fieldKey, value, originalValue, onChange, colors, fullWidth }) {
  const isDirty = String(value ?? "") !== String(originalValue ?? "");
  return (
    <div className="wfFieldBox" style={{
      gridColumn: fullWidth ? "1 / -1" : undefined,
      padding: "0.6rem 0.75rem",
      background: editableFieldBg(colors),
      border: `1px solid ${isDirty ? "rgba(245,158,11,0.4)" : "transparent"}`,
      borderRadius: 12,
      boxShadow: fieldCardShadow(colors, isDirty),
      display: "flex", flexDirection: "column", gap: 5,
      transition: "box-shadow 0.15s, transform 0.15s",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <span style={{ fontSize: "0.58rem", fontWeight: 700, textTransform: "uppercase",
          letterSpacing: "0.07em", color: colors.textTertiary }}>{label}</span>
        {isDirty && (
          <span style={{
            fontSize: "0.55rem", fontWeight: 700, color: "#b45309",
            background: "rgba(245,158,11,0.14)", padding: "0.05rem 0.4rem", borderRadius: 99,
          }}>✎ edited</span>
        )}
      </div>
      <GmpDatePicker
        value={value}
        onChange={(v) => onChange(fieldKey, v)}
        colors={colors}
        fullWidth
        typable
        placeholder="MM/DD/YYYY"
        ariaLabel={label}
      />
      {isDirty && (
        <span style={{ fontSize: "0.62rem", color: colors.textTertiary, fontStyle: "italic" }}>
          Original: {originalValue || "empty"}
        </span>
      )}
    </div>
  );
}

// ── Section — labeled divider used to group fields within the Details step ──
function Section({ icon, title, colors, children }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{
          width: 22, height: 22, borderRadius: 8, flexShrink: 0,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: "0.72rem", background: `${ACCENT}14`,
        }}>{icon}</span>
        <span style={{ fontSize: "0.66rem", fontWeight: 700, textTransform: "uppercase",
          letterSpacing: "0.07em", color: colors.textTertiary, whiteSpace: "nowrap" }}>{title}</span>
        <div style={{ height: 1, flex: 1, background: colors.cardBorder, borderRadius: 1 }} />
      </div>
      {children}
    </div>
  );
}

// ── Step 1 — Details: record info + application details, merged (editable) ──
// DTN, Reference No, Related DTN and Status are all surfaced together in the
// summary card up top, instead of being split across two separate steps.
function StepDetails({ record, task, editedFields, onFieldChange, colors }) {
  if (!record) return <div style={{ padding: 24, color: colors.textTertiary, fontSize: "0.8rem" }}>Loading…</div>;
  const effectiveStatus = getEffectiveStatusWM(record);
  const statusCfg = effectiveStatus.toUpperCase() === "IN PROGRESS"
    ? { bg: "#fff7ed", color: "#c2410c" }
    : (GMP_STATUS_COLORS[effectiveStatus.toUpperCase()] ?? { bg: "#f1f5f9", color: "#64748b" });
  const val = (k) => (k in editedFields ? editedFields[k] : (record[k] ?? ""));

  // Timeline = total working days allotted from Date Received. An explicit
  // GMP_TIMELINE always wins; when it's blank we fall back to the Citizen's-
  // Charter default for the establishment category (PIC/S 60 / NON PIC/S 153)
  // — same rule the Queue / Tasks "Timeline" column uses (effectiveTimelineDays
  // in StatusTimelineBadge.jsx) and the same seeding the backend applies on
  // save (_apply_category_timeline in gmp_record.py). Reads through `val()` so
  // it reacts live to a Category the user picks here before submitting.
  const rawTimeline = String(val("GMP_TIMELINE") || "").trim();
  const explicitTimelineMatch = rawTimeline.match(/\d+/);
  const explicitTimelineDays = explicitTimelineMatch ? parseInt(explicitTimelineMatch[0], 10) : null;
  const categoryDays = categoryTimelineDays(val("GMP_EST_CATEGORY"));
  const effTimelineDays = explicitTimelineDays ?? categoryDays;
  const timelineFromCategory = explicitTimelineDays == null && categoryDays != null;

  let timelineBadge = null;
  if (effTimelineDays != null && effTimelineDays > 0 && record.GMP_DATE_RECEIVED) {
    const deadline = addWorkingDays(new Date(record.GMP_DATE_RECEIVED), effTimelineDays);
    const remaining = workingDaysUntilWM(toISODate(deadline));
    const isOverdue = remaining < 0;
    timelineBadge = {
      label: isOverdue ? `${Math.abs(remaining)}D Overdue` : `${remaining}D Left`,
      icon: isOverdue ? "⚠" : "✓",
      color: isOverdue ? "#dc2626" : "#16a34a",
    };
  }

  const label = (text, color) => (
    <div style={{ fontSize: "0.6rem", fontWeight: 700, textTransform: "uppercase",
      letterSpacing: "0.06em", color, marginBottom: 4 }}>{text}</div>
  );
  return (
    <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 18 }}>
      <div style={{
        padding: "16px 22px", borderRadius: 18,
        background: "linear-gradient(135deg,rgba(59,130,246,0.08),rgba(16,185,129,0.03))",
        boxShadow: "0 10px 28px -18px rgba(37,99,235,0.45)",
        display: "flex", gap: 30, flexWrap: "wrap", alignItems: "flex-start",
      }}>
        <div>
          {label("Document Tracking No.", "#2563eb")}
          <div style={{ fontSize: "1.05rem", fontWeight: 800, color: "#2563eb",
            textDecoration: "underline", fontFamily: "ui-monospace,monospace",
            minHeight: 22, display: "flex", alignItems: "center" }}>
            {task?.dtn || "—"}
          </div>
        </div>
        {record.GMP_RELATED_DTN && (
          <div>
            {label("Related DTN", "#16a34a")}
            <div style={{ fontSize: "0.95rem", fontWeight: 800, color: "#16a34a",
              fontFamily: "ui-monospace,monospace",
              minHeight: 22, display: "flex", alignItems: "center" }}>
              {record.GMP_RELATED_DTN}
            </div>
          </div>
        )}
        <div>
          {label("App Status", colors.textTertiary)}
          <span style={{ fontSize: "0.72rem", fontWeight: 700, padding: "4px 12px",
            borderRadius: 99, background: statusCfg.color, color: "#fff",
            display: "inline-flex", alignItems: "center", height: 22, boxSizing: "border-box" }}>
            {fmt(effectiveStatus)}
          </span>
        </div>
        {effTimelineDays != null && (
          <div>
            {label("Timeline", colors.textTertiary)}
            <div style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 22 }}>
              <span style={{ fontSize: "0.9rem", color: colors.textPrimary, whiteSpace: "nowrap" }}>
                <span style={{ fontWeight: 800 }}>{timelineFromCategory ? effTimelineDays : rawTimeline}</span>{" "}
                <span style={{ fontSize: "0.72rem", color: colors.textTertiary, fontWeight: 500 }}>
                  working days
                </span>
              </span>
            </div>
          </div>
        )}
        {timelineBadge && (
          <div style={{ marginLeft: "auto", alignSelf: "center" }}>
            <span style={{ fontSize: "0.68rem", fontWeight: 700, padding: "0 10px",
              borderRadius: 99, background: timelineBadge.color, color: "#fff", whiteSpace: "nowrap",
              display: "inline-flex", alignItems: "center", gap: "0.35rem", height: 22, boxSizing: "border-box",
              lineHeight: 1 }}>
              <span style={{ display: "inline-flex", alignItems: "center" }}>{timelineBadge.icon}</span>
              <span>{timelineBadge.label}</span>
            </span>
          </div>
        )}
      </div>

      <Section icon="🏢" title="Application Info" colors={colors}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <EField label="Name of Establishment" fieldKey="GMP_LTO_COMPANY" value={val("GMP_LTO_COMPANY")} originalValue={record.GMP_LTO_COMPANY} onChange={onFieldChange} colors={colors} fullWidth />
          <EField label="Address" fieldKey="GMP_LTO_ADDRESS" value={val("GMP_LTO_ADDRESS")} originalValue={record.GMP_LTO_ADDRESS} onChange={onFieldChange} colors={colors} fullWidth />
          <EField label="LTO Number" fieldKey="GMP_LTO_NUMBER" value={val("GMP_LTO_NUMBER")} originalValue={record.GMP_LTO_NUMBER} onChange={onFieldChange} colors={colors} />
          <ESelectField label="Transaction Type" fieldKey="GMP_TRANSACTION_TYPE" value={val("GMP_TRANSACTION_TYPE")} originalValue={record.GMP_TRANSACTION_TYPE} options={GMP_TRANSACTION_TYPE_OPTIONS} onChange={onFieldChange} colors={colors} />
          <ESelectField label="Category" fieldKey="GMP_EST_CATEGORY" value={val("GMP_EST_CATEGORY")} originalValue={record.GMP_EST_CATEGORY} options={GMP_CATEGORY_OPTIONS} onChange={onFieldChange} colors={colors} />
          <EDateField label="Date Received" fieldKey="GMP_DATE_RECEIVED" value={val("GMP_DATE_RECEIVED")} originalValue={record.GMP_DATE_RECEIVED} onChange={onFieldChange} colors={colors} />
          <EField label="Foreign Manufacturer" fieldKey="GMP_FOREIGN_MANUFACTURER" value={val("GMP_FOREIGN_MANUFACTURER")} originalValue={record.GMP_FOREIGN_MANUFACTURER} onChange={onFieldChange} colors={colors} />
          <EField label="Related DTN" fieldKey="GMP_RELATED_DTN" value={val("GMP_RELATED_DTN")} originalValue={record.GMP_RELATED_DTN} onChange={onFieldChange} colors={colors} />
          <EField label="Timeline" fieldKey="GMP_TIMELINE" value={val("GMP_TIMELINE")} originalValue={record.GMP_TIMELINE} onChange={onFieldChange} colors={colors}
            placeholder={timelineFromCategory ? `${effTimelineDays} (from category)` : undefined}
            hint={timelineFromCategory
              ? `Not set — showing ${effTimelineDays} working days from the "${val("GMP_EST_CATEGORY")}" category. Type a value to override.`
              : undefined} />
          <EField label="Foreign Manufacturer Address" fieldKey="GMP_FOREIGN_MANUFACTURER_ADDRESS" value={val("GMP_FOREIGN_MANUFACTURER_ADDRESS")} originalValue={record.GMP_FOREIGN_MANUFACTURER_ADDRESS} onChange={onFieldChange} colors={colors} fullWidth />
          <EField label="Product Line / Manufacturing Operation" fieldKey="GMP_PRODUCT_LINE" value={val("GMP_PRODUCT_LINE")} originalValue={record.GMP_PRODUCT_LINE} onChange={onFieldChange} colors={colors} fullWidth multiline rows={5} />
          <EField label="Remarks" fieldKey="GMP_REMARKS" value={val("GMP_REMARKS")} originalValue={record.GMP_REMARKS} onChange={onFieldChange} colors={colors} fullWidth />
        </div>
      </Section>

      <Section icon="📄" title="Issuance & Certificate" colors={colors}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <ESelectField label="Type of Issuance" fieldKey="GMP_TYPE_OF_ISSUANCE" value={val("GMP_TYPE_OF_ISSUANCE")} originalValue={record.GMP_TYPE_OF_ISSUANCE} options={[...GMP_TYPE_OF_ISSUANCE_APPROVED_OPTIONS, GMP_DISAPPROVED_TYPE_OF_ISSUANCE]} onChange={onFieldChange} colors={colors} />
          <EField label="Certificate Number" fieldKey="GMP_CERTIFICATE_NUMBER" value={val("GMP_CERTIFICATE_NUMBER")} originalValue={record.GMP_CERTIFICATE_NUMBER} onChange={onFieldChange} colors={colors} />
          <EDateField label="Certificate Validity" fieldKey="GMP_CERTIFICATE_VALIDITY" value={val("GMP_CERTIFICATE_VALIDITY")} originalValue={record.GMP_CERTIFICATE_VALIDITY} onChange={onFieldChange} colors={colors} />
          <EField label="SECPA Number" fieldKey="GMP_SECPA_NUMBER" value={val("GMP_SECPA_NUMBER")} originalValue={record.GMP_SECPA_NUMBER} onChange={onFieldChange} colors={colors} />
        </div>
      </Section>

      <Section icon="🗓️" title="Dates & Processing" colors={colors}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <EDateField label="Released Date" fieldKey="GMP_RELEASED_DATE" value={val("GMP_RELEASED_DATE")} originalValue={record.GMP_RELEASED_DATE} onChange={onFieldChange} colors={colors} />
          <EDateField label="Date Printed" fieldKey="GMP_DATE_PRINTED" value={val("GMP_DATE_PRINTED")} originalValue={record.GMP_DATE_PRINTED} onChange={onFieldChange} colors={colors} />
          <EDateField label="End Date" fieldKey="GMP_END_DATE" value={val("GMP_END_DATE")} originalValue={record.GMP_END_DATE} onChange={onFieldChange} colors={colors} />
          <EField label="Processed Time" fieldKey="GMP_PROCESSED_TIME" value={val("GMP_PROCESSED_TIME")} originalValue={record.GMP_PROCESSED_TIME} onChange={onFieldChange} colors={colors} />
        </div>
      </Section>

      <Section icon="⏰" title="Notice of Deficiency" colors={colors}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
          {[1,2,3,4,5].map(n => (
            <EDateField key={n}
              label={`${n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : n+"th"} Date of NOD`}
              fieldKey={`GMP_NOD_DATE_${n}`}
              value={val(`GMP_NOD_DATE_${n}`)}
              originalValue={record[`GMP_NOD_DATE_${n}`]}
              onChange={onFieldChange} colors={colors} />
          ))}
        </div>
      </Section>

      <Section icon="📋" title="Compliance Docs" colors={colors}>
        <EDateField label="Compliance / Additional Docs Date Received" fieldKey="GMP_COMPLIANCE_DOCS_DATE_RECEIVED" value={val("GMP_COMPLIANCE_DOCS_DATE_RECEIVED")} originalValue={record.GMP_COMPLIANCE_DOCS_DATE_RECEIVED} onChange={onFieldChange} colors={colors} fullWidth />
      </Section>
    </div>
  );
}

// ── Step 2 — Upload Documents (shared with GMPDocumentsModal.jsx) ──────────────
function StepDocsGMP({ task, colors, darkMode }) {
  return (
    <div style={{ padding: "16px 20px", flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
      <ApplicationDocumentsPanel
        dtn={task?.dtn}
        dbEntryType="FGMP"
        mainDbId={task?.gmp_record_id}
        colors={colors}
        darkMode={darkMode}
        enableWorksheetEditing
        fillHeight
      />
    </div>
  );
}

// ── Step 3 — Application logs timeline ───────────────────────────────────────
function LogCard({ log, isLast, colors }) {
  const isDone   = log.application_status === "COMPLETED" || log.application_status === "RELEASED";
  const isActive = log.application_status === "IN PROGRESS";
  const stepDef  = GMP_STEPS.find(s => s.id === log.application_step || s.label === log.application_step);
  const color    = stepDef?.color ?? "#6366f1";
  return (
    <div style={{ display: "flex", gap: 13 }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", flexShrink: 0 }}>
        <div style={{
          width: 32, height: 32, borderRadius: "50%", flexShrink: 0,
          background: isDone ? `linear-gradient(145deg,${ACCENT},#059669)` : isActive ? "linear-gradient(145deg,#fb923c,#f97316)" : "#eef1f6",
          display: "flex", alignItems: "center", justifyContent: "center",
          color: isDone || isActive ? "#fff" : "#9aa1ad", fontSize: "0.82rem", fontWeight: 800,
          boxShadow: isActive ? "0 0 0 5px rgba(249,115,22,0.16)" : isDone ? `0 3px 10px -3px ${ACCENT}70` : "none",
        }}>{isDone ? "✓" : isActive ? "●" : "○"}</div>
        {!isLast && <div style={{ width: 2, flex: 1, minHeight: 14, margin: "4px 0", borderRadius: 1,
          background: isDone ? `${ACCENT}45` : colors.divider }} />}
      </div>
      {/* A full hairline border (not just the drop shadow) is what actually
          reads as "separate surface" at rest against a same-tone page
          background — the shadow alone was too easy to miss without
          hovering. borderLeft is re-declared after the shorthand so its
          thicker step-colored accent wins over the shorthand's left edge. */}
      <div className="wfLogCard" style={{ flex: 1, marginBottom: isLast ? 0 : 16,
        background: colors.cardBg, borderRadius: 16, overflow: "hidden",
        border: `1px solid ${colors.cardBorder}`,
        borderLeft: `3px solid ${isActive ? "#f97316" : isDone ? color : "#cbd2dc"}`,
        boxShadow: isActive ? "0 8px 22px -10px rgba(249,115,22,0.35)" : "0 4px 16px -10px rgba(16,24,20,0.16)",
      }}>
        {(() => {
          // action_type doubles as a system tag (REASSIGNMENT/REROUTE/
          // ISSUANCE_ADDED) on some rows and as the Decision value
          // (Approved/Disapproved/etc.) on eval/checker rows — tell them
          // apart before rendering.
          const isSystemTag = log.action_type === "REASSIGNMENT" || log.action_type === "REROUTE" || log.action_type === "ISSUANCE_ADDED" || log.action_type === "UNDECK";
          const decisionValue = isSystemTag ? null : log.action_type;
          return (
            <>
              <div style={{ padding: "10px 14px 7px", borderBottom: `1px solid ${colors.divider}`,
                display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
                <span style={{ display: "flex", alignItems: "baseline", gap: 6, flexWrap: "wrap" }}>
                  <span style={{ fontWeight: 700, fontSize: "0.85rem", color: colors.textPrimary }}>{log.application_step}</span>
                  {/* No "Assigned To" label — just the name in the step's own
                      color, tying it to who's handling/handled this step
                      without implying a live, ongoing assignment. */}
                  {/* Owner resolved live from user_id by the backend
                      (assignee_username); the stored user_name is only a
                      fallback for old rows that never got an id. */}
                  {(log.assignee_username || log.user_name) && (
                    <span style={{ fontSize: "0.72rem", fontWeight: 600, color }}>
                      · {log.assignee_username || log.user_name}
                      {log.assignee_alias ? ` (${log.assignee_alias})` : ""}
                    </span>
                  )}
                </span>
                <div style={{ display: "flex", gap: 6 }}>
                  <span style={{ fontSize: "0.63rem", fontWeight: 700, padding: "2px 8px", borderRadius: 99,
                    background: isDone ? "#dcfce7" : isActive ? "#fff7ed" : "#f1f5f9",
                    color: isDone ? "#15803d" : isActive ? "#c2410c" : "#94a3b8" }}>
                    {log.application_status || "Pending"}
                  </span>
                  {isSystemTag && <span style={{ fontSize: "0.63rem", fontWeight: 700, padding: "2px 8px",
                    borderRadius: 99, background: "rgba(99,102,241,0.08)", color: "#6366f1" }}>
                    {log.action_type === "ISSUANCE_ADDED" ? "Issuance Added" : log.action_type === "UNDECK" ? "Undecked" : log.action_type}
                  </span>}
                </div>
              </div>
              <div style={{ padding: "8px 14px", display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: "6px 12px" }}>
                <div><p style={{ margin: "0 0 2px", fontSize: "0.58rem", fontWeight: 700,
                  textTransform: "uppercase", letterSpacing: "0.07em", color: colors.textTertiary }}>Action</p>
                  <p style={{ margin: 0, fontSize: "0.74rem", color: colors.textPrimary }}>{log.application_decision || "—"}</p></div>
                <div><p style={{ margin: "0 0 2px", fontSize: "0.58rem", fontWeight: 700,
                  textTransform: "uppercase", letterSpacing: "0.07em", color: colors.textTertiary }}>Recommendation</p>
                  <p style={{ margin: 0, fontSize: "0.74rem", color: colors.textPrimary }}>{decisionValue || "—"}</p></div>
                <div><p style={{ margin: "0 0 2px", fontSize: "0.58rem", fontWeight: 700,
                  textTransform: "uppercase", letterSpacing: "0.07em", color: colors.textTertiary }}>Forwarded On</p>
                  <p style={{ margin: 0, fontSize: "0.72rem", color: colors.textPrimary }}>{fmtDT(log.start_date)}</p></div>
                <div><p style={{ margin: "0 0 2px", fontSize: "0.58rem", fontWeight: 700,
                  textTransform: "uppercase", letterSpacing: "0.07em", color: colors.textTertiary }}>Accomplished</p>
                  <p style={{ margin: 0, fontSize: "0.72rem", color: colors.textPrimary }}>{fmtDT(log.accomplished_date)}</p></div>
                {log.decision_result && <div style={{ gridColumn: "1/-1" }}>
                  <p style={{ margin: "0 0 2px", fontSize: "0.58rem", fontWeight: 700,
                    textTransform: "uppercase", letterSpacing: "0.07em", color: colors.textTertiary }}>Type of Issuance</p>
                  <p style={{ margin: 0, fontSize: "0.74rem", fontWeight: 600, color: colors.textPrimary }}>{log.decision_result}</p>
                </div>}
                {log.decision_authority_name && <div style={{ gridColumn: "1/-1" }}>
                  <p style={{ margin: "0 0 2px", fontSize: "0.58rem", fontWeight: 700,
                    textTransform: "uppercase", letterSpacing: "0.07em", color: colors.textTertiary }}>Decision Authority (Signed By)</p>
                  <p style={{ margin: 0, fontSize: "0.74rem", fontWeight: 600, color: colors.textPrimary }}>{log.decision_authority_name}</p>
                </div>}
                {log.doctrack_remarks && <div style={{ gridColumn: "1/-1" }}>
                  <p style={{ margin: "0 0 2px", fontSize: "0.58rem", fontWeight: 700,
                    textTransform: "uppercase", letterSpacing: "0.07em", color: colors.textTertiary }}>Remarks Preset (Doctrack)</p>
                  <p style={{ margin: 0, fontSize: "0.74rem", fontWeight: 600, color: colors.textPrimary }}>{log.doctrack_remarks}</p>
                </div>}
                {log.application_remarks && <div style={{ gridColumn: "1/-1" }}>
                  <p style={{ margin: "0 0 2px", fontSize: "0.58rem", fontWeight: 700,
                    textTransform: "uppercase", letterSpacing: "0.07em", color: colors.textTertiary }}>Remarks</p>
                  <p style={{ margin: 0, fontSize: "0.72rem", color: colors.textSecondary, fontStyle: "italic" }}>{log.application_remarks}</p>
                </div>}
              </div>
              {log.deadline_date && (() => {
                const remaining = workingDaysUntilWM(log.deadline_date);
                const status = remaining < 0
                  ? { label: "Overdue", color: "#ef4444", bg: "rgba(239,68,68,0.12)", dot: "#ef4444" }
                  : remaining <= 3
                    ? { label: "Due Soon", color: "#c2410c", bg: "rgba(245,158,11,0.14)", dot: "#f59e0b" }
                    : { label: "On Track", color: "#15803d", bg: "rgba(16,185,129,0.14)", dot: "#10b981" };
                return (
                  <div style={{
                    margin: "0 14px 14px", padding: "10px 13px", borderRadius: 12,
                    background: status.bg,
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    flexWrap: "wrap", gap: 8,
                  }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
                      <div>
                        <p style={{ margin: "0 0 2px", fontSize: "0.56rem", fontWeight: 700,
                          textTransform: "uppercase", letterSpacing: "0.07em", color: status.color }}>
                          ⏰ Compliance Deadline
                        </p>
                        <p style={{ margin: 0, fontSize: "0.78rem", fontWeight: 700, color: status.color }}>
                          {formatShortDateWM(log.deadline_date)}
                        </p>
                      </div>
                      {log.working_days != null && (
                        <div>
                          <p style={{ margin: "0 0 2px", fontSize: "0.56rem", fontWeight: 700,
                            textTransform: "uppercase", letterSpacing: "0.07em", color: colors.textTertiary }}>
                            Allotted
                          </p>
                          <p style={{ margin: 0, fontSize: "0.74rem", fontWeight: 700, color: colors.textPrimary }}>
                            {log.working_days}d
                          </p>
                        </div>
                      )}
                      <div>
                        <p style={{ margin: "0 0 2px", fontSize: "0.56rem", fontWeight: 700,
                          textTransform: "uppercase", letterSpacing: "0.07em", color: colors.textTertiary }}>
                          Remaining
                        </p>
                        <p style={{ margin: 0, fontSize: "0.74rem", fontWeight: 700, color: colors.textPrimary }}>
                          {remaining < 0 ? `${Math.abs(remaining)}d overdue` : `${remaining}d left`}
                        </p>
                      </div>
                    </div>
                    <span style={{
                      fontSize: "0.65rem", fontWeight: 700, padding: "3px 10px", borderRadius: 99,
                      background: colors.cardBg, color: status.color, border: `1px solid ${status.color}50`,
                      display: "flex", alignItems: "center", gap: 5, whiteSpace: "nowrap",
                    }}>
                      <span style={{ width: 6, height: 6, borderRadius: "50%", background: status.dot, display: "inline-block" }} />
                      {status.label.toUpperCase()}
                    </span>
                  </div>
                );
              })()}
            </>
          );
        })()}
      </div>
    </div>
  );
}

function StepLogs({ gmpRecordId, dtn, colors }) {
  const [logs, setLogs]       = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);

  useEffect(() => {
    if (!gmpRecordId) return;
    setLoading(true);
    getGMPRecordLogs(gmpRecordId)
      .then(data => { setLogs(data); setLoading(false); })
      .catch(() => { setError("Failed to load logs."); setLoading(false); });
  }, [gmpRecordId]);

  const completed  = logs.filter(l => l.application_status === "COMPLETED" || l.application_status === "RELEASED").length;
  const inProgress = logs.filter(l => l.application_status === "IN PROGRESS").length;

  if (loading) return (
    <div style={{ padding: 32, display: "flex", justifyContent: "center", color: colors.textTertiary, fontSize: "0.8rem" }}>
      <span style={{ display: "inline-block", width: 16, height: 16, border: "2px solid rgba(16,185,129,0.2)",
        borderTopColor: ACCENT, borderRadius: "50%", animation: "spin 0.6s linear infinite", marginRight: 8 }} />
      Loading logs…
    </div>
  );
  if (error) return <div style={{ padding: 24, color: "#ef4444", fontSize: "0.8rem" }}>{error}</div>;

  return (
    <div style={{ padding: "16px 20px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
        marginBottom: 16, padding: "9px 14px", background: colors.badgeBg, borderRadius: 14,
        boxShadow: fieldCardShadow(colors, false) }}>
        <span style={{ fontSize: "0.75rem", color: colors.textTertiary }}>
          <strong style={{ color: colors.textPrimary }}>{logs.length}</strong> log{logs.length !== 1 ? "s" : ""} · DTN{" "}
          <strong style={{ color: ACCENT, fontFamily: "ui-monospace,monospace" }}>{dtn}</strong>
        </span>
        <div style={{ display: "flex", gap: 6 }}>
          {completed > 0 && <span style={{ fontSize: "0.63rem", fontWeight: 700, padding: "2px 8px",
            borderRadius: 99, background: "#dcfce7", color: "#15803d" }}>{completed} completed</span>}
          {inProgress > 0 && <span style={{ fontSize: "0.63rem", fontWeight: 700, padding: "2px 8px",
            borderRadius: 99, background: "#fff7ed", color: "#c2410c" }}>{inProgress} in progress</span>}
        </div>
      </div>
      {logs.length === 0
        ? <div style={{ textAlign: "center", padding: 32, color: colors.textTertiary, fontSize: "0.8rem" }}>No logs yet.</div>
        : logs.map((log, i) => <LogCard key={log.id ?? i} log={log} isLast={i === logs.length - 1} colors={colors} />)
      }
    </div>
  );
}

// ── Reference Number tab bar ─────────────────────────────────────────────────
// Minimal underline-tab design — a single accent color (instead of a
// different hue per reference), differentiated by a small badge rather than
// color-coding, so multiple reference numbers read as one coherent group
// instead of a scatter of colors.
//
// The DTN is the application — it's what the stepped workflow (Details /
// Documents / Logs / Action) belongs to and what "editing this application"
// means. A reference number is NOT a second application; it's just another
// Type of Issuance filed under the same DTN, so its tab only ever exposes
// issuance-scoped fields (see RefNoPanel) — no workflow, no steps.
function RefNoTabBar({ siblings, record, activeRefTab, onChange, colors, darkMode }) {
  // `siblings` (from GET /siblings) and `record` (from GET /{id}) are fetched
  // independently and can resolve at slightly different times — fall back to
  // `record` itself so the primary tab never shows a blank/placeholder label
  // while siblings are still loading or if the DTN's "-01" match is momentarily missing.
  const primaryFromSiblings = siblings.find(s => (s.GMP_REFERENCE_NO || "").endsWith("-01"));
  const primary = primaryFromSiblings ?? record;
  const others = siblings.filter(s => s.GMP_ID !== primary?.GMP_ID);

  const Tab = ({ isActive, onClick, children, badge }) => (
    <button onClick={onClick} style={{
      flexShrink: 0, display: "flex", alignItems: "center", gap: 6,
      padding: "4px 10px", border: "none",
      borderRadius: 999,
      background: isActive ? (darkMode ? "rgba(16,185,129,0.16)" : "#e7f8f0") : "transparent",
      fontFamily: FONT, fontSize: "0.76rem", fontWeight: isActive ? 700 : 500,
      color: isActive ? colors.textPrimary : colors.textTertiary,
      cursor: "pointer", whiteSpace: "nowrap", transition: "all 0.15s",
    }}>
      {children}
      {badge && (
        <span style={{
          fontSize: "0.56rem", fontWeight: 700, padding: "1px 6px", borderRadius: 99,
          background: isActive ? `${ACCENT}20` : colors.badgeBg,
          color: isActive ? ACCENT : colors.textTertiary,
        }}>{badge}</span>
      )}
    </button>
  );

  return (
    <div style={{
      flexShrink: 0, padding: "5px 18px 6px",
      background: darkMode ? "rgba(255,255,255,0.02)" : "rgba(16,185,129,0.03)",
      borderBottom: `1px solid ${colors.cardBorder}`,
    }}>
      <div className="gmpTabScroll" style={{
        display: "flex", alignItems: "center", gap: 6, overflowX: "auto",
      }}>
        <span style={{ fontSize: "0.6rem", fontWeight: 700, color: colors.textTertiary,
          textTransform: "uppercase", letterSpacing: "0.06em", flexShrink: 0 }}>
          View
        </span>
        <Tab isActive={activeRefTab === "primary"} onClick={() => onChange("primary")} badge="DTN">
          <span style={{ fontFamily: "ui-monospace,monospace" }}>
            {primary?.GMP_DTN ?? record?.GMP_DTN ?? "Application"}
          </span>
        </Tab>
        {others.map(s => (
          <Tab key={s.GMP_ID} isActive={activeRefTab === s.GMP_ID} onClick={() => onChange(s.GMP_ID)} badge="ISSUANCE">
            <span style={{ fontFamily: "ui-monospace,monospace" }}>{s.GMP_REFERENCE_NO}</span>
            <span style={{ opacity: 0.7, fontWeight: 400 }}> · {s.GMP_TYPE_OF_ISSUANCE || "—"}</span>
          </Tab>
        ))}
        <Tab isActive={activeRefTab === "all"} onClick={() => onChange("all")}>
          All ({siblings.length})
        </Tab>
      </div>
    </div>
  );
}

// ── Reference Number panel — sibling edit form / "All" stacked view ─────────
function RefNoPanel({ siblings, activeRefTab, siblingEdits, setSiblingEdits, siblingSaving, siblingError, onSave, colors }) {
  const inp = {
    width: "100%", padding: "0.5rem 0.7rem", fontFamily: FONT, fontSize: "0.78rem",
    background: editableFieldInnerBg(colors), border: "none",
    borderRadius: 10, color: colors.textPrimary, outline: "none", boxSizing: "border-box",
    boxShadow: fieldCardShadow(colors, false),
  };
  const lbl = {
    display: "block", fontSize: "0.6rem", fontWeight: 700, textTransform: "uppercase",
    letterSpacing: "0.05em", color: colors.textTertiary, marginBottom: "0.3rem",
  };

  if (activeRefTab === "all") {
    return (
      <div style={{ padding: "16px 20px" }}>
        <div style={{ fontSize: "0.78rem", fontWeight: 700, color: colors.textPrimary, marginBottom: 10 }}>
          All Reference Numbers — DTN {siblings[0]?.GMP_DTN}
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ borderCollapse: "collapse", width: "100%", fontSize: "0.74rem" }}>
            <thead>
              <tr>
                {["Reference No", "Type of Issuance", "Certificate No.", "Certificate Validity", "SECPA No.", "Current Step"].map(h => (
                  <th key={h} style={{ padding: "6px 10px", textAlign: "left", fontSize: "0.6rem",
                    fontWeight: 700, textTransform: "uppercase", color: colors.textTertiary,
                    borderBottom: `1px solid ${colors.cardBorder}` }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {siblings.map(s => {
                const isPrimary = (s.GMP_REFERENCE_NO || "").endsWith("-01");
                return (
                  <tr key={s.GMP_ID}>
                    <td style={{ padding: "8px 10px", fontFamily: "ui-monospace,monospace", fontWeight: 700,
                      color: isPrimary ? ACCENT : "#a855f7" }}>
                      {s.GMP_REFERENCE_NO} {isPrimary && "★"}
                    </td>
                    <td style={{ padding: "8px 10px", color: colors.textPrimary }}>{s.GMP_TYPE_OF_ISSUANCE || "—"}</td>
                    <td style={{ padding: "8px 10px", color: colors.textPrimary }}>{s.GMP_CERTIFICATE_NUMBER || "—"}</td>
                    <td style={{ padding: "8px 10px", color: colors.textPrimary }}>{s.GMP_CERTIFICATE_VALIDITY || "—"}</td>
                    <td style={{ padding: "8px 10px", color: colors.textPrimary }}>{s.GMP_SECPA_NUMBER || "—"}</td>
                    <td style={{ padding: "8px 10px", color: colors.textPrimary }}>{s.GMP_CURRENT_STEP || "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p style={{ marginTop: 12, fontSize: "0.68rem", color: colors.textTertiary }}>
          ★ Primary reference — the only one with an active workflow. Submit always advances this one.
        </p>
      </div>
    );
  }

  const rec = siblings.find(s => s.GMP_ID === activeRefTab);
  if (!rec) return null;
  const edit = siblingEdits[rec.GMP_ID] ?? {};
  const val = (k) => (k in edit ? edit[k] : (rec[k] ?? ""));
  const setField = (k, v) => setSiblingEdits(p => ({ ...p, [rec.GMP_ID]: { ...(p[rec.GMP_ID] ?? {}), [k]: v } }));
  const type = val("GMP_TYPE_OF_ISSUANCE");
  const showCertFields = !GMP_NO_CERT_ISSUANCE_TYPES.has(type);
  const showSecpa = showCertFields && !GMP_NO_SECPA_ONLY_TYPES.has(type);

  return (
    <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 12, maxWidth: 480 }}>
      <div style={{ fontSize: "0.75rem", color: colors.textTertiary }}>
        Editing reference <strong style={{ color: "#a855f7", fontFamily: "ui-monospace,monospace" }}>{rec.GMP_REFERENCE_NO}</strong>
        {" "}— only its own issuance fields. This does not affect the primary Submit button below.
      </div>
      <div>
        <label style={lbl}>Type of Issuance</label>
        <GmpSelect value={type} onChange={(v) => setField("GMP_TYPE_OF_ISSUANCE", v)} allowClear={false}
          placeholder="Select type of issuance…"
          options={[...GMP_TYPE_OF_ISSUANCE_APPROVED_OPTIONS, GMP_DISAPPROVED_TYPE_OF_ISSUANCE]}
          colors={colors} ariaLabel="Type of Issuance" />
      </div>
      {showCertFields && (
        <div>
          <label style={lbl}>Certificate Number</label>
          <input value={val("GMP_CERTIFICATE_NUMBER")} onChange={e => setField("GMP_CERTIFICATE_NUMBER", e.target.value)} style={inp} />
        </div>
      )}
      {showCertFields && (
        <div>
          <label style={lbl}>Certificate Validity</label>
          <input value={val("GMP_CERTIFICATE_VALIDITY")} onChange={e => setField("GMP_CERTIFICATE_VALIDITY", e.target.value)} style={inp} />
        </div>
      )}
      {showSecpa && (
        <div>
          <label style={lbl}>SECPA Number</label>
          <input value={val("GMP_SECPA_NUMBER")} onChange={e => setField("GMP_SECPA_NUMBER", e.target.value)} style={inp} />
        </div>
      )}
      {certNoteFor(type) && (
        <p style={{ margin: 0, fontSize: "0.65rem", color: colors.textTertiary }}>ℹ️ {certNoteFor(type)}</p>
      )}
      {siblingError && (
        <div style={{ padding: "7px 10px", background: "#fef2f2", border: "1px solid #fecaca",
          borderRadius: 7, fontSize: "0.72rem", color: "#ef4444" }}>{siblingError}</div>
      )}
      <button onClick={() => onSave(rec)} disabled={siblingSaving === rec.GMP_ID}
        style={{
          padding: "0.55rem 1.2rem", border: "none", borderRadius: 999,
          background: siblingSaving === rec.GMP_ID ? "#c4b5fd" : "linear-gradient(145deg,#8b5cf6,#7c3aed)",
          boxShadow: siblingSaving === rec.GMP_ID ? "none" : "0 8px 18px -8px rgba(124,58,237,0.55)",
          color: "#fff", fontFamily: FONT, fontSize: "0.78rem", fontWeight: 700,
          cursor: siblingSaving === rec.GMP_ID ? "not-allowed" : "pointer", alignSelf: "flex-start",
        }}>
        {siblingSaving === rec.GMP_ID ? "Saving…" : "💾 Save Reference"}
      </button>
    </div>
  );
}

// ── Step 4 — Action form fields ──────────────────────────────────────────────
function Step5Fields({ decision, onDecisionChange, remarks, setRemarks,
  doctrackEnabled, setDoctrackEnabled, doctrackRemarks,
  setDoctrackRemarks, task, currentStep, infoText, error, loading, onSubmit, colors, decisions,
  needsAuthority, authorityOptions, loadingAuthority, decisionAuthorityId, onAuthorityChange,
  needsApprovalFields, needsSecpaField, typeOfIssuance,
  currentCertNumber, originalCertNumber, onCertNumberChange,
  currentCertValidity, originalCertValidity, onCertValidityChange,
  currentSecpaNumber, originalSecpaNumber, onSecpaNumberChange,
  dirtyFields, isEvalOrChecker, actionOptions, actionValue, onActionChange,
  approvalDecision, onApprovalDecisionChange, recommendationOptions, remarksPresetOptions, remarksPresetValue, onRemarksPresetChange,
  needsTypeOfIssuance, typeOfIssuanceOptions, typeOfIssuanceValue, onTypeOfIssuanceChange, typeOfIssuanceLocked,
  needsAssigneeGroup, assigneeGroupConfig, assigneeGroupOptions, loadingAssigneeGroup, assigneeUserId, onAssigneeGroupChange,
  unclaimedNextStep,
  isMultiAssignee, assigneeUserIds, onToggleAssigneeUserId,
  sendBackAction, lastHandlerNote,
  isLrdChiefAdmin, needsLrdDecision, lrdDecisionValue, onLrdDecisionChange,
  isOdReceiving, needsOdReceivingDecision, odReceivingDecisionValue, onOdReceivingDecisionChange,
  isOdReleasing, needsOdReleasingDecision, odReleasingDecisionValue, onOdReleasingDecisionChange,
  isSignatureFacilitator,
  odReleasingSignedDateValue, onOdReleasingSignedDateChange, submitLabel,
  needsNodDate, nodDateLabel, nodDateValue, onNodDateChange,
  needsDatePrinted, datePrintedValue, onDatePrintedChange,
  needsComplianceDeadline, complianceWorkingDays, complianceDeadline, complianceStatus,
  complianceRemainingDays, onComplianceWorkingDaysChange, onComplianceDeadlineChange,
  newIssuanceType, onNewIssuanceTypeChange, addIssuanceLoading, addIssuanceError,
  addIssuanceSuccess, onAddIssuance, currentIssuanceType, originalIssuanceType,
  onCurrentIssuanceTypeChange, needsDifferentIssuanceType,
  isFroo, currentRelatedDtn, originalRelatedDtn, onRelatedDtnChange,
  blockedReason, stepActionsError, onRetryStepActions, submitDisabled }) {
  const inp = {
    width: "100%", padding: "0.55rem 0.75rem", fontFamily: FONT, fontSize: "0.8rem",
    background: editableFieldInnerBg(colors), border: "none",
    borderRadius: 10, color: colors.textPrimary, outline: "none", boxSizing: "border-box",
    boxShadow: fieldCardShadow(colors, false),
  };
  const lbl = {
    display: "block", fontSize: "0.65rem", fontWeight: 700, textTransform: "uppercase",
    letterSpacing: "0.05em", color: colors.textPrimary, marginBottom: "0.4rem",
  };
  // Boxed field shell — matches EField/ESelectField/EDateField (Steps 1-2)
  // so a plain label+control pair on this step reads as the same kind of
  // surface, not a bare form row. Only used for top-level fields; fields
  // already nested inside a tinted callout card (FROO, Add Issuance,
  // Compliance Deadline, Certificate Details) keep the original inp/lbl —
  // double-boxing inside an already-colored card just adds clutter.
  const box = {
    padding: "0.6rem 0.75rem",
    background: editableFieldBg(colors),
    borderRadius: 12,
    boxShadow: fieldCardShadow(colors, false),
    display: "flex", flexDirection: "column", gap: 5,
  };
  const boxLbl = {
    display: "block", fontSize: "0.58rem", fontWeight: 700, textTransform: "uppercase",
    letterSpacing: "0.07em", color: colors.textTertiary,
  };
  const boxInp = {
    width: "100%", padding: "0.35rem 0.5rem", fontFamily: FONT, fontSize: "0.8rem",
    background: editableFieldInnerBg(colors), border: "none",
    borderRadius: 8, color: colors.textPrimary, outline: "none", boxSizing: "border-box",
  };
  // Collapsed by default — "Add Issuance" creates a whole separate record and
  // most visits to this step aren't doing that, so it shouldn't compete with
  // the actual decision fields for attention. Local UI state only (not part
  // of the draft) — it's fine for this to reset the next time the step form
  // is shown fresh.
  const [addIssuanceOpen, setAddIssuanceOpen] = useState(false);
  // Auto-grow the Doctrack Remarks textarea instead of a manual resize
  // handle — grows past its ~2-line minHeight as the text needs more room.
  const doctrackRemarksRef = useRef(null);
  useEffect(() => {
    const el = doctrackRemarksRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [doctrackRemarks]);
  return (
    <>
      {isFroo && (
        <div style={{
          padding: "0.9rem 1.1rem", borderRadius: 16,
          background: "linear-gradient(135deg,rgba(14,165,233,0.09),rgba(14,165,233,0.02))",
          boxShadow: "0 8px 22px -14px rgba(14,165,233,0.5)",
          display: "flex", flexDirection: "column", gap: 10,
        }}>
          <div>
            <div style={{ fontSize: "0.8rem", fontWeight: 700, color: "#0369a1" }}>🔗 Related DTN</div>
            <div style={{ fontSize: "0.66rem", color: colors.textTertiary }}>
              Optional — fill this in if FROO has a related DTN for this NFI, otherwise
              leave it blank. Saved to the record on Submit (same field as the Details tab).
              This is a branch of the main DTN and is not the internal Reference No.
            </div>
          </div>
          {/* Same editedFields path as the Details tab, so whichever one you
              type into, the other reflects it and the dirty-fields banner
              below picks it up. */}
          <EField
            label="Related DTN"
            fieldKey="GMP_RELATED_DTN"
            value={currentRelatedDtn}
            originalValue={originalRelatedDtn}
            onChange={(_key, v) => onRelatedDtnChange(v)}
            colors={colors}
          />
        </div>
      )}

      {/* ── Type of Issuance — single slot ────────────────────────────────
          Shows the decision-specific shape when this step's decision needs
          one (Recommendation's locked value, or the OD Releasing read-only
          confirmation); otherwise falls back to a direct edit of the
          record's own current value. Deliberately at the top, ahead of
          Action/Recommendation — those are picked further down, so this
          card re-evaluates (and can change shape) as the user fills in the
          rest of the form below it. */}
      <div>
        {needsTypeOfIssuance ? (
          <div className="wfFieldBox" style={box}>
            <label style={boxLbl}>Type of Issuance <span style={{ color: "#ef4444" }}>*</span></label>
            {typeOfIssuanceLocked ? (
              <input readOnly value={typeOfIssuanceValue}
                style={{ ...boxInp, background: colors.badgeBg, cursor: "not-allowed", fontWeight: 600 }} />
            ) : (
              <GmpSelect value={typeOfIssuanceValue} onChange={onTypeOfIssuanceChange} placeholder="Select type of issuance…"
                options={typeOfIssuanceOptions} colors={colors} ariaLabel="Type of Issuance" allowClear={false} />
            )}
          </div>
        ) : needsOdReleasingDecision ? (
          <div className="wfFieldBox" style={box}>
            <label style={boxLbl}>Type of Issuance</label>
            <input readOnly value={typeOfIssuance || "—"}
              style={{ ...boxInp, background: colors.badgeBg, cursor: "not-allowed", fontWeight: 600 }} />
          </div>
        ) : (
          <>
            {/* Editable — edits the application's own (first/primary) Type
                of Issuance directly via the same editedFields path as the
                Details step. Distinct from "Add Issuance" below, which
                creates a whole new sibling record instead of changing
                this one. Also the shape used whenever needsApprovalFields
                is true — Certificate Details (below) covers the cert
                paperwork, so the type itself is still edited here via the
                normal dropdown, not a separate free-text duplicate. */}
            <ESelectField
              label="Type of Issuance"
              fieldKey="GMP_TYPE_OF_ISSUANCE"
              value={currentIssuanceType}
              originalValue={originalIssuanceType}
              options={[...GMP_TYPE_OF_ISSUANCE_APPROVED_OPTIONS, GMP_DISAPPROVED_TYPE_OF_ISSUANCE]}
              onChange={(_key, v) => onCurrentIssuanceTypeChange(v)}
              colors={colors}
            />
            {certNoteFor(currentIssuanceType) && (
              <p style={{ margin: "4px 0 0", fontSize: "0.63rem", color: colors.textTertiary }}>
                ℹ️ {certNoteFor(currentIssuanceType)}
              </p>
            )}
          </>
        )}
      </div>

      {/* Directly under Type of Issuance, not further down the form — this
          card only ever applies to the type picked immediately above it, so
          it should appear right where that choice is made instead of after
          Action/Assigning/Recommendation/Add Issuance. */}
      {needsApprovalFields && (
        <div style={{ padding: "0.85rem 1.1rem", background: "linear-gradient(135deg,rgba(16,185,129,0.09),rgba(16,185,129,0.02))", boxShadow: `0 8px 22px -14px ${ACCENT}80`, borderRadius: 16, display: "flex", flexDirection: "column", gap: 9 }}>
          <div style={{ fontSize: "0.68rem", fontWeight: 700, color: ACCENT, textTransform: "uppercase", letterSpacing: "0.05em" }}>
            📋 Certificate Details
          </div>
          {/* EField/EDateField (not the plain inp/lbl inputs used elsewhere
              on this step) — same components the Details step uses for
              these exact fields, so an edit here shows the same "✎ edited"
              badge and, more importantly, writes to the same editedFields
              entry instead of a separate copy. */}
          <EField
            label="Certificate Number"
            fieldKey="GMP_CERTIFICATE_NUMBER"
            value={currentCertNumber}
            originalValue={originalCertNumber}
            onChange={(_key, v) => onCertNumberChange(v)}
            colors={colors}
          />
          <EDateField
            label="Certificate Validity"
            fieldKey="GMP_CERTIFICATE_VALIDITY"
            value={currentCertValidity}
            originalValue={originalCertValidity}
            onChange={(_key, v) => onCertValidityChange(v)}
            colors={colors}
          />
          {needsSecpaField && (
            <EField
              label="SECPA Number"
              fieldKey="GMP_SECPA_NUMBER"
              value={currentSecpaNumber}
              originalValue={originalSecpaNumber}
              onChange={(_key, v) => onSecpaNumberChange(v)}
              colors={colors}
            />
          )}
        </div>
      )}

      {isEvalOrChecker && (
        <>
          <div className="wfFieldBox" data-tour="wf-action" style={box}>
            <label style={boxLbl}>Action <span style={{ color: "#ef4444" }}>*</span></label>
            <GmpSelect value={actionValue} onChange={onActionChange} placeholder="Select action…"
              options={actionOptions} colors={colors} ariaLabel="Action" allowClear={false} />
          </div>
          {needsComplianceDeadline && (
            <div style={{
              padding: "0.9rem 1.1rem", borderRadius: 16,
              background: "linear-gradient(135deg,rgba(168,85,247,0.08),rgba(168,85,247,0.02))",
              boxShadow: "0 8px 22px -14px rgba(147,51,234,0.5)",
              display: "flex", flexDirection: "column", gap: 10,
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: "1.1rem" }}>⏰</span>
                <div>
                  <div style={{ fontSize: "0.8rem", fontWeight: 700, color: "#7e22ce" }}>Compliance Deadline</div>
                  <div style={{ fontSize: "0.66rem", color: colors.textTertiary }}>
                    Set working days OR pick a date — both auto-sync
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                <div style={{ flex: "1 1 200px" }}>
                  <label style={{ ...lbl, fontSize: "0.6rem" }}>Working Days</label>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <button type="button"
                      onClick={() => onComplianceWorkingDaysChange(complianceWorkingDays - 1)}
                      style={{ width: 30, height: 30, borderRadius: "50%", border: "none",
                        background: editableFieldInnerBg(colors), color: colors.textPrimary, cursor: "pointer", fontWeight: 700,
                        boxShadow: fieldCardShadow(colors, false) }}>
                      −
                    </button>
                    <input type="number" min={1} value={complianceWorkingDays}
                      onChange={e => onComplianceWorkingDaysChange(e.target.value)}
                      style={{ ...inp, textAlign: "center", fontWeight: 700 }} />
                    <button type="button"
                      onClick={() => onComplianceWorkingDaysChange(complianceWorkingDays + 1)}
                      style={{ width: 30, height: 30, borderRadius: "50%", border: "none",
                        background: editableFieldInnerBg(colors), color: colors.textPrimary, cursor: "pointer", fontWeight: 700,
                        boxShadow: fieldCardShadow(colors, false) }}>
                      +
                    </button>
                  </div>
                  <div style={{ display: "flex", gap: 6, marginTop: 7, flexWrap: "wrap" }}>
                    {GMP_COMPLIANCE_DAY_PRESETS.map(d => (
                      <button type="button" key={d}
                        onClick={() => onComplianceWorkingDaysChange(d)}
                        style={{
                          padding: "4px 11px", fontSize: "0.68rem", fontWeight: 700, borderRadius: 999, cursor: "pointer",
                          border: "none",
                          background: complianceWorkingDays === d ? "linear-gradient(145deg,#c084fc,#a855f7)" : editableFieldInnerBg(colors),
                          boxShadow: complianceWorkingDays === d ? "0 4px 12px -4px rgba(168,85,247,0.6)" : fieldCardShadow(colors, false),
                          color: complianceWorkingDays === d ? "#fff" : colors.textTertiary,
                        }}>
                        {d}d
                      </button>
                    ))}
                  </div>
                </div>
                <div style={{ flex: "1 1 200px" }}>
                  <label style={{ ...lbl, fontSize: "0.6rem" }}>Deadline Date</label>
                  <GmpDatePicker value={complianceDeadline} onChange={onComplianceDeadlineChange}
                    colors={colors} fullWidth typable placeholder="MM/DD/YYYY" ariaLabel="Deadline Date" />
                  {complianceDeadline && (
                    <div style={{ fontSize: "0.66rem", color: colors.textTertiary, marginTop: 4 }}>
                      📅 {new Date(`${complianceDeadline}T00:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })}
                    </div>
                  )}
                </div>
              </div>
              <div style={{
                display: "flex", alignItems: "center", justifyContent: "space-between",
                padding: "8px 13px", borderRadius: 12, background: complianceStatus.bg,
              }}>
                <span style={{ fontSize: "0.74rem", fontWeight: 700, color: complianceStatus.color,
                  display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: complianceStatus.color, display: "inline-block" }} />
                  {complianceStatus.label}
                </span>
                <span style={{ fontSize: "0.7rem", color: colors.textTertiary }}>
                  {Math.max(complianceRemainingDays, 0)} working day{complianceRemainingDays === 1 ? "" : "s"} remaining
                </span>
              </div>
              <p style={{ margin: 0, fontSize: "0.65rem", color: colors.textTertiary, display: "flex", gap: 6 }}>
                <span>⚠️</span>
                The assigned evaluator will be notified 3 working days before this deadline.
              </p>
              <p style={{ margin: 0, fontSize: "0.6rem", color: colors.textTertiary }}>
                Not saved until you click Submit below.
              </p>
            </div>
          )}
          {/* Assigning — placed between Action and Recommendation for
              Eval/Checker specifically. assigneeGroupConfig is resolved
              from `action` alone (see GMP_ACTION_ASSIGNEE_GROUPS), so it's
              already known at this point regardless of what Recommendation
              ends up being. The non-eval/checker roles render their own
              copy of this same block further down, right after their
              Decision/Authority fields instead — see needsAssigneeGroup
              below. */}
          {needsAssigneeGroup && (
            <div className="wfFieldBox" style={box}>
              <label style={boxLbl}>
                {sendBackAction ? "Return to" : "Assign to"} {assigneeGroupConfig?.shortLabel}{" "}
                <span style={{ color: colors.textTertiary, fontWeight: 400, textTransform: "none" }}>
                  ({assigneeGroupConfig?.groupLabel})
                </span>{" "}
                <span style={{ color: "#ef4444" }}>*</span>
              </label>
              {sendBackAction && (
                <p style={{ fontSize: "0.68rem", color: colors.textTertiary, margin: "0 0 4px" }}>
                  {lastHandlerNote ?? "Defaults to whoever last handled this step — change it if needed."}
                </p>
              )}
              {loadingAssigneeGroup ? (
                <div style={{ ...boxInp, display: "flex", alignItems: "center", gap: 8, color: colors.textTertiary }}>
                  <span style={{ width: 12, height: 12, border: "2px solid rgba(16,185,129,0.2)", borderTopColor: ACCENT, borderRadius: "50%", animation: "spin 0.6s linear infinite" }} />
                  Loading {assigneeGroupConfig?.groupLabel} users…
                </div>
              ) : (
                <GmpSelect value={String(assigneeUserId ?? "")} onChange={onAssigneeGroupChange} placeholder="Select assignee…"
                  options={assigneeGroupOptions.map((u) => {
                    const name = [u.first_name, u.surname ?? u.last_name].filter(Boolean).join(" ");
                    return {
                      value: String(u.id),
                      label: [u.username, name || null, u.alias ? `(${u.alias})` : null]
                        .filter(Boolean).join(" · "),
                    };
                  })}
                  colors={colors} ariaLabel="Assignee" allowClear={false} />
              )}
              {!loadingAssigneeGroup && assigneeGroupOptions.length === 0 && (
                <p style={{ fontSize: "0.68rem", color: "#ef4444", marginTop: 4, marginBottom: 0 }}>
                  ⚠️ No users found in {assigneeGroupConfig?.groupLabel}.
                </p>
              )}
            </div>
          )}
          {actionValue !== "For Compliance" && (
            <div className="wfFieldBox" style={box}>
              <label style={boxLbl}>Recommendation <span style={{ color: "#ef4444" }}>*</span></label>
              <GmpSelect value={approvalDecision} onChange={onApprovalDecisionChange} placeholder="Select recommendation…"
                options={recommendationOptions} colors={colors} ariaLabel="Recommendation" allowClear={false} />
            </div>
          )}
          {needsNodDate && (
            <div className="wfFieldBox" style={{ ...box, maxWidth: 220 }}>
              <label style={boxLbl}>{nodDateLabel} <span style={{ color: "#ef4444" }}>*</span></label>
              <GmpDatePicker value={nodDateValue} onChange={onNodDateChange}
                colors={colors} fullWidth typable placeholder="MM/DD/YYYY" ariaLabel={nodDateLabel} />
              <p style={{ margin: "3px 0 0", fontSize: "0.6rem", color: colors.textTertiary }}>
                Not saved until you click Submit below.
              </p>
            </div>
          )}
          {needsDatePrinted && (
            <div className="wfFieldBox" style={{ ...box, maxWidth: 220 }}>
              <label style={boxLbl}>Date Printed <span style={{ color: "#ef4444" }}>*</span></label>
              <GmpDatePicker value={datePrintedValue} onChange={onDatePrintedChange}
                colors={colors} fullWidth typable placeholder="MM/DD/YYYY" ariaLabel="Date Printed" />
              <p style={{ margin: "3px 0 0", fontSize: "0.6rem", color: colors.textTertiary }}>
                Not saved until you click Submit below.
              </p>
            </div>
          )}
        </>
      )}

      {!isEvalOrChecker && stepActionsError && (
        <div style={{
          padding: "0.8rem 1rem", borderRadius: 12,
          background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.35)",
          fontSize: "0.75rem", lineHeight: 1.5, color: "#b91c1c",
          display: "flex", flexDirection: "column", gap: 8,
        }}>
          <span>⚠️ Couldn't load the workflow actions for this step. Check your connection and try again.</span>
          <button type="button" onClick={onRetryStepActions} style={{
            alignSelf: "flex-start", border: "none", borderRadius: 999, cursor: "pointer",
            padding: "5px 14px", fontFamily: FONT, fontSize: "0.72rem", fontWeight: 700,
            background: "#b91c1c", color: "#fff",
          }}>
            ↻ Retry
          </button>
        </div>
      )}

      {!isEvalOrChecker && !blockedReason && !stepActionsError && (
        <div className="wfFieldBox" data-tour="wf-action" style={box}>
          <label style={boxLbl}>{(isLrdChiefAdmin || isOdReceiving || isOdReleasing || isSignatureFacilitator || isFroo) ? "Action" : "Decision"} <span style={{ color: "#ef4444" }}>*</span></label>
          <GmpSelect value={decision} onChange={onDecisionChange}
            placeholder={`Select ${(isLrdChiefAdmin || isOdReceiving || isOdReleasing || isSignatureFacilitator || isFroo) ? "action" : "decision"}…`}
            options={decisions} colors={colors} ariaLabel="Decision" allowClear={false} />
        </div>
      )}

      {!isEvalOrChecker && blockedReason && (
        <div style={{
          padding: "0.8rem 1rem", borderRadius: 12,
          background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.35)",
          fontSize: "0.75rem", lineHeight: 1.5, color: "#b91c1c",
        }}>
          ⚠️ {blockedReason}
        </div>
      )}

      {isOdReceiving && needsOdReceivingDecision && (
        <div className="wfFieldBox" style={box}>
          <label style={boxLbl}>Decision <span style={{ color: "#ef4444" }}>*</span></label>
          <GmpSelect value={odReceivingDecisionValue} onChange={onOdReceivingDecisionChange} placeholder="Select decision…"
            options={GMP_OD_RECEIVING_DECISION_OPTIONS} colors={colors} ariaLabel="Decision" allowClear={false} />
        </div>
      )}

      {isOdReleasing && needsOdReleasingDecision && (
        <>
          <div className="wfFieldBox" style={box}>
            <label style={boxLbl}>Decision <span style={{ color: "#ef4444" }}>*</span></label>
            <GmpSelect value={odReleasingDecisionValue} onChange={onOdReleasingDecisionChange} placeholder="Select decision…"
              options={GMP_OD_RELEASING_DECISION_OPTIONS} colors={colors} ariaLabel="Decision" allowClear={false} />
          </div>
          <div className="wfFieldBox" style={{ ...box, maxWidth: 200 }}>
            <label style={boxLbl}>Signed Date <span style={{ color: "#ef4444" }}>*</span></label>
            <GmpDatePicker value={odReleasingSignedDateValue} onChange={onOdReleasingSignedDateChange}
              colors={colors} fullWidth typable placeholder="MM/DD/YYYY" ariaLabel="Signed Date" />
          </div>
        </>
      )}

      {needsAuthority && (
        <div className="wfFieldBox" style={box}>
          <label style={boxLbl}>Decision Authority (Signer) <span style={{ color: "#ef4444" }}>*</span></label>
          {loadingAuthority ? (
            <div style={{ ...boxInp, display: "flex", alignItems: "center", gap: 8, color: colors.textTertiary }}>
              <span style={{ width: 12, height: 12, border: "2px solid rgba(16,185,129,0.2)", borderTopColor: ACCENT, borderRadius: "50%", animation: "spin 0.6s linear infinite" }} />
              Loading authority users…
            </div>
          ) : (
            <GmpSelect value={String(decisionAuthorityId ?? "")} onChange={onAuthorityChange} placeholder="Select authority…"
              options={authorityOptions.map((u) => ({
                value: String(u.id),
                label: u.first_name && (u.surname || u.last_name)
                  ? `${u.username} — ${u.first_name} ${u.surname ?? u.last_name}` : u.username,
              }))}
              colors={colors} ariaLabel="Decision Authority" allowClear={false} />
          )}
          {!loadingAuthority && authorityOptions.length === 0 && (
            <p style={{ fontSize: "0.68rem", color: "#ef4444", marginTop: 4, marginBottom: 0 }}>⚠️ No authority users found for {currentStep}.</p>
          )}
          {isLrdChiefAdmin && (
            <p style={{ fontSize: "0.67rem", color: colors.textTertiary, marginTop: 4, marginBottom: 0 }}>
              💡 For record-keeping in the Application Logs and Doctrack only — selecting a signer here does not change who the application is routed to.
            </p>
          )}
        </div>
      )}

      {/* Non-eval/checker roles only — the Eval/Checker version of this
          same block renders earlier, between Action and Recommendation
          (see above). needsAssigneeGroup itself isn't role-specific, so
          without this guard it would render a second time here even for
          Eval/Checker. */}
      {/* Forwarding into an Unclaimed pool: no person to pick. */}
      {!isEvalOrChecker && unclaimedNextStep && (
        <div style={{
          padding: "0.7rem 0.9rem", borderRadius: 10, fontSize: "0.74rem", lineHeight: 1.5,
          color: colors.textPrimary, background: "rgba(245,158,11,0.10)", border: "1px solid rgba(245,158,11,0.40)",
        }}>
          🕓 This goes to the <b>{unclaimedNextStep}</b> <b>Unclaimed</b> tab — no one is picked. Any{" "}
          {unclaimedNextStep} group member can claim it.
        </div>
      )}
      {!isEvalOrChecker && needsAssigneeGroup && (
        <div className="wfFieldBox" style={box}>
          <label style={boxLbl}>
            {sendBackAction ? "Return to" : "Assign to"} {assigneeGroupConfig?.shortLabel}{" "}
            <span style={{ color: colors.textTertiary, fontWeight: 400, textTransform: "none" }}>
              ({assigneeGroupConfig?.groupLabel})
            </span>{" "}
            <span style={{ color: "#ef4444" }}>*</span>
          </label>
          {sendBackAction && (
            <p style={{ fontSize: "0.68rem", color: colors.textTertiary, margin: "0 0 4px" }}>
              {lastHandlerNote ?? "Defaults to whoever last handled this step — change it if needed."}
            </p>
          )}
          {isMultiAssignee && (
            <p style={{ fontSize: "0.68rem", color: colors.textTertiary, margin: "0 0 4px" }}>
              Select one or more users. Whoever completes the task first will automatically close the other users' logs.
            </p>
          )}
          {loadingAssigneeGroup ? (
            <div style={{ ...boxInp, display: "flex", alignItems: "center", gap: 8, color: colors.textTertiary }}>
              <span style={{ width: 12, height: 12, border: "2px solid rgba(16,185,129,0.2)", borderTopColor: ACCENT, borderRadius: "50%", animation: "spin 0.6s linear infinite" }} />
              Loading {assigneeGroupConfig?.groupLabel} users…
            </div>
          ) : isMultiAssignee ? (
            <div style={{
              border: `1px solid ${colors.cardBorder}`, borderRadius: 8,
              background: colors.inputBg ?? "transparent", maxHeight: 200, overflowY: "auto",
            }}>
              {assigneeGroupOptions.map((u) => {
                const name = [u.first_name, u.surname ?? u.last_name].filter(Boolean).join(" ");
                const label = [u.username, name || null, u.alias ? `(${u.alias})` : null].filter(Boolean).join(" · ");
                const checked = assigneeUserIds.includes(u.id);
                return (
                  <label key={u.id} onClick={() => onToggleAssigneeUserId(u.id)} style={{
                    display: "flex", alignItems: "center", gap: 8, padding: "0.5rem 0.75rem",
                    cursor: "pointer", fontSize: "0.78rem", color: colors.textPrimary,
                    background: checked ? "rgba(16,185,129,0.08)" : "transparent",
                    borderLeft: checked ? `3px solid ${ACCENT}` : "3px solid transparent",
                  }}>
                    <input type="checkbox" checked={checked} readOnly style={{ cursor: "pointer", flexShrink: 0 }} />
                    {label}
                  </label>
                );
              })}
            </div>
          ) : (
            <GmpSelect value={String(assigneeUserId ?? "")} onChange={onAssigneeGroupChange} placeholder="Select assignee…"
              options={assigneeGroupOptions.map((u) => {
                const name = [u.first_name, u.surname ?? u.last_name].filter(Boolean).join(" ");
                return {
                  value: String(u.id),
                  label: [u.username, name || null, u.alias ? `(${u.alias})` : null]
                    .filter(Boolean).join(" · "),
                };
              })}
              colors={colors} ariaLabel="Assignee" allowClear={false} />
          )}
          {!loadingAssigneeGroup && assigneeGroupOptions.length === 0 && (
            <p style={{ fontSize: "0.68rem", color: "#ef4444", marginTop: 4, marginBottom: 0 }}>
              ⚠️ No users found in {assigneeGroupConfig?.groupLabel}.
            </p>
          )}
        </div>
      )}

      <div style={{
        padding: "0.9rem 1.1rem", borderRadius: 16,
        background: "linear-gradient(135deg,rgba(59,130,246,0.08),rgba(59,130,246,0.02))",
        boxShadow: "0 8px 22px -14px rgba(37,99,235,0.5)",
        display: "flex", flexDirection: "column", gap: addIssuanceOpen ? 10 : 0,
      }}>
        <button type="button" onClick={() => setAddIssuanceOpen((p) => !p)}
          style={{
            display: "flex", alignItems: "center", gap: 8, background: "none", border: "none",
            padding: 0, textAlign: "left", cursor: "pointer", width: "100%",
          }}>
          <svg width="10" height="10" viewBox="0 0 10 10" style={{ flexShrink: 0,
            transform: addIssuanceOpen ? "rotate(90deg)" : "none", transition: "transform 0.15s" }}>
            <path d="M3 1.5L7.5 5L3 8.5" stroke="#1d4ed8" strokeWidth="1.6" fill="none"
              strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span style={{ flex: 1 }}>
            <div style={{ fontSize: "0.8rem", fontWeight: 700, color: "#1d4ed8" }}>📑 Add Issuance</div>
            {!addIssuanceOpen && (
              <div style={{ fontSize: "0.66rem", color: colors.textTertiary }}>
                Creates a new application under the same DTN with a different Type of Issuance.
              </div>
            )}
          </span>
        </button>
        {addIssuanceOpen && (
          <>
            <div style={{ fontSize: "0.66rem", color: colors.textTertiary, marginTop: -4 }}>
              Creates a new application under the same DTN with a different Type of Issuance —
              all details carry over as-is. This is a separate, immediate action from the Submit
              button below — clicking it creates the new record right away.
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "flex-end", flexWrap: "wrap" }}>
              <div style={{ flex: "1 1 220px" }}>
                <label style={lbl}>New Type of Issuance</label>
                <GmpSelect value={newIssuanceType} onChange={onNewIssuanceTypeChange} placeholder="Select type of issuance…"
                  options={[...GMP_TYPE_OF_ISSUANCE_APPROVED_OPTIONS, GMP_DISAPPROVED_TYPE_OF_ISSUANCE]}
                  colors={colors} ariaLabel="New Type of Issuance" />
                {newIssuanceType && certNoteFor(newIssuanceType) && (
                  <p style={{ margin: "4px 0 0", fontSize: "0.63rem", color: colors.textTertiary }}>
                    ℹ️ {certNoteFor(newIssuanceType)}
                  </p>
                )}
                {newIssuanceType && newIssuanceType === currentIssuanceType && (
                  <p style={{ margin: "4px 0 0", fontSize: "0.63rem", color: "#b45309" }}>
                    ⚠ Same as the current type — pick a different one to add a new issuance.
                  </p>
                )}
              </div>
              <button type="button" onClick={onAddIssuance} disabled={addIssuanceLoading || needsDifferentIssuanceType}
                style={{
                  padding: "0.55rem 1.1rem", border: "none", borderRadius: 999,
                  background: (addIssuanceLoading || needsDifferentIssuanceType) ? "#93c5fd" : "linear-gradient(145deg,#3b82f6,#2563eb)",
                  boxShadow: (addIssuanceLoading || needsDifferentIssuanceType) ? "none" : "0 8px 18px -8px rgba(37,99,235,0.55)",
                  color: "#fff", fontFamily: FONT, fontSize: "0.78rem", fontWeight: 700,
                  cursor: (addIssuanceLoading || needsDifferentIssuanceType) ? "not-allowed" : "pointer",
                  whiteSpace: "nowrap",
                }}>
                {addIssuanceLoading ? "Adding…" : "＋ Add Issuance"}
              </button>
            </div>
            {addIssuanceError && (
              <div style={{ padding: "8px 12px", background: "#fef2f2",
                borderRadius: 10, fontSize: "0.72rem", color: "#ef4444" }}>
                ⚠️ {addIssuanceError}
              </div>
            )}
            {addIssuanceSuccess && (
              <div style={{ padding: "8px 12px", background: "#f0fdf4",
                borderRadius: 10, fontSize: "0.72rem", color: "#15803d" }}>
                ✅ Added — Reference No <strong>{addIssuanceSuccess.GMP_REFERENCE_NO}</strong>{" "}
                ({addIssuanceSuccess.GMP_TYPE_OF_ISSUANCE})
              </div>
            )}
          </>
        )}
      </div>

      <div className="wfFieldBox" data-tour="wf-remarks" style={box}>
        <label style={boxLbl}>Remarks <span style={{ color: colors.textTertiary, fontWeight: 400, textTransform: "none" }}>(optional)</span></label>
        <textarea value={remarks} onChange={e => setRemarks(e.target.value)} rows={3}
          placeholder="Add any notes…"
          style={{ ...boxInp, resize: "vertical", fontFamily: FONT }} />
      </div>

      {isEvalOrChecker && (
        <div className="wfFieldBox" style={box}>
          <label style={boxLbl}>Doctrack Remarks Preset <span style={{ color: "#ef4444" }}>*</span></label>
          <GmpSelect value={remarksPresetValue} onChange={onRemarksPresetChange} placeholder="Select remarks…"
            options={remarksPresetOptions.map(r => r.value)} colors={colors} ariaLabel="Doctrack Remarks Preset" allowClear={false} />
        </div>
      )}

      <div className="wfFieldBox" data-tour="wf-doctrack" style={box}>
        <label style={{ ...boxLbl, display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
          <span>Doctrack Remarks {doctrackEnabled && <span style={{ color: "#ef4444" }}>*</span>}</span>
          <span
            onClick={() => setDoctrackEnabled(p => !p)}
            style={{
              display: "inline-flex", alignItems: "center", gap: "0.35rem",
              fontSize: "0.65rem", fontWeight: 600, cursor: "pointer",
              padding: "0.1rem 0.5rem 0.1rem 0.35rem", borderRadius: 20,
              border: `1px solid ${doctrackEnabled ? "#4CAF5050" : "#ef444450"}`,
              background: doctrackEnabled ? "#4CAF5015" : "#ef444415",
              color: doctrackEnabled ? "#4CAF50" : "#ef4444",
              userSelect: "none", transition: "all 0.2s",
              textTransform: "none", letterSpacing: "normal",
            }}>
            <span style={{
              width: 22, height: 11, borderRadius: 11,
              background: doctrackEnabled ? "#4CAF50" : "#ef4444",
              display: "inline-block", position: "relative", flexShrink: 0,
            }}>
              <span style={{
                position: "absolute", top: 2, left: doctrackEnabled ? 13 : 2,
                width: 7, height: 7, borderRadius: "50%", background: "#fff",
                transition: "left 0.2s",
              }} />
            </span>
            {doctrackEnabled ? "ON" : "OFF"}
          </span>
          {!doctrackEnabled && (
            <span style={{ fontSize: "0.62rem", fontWeight: 400, color: "#f59e0b",
              textTransform: "none", letterSpacing: "normal" }}>
              ⚠ FIS will NOT be updated
            </span>
          )}
        </label>
        <textarea
          ref={doctrackRemarksRef}
          value={doctrackRemarks}
          onChange={e => setDoctrackRemarks(e.target.value)}
          disabled={!doctrackEnabled}
          rows={2}
          placeholder={doctrackEnabled ? "Doctrack remarks for FIS…" : "Doctrack disabled — FIS will not be updated"}
          style={{
            ...boxInp, resize: "none", overflow: "hidden", fontFamily: FONT,
            minHeight: "3.6em",
            opacity: doctrackEnabled ? 1 : 0.45,
            cursor: doctrackEnabled ? "text" : "not-allowed",
          }}
        />
        {doctrackEnabled && (
          <p style={{ margin: "4px 0 0", fontSize: "0.67rem", color: colors.textTertiary }}>
            This will be logged in the FIS Document Tracking System using DTN: <strong>{task?.dtn}</strong>
          </p>
        )}
      </div>

      {error && (
        <div style={{ padding: "9px 13px", background: "#fef2f2",
          borderRadius: 12, fontSize: "0.76rem", color: "#ef4444", whiteSpace: "pre-line" }}>⚠️ {error}</div>
      )}
      <div style={{ padding: "11px 15px", background: "linear-gradient(135deg,rgba(16,185,129,0.08),rgba(16,185,129,0.02))",
        borderRadius: 14,
        display: "flex", gap: 8, alignItems: "flex-start" }}>
        <span>ℹ️</span>
        <p style={{ margin: 0, fontSize: "0.74rem", color: colors.textSecondary, lineHeight: 1.5 }}>{infoText}</p>
      </div>

      {/* Right above Submit — this is the last thing reviewed before
          submitting, so the "what's about to be saved" summary belongs here,
          not buried near the top of the form. */}
      {dirtyFields.length > 0 && (
        <div style={{ padding: "0.7rem 0.95rem", background: "linear-gradient(135deg,rgba(245,158,11,0.1),rgba(245,158,11,0.02))", borderRadius: 14 }}>
          <div style={{ fontSize: "0.7rem", fontWeight: 700, color: "#b45309", marginBottom: 6 }}>
            ✎ {dirtyFields.length} field{dirtyFields.length > 1 ? "s" : ""} edited — will be saved with this submission
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
            {dirtyFields.map((c) => (
              <div key={c.key} style={{ display: "flex", gap: 6, fontSize: "0.65rem", color: colors.textSecondary }}>
                <span style={{ fontWeight: 600, color: colors.textPrimary, minWidth: 110, flexShrink: 0 }}>{c.label}:</span>
                <span style={{ color: "#ef4444", textDecoration: "line-through" }}>{c.oldValue || "empty"}</span>
                <span>→</span>
                <span style={{ color: "#10b981" }}>{c.newValue || "empty"}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {(() => {
        const blocked = loading || !!blockedReason || !!submitDisabled ||
          (!isEvalOrChecker && !!stepActionsError);
        return (
      <button data-tour="wf-submit" onClick={onSubmit} disabled={blocked}
        style={{
          width: "100%", padding: "0.75rem", border: "none", borderRadius: 999,
          background: blocked ? `${ACCENT}80` : `linear-gradient(135deg,${ACCENT},#059669)`,
          color: "#fff", fontFamily: FONT, fontSize: "0.86rem", fontWeight: 700,
          cursor: blocked ? "not-allowed" : "pointer",
          display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
          boxShadow: blocked ? "none" : `0 10px 24px -8px ${ACCENT}70`,
          transition: "transform 0.12s, box-shadow 0.12s",
        }}>
        {loading
          ? <><span style={{ display: "inline-block", width: 13, height: 13, border: "2px solid #ffffff40",
              borderTopColor: "#fff", borderRadius: "50%", animation: "spin 0.6s linear infinite" }} />
              {submitLabel === "✅ Released" ? "Releasing…" : "Submitting…"}</>
          : submitDisabled ? "Loading application…"
          : (submitLabel ?? "▶ Submit")}
      </button>
        );
      })()}
    </>
  );
}

// ── Main WorkflowModal ────────────────────────────────────────────────────────
export default function WorkflowModal({ record: recordProp, log: task, onClose, onSuccess, colors, darkMode }) {
  const [record,      setRecord]      = useState(null);
  const [loadingRec,  setLoadingRec]  = useState(true);
  // Full-screen toggle — purely a viewer preference (not part of the
  // draft), so it resets to the normal capped size the next time the modal
  // is opened rather than persisting across records.
  const [isFullScreen, setIsFullScreen] = useState(false);

  // ── Closing animation ─────────────────────────────────────────────────────
  // The parent unmounts this modal the instant onClose/onSuccess fires, so the
  // card can only animate out if we hold that call back for the length of the
  // animation. `closing` plays the exit, then the real callback runs.
  const [closing, setClosing] = useState(false);
  const closeTimerRef = useRef(null);
  useEffect(() => () => clearTimeout(closeTimerRef.current), []);
  const runClose = useCallback((done) => {
    // Already on the way out — a second Escape or click must not queue another
    // unmount or restart the animation.
    if (closeTimerRef.current) return;
    if (prefersReducedMotion()) { done?.(); return; }
    setClosing(true);
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null;
      done?.();
    }, CLOSE_MS);
  }, []);

  // ── Draft persistence ─────────────────────────────────────────────────────
  // Every edit/addition made in this modal (Details-tab field edits + the
  // Step 4 action form) is auto-saved to localStorage, keyed by record, so
  // closing the modal — deliberately, to go do something else, or by mistake
  // — never loses the work. The draft is wiped on a successful submit or an
  // explicit "Discard draft". Per-viewer only; never leaves this browser.
  const draftKey = task?.gmp_record_id ? `gmpWorkflowDraft:${task.gmp_record_id}` : null;
  const loadedDraft = useMemo(() => {
    if (!draftKey) return null;
    try {
      const raw = localStorage.getItem(draftKey);
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch { return null; }
  }, [draftKey]);
  const d = loadedDraft ?? {};
  // Holds the latest draft snapshot for the unmount flush below; nulled here so
  // a wiped draft can't be resurrected by that flush (submit success / discard).
  const draftSnapshotRef = useRef(null);
  const clearDraft = useCallback(() => {
    draftSnapshotRef.current = null;
    if (!draftKey) return;
    try { localStorage.removeItem(draftKey); } catch { /* private mode / disabled */ }
  }, [draftKey]);

  const [activeStep,  setActiveStep]  = useState(() => d.activeStep ?? 1);

  // Per-step valid actions, fetched from the backend (GMP_ACTION_ROUTES) so the
  // Action dropdown can never offer something advance-step will 400 on.
  // null = still loading OR the fetch failed; {} would mean "loaded, no steps".
  // A failed fetch also flips `stepActionsError` so Step 4 can offer a Retry
  // instead of the misleading "no actions defined — contact an admin" notice.
  const [stepActions, setStepActions] = useState(null);
  const [stepActionsError, setStepActionsError] = useState(false);
  const [stepActionsReloadKey, setStepActionsReloadKey] = useState(0);
  const retryStepActions = useCallback(() => {
    setStepActions(null);
    setStepActionsError(false);
    setStepActionsReloadKey((k) => k + 1);
  }, []);
  useEffect(() => {
    let alive = true;
    getGMPLogSteps()
      .then((res) => {
        if (!alive) return;
        const map = {};
        (res?.steps ?? []).forEach((s) => { map[s.label] = s.actions ?? []; });
        setStepActions(map);
        setStepActionsError(false);
      })
      .catch(() => { if (alive) { setStepActions(null); setStepActionsError(true); } });
    return () => { alive = false; };
  }, [stepActionsReloadKey]);

  // ── Reference number siblings (same DTN, different issuance types) ─────
  // "primary" = the '-01' reference — the only one with a real workflow.
  // Any other reference no. is selectable as its own read/edit tab; "all"
  // shows every reference number's issuance fields stacked in one table.
  // The bottom Submit button always acts on the PRIMARY record regardless
  // of which tab is active — switching tabs never changes what Submit does.
  const [siblings, setSiblings] = useState([]);
  const [activeRefTab, setActiveRefTab] = useState("primary");
  const [siblingEdits, setSiblingEdits] = useState({}); // { [recordId]: { type_of_issuance, certificate_number, ... } }
  const [siblingSaving, setSiblingSaving] = useState(null); // recordId currently saving
  const [siblingError, setSiblingError] = useState("");

  const primarySibling = siblings.find(s => (s.GMP_REFERENCE_NO || "").endsWith("-01")) ?? null;

  // If this modal was somehow opened directly on a non-primary reference
  // (shouldn't happen once the Queue only lists primaries — see backend fix
  // — but kept as a safety net), auto-land on that reference's own tab
  // instead of "primary", since a sibling record has no real workflow steps
  // to show.
  useEffect(() => {
    if (!primarySibling || !task?.gmp_record_id) return;
    if (task.gmp_record_id !== primarySibling.GMP_ID) {
      setActiveRefTab(task.gmp_record_id);
    }
  }, [primarySibling, task?.gmp_record_id]);

  // The Reference Number tab feature only makes sense when this application
  // actually has more than one reference number AND those reference numbers
  // carry genuinely different Type of Issuance values — guards against any
  // legacy/edge-case data where siblings exist but somehow share a type.
  // NOTE: don't filter out blank/null types here — a blank type is still a
  // real, distinct value (e.g. the primary hasn't been assigned one yet),
  // and dropping it caused the tab bar to falsely never show up.
  const distinctIssuanceTypes = new Set(siblings.map(s => s.GMP_TYPE_OF_ISSUANCE || "—"));
  const hasMultipleIssuances = siblings.length > 1 && distinctIssuanceTypes.size > 1;

  const refetchSiblings = useCallback(() => {
    if (!task?.gmp_record_id) return;
    getGMPSiblings(task.gmp_record_id).then(setSiblings).catch(() => {});
  }, [task?.gmp_record_id]);

  const rawStep     = task?.applicationStep || "Decking";
  // Normalize legacy step names (e.g. "Quality Evaluator") to the canonical id
  // used by GMP_STEPS/GMP_AUTHORITY_STEPS, so a stored legacy value doesn't
  // silently fall through to GMP_STEPS[0] ("Decking") below.
  const currentStep = resolveEvalCheckerStep(rawStep) ?? rawStep;
  const isLrdChiefAdmin = currentStep === "LRD Chief Admin";
  const isOdReceiving  = currentStep === "OD Receiving";
  const isOdReleasing  = currentStep === "OD Releasing";
  const isSignatureFacilitator = currentStep === "CDRR-OD Signature Facilitator";
  const isFroo         = currentStep === "FROO";
  const stepDef     = GMP_STEPS.find(s => s.id === currentStep) ?? GMP_STEPS[0];
  const currentIdx  = GMP_STEPS.findIndex(s => s.id === currentStep);
  const nextStep    = currentIdx >= 0 && currentIdx < GMP_STEPS.length - 1 ? GMP_STEPS[currentIdx + 1] : null;

  // Actions come from the backend (see `stepActions`). No local fallback list —
  // an unknown/legacy step yields [] and the Action field renders a blocked
  // notice instead of offering choices that would 400 on submit.
  const stepActionsLoaded = stepActions !== null;
  const decisions   = stepActions?.[currentStep] ?? [];

  // Details step editable fields — moved up from its old spot further down
  // so currentIssuanceType (right below) is available in time for
  // actionOptions/recommendationOptions, which now branch on it.
  const [editedFields, setEditedFields] = useState(() =>
    d.editedFields && typeof d.editedFields === "object" ? d.editedFields : {});

  // currentIssuanceType tracks any pending Type of Issuance edit (made via
  // the editable field at the top of Step 4, or via the Details step) so
  // anything gated on "what type is this record right now" — Add Issuance's
  // "must differ" check, the Acknowledgement Letter restrictions below —
  // always compares against what will actually be submitted, not stale data.
  const originalIssuanceType = record?.GMP_TYPE_OF_ISSUANCE ?? "";
  const currentIssuanceType = "GMP_TYPE_OF_ISSUANCE" in editedFields
    ? editedFields.GMP_TYPE_OF_ISSUANCE : originalIssuanceType;

  const evalCheckerStepKey = resolveEvalCheckerStep(currentStep);
  const isEvalOrChecker    = !!evalCheckerStepKey;
  // Acknowledgement Letter is a narrower flow than the rest of the Evaluator
  // step: forwarding on to the Checker for a full review doesn't apply (it's
  // acknowledged or it isn't), so Action is limited to the two endorsements,
  // and Recommendation swaps "For Disapproval"/"For Cancellation" for the
  // single "Denial" outcome. See handleSubmit's auto-release branch below
  // for what "Endorsed to QA Admin" + "Denial" actually does.
  const isAckLetter = currentIssuanceType === GMP_ACK_LETTER_ISSUANCE_TYPE;
  const actionOptions = isAckLetter && evalCheckerStepKey === "Evaluator"
    ? GMP_ACK_LETTER_ACTIONS
    : GMP_EVAL_CHECKER_ACTIONS[evalCheckerStepKey] ?? [];
  const recommendationOptions = isAckLetter && evalCheckerStepKey === "Evaluator"
    ? GMP_ACK_LETTER_RECOMMENDATIONS
    : GMP_RECOMMENDATION_OPTIONS[evalCheckerStepKey] ?? [];

  // Non-eval/checker advance with no known action for this step — block submit
  // and point the user at an admin rather than showing an empty/rejectable list.
  const noValidActions = !isEvalOrChecker && stepActionsLoaded && decisions.length === 0;

  // Dev-only drift check: the eval/checker form keeps its own action ordering in
  // GMP_EVAL_CHECKER_ACTIONS — warn if it ever lists something the backend won't
  // route (the fetched list is the source of truth).
  useEffect(() => {
    if (!import.meta.env?.DEV || !isEvalOrChecker || !stepActionsLoaded) return;
    const allowed = new Set(decisions);
    const stray = actionOptions.filter((a) => !allowed.has(a));
    if (stray.length) {
      // eslint-disable-next-line no-console
      console.warn(
        `[WorkflowModal] GMP_EVAL_CHECKER_ACTIONS["${evalCheckerStepKey}"] lists `
        + `action(s) not in the backend routing table for "${currentStep}": `
        + `${stray.join(", ")}. Update GMP_ACTION_ROUTES or this constant.`,
      );
    }
  }, [isEvalOrChecker, stepActionsLoaded, evalCheckerStepKey, currentStep, decisions, actionOptions]);

  // Evaluator ⇄ Checker steps use the 3-field Action/Decision/Remarks-preset form
  const [doctrackEnabled, setDoctrackEnabled] = useState(() => d.doctrackEnabled ?? true);
  const [doctrackRemarks, setDoctrackRemarks] = useState(() => d.doctrackRemarks ?? "");
  const [submitLoading, setSubmitLoading] = useState(false);
  const [submitError,   setSubmitError]   = useState("");

  // The record's own stored timeline is authoritative — a category change in
  // this modal only ever drives GMP_TIMELINE when the record itself has none
  // (mirrors the backend's _apply_category_timeline). Once the user types in
  // the Timeline field it's a manual override and the category stops driving it.
  const recordHadTimeline = !!String(record?.GMP_TIMELINE || "").trim();
  const timelineManualRef = useRef(
    !!(d.editedFields && "GMP_TIMELINE" in d.editedFields),
  );

  const handleFieldChange = (fieldKey, value) => {
    if (fieldKey === "GMP_TIMELINE") {
      timelineManualRef.current = String(value || "").trim() !== "";
    }
    setEditedFields((p) => {
      const next = { ...p, [fieldKey]: value };
      // Category-driven Citizen's-Charter default (PIC/S 60 / NON PIC/S 153),
      // shown as a normal edit. Re-runs on every category change so switching
      // back to the previous category restores its default; a category with no
      // default (LETTER and CORRECTION) clears the auto value.
      if (fieldKey === "GMP_EST_CATEGORY" && !recordHadTimeline && !timelineManualRef.current) {
        const days = categoryTimelineDays(value);
        if (days != null) next.GMP_TIMELINE = String(days);
        else delete next.GMP_TIMELINE;
      }
      return next;
    });
  };

  // Step 4 action form — OD Releasing's advance is the only "release" here.
  const submitLabel = isOdReleasing ? "✅ Released" : "▶ Submit";
  const [decision, setDecision] = useState(() => d.decision ?? "");
  const [remarks, setRemarks] = useState(() => d.remarks ?? "");
  // LRD Chief Admin — Decision ("Signed"), only required when Action is the
  // OD-Receiving-forwarding one.
  const [lrdDecision, setLrdDecision] = useState(() => d.lrdDecision ?? "");
  const needsLrdDecision = isLrdChiefAdmin && decision === GMP_LRD_SIGN_TRIGGER_ACTION;

  // OD Receiving — Decision ("For Signature"), only required when Action is
  // the OD-Releasing-forwarding one.
  const [odReceivingDecision, setOdReceivingDecision] = useState(() => d.odReceivingDecision ?? "");
  const needsOdReceivingDecision = isOdReceiving && decision === GMP_OD_RECEIVING_SIGN_TRIGGER_ACTION;

  // OD Releasing — Decision ("Signed") + Signed Date, both required once the
  // (single) Action is selected. Doctrack Remarks auto-recompute whenever
  // either the Decision or the Signed Date changes.
  const [odReleasingDecision, setOdReleasingDecision] = useState(() => d.odReleasingDecision ?? "");
  const [odReleasingSignedDate, setOdReleasingSignedDate] = useState(() => d.odReleasingSignedDate ?? "");
  const needsOdReleasingDecision = isOdReleasing && decision === GMP_OD_RELEASING_ACTION;

  const fmtSignedDate = (dateStr) => {
    if (!dateStr) return "";
    try {
      return new Date(`${dateStr}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    } catch { return dateStr; }
  };
  const buildOdReleasingDoctrack = (dateStr) => {
    const datePart = fmtSignedDate(dateStr);
    return `Signed${datePart ? ` (${datePart})` : ""} by CDRR Director; Stamped and Forwarded to ICTMD Records`;
  };
  const handleOdReleasingDecisionChange = (val) => {
    setOdReleasingDecision(val);
    if (val === "Signed") setDoctrackRemarks(buildOdReleasingDoctrack(odReleasingSignedDate));
  };
  const handleOdReleasingSignedDateChange = (val) => {
    setOdReleasingSignedDate(val);
    if (odReleasingDecision === "Signed") setDoctrackRemarks(buildOdReleasingDoctrack(val));
  };

  // Evaluator ⇄ Checker Step 5 fields
  const [action,           setAction]           = useState(() => d.action ?? "");
  const [approvalDecision, setApprovalDecision] = useState(() => d.approvalDecision ?? "");
  const [remarksPreset,    setRemarksPreset]    = useState(() => d.remarksPreset ?? "");
  const [finalTypeOfIssuance, setFinalTypeOfIssuance] = useState(() => d.finalTypeOfIssuance ?? "");
  const remarksPresetOptionsRaw = GMP_REMARKS_PRESETS[evalCheckerStepKey]?.[action] ?? [];
  // Endorsed to QA Admin + Denial (Acknowledgement Letter — see
  // GMP_ACK_LETTER_* above) only ever pairs with its own preset.
  // "Printed; For Signature" doesn't apply to a Denial outcome.
  const remarksPresetOptions =
    action === GMP_ACK_LETTER_QA_ADMIN_ACTION && approvalDecision === GMP_ACK_LETTER_DENIAL_RECOMMENDATION
      ? remarksPresetOptionsRaw.filter((r) => r.value === GMP_ACK_LETTER_DENIAL_REMARKS_PRESET)
      : remarksPresetOptionsRaw;
  // Approved no longer shows/requires this field here — Type of Issuance for
  // the Approved path is already set via the Details tab's own selector, so
  // this one only remains for the step's "disapproved" recommendation
  // (locked to "Letter of Disapproval").
  const needsTypeOfIssuance = isEvalOrChecker && action !== "For Compliance" &&
    approvalDecision === GMP_DISAPPROVAL_RECOMMENDATION[evalCheckerStepKey];
  const typeOfIssuanceOptions = [GMP_DISAPPROVED_TYPE_OF_ISSUANCE];
  const typeOfIssuanceLocked = approvalDecision === GMP_DISAPPROVAL_RECOMMENDATION[evalCheckerStepKey];

  // ── Auto-dated NOD / Date Printed fields, driven by the selected Remarks Preset ──
  const [nodDateField, setNodDateField] = useState(() => d.nodDateField ?? null);   // e.g. "GMP_NOD_DATE_2"
  const [nodDateValue, setNodDateValue] = useState(() => d.nodDateValue ?? "");
  const [datePrintedValue, setDatePrintedValue] = useState(() => d.datePrintedValue ?? "");

  // ── Add Issuance — duplicate this record under the same DTN with a
  // different Type of Issuance. Shown unconditionally in Step 5, independent
  // of decision/action — its own self-contained mini-form.
  const [newIssuanceType, setNewIssuanceType] = useState(() => d.newIssuanceType ?? "");
  const [addIssuanceLoading, setAddIssuanceLoading] = useState(false);
  const [addIssuanceError, setAddIssuanceError] = useState("");
  const [addIssuanceSuccess, setAddIssuanceSuccess] = useState(null); // { GMP_REFERENCE_NO, GMP_TYPE_OF_ISSUANCE }

  // Add Issuance must always create a genuinely different issuance type from
  // what the record already has — the dropdown is pre-filled with the
  // current type purely for visibility, not as a default selection to submit.
  // (originalIssuanceType / currentIssuanceType now declared further up,
  // alongside actionOptions/recommendationOptions which also need them.)
  const needsDifferentIssuanceType = !newIssuanceType || newIssuanceType === currentIssuanceType;

  // FROO's Related DTN, surfaced directly on the Action step. Reads through
  // editedFields exactly like the Details tab's own Related DTN field, so both
  // copies stay in sync and it's saved by the same recordPayload write below.
  const originalRelatedDtn = record?.GMP_RELATED_DTN ?? "";
  const currentRelatedDtn = "GMP_RELATED_DTN" in editedFields
    ? editedFields.GMP_RELATED_DTN : originalRelatedDtn;

  const handleAddIssuance = async () => {
    if (needsDifferentIssuanceType) {
      setAddIssuanceError("Please select a Type of Issuance different from the current one."); return;
    }
    setAddIssuanceError(""); setAddIssuanceSuccess(null); setAddIssuanceLoading(true);
    try {
      const newRecord = await addGMPIssuance(task.gmp_record_id, { type_of_issuance: newIssuanceType });
      setAddIssuanceSuccess(newRecord);
      // Reset back to the current record's type (not blank) — same reasoning
      // as the initial load: show what's there, require a deliberate change.
      setNewIssuanceType(currentIssuanceType);
      refetchSiblings();
    } catch (e) {
      setAddIssuanceError(e?.response?.data?.detail ?? "Failed to add issuance. Please try again.");
    } finally {
      setAddIssuanceLoading(false);
    }
  };

  // ── Compliance Deadline (Evaluator "For Compliance") ────────────────────
  const [complianceWorkingDays, setComplianceWorkingDays] = useState(() => d.complianceWorkingDays ?? GMP_COMPLIANCE_DEFAULT_DAYS);
  const [complianceDeadline, setComplianceDeadline] = useState(() => d.complianceDeadline ?? "");
  const needsComplianceDeadline = isEvalOrChecker && action === "For Compliance";

  const handleComplianceWorkingDaysChange = (n) => {
    const days = Math.max(1, Number(n) || 1);
    setComplianceWorkingDays(days);
    setComplianceDeadline(toISODate(addWorkingDays(new Date(), days)));
  };
  const handleComplianceDeadlineChange = (dateStr) => {
    setComplianceDeadline(dateStr);
    if (dateStr) {
      setComplianceWorkingDays(workingDaysBetween(new Date(), new Date(`${dateStr}T00:00:00`)));
    }
  };
  const complianceRemainingDays = complianceDeadline
    ? workingDaysBetween(new Date(), new Date(`${complianceDeadline}T00:00:00`))
    : complianceWorkingDays;
  const complianceStatus = complianceRemainingDays < 0
    ? { label: "Overdue", color: "#ef4444", bg: "rgba(239,68,68,0.1)" }
    : complianceRemainingDays <= GMP_COMPLIANCE_WARN_THRESHOLD
      ? { label: "Due Soon", color: "#f59e0b", bg: "rgba(245,158,11,0.1)" }
      : { label: "On Track", color: "#10b981", bg: "rgba(16,185,129,0.1)" };

  const needsNodDate = isEvalOrChecker && GMP_NOD_TRIGGER_PRESETS.includes(remarksPreset) && !!nodDateField;
  const needsDatePrinted = isEvalOrChecker && remarksPreset === GMP_PRINTED_TRIGGER_PRESET;
  const nodDateLabel = nodDateField ? NOD_DATE_LABELS[NOD_DATE_FIELDS.indexOf(nodDateField)] : "";

  // Considers any in-progress Details-step edits before falling back to the
  // saved record value, so this lines up with what the Details step is already showing.
  const getNodFieldValue = (key) => (key in editedFields ? editedFields[key] : record?.[key]);
  const getNextEmptyNodField = () => {
    for (const key of NOD_DATE_FIELDS) {
      if (!getNodFieldValue(key)) return key;
    }
    return NOD_DATE_FIELDS[NOD_DATE_FIELDS.length - 1]; // all 5 filled — overwrite the last slot
  };

  // Decision Authority
  const needsAuthority = GMP_AUTHORITY_STEPS.includes(currentStep);
  const [authorityOptions, setAuthorityOptions] = useState([]);
  const [loadingAuthority, setLoadingAuthority] = useState(false);
  const [decisionAuthorityId, setDecisionAuthorityId] = useState(() => d.decisionAuthorityId ?? null);
  const [decisionAuthorityName, setDecisionAuthorityName] = useState(() => d.decisionAuthorityName ?? "");

  // Approval fields (Certificate) — shown whenever the record's own Type of
  // Issuance is one that actually carries certificate paperwork, mirroring
  // the same GMP_NO_CERT_ISSUANCE_TYPES / GMP_NO_SECPA_ONLY_TYPES rule the
  // Details step and sibling-reference editor already use (see
  // certNoteFor / RefNoPanel above). Previously gated on `decision ===
  // "Certificate Released"", a value nothing in GMP_ACTION_ROUTES ever
  // produces — that made this card permanently unreachable.
  const needsApprovalFields = !!currentIssuanceType && !GMP_NO_CERT_ISSUANCE_TYPES.has(currentIssuanceType);
  const needsSecpaField = needsApprovalFields && !GMP_NO_SECPA_ONLY_TYPES.has(currentIssuanceType);
  // Certificate Number / Validity / SECPA Number — read/write through
  // editedFields, exactly like currentIssuanceType above, so an edit made
  // here and an edit made on the same field in the Details step (Step 1)
  // are the same edit, not two independent copies that silently clobber
  // each other on Submit (which is what a separate certNumber/certValidity
  // useState used to do).
  const originalCertNumber = record?.GMP_CERTIFICATE_NUMBER ?? "";
  const currentCertNumber = "GMP_CERTIFICATE_NUMBER" in editedFields
    ? editedFields.GMP_CERTIFICATE_NUMBER : originalCertNumber;
  const originalCertValidity = record?.GMP_CERTIFICATE_VALIDITY ?? "";
  const currentCertValidity = "GMP_CERTIFICATE_VALIDITY" in editedFields
    ? editedFields.GMP_CERTIFICATE_VALIDITY : originalCertValidity;
  const originalSecpaNumber = record?.GMP_SECPA_NUMBER ?? "";
  const currentSecpaNumber = "GMP_SECPA_NUMBER" in editedFields
    ? editedFields.GMP_SECPA_NUMBER : originalSecpaNumber;
  // Still a separate, plain useState — this one backs ONLY the read-only OD
  // Releasing confirmation card (never edited by the user), so it doesn't
  // need the editedFields treatment above.
  const [typeOfIssuance, setTypeOfIssuance] = useState("");

  // Required "assign to group" picker — resolved generically from the
  // selected Action (Evaluator/Checker) or Decision/Action value (every
  // other step) against GMP_ACTION_ASSIGNEE_GROUPS. Covers every
  // Forwarded-to / Endorsed-to action across the whole workflow uniformly.
  // OD Releasing is now always the end of the workflow for every issuance
  // type — it used to route NFI issuance types on to FROO (group 37) instead
  // of terminating, but that detour has been removed (see resolve_next_step()
  // in app/crud/gmp_record.py, the actual routing source of truth). Records
  // already mid-detour from before this change still complete normally via
  // the FROO step's own Action form (isFroo below); OD Releasing's own action
  // simply has no assignee-group entry in GMP_ACTION_ASSIGNEE_GROUPS.
  const assigneeGroupConfig = isEvalOrChecker
    ? GMP_ACTION_ASSIGNEE_GROUPS[action]
    : GMP_ACTION_ASSIGNEE_GROUPS[decision];
  // The step this action drops the task into when that step is an Unclaimed
  // pool (OD Receiving / OD Releasing) — then no person is picked at all.
  const unclaimedNextStep   = GMP_UNCLAIMED_NEXT_ACTIONS[isEvalOrChecker ? action : decision] ?? null;
  const needsAssigneeGroup  = !!assigneeGroupConfig && !unclaimedNextStep;
  // Multi-assignee: a checklist (several people at once) instead of a single
  // dropdown — currently only OD Receiving → CDRR-OD Signature Facilitator.
  const isMultiAssignee = !!assigneeGroupConfig?.multi;
  const [assigneeGroupOptions, setAssigneeGroupOptions] = useState([]);
  // Which group `assigneeGroupOptions` was loaded for — while the Action points at
  // another group the list is stale, and must not be used to pre-fill anyone.
  const [assigneeOptionsGroupId, setAssigneeOptionsGroupId] = useState(null);
  const [loadingAssigneeGroup, setLoadingAssigneeGroup] = useState(false);
  const [assigneeUserId,   setAssigneeUserId]   = useState(() => d.assigneeUserId ?? null);
  const [assigneeUserName, setAssigneeUserName] = useState(() => d.assigneeUserName ?? "");
  const [assigneeUserIds,  setAssigneeUserIds]  = useState(() => d.assigneeUserIds ?? []);
  const toggleAssigneeUserId = (id) => {
    setAssigneeUserIds((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  };

  const handleDecisionChange = (val) => {
  setDecision(val);
  const preset = GMP_DOCTRACK_REMARKS[val] ?? "";
  setDoctrackRemarks(preset);
  // The target group is derived from the Decision, so a previously picked
  // assignee no longer belongs to the right group — clear it (mirrors
  // handleActionChange) so a stale user can't be submitted after a re-pick.
  setAssigneeUserId(null);
  setAssigneeUserName("");
  setAssigneeUserIds([]);
  // Decision only applies to the signing/forwarding action — clear stale picks
  if (val !== GMP_LRD_SIGN_TRIGGER_ACTION) setLrdDecision("");
  if (val !== GMP_OD_RECEIVING_SIGN_TRIGGER_ACTION) setOdReceivingDecision("");
  if (val !== GMP_OD_RELEASING_ACTION) { setOdReleasingDecision(""); setOdReleasingSignedDate(""); }
};

  const handleActionChange = (val) => {
    setAction(val);
    // Options in the Remarks Preset dropdown are scoped to the Action, so any
    // previously selected preset (and its doctrack text) is now stale — clear it.
    setRemarksPreset("");
    setDoctrackRemarks("");
    // "Return to evaluator for review" means nothing was actually checked, so
    // nothing should be pushed to FIS — default Doctrack OFF (still editable
    // via the toggle) when the Checker picks it, back ON for the Checker's
    // other action. Scoped to the Checker step only — the Evaluator's own
    // actions must never touch this toggle; before this action existed,
    // changing the Action selection never touched doctrackEnabled at all, and
    // an Evaluator may have deliberately turned it off (e.g. "already updated
    // FIS manually") — silently flipping it back on here would undo that.
    if (evalCheckerStepKey === "Checker") {
      setDoctrackEnabled(val !== GMP_CHECKER_RETURN_FOR_REVIEW_ACTION);
    }
    // "For Compliance" has no approval decision — clear any stale selection
    if (val === "For Compliance") {
      setApprovalDecision("");
      setFinalTypeOfIssuance("");
      // Default the compliance clock to GMP_COMPLIANCE_DEFAULT_DAYS (currently
      // 5) working days from today, editable below.
      setComplianceWorkingDays(GMP_COMPLIANCE_DEFAULT_DAYS);
      setComplianceDeadline(toISODate(addWorkingDays(new Date(), GMP_COMPLIANCE_DEFAULT_DAYS)));
    } else {
      setComplianceWorkingDays(GMP_COMPLIANCE_DEFAULT_DAYS);
      setComplianceDeadline("");
    }
    // The assignee group changes with the Action — clear any stale selection
    setAssigneeUserId(null);
    setAssigneeUserName("");
  };

  const handleApprovalDecisionChange = (val) => {
    setApprovalDecision(val);
    if (val === GMP_DISAPPROVAL_RECOMMENDATION[evalCheckerStepKey]) {
      // Only one valid type when disapproved — auto-select and lock it
      setFinalTypeOfIssuance(GMP_DISAPPROVED_TYPE_OF_ISSUANCE);
    } else {
      // Approved (fresh pick from the full list) or anything else — clear
      setFinalTypeOfIssuance("");
    }
    // Remarks Preset options are also scoped to Recommendation for the
    // Acknowledgement Letter / Denial case (see remarksPresetOptions above)
    // — clear any stale pick the same way handleActionChange already does
    // when Action changes.
    setRemarksPreset("");
    setDoctrackRemarks("");
  };

  const handleRemarksPresetChange = (val) => {
    setRemarksPreset(val);
    const preset = remarksPresetOptions.find((r) => r.value === val);
    // The preset drives the Doctrack (FIS) remarks only. The freeform
    // "Remarks (optional)" box is a separate, manually-typed field for the
    // application log — it is never auto-filled here.
    setDoctrackRemarks(preset?.value ?? "");

    // "Evaluated; e-NOD" / "Re-evaluated; e-NOD" -> auto-fill the next empty
    // NOD date slot with today's date (still editable below).
    if (GMP_NOD_TRIGGER_PRESETS.includes(val)) {
      setNodDateField(getNextEmptyNodField());
      setNodDateValue(todayInputDate());
    } else {
      setNodDateField(null);
      setNodDateValue("");
    }

    // "Printed; For Signature" -> auto-fill Date Printed with today's date.
    if (val === GMP_PRINTED_TRIGGER_PRESET) {
      setDatePrintedValue(todayInputDate());
    } else {
      setDatePrintedValue("");
    }
  };

  const handleAssigneeGroupChange = (idStr) => {
    const selected = assigneeGroupOptions.find((u) => String(u.id) === idStr);
    if (selected) {
      setAssigneeUserId(selected.id);
      // Must be the login username, not the full name — get_tasks_for_user
      // matches GMPApplicationLogs.user_name against the logged-in username,
      // so storing a display name here would silently hide the task forever.
      setAssigneeUserName(selected.username);
    } else {
      setAssigneeUserId(null);
      setAssigneeUserName("");
    }
  };

  const handleAuthorityChange = (idStr) => {
    const selected = authorityOptions.find((u) => String(u.id) === idStr);
    if (selected) {
      const fullName = selected.first_name && (selected.surname || selected.last_name)
        ? `${selected.first_name} ${selected.surname ?? selected.last_name}` : selected.username;
      setDecisionAuthorityId(selected.id);
      setDecisionAuthorityName(fullName);
    } else {
      setDecisionAuthorityId(null);
      setDecisionAuthorityName("");
    }
  };

  const currentUserObj = (() => {
    try { return getUser() || {}; } catch { return {}; }
  })();
  const currentUser = currentUserObj.username || currentUserObj.email || null;

  useEffect(() => {
    if (!task?.gmp_record_id) { setLoadingRec(false); return; }
    getGMPRecord(task.gmp_record_id)
      .then(r => { setRecord(r); setLoadingRec(false); })
      .catch(() => setLoadingRec(false));
    refetchSiblings();
  }, [task?.gmp_record_id]);

  useEffect(() => {
    if (record) {
      setTypeOfIssuance(record.GMP_TYPE_OF_ISSUANCE ?? "");
      // Add Issuance dropdown starts on the record's existing issuance type
      // so the person can see what's already there — the Add Issuance button
      // stays disabled until they actually pick something different (see
      // needsDifferentIssuanceType below), so simply opening the modal or
      // leaving this untouched can never create an accidental duplicate.
      // A restored draft's own pick wins over the record default.
      if (loadedDraft?.newIssuanceType == null) {
        setNewIssuanceType(record.GMP_TYPE_OF_ISSUANCE ?? "");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [record]);

  useEffect(() => {
    if (!needsAuthority) { setAuthorityOptions([]); return; }
    (async () => {
      try {
        setLoadingAuthority(true);
        setAuthorityOptions(await getUsersByGroup(GMP_AUTHORITY_GROUP_ID[currentStep]));
      } catch { setAuthorityOptions([]); }
      finally { setLoadingAuthority(false); }
    })();
  }, [needsAuthority, currentStep]);

  useEffect(() => {
    if (!needsAssigneeGroup) { setAssigneeGroupOptions([]); return; }
    (async () => {
      try {
        setLoadingAssigneeGroup(true);
        const users = await getUsersByGroup(assigneeGroupConfig.groupId);
        setAssigneeGroupOptions(users);
        setAssigneeOptionsGroupId(assigneeGroupConfig.groupId);
      } catch { setAssigneeGroupOptions([]); setAssigneeOptionsGroupId(null); }
      finally { setLoadingAssigneeGroup(false); }
    })();
  }, [needsAssigneeGroup, assigneeGroupConfig?.groupId]);

  // Send-back pre-fill: for "Return to X" (and the Checker's return to the
  // Evaluator), default the assignee to whoever last held the step it's going
  // back to — so a bounced application lands with the person who was working
  // it. Editable: this only fills an EMPTY pick, never overrides one, and a
  // restored draft's own pick always wins.
  //
  // Two parts: (1) find the last handler of the target step from the logs — once
  // per step, not per click; (2) fill the dropdown with that person whenever it is
  // empty. Part 2 re-runs when the Action changes (the Action change clears the
  // pick), so switching between two returns to the same group fills it again.
  const sendBackKey    = isEvalOrChecker ? action : decision;
  const sendBackAction = GMP_SEND_BACK_ACTIONS.has(sendBackKey);
  const lastHandlerStep = assigneeGroupConfig?.shortLabel ?? null;
  const [lastHandler, setLastHandler] = useState(null); // { step, userId, username, when } | { step, none: true }
  const logsPromiseRef = useRef(null);                  // the record's logs, fetched at most once
  useEffect(() => {
    if (!needsAssigneeGroup || !sendBackAction || !lastHandlerStep || !task?.gmp_record_id) return;
    if (lastHandler?.step === lastHandlerStep) return;  // already looked up for this step
    let alive = true;
    if (!logsPromiseRef.current) logsPromiseRef.current = getGMPRecordLogs(task.gmp_record_id);
    logsPromiseRef.current
      .then((logs) => {
        const prev = (Array.isArray(logs) ? logs : [])
          // someone actually held it: a user id, or (older rows) at least a username
          .filter((l) => l.application_step === lastHandlerStep && (l.user_id != null || l.assignee_username || l.user_name))
          .sort((x, y) => (y.del_index ?? 0) - (x.del_index ?? 0))[0];
        if (!alive) return;
        setLastHandler(prev
          ? {
              step: lastHandlerStep,
              userId: prev.user_id ?? null,
              username: prev.assignee_username || prev.user_name || null,
              when: prev.accomplished_date || prev.start_date || null,
            }
          : { step: lastHandlerStep, none: true });
      })
      .catch(() => { logsPromiseRef.current = null; /* leave the dropdown empty — the user picks manually */ });
    return () => { alive = false; };
  }, [needsAssigneeGroup, sendBackAction, lastHandlerStep, task?.gmp_record_id, lastHandler?.step]);

  // That person's entry in the group's active list (null if they left the group).
  const optionsAreCurrent = assigneeOptionsGroupId === assigneeGroupConfig?.groupId;
  const lastHandlerUser = (!lastHandler || lastHandler.none || lastHandler.step !== lastHandlerStep || !optionsAreCurrent)
    ? null
    : assigneeGroupOptions.find((u) =>
        lastHandler.userId != null ? u.id === lastHandler.userId : (!!lastHandler.username && u.username === lastHandler.username)
      ) ?? null;

  useEffect(() => {
    if (!needsAssigneeGroup || !sendBackAction) return;
    if (assigneeUserId != null) return;   // already picked / restored from draft
    if (loadingAssigneeGroup || !lastHandlerUser) return;
    handleAssigneeGroupChange(String(lastHandlerUser.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsAssigneeGroup, sendBackAction, sendBackKey, assigneeUserId, loadingAssigneeGroup, lastHandlerUser?.id]);

  // The line under the "Return to …" field: who last handled the step, and what
  // happened with it. null = nothing to say yet (the old generic hint shows).
  const lastHandlerNote = (() => {
    if (!needsAssigneeGroup || !sendBackAction || !lastHandlerStep) return null;
    if (loadingAssigneeGroup || !optionsAreCurrent) return null;
    if (!lastHandler || lastHandler.step !== lastHandlerStep) return `Looking up who last handled ${lastHandlerStep}…`;
    if (lastHandler.none) return `No earlier ${lastHandlerStep} handler found on this application — pick someone.`;
    const who = lastHandlerUser
      ? [lastHandlerUser.first_name, lastHandlerUser.surname ?? lastHandlerUser.last_name].filter(Boolean).join(" ")
        + ` (${lastHandlerUser.username})`
      : (lastHandler.username ?? "the previous handler");
    const when = lastHandler.when ? ` on ${fmtDT(lastHandler.when)}` : "";
    if (!lastHandlerUser) return `Last handled by ${who}${when}, who is not in the ${assigneeGroupConfig?.groupLabel} any more — pick someone.`;
    if (assigneeUserId === lastHandlerUser.id) return `Last handled by ${who}${when}. Filled in for you — change it if needed.`;
    return `Last handled by ${who}${when}. You picked someone else.`;
  })();

  const selectedRemarksPreset = remarksPresetOptions.find((r) => r.value === remarksPreset);

  // `nextStep` is purely positional (the next entry in GMP_STEPS), which is
  // wrong for FROO (always hands back to the Evaluator — kept only so records
  // mid-detour from before OD Releasing stopped routing there can still
  // finish out) and for OD Releasing (now always the end of the workflow).
  // Mirrors resolve_next_step() in app/crud/gmp_record.py.
  const nextStepLabelForInfo = isFroo
    ? "Evaluator"
    : isOdReleasing
      ? null
      : (nextStep?.label ?? null);

  const infoText = isEvalOrChecker
    ? (!action ? "Select an Action to proceed."
        : !remarksPreset ? "Select a Remarks preset to see what happens next."
        : selectedRemarksPreset?.staysOpen
          ? "A new compliance entry will be logged and the task will remain assigned to you."
          : `Log will complete and forward per "${action}".`)
    : (!decision ? "Select a decision to proceed."
        : unclaimedNextStep ? `Log will complete and an unassigned "${unclaimedNextStep}" task will wait in its Unclaimed tab for the group to claim.`
        : nextStepLabelForInfo ? `Log will complete and a new "${nextStepLabelForInfo}" log will be created.`
        : "This is the final step — log will complete with no further assignment.");

  // Compute dirty fields for Step5 banner
  const dirtyFields = (() => {
    const out = [];
    Object.keys(editedFields).forEach((k) => {
      if (!record) return;
      const oldVal = record[k] ?? "";
      const newVal = editedFields[k] ?? "";
      if (String(oldVal) !== String(newVal)) {
        out.push({ key: k, label: FIELD_LABELS[k] ?? k, oldValue: oldVal, newValue: newVal });
      }
    });
    // Certificate Number / Validity / SECPA Number / Type of Issuance are
    // NOT special-cased here anymore — they're all edited via editedFields
    // now (same as every Details-step field), so the generic loop above
    // already picks them up.
    if (needsNodDate && record) {
      const oldVal = record[nodDateField] ?? "";
      if (String(oldVal) !== String(nodDateValue ?? ""))
        out.push({ key: nodDateField, label: nodDateLabel, oldValue: oldVal, newValue: nodDateValue });
    }
    if (needsDatePrinted && record) {
      const oldVal = record.GMP_DATE_PRINTED ?? "";
      if (String(oldVal) !== String(datePrintedValue ?? ""))
        out.push({ key: "GMP_DATE_PRINTED", label: "Date Printed", oldValue: oldVal, newValue: datePrintedValue });
    }
    return out;
  })();

  // ── Auto-save the draft (debounced) ─────────────────────────────────────
  // Anything the user has layered on top of the saved record is worth
  // keeping. A pristine form writes nothing and wipes any stale draft.
  const hasDraftContent =
    Object.keys(editedFields).length > 0 ||
    !!decision || !!action || !!approvalDecision || !!remarksPreset ||
    !!finalTypeOfIssuance || !!remarks.trim() ||
    !!nodDateValue || !!datePrintedValue ||
    !!lrdDecision || !!odReceivingDecision || !!odReleasingDecision || !!odReleasingSignedDate ||
    decisionAuthorityId != null || assigneeUserId != null || assigneeUserIds.length > 0 ||
    (!!newIssuanceType && record != null && newIssuanceType !== (record.GMP_TYPE_OF_ISSUANCE ?? ""));

  useEffect(() => {
    if (!draftKey) return;
    if (!hasDraftContent) {
      // Don't wipe the stored draft while the record is still hydrating —
      // some draft-only signals (e.g. a changed newIssuanceType) can't be
      // recognised as "content" until `record` is in hand.
      draftSnapshotRef.current = null;
      if (!loadingRec) clearDraft();
      return;
    }
    const snapshot = {
      v: 1, savedAt: Date.now(), activeStep,
      editedFields, decision, remarks,
      action, approvalDecision, remarksPreset, finalTypeOfIssuance,
      nodDateField, nodDateValue, datePrintedValue,
      complianceWorkingDays, complianceDeadline,
      lrdDecision, odReceivingDecision, odReleasingDecision, odReleasingSignedDate,
      decisionAuthorityId, decisionAuthorityName,
      assigneeUserId, assigneeUserName, assigneeUserIds,
      doctrackEnabled, doctrackRemarks, newIssuanceType,
    };
    draftSnapshotRef.current = snapshot;
    const t = setTimeout(() => {
      try { localStorage.setItem(draftKey, JSON.stringify(snapshot)); } catch { /* private mode / quota */ }
    }, 400);
    return () => clearTimeout(t);
  }, [
    draftKey, hasDraftContent, activeStep, editedFields, decision, remarks,
    action, approvalDecision, remarksPreset, finalTypeOfIssuance,
    nodDateField, nodDateValue, datePrintedValue, complianceWorkingDays, complianceDeadline,
    lrdDecision, odReceivingDecision, odReleasingDecision, odReleasingSignedDate,
    decisionAuthorityId, decisionAuthorityName, assigneeUserId, assigneeUserName, assigneeUserIds,
    doctrackEnabled, doctrackRemarks, newIssuanceType, clearDraft, loadingRec,
  ]);

  // Flush the pending draft on unmount — otherwise an edit made within the
  // 400ms debounce window right before closing the modal is lost.
  useEffect(() => {
    if (!draftKey) return undefined;
    return () => {
      try {
        if (draftSnapshotRef.current) {
          localStorage.setItem(draftKey, JSON.stringify(draftSnapshotRef.current));
        }
      } catch { /* private mode / quota */ }
    };
  }, [draftKey]);

  const [draftRestored, setDraftRestored] = useState(!!loadedDraft);
  const discardDraft = () => {
    clearDraft();
    setDraftRestored(false);
    setEditedFields({});
    setDecision(""); setRemarks("");
    setAction(""); setApprovalDecision(""); setRemarksPreset(""); setFinalTypeOfIssuance("");
    setNodDateField(null); setNodDateValue(""); setDatePrintedValue("");
    setComplianceWorkingDays(GMP_COMPLIANCE_DEFAULT_DAYS); setComplianceDeadline("");
    setLrdDecision(""); setOdReceivingDecision(""); setOdReleasingDecision(""); setOdReleasingSignedDate("");
    setDecisionAuthorityId(null); setDecisionAuthorityName("");
    setAssigneeUserId(null); setAssigneeUserName(""); setAssigneeUserIds([]);
    setDoctrackEnabled(true); setDoctrackRemarks("");
    setNewIssuanceType(record?.GMP_TYPE_OF_ISSUANCE ?? "");
    timelineManualRef.current = false;
  };

  // ── Irreversible-step guards ───────────────────────────────────────────
  // Step A (FIS/Doctrack) and Step B (advanceStep) can't be undone. If a
  // later step fails and the user retries, these refs make the retry resume
  // from the step that actually failed instead of replaying FIS/advance and
  // creating duplicates. Any edit that changes what would be submitted
  // resets them (see the effect below).
  const doctrackSentRef = useRef(false);
  const advanceDoneRef = useRef(false);
  useEffect(() => {
    doctrackSentRef.current = false;
    advanceDoneRef.current = false;
  }, [
    doctrackEnabled, doctrackRemarks, action, decision, approvalDecision,
    remarksPreset, assigneeUserId, assigneeUserIds, decisionAuthorityId, lrdDecision,
    odReceivingDecision, odReleasingDecision, odReleasingSignedDate,
  ]);

  // ── Modal shell: Escape closes, background scroll is locked, focus lands
  //    inside on open. Backdrop click deliberately does NOT close — the draft
  //    auto-save already covers accidental dismissal, and a stray click
  //    shouldn't drop someone out of a long form.
  const cardRef = useRef(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });
  // Every close path — header ✕, footer Close, Escape — goes through this so
  // they all play the same exit instead of one of them popping.
  const requestClose = useCallback(() => {
    runClose(() => onCloseRef.current?.());
  }, [runClose]);
  const requestCloseRef = useRef(requestClose);
  useEffect(() => { requestCloseRef.current = requestClose; });
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") requestCloseRef.current?.(); };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTimer = setTimeout(() => {
      cardRef.current?.querySelector("[data-gmp-close]")?.focus();
    }, 0);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      clearTimeout(focusTimer);
    };
  }, []);

  const handleSubmit = async () => {
    setSubmitError(""); setSubmitLoading(true);
    try {
      // ── Validation ────────────────────────────────────────────────────────
      if (!record) {
        setSubmitError("The application is still loading — please wait a moment and try again.");
        setSubmitLoading(false); return;
      }
      if (isEvalOrChecker) {
        if (!action) {
          setSubmitError("Please select an Action."); setSubmitLoading(false); return;
        }
        if (action !== "For Compliance" && !approvalDecision) {
          setSubmitError("Please select a Decision."); setSubmitLoading(false); return;
        }
        if (needsTypeOfIssuance && !finalTypeOfIssuance) {
          setSubmitError("Please select a Type of Issuance."); setSubmitLoading(false); return;
        }
        if (!remarksPreset) {
          setSubmitError("Please select a Remarks preset."); setSubmitLoading(false); return;
        }
        if (needsNodDate && !nodDateValue) {
          setSubmitError(`Please select the ${nodDateLabel}.`); setSubmitLoading(false); return;
        }
        if (needsDatePrinted && !datePrintedValue) {
          setSubmitError("Please select the Date Printed."); setSubmitLoading(false); return;
        }
        if (needsComplianceDeadline && !complianceDeadline) {
          setSubmitError("Please set a Compliance Deadline."); setSubmitLoading(false); return;
        }
      } else if (stepActionsError) {
        setSubmitError(
          `Couldn't load the workflow actions for step "${currentStep}". `
          + `Use the Retry button above, or reload the page.`,
        );
        setSubmitLoading(false); return;
      } else if (noValidActions) {
        setSubmitError(
          `No workflow actions are defined for step "${currentStep}". Contact an admin.`,
        );
        setSubmitLoading(false); return;
      } else if (!decision) {
        setSubmitError("Please select an action."); setSubmitLoading(false); return;
      } else if (stepActionsLoaded && !decisions.includes(decision)) {
        // Defensive: the dropdown only offers `decisions`, so this only trips if
        // the fetched list changed under the open modal. Bail before any write.
        setSubmitError(
          `"${decision}" is not a valid action for step "${currentStep}". `
          + `Reload the page and try again.`,
        );
        setSubmitLoading(false); return;
      }
      // FROO's Related DTN is optional — the field is right here on the Action
      // step (and on the Details tab), but leaving it blank must not block the
      // hand-back to the Evaluator.
      if (needsOdReceivingDecision && !odReceivingDecision) {
        setSubmitError("Please select a Decision."); setSubmitLoading(false); return;
      }
      if (needsOdReleasingDecision && !odReleasingDecision) {
        setSubmitError("Please select a Decision."); setSubmitLoading(false); return;
      }
      if (needsOdReleasingDecision && !odReleasingSignedDate) {
        setSubmitError("Please select the Signed Date."); setSubmitLoading(false); return;
      }
      if (needsAuthority && !decisionAuthorityId) {
        setSubmitError("Please select a Decision Authority."); setSubmitLoading(false); return;
      }
      if (needsAssigneeGroup && isMultiAssignee && assigneeUserIds.length === 0) {
        setSubmitError(`Please select at least one assignee from the ${assigneeGroupConfig?.groupLabel}.`);
        setSubmitLoading(false); return;
      }
      if (needsAssigneeGroup && !isMultiAssignee && !assigneeUserId) {
        setSubmitError(`Please select an assignee from the ${assigneeGroupConfig?.groupLabel}.`);
        setSubmitLoading(false); return;
      }

      // ── Step A: Doctrack (if enabled) — push to FIS FIRST, before we mutate
      //    the record or advance the log, so a Doctrack failure leaves nothing
      //    half-applied (mirrors GMPDeckModal). The `doctrackSentRef` guard
      //    means a retry after a *later* failure won't re-insert the FIS log.
      if (doctrackEnabled && !doctrackSentRef.current) {
        if (!doctrackRemarks.trim()) {
          setSubmitError("Doctrack Remarks are required. Turn off the Doctrack toggle if you already updated FIS manually.");
          setSubmitLoading(false); return;
        }
        const dtResult = await createDoctrackLogByRsn(
          String(task.dtn),
          doctrackRemarks.trim(),
          currentUserObj.id ?? null,
          currentUserObj.alias ?? "",
        );
        if (!dtResult) {
          setSubmitError("❌ Failed to insert Doctrack log. Submission cancelled.\nIf FIS was already updated manually, turn OFF the Doctrack toggle and resubmit.");
          setSubmitLoading(false); return;
        }
        doctrackSentRef.current = true;
      }

      // ── Step B: Advance ─────────────────────────────────────────────────
      // Advance BEFORE writing record fields, so a rejected route (400) or any
      // other advance failure leaves the record un-mutated — the user keeps the
      // task and can retry. The record-field writes (Step C) run only once the
      // advance has succeeded. `advanceDoneRef` keeps a retry after a Step C
      // failure from advancing the log a second time.
      // "For Compliance" now self-loops back to "Evaluator" on the backend,
      // so it's no longer skipped — every eval/checker action creates a
      // logged, auto-incrementing entry. There's no manual assignee picker
      // for the self-loop, so it stays with the same evaluator submitting it.
      const isSelfLoop = isEvalOrChecker && action === "For Compliance";
      const advancePayload = {
        current_step: currentStep,
        action: isEvalOrChecker ? action : decision,
        recommendation: "",
        remarks,
        // Always recorded on our own log — this is what actually shows up as
        // "Remarks Preset" in the Logs step. `doctrackEnabled` only controls
        // whether that same text is ALSO pushed to the external FIS Doctrack
        // system below; it must not gate our own history, or every step
        // submitted with the toggle off silently loses its remarks preset.
        doctrack_remarks: doctrackRemarks.trim(),
        // The assignee is identified by id only — the backend looks up the
        // username to store on the task row. Every Forwarded-to/Endorsed-to
        // action goes through GMP_ACTION_ASSIGNEE_GROUPS above; actions with
        // no group mapping (Return to X, Disapprove, OD Releasing's final
        // action) carry no next assignee. The "For Compliance" self-loop
        // stays with the submitter, so it carries the submitter's own id.
        next_assignee_id: needsAssigneeGroup && !isMultiAssignee
          ? assigneeUserId
          : isSelfLoop
            ? (currentUserObj.id ?? null)
            : null,
        // Multi-assignee step (CDRR-OD Signature Facilitator): one open log
        // per picked user — see next_assignee_ids on GMPAdvanceStepRequest.
        ...(needsAssigneeGroup && isMultiAssignee ? { next_assignee_ids: assigneeUserIds } : {}),
        action_type: isEvalOrChecker && approvalDecision
          ? approvalDecision
          : (needsLrdDecision && lrdDecision ? lrdDecision
            : (needsOdReceivingDecision && odReceivingDecision ? odReceivingDecision
              : (needsOdReleasingDecision && odReleasingDecision ? odReleasingDecision : undefined))),
        decision_result: needsTypeOfIssuance
          ? finalTypeOfIssuance
          : (needsOdReleasingDecision ? typeOfIssuance : undefined),
        completion_status: needsOdReleasingDecision ? "RELEASED" : undefined,
        deadline_date: needsComplianceDeadline ? `${complianceDeadline}T00:00:00` : undefined,
        working_days: needsComplianceDeadline ? complianceWorkingDays : undefined,
        ...(needsAuthority ? {
          decision_authority_id: decisionAuthorityId,
          decision_authority_name: decisionAuthorityName,
        } : {}),
      };
      if (!advanceDoneRef.current) {
        await advanceStep(task.gmp_record_id, advancePayload);
        advanceDoneRef.current = true;
      }

      // ── Step C: Save any dirty record fields (auto-audit-logged server-side) ──
      // Runs after a successful advance. A failure here leaves the log advanced
      // but a field or two unsaved — recoverable by editing the next log — which
      // is a far rarer and milder failure than advancing on a stale route.
      // Certificate Number / Validity / SECPA Number / Type of Issuance are
      // NOT set here anymore — they're already in `editedFields` above (or
      // overwritten by finalTypeOfIssuance below for a disapproval), the
      // same as every Details-step field.
      const recordPayload = { ...editedFields };
      if (isEvalOrChecker && action !== "For Compliance" && approvalDecision) {
        recordPayload.GMP_DECISION = approvalDecision;
        if (finalTypeOfIssuance) {
          recordPayload.GMP_TYPE_OF_ISSUANCE = finalTypeOfIssuance;
        }
      }
      if (needsOdReleasingDecision && odReleasingSignedDate) {
        recordPayload.GMP_RELEASED_DATE = odReleasingSignedDate;
      }
      // ── Persist whichever Action/Decision select was actually used on this
      // step to GMP_DECISION, so every advance leaves a record-level trail —
      // not just the log's application_decision / action_type.
      if (needsLrdDecision && lrdDecision) {
        recordPayload.GMP_DECISION = lrdDecision;
      } else if (needsOdReceivingDecision && odReceivingDecision) {
        recordPayload.GMP_DECISION = odReceivingDecision;
      } else if (needsOdReleasingDecision && odReleasingDecision) {
        recordPayload.GMP_DECISION = odReleasingDecision;
      } else if (!isEvalOrChecker && decision) {
        recordPayload.GMP_DECISION = decision;
      }
      // OD Releasing's action is the terminal release step — reflect that on
      // the record itself, not just the log entry.
      if (needsOdReleasingDecision) {
        recordPayload.GMP_APP_STATUS = "RELEASED";
      }
      // ── Auto-dated fields from the selected Remarks Preset ─────────────────
      if (needsNodDate && nodDateField && nodDateValue) {
        recordPayload[nodDateField] = nodDateValue;
      }
      if (needsDatePrinted && datePrintedValue) {
        recordPayload.GMP_DATE_PRINTED = datePrintedValue;
      }
      if (Object.keys(recordPayload).length > 0) {
        await updateGMPRecord(task.gmp_record_id, recordPayload);
      }

      // Submitted cleanly — drop the draft and the resume guards, and release
      // the button in case the parent keeps this modal mounted.
      clearDraft();
      setDraftRestored(false);
      doctrackSentRef.current = false;
      advanceDoneRef.current = false;
      setSubmitLoading(false);
      // Submitting also closes the modal (the parent clears the task), so it
      // takes the same exit as a manual close rather than vanishing.
      runClose(onSuccess);
    } catch (e) {
      setSubmitError(e?.response?.data?.detail ?? "Submission failed. Please try again.");
      setSubmitLoading(false);
    }
  };

  return (
    <div data-gmp-modal-backdrop style={{
      position: "fixed", inset: 0,
      // Full screen hides the backdrop anyway, so it fades out in step with the
      // card's growth instead of sitting behind it as a dead tinted layer.
      background: isFullScreen ? "rgba(15,30,24,0)" : "rgba(15,30,24,0.55)",
      backdropFilter: isFullScreen ? "blur(0px)" : "blur(6px)", zIndex: 10000,
      display: "flex", alignItems: "center", justifyContent: "center",
      padding: isFullScreen ? 0 : 16, fontFamily: FONT,
      animation: closing
        ? `gmpBackdropOut ${CLOSE_MS}ms ease forwards`
        : "gmpBackdropIn 0.2s ease forwards",
      // The modal is still mounted while it animates out — nothing underneath
      // it should become clickable, and nothing on it should take another click.
      pointerEvents: closing ? "none" : "auto",
      // Padding shares the card's curve so the gutter closes at exactly the
      // rate the card fills it — the two read as one movement.
      transition: `padding ${MORPH}, background ${MORPH}, backdrop-filter ${MORPH}`,
    }}>
      <style>{MODAL_CSS}</style>
      <div data-gmp-modal-card ref={cardRef}
        role="dialog" aria-modal="true" aria-labelledby="gmpWorkflowModalTitle"
        style={{
        background: darkMode
          ? "#1a1c1f"
          : "#f7f8fa",
        borderRadius: isFullScreen ? 0 : 16,
        // Every morphing property below stays a value the browser can
        // interpolate. `max-width: none` and `border: none` can't be tweened,
        // so the old toggle snapped the width and jumped the frame by the
        // border's 1px while only the height animated. 100vw and a transparent
        // border give the same look and animate cleanly.
        width: "100%",
        maxWidth: isFullScreen ? "100vw" : 860,
        // Fixed (not just capped) height — content scrolls internally instead
        // of the whole modal growing/shrinking as you move between steps.
        // Full-screen swaps that cap for the entire viewport height instead.
        height: isFullScreen ? "100vh" : "min(88vh, 860px)",
        display: "flex", flexDirection: "column", overflow: "hidden",
        border: `1px solid ${isFullScreen
          ? "transparent"
          : darkMode ? "rgba(255,255,255,0.06)" : "#e4e6eb"}`,
        boxShadow: isFullScreen
          ? "0 0 0 rgba(0,0,0,0)"
          : darkMode
          ? "0 4px 20px rgba(0,0,0,0.3)"
          : "0 8px 24px rgba(0,0,0,0.12)",
        transition: `max-width ${MORPH}, height ${MORPH}, border-radius ${MORPH},`
          + ` box-shadow ${MORPH}, border-color ${MORPH}`,
        animation: closing
          ? `gmpModalOut ${CLOSE_MS}ms cubic-bezier(0.4,0,1,1) forwards`
          : "gmpModalIn 0.28s cubic-bezier(0.34,1.56,0.64,1) forwards",
      }}>
        <div data-tour="wf-header" style={{ padding: "18px 24px", borderBottom: `1px solid ${colors.cardBorder}`,
          display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{
              width: 38, height: 38, borderRadius: 13, flexShrink: 0,
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: "1.15rem",
              background: `linear-gradient(145deg,${ACCENT}22,${ACCENT}08)`,
              boxShadow: `0 4px 12px -4px ${ACCENT}50`,
            }}>{stepDef.icon}</span>
            <div>
              <h2 id="gmpWorkflowModalTitle" style={{ margin: 0, fontSize: "1rem", fontWeight: 800, letterSpacing: "-0.01em", color: colors.textPrimary }}>
                FGMP Workflow — {stepDef.label}
              </h2>
              <p style={{ margin: "3px 0 0", fontSize: "0.72rem", color: colors.textTertiary }}>
                DTN: <span style={{ fontFamily: "ui-monospace,monospace", fontWeight: 700, color: ACCENT }}>{task?.dtn || "—"}</span>
                {record?.GMP_REFERENCE_NO && (
                  <> · Ref: <span style={{ fontFamily: "ui-monospace,monospace", fontWeight: 700, color: "#a855f7" }}>{record.GMP_REFERENCE_NO}</span></>
                )}
              </p>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
            <button data-tour="wf-fullscreen" onClick={() => setIsFullScreen((v) => !v)} className="gmpIconBtn"
              aria-label={isFullScreen ? "Exit full screen" : "Full screen"}
              aria-pressed={isFullScreen}
              title={isFullScreen ? "Exit full screen" : "Full screen"}
              style={{
                width: 34, height: 34, borderRadius: "50%", border: "none",
                background: isFullScreen
                  ? `${ACCENT}1f`
                  : darkMode ? "rgba(255,255,255,0.06)" : "rgba(16,24,20,0.05)",
                color: isFullScreen ? ACCENT : colors.textTertiary, cursor: "pointer",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
              {/* key= remounts the svg on every flip so .gmpFsIcon replays. */}
              <svg key={isFullScreen ? "in" : "out"} className="gmpFsIcon"
                width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                {isFullScreen ? (
                  <>
                    <path d="M8 3v3a2 2 0 0 1-2 2H3" />
                    <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
                    <path d="M3 16h3a2 2 0 0 1 2 2v3" />
                    <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
                  </>
                ) : (
                  <>
                    <path d="M8 3H5a2 2 0 0 0-2 2v3" />
                    <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
                    <path d="M3 16v3a2 2 0 0 0 2 2h3" />
                    <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
                  </>
                )}
              </svg>
            </button>
            <button data-tour="wf-close" onClick={requestClose} data-gmp-close className="gmpIconBtn" aria-label="Close workflow modal" style={{
            width: 34, height: 34, borderRadius: "50%", border: "none",
            background: darkMode ? "rgba(255,255,255,0.06)" : "rgba(16,24,20,0.05)",
            color: colors.textTertiary, cursor: "pointer",
            fontSize: "1rem", display: "flex", alignItems: "center", justifyContent: "center",
            // transition lives in .gmpIconBtn — an inline one would beat the
            // class and cancel the hover/press scale.
          }}>✕</button>
          </div>
        </div>

        {draftRestored && (
          <div style={{
            flexShrink: 0, display: "flex", alignItems: "center", gap: 10,
            padding: "8px 20px", fontSize: "0.72rem",
            background: darkMode ? "rgba(245,158,11,0.12)" : "#fef7ec",
            borderBottom: `1px solid ${colors.cardBorder}`, color: "#b45309",
          }}>
            <span aria-hidden>🗒️</span>
            <span style={{ flex: 1 }}>
              <strong>Draft restored</strong> — your earlier unsaved edits on this application were kept
              {loadedDraft?.savedAt ? ` (${fmtDT(loadedDraft.savedAt)})` : ""}.
            </span>
            <button type="button" onClick={discardDraft} style={{
              flexShrink: 0, border: "none", borderRadius: 999, cursor: "pointer",
              padding: "4px 12px", fontFamily: FONT, fontSize: "0.68rem", fontWeight: 700,
              background: "rgba(180,83,9,0.14)", color: "#b45309",
            }}>
              Discard draft
            </button>
          </div>
        )}

        {hasMultipleIssuances && (
          <RefNoTabBar
            siblings={siblings}
            record={record}
            activeRefTab={activeRefTab}
            onChange={setActiveRefTab}
            colors={colors} darkMode={darkMode}
          />
        )}

        {/* Only the DTN (primary) application has a stepped workflow — a
            sibling reference number is just another issuance's info, not a
            separate application with its own steps, so the stepper is hidden
            (not merely disabled) whenever a non-primary reference is active. */}
        {activeRefTab === "primary" && (
          <StepTabs active={activeStep} colors={colors} darkMode={darkMode} />
        )}

        {/* Step 2 scrolls inside each of its two columns instead of as a whole. */}
        <div data-tour={`wf-body-${activeRefTab === "primary" ? activeStep : 0}`} style={
          activeRefTab === "primary" && activeStep === 2
            ? { flex: 1, minHeight: 0, overflow: "hidden", display: "flex", flexDirection: "column" }
            : { flex: 1, overflowY: "auto" }
        }>
          {activeRefTab !== "primary" && (
            <RefNoPanel
              siblings={siblings}
              activeRefTab={activeRefTab}
              siblingEdits={siblingEdits}
              setSiblingEdits={setSiblingEdits}
              siblingSaving={siblingSaving}
              siblingError={siblingError}
              onSave={async (rec) => {
                setSiblingError(""); setSiblingSaving(rec.GMP_ID);
                const edit = siblingEdits[rec.GMP_ID] ?? {};
                try {
                  await updateGMPIssuanceFields(rec.GMP_ID, {
                    type_of_issuance: edit.GMP_TYPE_OF_ISSUANCE ?? rec.GMP_TYPE_OF_ISSUANCE,
                    certificate_number: edit.GMP_CERTIFICATE_NUMBER ?? rec.GMP_CERTIFICATE_NUMBER,
                    certificate_validity: edit.GMP_CERTIFICATE_VALIDITY ?? rec.GMP_CERTIFICATE_VALIDITY,
                    secpa_number: edit.GMP_SECPA_NUMBER ?? rec.GMP_SECPA_NUMBER,
                  });
                  refetchSiblings();
                } catch (e) {
                  setSiblingError(e?.response?.data?.detail ?? "Failed to save.");
                } finally {
                  setSiblingSaving(null);
                }
              }}
              colors={colors}
            />
          )}
          {activeRefTab === "primary" && activeStep === 1 && (
            <StepDetails record={loadingRec ? null : record} task={task}
              editedFields={editedFields} onFieldChange={handleFieldChange} colors={colors} />
          )}
          {activeRefTab === "primary" && activeStep === 2 && (
            <StepDocsGMP task={task} colors={colors} darkMode={darkMode} />
          )}
          {activeRefTab === "primary" && activeStep === 3 && <StepLogs gmpRecordId={task?.gmp_record_id} dtn={task?.dtn} colors={colors} />}
          {activeStep === 4 && activeRefTab === "primary" && (
            <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ padding: "12px 16px", borderRadius: 16,
                background: "linear-gradient(135deg,rgba(16,185,129,0.09),rgba(16,185,129,0.02))",
                boxShadow: `0 8px 22px -14px ${ACCENT}80`, display: "flex", gap: 20, flexWrap: "wrap" }}>
                {[{ l: "DTN", v: task?.dtn, a: true }, { l: "Establishment", v: task?.ltoCompany },
                  { l: "Current Step", v: currentStep }].map(({ l, v, a }) => (
                  <div key={l}><div style={{ fontSize: "0.58rem", fontWeight: 700, textTransform: "uppercase",
                    letterSpacing: "0.08em", color: a ? ACCENT : colors.textTertiary, marginBottom: 2 }}>{l}</div>
                    <div style={{ fontSize: a ? "0.9rem" : "0.78rem", fontWeight: a ? 800 : 600,
                      color: a ? ACCENT : colors.textPrimary,
                      fontFamily: a ? "ui-monospace,monospace" : FONT }}>{v || "—"}</div>
                  </div>
                ))}
              </div>
              {/* Plain inline line, no pill — read-only, single-value
                  context, not something that needs its own boxed field.
                  Username + "· name (alias)" matches the same format
                  LogCard uses for a step's handler in the Logs tab, just
                  color-coded per-user here (via avatarColor) instead of
                  per-step. baseline alignment so the small uppercase label
                  and the value sit on the same text line, not offset by
                  their different font sizes/weights. */}
              <div style={{
                display: "inline-flex", alignItems: "baseline", gap: 6, width: "fit-content",
              }}>
                <span style={{ fontSize: "0.62rem", fontWeight: 700, textTransform: "uppercase",
                  letterSpacing: "0.06em", color: colors.textTertiary }}>
                  Handled by
                </span>
                <span style={{ fontSize: "0.68rem", fontWeight: 400, color: avatarColor(currentUser) }}>
                  · {currentUser || "—"}
                  {currentUserObj.alias ? ` (${currentUserObj.alias})` : ""}
                </span>
              </div>
              <Step5Fields
                decision={decision} onDecisionChange={handleDecisionChange}
                blockedReason={noValidActions
                  ? `No workflow actions are defined for step "${currentStep}". Contact an admin.`
                  : ""}
                stepActionsError={stepActionsError} onRetryStepActions={retryStepActions}
                submitDisabled={loadingRec}
                remarks={remarks} setRemarks={setRemarks}
                doctrackEnabled={doctrackEnabled} setDoctrackEnabled={setDoctrackEnabled}
                doctrackRemarks={doctrackRemarks} setDoctrackRemarks={setDoctrackRemarks}
                task={task} currentStep={currentStep}
                infoText={infoText} error={submitError} loading={submitLoading}
                onSubmit={handleSubmit} colors={colors}
                decisions={decisions}
                needsAuthority={needsAuthority} authorityOptions={authorityOptions}
                loadingAuthority={loadingAuthority} decisionAuthorityId={decisionAuthorityId}
                onAuthorityChange={handleAuthorityChange}
                needsApprovalFields={needsApprovalFields} needsSecpaField={needsSecpaField}
                typeOfIssuance={typeOfIssuance}
                currentCertNumber={currentCertNumber} originalCertNumber={originalCertNumber}
                onCertNumberChange={(v) => handleFieldChange("GMP_CERTIFICATE_NUMBER", v)}
                currentCertValidity={currentCertValidity} originalCertValidity={originalCertValidity}
                onCertValidityChange={(v) => handleFieldChange("GMP_CERTIFICATE_VALIDITY", v)}
                currentSecpaNumber={currentSecpaNumber} originalSecpaNumber={originalSecpaNumber}
                onSecpaNumberChange={(v) => handleFieldChange("GMP_SECPA_NUMBER", v)}
                dirtyFields={dirtyFields}
                isEvalOrChecker={isEvalOrChecker}
                actionOptions={actionOptions} actionValue={action} onActionChange={handleActionChange}
                approvalDecision={approvalDecision} onApprovalDecisionChange={handleApprovalDecisionChange}
                recommendationOptions={recommendationOptions}
                remarksPresetOptions={remarksPresetOptions} remarksPresetValue={remarksPreset}
                onRemarksPresetChange={handleRemarksPresetChange}
                needsTypeOfIssuance={needsTypeOfIssuance} typeOfIssuanceOptions={typeOfIssuanceOptions}
                typeOfIssuanceValue={finalTypeOfIssuance} onTypeOfIssuanceChange={setFinalTypeOfIssuance}
                typeOfIssuanceLocked={typeOfIssuanceLocked}
                needsAssigneeGroup={needsAssigneeGroup} assigneeGroupConfig={assigneeGroupConfig}
                unclaimedNextStep={unclaimedNextStep}
                assigneeGroupOptions={assigneeGroupOptions} loadingAssigneeGroup={loadingAssigneeGroup}
                assigneeUserId={assigneeUserId} onAssigneeGroupChange={handleAssigneeGroupChange}
                isMultiAssignee={isMultiAssignee} assigneeUserIds={assigneeUserIds} onToggleAssigneeUserId={toggleAssigneeUserId}
                sendBackAction={sendBackAction}
                lastHandlerNote={lastHandlerNote}
                isLrdChiefAdmin={isLrdChiefAdmin} needsLrdDecision={needsLrdDecision}
                lrdDecisionValue={lrdDecision} onLrdDecisionChange={setLrdDecision}
                isOdReceiving={isOdReceiving} needsOdReceivingDecision={needsOdReceivingDecision}
                odReceivingDecisionValue={odReceivingDecision} onOdReceivingDecisionChange={setOdReceivingDecision}
                isSignatureFacilitator={isSignatureFacilitator}
                isOdReleasing={isOdReleasing} needsOdReleasingDecision={needsOdReleasingDecision}
                odReleasingDecisionValue={odReleasingDecision} onOdReleasingDecisionChange={handleOdReleasingDecisionChange}
                odReleasingSignedDateValue={odReleasingSignedDate} onOdReleasingSignedDateChange={handleOdReleasingSignedDateChange}
                submitLabel={submitLabel}
                needsNodDate={needsNodDate} nodDateLabel={nodDateLabel} nodDateValue={nodDateValue}
                onNodDateChange={setNodDateValue}
                needsDatePrinted={needsDatePrinted} datePrintedValue={datePrintedValue}
                onDatePrintedChange={setDatePrintedValue}
                needsComplianceDeadline={needsComplianceDeadline}
                complianceWorkingDays={complianceWorkingDays} complianceDeadline={complianceDeadline}
                complianceStatus={complianceStatus} complianceRemainingDays={complianceRemainingDays}
                onComplianceWorkingDaysChange={handleComplianceWorkingDaysChange}
                onComplianceDeadlineChange={handleComplianceDeadlineChange}
                newIssuanceType={newIssuanceType} onNewIssuanceTypeChange={setNewIssuanceType}
                addIssuanceLoading={addIssuanceLoading} addIssuanceError={addIssuanceError}
                addIssuanceSuccess={addIssuanceSuccess} onAddIssuance={handleAddIssuance}
                currentIssuanceType={currentIssuanceType} originalIssuanceType={originalIssuanceType}
                onCurrentIssuanceTypeChange={(v) => handleFieldChange("GMP_TYPE_OF_ISSUANCE", v)}
                needsDifferentIssuanceType={needsDifferentIssuanceType}
                isFroo={isFroo}
                currentRelatedDtn={currentRelatedDtn}
                originalRelatedDtn={originalRelatedDtn}
                onRelatedDtnChange={(v) => handleFieldChange("GMP_RELATED_DTN", v)}
              />
            </div>
          )}
        </div>

        <div style={{ padding: "14px 22px", borderTop: `1px solid ${colors.cardBorder}`,
          background: darkMode ? "rgba(255,255,255,0.015)" : "rgba(16,185,129,0.02)",
          display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
          <button data-tour="wf-back" onClick={() => setActiveStep(s => Math.max(1, s - 1))}
            disabled={activeStep === 1}
            style={{ padding: "8px 20px", fontFamily: FONT, fontSize: "0.78rem", fontWeight: 600,
              border: "none", borderRadius: 999,
              background: activeStep === 1 ? "transparent" : editableFieldInnerBg(colors),
              boxShadow: activeStep === 1 ? "none" : fieldCardShadow(colors, false),
              color: activeStep === 1 ? colors.textTertiary : colors.textPrimary,
              cursor: activeStep === 1 ? "not-allowed" : "pointer", opacity: activeStep === 1 ? 0.4 : 1 }}>
            ← Back
          </button>
          <span data-tour="wf-step-no" data-step={activeStep} style={{ fontSize: "0.7rem", color: colors.textTertiary, alignSelf: "center" }}>
            Step {activeStep} of 4 — {GMP_MODAL_STEP_LABELS[activeStep - 1]}
          </span>
          {activeStep < 4
            ? <button data-tour="wf-next" onClick={() => setActiveStep(s => Math.min(4, s + 1))}
                style={{ padding: "8px 20px",  fontFamily: FONT, fontSize: "0.78rem", fontWeight: 700,
                  border: "none", borderRadius: 999, background: `linear-gradient(145deg,${ACCENT},#059669)`, color: "#fff",
                  cursor: "pointer", boxShadow: `0 8px 18px -8px ${ACCENT}80` }}>
                Next →
              </button>
            : <button onClick={requestClose}
                style={{ padding: "8px 20px", fontFamily: FONT, fontSize: "0.78rem", fontWeight: 600,
                  border: "none", borderRadius: 999, background: editableFieldInnerBg(colors),
                  boxShadow: fieldCardShadow(colors, false),
                  color: colors.textTertiary, cursor: "pointer" }}>
                Close
              </button>
          }
        </div>
      </div>
    </div>
  );
}