// src/components/tasks/DataTable/Constant.js
/* ================================================================== */
/*  DataTable — constants.js                                           */
/* ================================================================== */
export const LRD_AUTHORITY_GROUP_ID = 6;
export const OD_RELEASING_AUTHORITY_GROUP_ID = 7;

// Steps where the previous step can assign several users at once.
// When one assignee completes the step, the sibling logs are auto-closed.
export const MULTI_ASSIGNEE_STEPS = ["CDRR-OD Signature Facilitator"];

// Next steps whose bulk-created logs are left unassigned for the step's group to claim.
export const UNCLAIMED_NEXT_STEPS = ["OD-Receiving", "OD-Releasing"];

export const DECISION_RESULT_OPTIONS = {
  "LRD Chief Admin": ["Signed"],
  "OD-Releasing": ["For issuance of CPR", "For issuance of LOD", "For issuance of Certificate",
  "For issuance of Letter","For issuance of COPP", "For issuance of CFS",
  "For issuance of GLE","For issuance of Letter for non acceptance","For issuance of Product classification", "Letter (Withdrawal)", "Letter (Re-routed)"],
};
export const todayStr = () => new Date().toISOString().split("T")[0];

export const countWorkingDays = (startStr, endStr) => {
  if (!endStr) return null;
  let count = 0;
  const current = new Date(startStr + "T00:00:00");
  const end = new Date(endStr + "T00:00:00");
  if (end <= current) return 0;
  while (current < end) {
    current.setDate(current.getDate() + 1);
    const dow = current.getDay();
    if (dow !== 0 && dow !== 6) count++;
  }
  return count;
};

export const getDeadlineUrgency = (deadlineDateStr) => {
  if (!deadlineDateStr) return null;
  const today = new Date(todayStr() + "T00:00:00");
  const end = new Date(deadlineDateStr + "T00:00:00");
  if (end < today) return "overdue";
  if (end.toDateString() === today.toDateString()) return "today";
  const wdays = countWorkingDays(todayStr(), deadlineDateStr);
  if (wdays <= 3) return "critical";
  if (wdays <= 5) return "warning";
  return "ok";
};

export const URGENCY_CONFIG = {
  overdue: { bg: "rgba(239,68,68,0.12)",   color: "#fca5a5", border: "#ef4444", icon: "🚨" },
  today:   { bg: "rgba(249,115,22,0.12)",  color: "#fdba74", border: "#f97316", icon: "🔴" },
  critical:{ bg: "rgba(245,158,11,0.12)",  color: "#fcd34d", border: "#f59e0b", icon: "🟠" },
  warning: { bg: "rgba(234,179,8,0.10)",   color: "#fde68a", border: "#eab308", icon: "🟡" },
  ok:      { bg: "rgba(16,185,129,0.08)",  color: "#6ee7b7", border: "#10b981", icon: "🟢" },
};

/* ── Doctrack remarks per decision (mirrors DECISION_DOCTRACK in workflow) ── */
export const DECISION_DOCTRACK_MAP = {
  // Checking
  "Endorse to Supervisor": "Forwarded to Supervisor for review and signing of the final recommendation",
  "Checked and returned to evaluator": "Returned to evaluator for correction/clarification",
  "Forwarded to Supervisor": "Forwarded to Supervisor for review and signing of the final recommendation",

  // Supervisor
  "Endorsed to QA Admin": "Forwarded to Supervisor for review and signing of the final recommendation",
  "Returned to Evaluator": "Returned to evaluator for correction/clarification",

  // QA Admin
   "Endorsed to LRD Chief Admin": "Checked and Forwarded to LRD Admin",

  // LRD Chief Admin
  "Endorsed to OD-Receiving":
    "Signed by LRD Chief and forwarded to CDRR Director for signing",

  // OD-Receiving
  "Endorsed to CDRR Director for signature": "Received by CDRR-OD",
  // Pre-fill only — the Doctrack Remarks box stays editable.
  "Returned to LRD": "Returned to LRD",

  // CDRR-OD Signature Facilitator
  "Endorsed to OD-Releasing": "Signed by CDRR Director, forwarded to OD-Releasing",

  // OD-Releasing — built dynamically from signed date (see BulkDeckModal)
  "Stamped and Scanned, forwarded to ICTMD Records": "",

  // Releasing Officer
  "Released": "Stamped and Scanned, forwarded to ICTMD Records",
  "Forwarded to Quality Evaluation": "Forwarded to Quality Evaluation",
  "For PRSDD Quality Evaluation": "Forwarded to PRSDD Decker",
};

export const BULK_DECK_CONFIG = {
  Checking: {
    currentStep: "Checking",
    nextStep: "Supervisor",
    nextGroupId: 5,
    fromLabel: "Checking",
    buttonLabel: "Endorse Selected Applications",
    modalTitle: "Checking — Select Action",
    defaultDoctrack: "",
    availableDecisions: [
      "Checked and returned to evaluator",
      "Forwarded to Supervisor",
    ],
    decisionDoctrackMap: DECISION_DOCTRACK_MAP,
  },
  Supervisor: {
    currentStep: "Supervisor",
    nextStep: "QA Admin",
    nextGroupId: 16,
    fromLabel: "Supervisor",
    buttonLabel: "Endorse Selected Applications",
    modalTitle: "Endorse Selected Applications to QA Admin",
    defaultDoctrack: DECISION_DOCTRACK_MAP["Endorsed to QA Admin"],
    availableDecisions: [
      "Endorsed to QA Admin",
      "Returned to Evaluator",
    ],
    decisionDoctrackMap: DECISION_DOCTRACK_MAP,
  },
    // "QA Admin": disabled — button hidden
  // "QA Admin": {
  //   currentStep: "QA Admin",
  //   nextStep: "LRD Chief Admin",
  //   nextGroupId: 17,
  //   fromLabel: "QA Admin",
  //   buttonLabel: "Endorse Selected Applications",
  //   modalTitle: "Endorse Selected Applications to LRD Chief Admin",
  //   defaultDoctrack: DECISION_DOCTRACK_MAP["Endorsed to LRD Chief Admin"],
  //   availableDecisions: [
  //     "Endorsed to LRD Chief Admin",
  //     "Returned to Evaluator",
  //   ],
  //   decisionDoctrackMap: DECISION_DOCTRACK_MAP,
  // },
  "LRD Chief Admin": {
    currentStep: "LRD Chief Admin",
    nextStep: "OD-Receiving",
    nextGroupId: 18,
    fromLabel: "LRD Chief Admin",
    buttonLabel: "Endorse Selected Applications",
    modalTitle: "Endorse Selected Applications to OD-Receiving",
    defaultDoctrack: DECISION_DOCTRACK_MAP["Endorsed to OD-Receiving"],
    availableDecisions: ["Endorsed to OD-Receiving"],
    decisionDoctrackMap: DECISION_DOCTRACK_MAP,
  },
  "OD-Receiving": {
    currentStep: "OD-Receiving",
    nextStep: "CDRR-OD Signature Facilitator",
    nextGroupId: 40,
    allowMultipleAssignees: true,
    fromLabel: "OD-Receiving",
    buttonLabel: "Endorse Selected Applications",
    modalTitle: "Endorse Selected Applications to CDRR-OD Signature Facilitator",
    defaultDoctrack: DECISION_DOCTRACK_MAP["Endorsed to CDRR Director for signature"],
    availableDecisions: ["Endorsed to CDRR Director for signature", "Returned to Evaluator", "Returned to LRD", ],
    decisionDoctrackMap: DECISION_DOCTRACK_MAP,
  },
  "OD-Releasing": {
    currentStep: "OD-Releasing",
    nextStep: null,
    nextGroupId: null,
    fromLabel: "OD-Releasing",
    isEndTask: true,
    buttonLabel: "End Task",
    modalTitle: "OD-Releasing — End Task",
    defaultDoctrack: "", // built dynamically from signed date
    requiresSignedDate: true,
    availableDecisions: ["Stamped and Scanned, forwarded to ICTMD Records", "Signed and Scanned, forwarded to ICTMD Records",],
    decisionDoctrackMap: DECISION_DOCTRACK_MAP,
  },
  "Releasing Officer": {
  currentStep: "Releasing Officer",
  nextStep: null,
  nextGroupId: null,
  fromLabel: "Releasing Officer",
  isEndTask: true,
  defaultDoctrack: DECISION_DOCTRACK_MAP["Released"],  // ← was ""
  availableDecisions: [
    "Released",
  ],
  decisionDoctrackMap: DECISION_DOCTRACK_MAP,
  },
  "LRD Decking": {
    currentStep: "LRD Decking",
    nextStep: "Quality Evaluation",
    nextGroupId: 3,
    fromLabel: "LRD Decking",
    buttonLabel: "Endorse Selected Applications",
    modalTitle: "Endorse Selected Applications to Quality Evaluation",
    defaultDoctrack: "Forwarded to Quality Evaluation",
    availableDecisions: ["Forwarded to Quality Evaluation"],
    decisionDoctrackMap: DECISION_DOCTRACK_MAP,
  },
  "PRSDD Decking": {
    currentStep: "PRSDD Decking",
    nextStep: "PRSDD Quality Evaluation",
    nextGroupId: 23,
    fromLabel: "PRSDD Decking",
    buttonLabel: "Endorse Selected Applications",
    modalTitle: "Endorse Selected Applications to PRSDD Quality Evaluation", 
    defaultDoctrack: "Forwarded to Quality Evaluation",
    availableDecisions: ["For PRSDD Quality Evaluation"],
    decisionDoctrackMap: DECISION_DOCTRACK_MAP,
  },
  "CDRR-OD Signature Facilitator": {
    currentStep: "CDRR-OD Signature Facilitator",
    nextStep: "OD-Releasing",
    nextGroupId: 19,
    fromLabel: "CDRR-OD Signature Facilitator",
    buttonLabel: "Endorse Selected Applications",
    modalTitle: "Endorse Selected Applications to OD-Releasing",
    defaultDoctrack: DECISION_DOCTRACK_MAP["Endorsed to OD-Releasing"],
    availableDecisions: ["Endorsed to OD-Releasing", "Returned to LRD"],
    decisionDoctrackMap: DECISION_DOCTRACK_MAP,
  },
};

export const RECORD_TAB_COLUMNS = [
  "dtn", "estCat", "ltoCompany", "ltoAdd",
  "prodGenName", "prodBrName", "prodDosStr", "prodDosForm", "regNo", "appType",
];
