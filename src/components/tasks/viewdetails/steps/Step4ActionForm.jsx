// components/tasks/viewdetails/steps/Step1FullDetails.jsx
import { useState, useEffect } from "react";
import { getUsersByGroup, getUser } from "../../../../api/auth";
import CprConditionPicker from "../components/CprConditionPicker";
import CprPreviewPanel from "../components/CprPreviewPanel";
import {
  createApplicationLog,
  updateApplicationLog,
  getLastApplicationLogIndex,
  getApplicationLogs,
} from "../../../../api/application-logs";
import {
  createFieldAuditLog,
  computeFieldChanges,
} from "../../../../api/field-audit-logs";
import { updateUploadReport, getUploadReport } from "../../../../api/reports";

import {
  STEP_GROUP_MAP,
  STEP_DECISIONS,
  DECISION_DOCTRACK,
  STEP_DECISION_DOCTRACK,
  getNextStep,
} from "../config/workflow";
import { FIELD_LABEL_MAP, FIELD_KEY_TO_DB } from "../config/fields";
import {
  cleanValue,
  todayStr,
  addWorkingDays,
  countWorkingDays,
  findPreviousEvaluator,
  dayAfter,
  isExpiryInvalid,
} from "../config/helpers";
import { DEFAULT_WORKING_DAYS } from "../config/workflow";
import {
  DeadlinePicker,
  AssigneeSearchDropdown,
} from "../components/FormControls";

import { createDoctrackLogByRsn } from "../../../../api/doctrack";
import { bulkCreateFromDtns } from "../../../../api/fdaverifportal";
import { createPortal } from "react-dom";

/* ─── helpers ─────────────────────────────────────────────────── */
const RETURNS_TO_EVALUATOR = (currentStep, decision) =>
  decision === "Returned to Evaluator" ||
  decision === "Checked and returned to evaluator" ||
  decision === "Returned to S&E Evaluator" ||
  decision === "Checked and Returned to S&E Evaluator" ||
  decision === "Signed and Returned to S&E Evaluator" ||
  decision === "Returned to Quality Evaluation" ||
  decision === "Return to S&E Evaluator" ||
  decision === "Returned to LRD" ||
  decision === PARALLEL_SUPERVISOR_DECISION ||
  // S&E result: goes back to the last Quality Evaluation evaluator
  // (only when no Quality Evaluation log is still open, see nextStepActive)
  (currentStep === "S&E" &&
    (decision === "Approved" || decision === "Rejected"));

/* Group ID for Decision Authority options (QA) */
const LRD_AUTHORITY_GROUP_ID = 6;
const PRSDD_AUTHORITY_GROUP_ID = 29;

/* Group ID for Decision Authority options (OD-Releasing / Director) */
const OD_RELEASING_AUTHORITY_GROUP_ID = 7;

/* Next steps that can be assigned to several users at once (either-one completes) */
const MULTI_ASSIGNEE_STEPS = ["CDRR-OD Signature Facilitator"];
/* Next steps whose log is created unassigned; any member of the step's group can claim it */
const UNCLAIMED_STEPS = ["OD-Receiving", "OD-Releasing"];
/* Log statuses that mean a step is still open for work */
const ACTIVE_LOG_STATUSES = ["IN PROGRESS", "UNCLAIMED"];
/* Parallel endorsement: S&E Supervisor + S&E Statistician */
const PARALLEL_SE_STATISTICIAN_DECISION =
  "Endorsed to S&E Supervisor and Statistician (Parallel)";
const PARALLEL_SUPERVISOR_DECISION =
  "Endorsed to S&E Evaluator and Statistician (Parallel)";

/* Steps that count as "already active" for a given next step.
   When S&E returns to Quality Evaluation, an open Compliance log
   (from a parallel endorsement) also means the evaluator is still working. */
const getActiveStepNames = (currentStep, nextStep) =>
  currentStep === "S&E" && nextStep === "Quality Evaluation"
    ? ["Quality Evaluation", "Compliance"]
    : [nextStep];
const SE_STATISTICIAN_STEP = "S&E Statistician";

/* decisions that need an extra "Action" dropdown */
const ACTION_CONFIG = {
  "Quality Evaluation_Endorsed to Checker": {
    options: [
      "For ENOD",
      "For Approval",
      "For Disapproval",
      "For Cancellation",
      "For referral to S&E",
    ],
    warning: "Action is required when endorsing to checker.",
  },
  "Quality Evaluation_Endorsed to Supervisor": {
    options: [
      "For ENOD",
      "For Approval",
      "For Disapproval",
      "For Cancellation",
    ],
    warning: "Action is required when endorsing to supervisor.",
  },
  "Checking_Checked and returned to evaluator": {
    options: [
      "For appropriate action - Re-evaluation",
      "For appropriate action - Send eNOD",
      "For Printing (Approval)",
      "For Printing (Disapproval)",
    ],
    warning: "Action is required when returning to evaluator.",
  },
  "Supervisor_Endorsed to QA Admin": {
    options: ["Signed and forwarded to QA Admin"],
    warning: "Action is required when endorsing to QA Admin.",
  },
  "Supervisor_Returned to Evaluator": {
    options: ["Return to Evaluator for Clarification"],
    warning: "Action is required when returning to evaluator.",
  },
  "QA Admin_Endorsed to LRD Chief Admin": {
    options: ["Checked and Forwarded to LRD Admin"],
    warning: "Action is required when endorsing to LRD Chief Admin.",
  },
  "QA Admin_Returned to Evaluator": {
    options: ["Return to Evaluator for Clarification"],
    warning: "Action is required when returning to evaluator.",
  },
  "OD-Receiving_Endorsed to CDRR Director for signature": {
    options: ["For signature"],
    warning: "Action is required when endorsing to CDRR Director.",
  },
  "CDRR-OD Signature Facilitator_Endorsed to OD-Releasing": {
    options: ["Signed"],
    warning: "Action is required when endorsing to OD-Releasing.",
  },
  "CDRR-OD Signature Facilitator_Returned to LRD": {
    options: ["Returned to LRD for Clarification"],
    warning: "Recommendation is required when returning to LRD.",
  },
  "Releasing Officer_Released": {
    options: ["Release to record"],
    warning: "Action is required when releasing.",
  },
  "Quality Evaluation_Draft Recommendation": {
    options: ["For cross-evaluation"],
    warning: "Action is required for draft recommendation.",
  },
  "Quality Evaluation_Returned to S&E Evaluator": {
    options: ["Return to S&E Evaluator for Clarification"],
    warning: "Action is required when returning to S&E Evaluator.",
  },
  "S&E_Endorsed to S&E Supervisor": {
    options: ["Endorsed to S&E Supervisor for review"],
    warning: "Action is required when endorsing to S&E Supervisor.",
  },
  "S&E_Endorsed to S&E Checker": {
    options: ["Endorsed to S&E Checker for review"],
    warning: "Action is required when endorsing to S&E Checker.",
  },
  "Quality Evaluation_For Cancellation": {
    options: ["Cancel Application"],
    warning: "Action is required for cancellation.",
  },
  "Compliance_Endorsed to Checker": {
    options: [
      "For ENOD",
      "For Approval",
      "For Disapproval",
      "For Cancellation",
      "For referral to S&E",
    ],
    warning: "Action is required when endorsing to checker.",
  },
  "Compliance_Endorsed to Supervisor": {
    options: [
      "For ENOD",
      "For Approval",
      "For Disapproval",
      "For Cancellation",
      "For referral to S&E",
    ],
    warning: "Action is required when endorsing to supervisor.",
  },

  "PRSDD Quality Evaluation_Endorsed to Checker": {
    options: ["For Approval", "For Disapproval"],
    warning: "Action is required when endorsing to checker.",
  },
  "PRSDD Checking_Endorsed to PRSDD Chief Admin": {
    options: ["For Approval", "For Disapproval"],
    warning: "Action is required when endorsing to PRSDD Chief Admin.",
  },
  "PRSDD Checking_Returned to Quality Evaluation": {
    options: ["Return to Evaluator for Clarification"],
    warning: "Action is required when returning to Quality Evaluation.",
  },

  "PRSDD Supervisor_Endorsed to QA Admin": {
    options: ["Signed and forwarded to QA Admin"],
    warning: "Action is required when endorsing to QA Admin.",
  },
  "PRSDD Supervisor_Returned to Evaluator": {
    options: ["Return to Evaluator for Clarification"],
    warning: "Action is required when returning to evaluator.",
  },

  "PRSDD QA Admin_Endorsed to PRSDD Chief Admin": {
    options: ["Checked and Forwarded to PRSDD Admin"],
    warning: "Action is required when endorsing to PRSDD Chief Admin.",
  },
  "PRSDD QA Admin_Returned to Evaluator": {
    options: ["Return to Evaluator for Clarification"],
    warning: "Action is required when returning to evaluator.",
  },
  "PRSDD Compliance_Endorsed to Checker": {
    options: ["For ENOD", "For Approval", "For Disapproval"],
    warning: "Action is required when endorsing to checker.",
  },

  "Checking_Forwarded to Supervisor": {
    options: [
      "For appropriate action - Re-evaluation",
      "For appropriate action - Send eNOD",
      "For Printing (Approval)",
      "For Printing (Disapproval)",
    ],
    warning: "Action is required when forwarding to supervisor.",
  },
};

/* Fields shown in Step 4  "For Approval" action */
const QE_APPROVAL_FIELD_KEYS = [
  "regNo",
  "secpa",
  "secpaExpDate",
  "secpaIssuedOn",
  // "cprValidity",
  // "dateReleased",
  "typeDocReleased",
  "attaReleased",
  "cprCond",
  "cprCondRemarks",
  "cprCondAddRemarks",
];

const CPR_ONLY_KEYS = ["cprCond", "cprCondRemarks", "cprCondAddRemarks"];

const QE_APPROVAL_FIELD_LABELS = {
  regNo: "Registration No.",
  secpa: "SECPA",
  secpaExpDate: "Expiry Date",
  secpaIssuedOn: "Issued On / Issuance Date",
  // cprValidity: "CPR Validity",

  // dateReleased: "Date Released by CDRR",
  typeDocReleased: "Type Document Released",
  attaReleased: "Attachment/s released with authorization",

  cprCond: "CPR Condition/s Ticked at the back of CPR",
  cprCondRemarks: "CPR Condition Remarks",
  cprCondAddRemarks: "CPR Condition Additional Remarks",
};

const QE_APPROVAL_DATE_FIELDS = new Set([
  "secpaExpDate",
  "secpaIssuedOn",
  // "cprValidity",
  // "dateReleased",
]);

const QE_APPROVAL_MULTILINE_FIELDS = new Set([
  "cprCond",
  "cprCondRemarks",
  "cprCondAddRemarks",
]);

const QE_APPROVAL_REQUIRED_FIELDS = new Set([
  "regNo",
  "secpa",
  "secpaExpDate",
  "secpaIssuedOn",
  // "cprValidity",
  "typeDocReleased",
  // "dateReleased",
  // "attaReleased" — not required
  // "dateReleased" — not required
]);

const TYPE_DOC_OPTIONS = [
  "CPR",
  "Certificate",
  "Letter",
  "LOD",
  "COPP",
  "CFS",
  "GLE",
  "Letter for non acceptance",
  "Product classification",
  "Others",
];

/* Builds the LRD Chief Admin doctrack remarks, including the selected document type.
   `isOic` = true when the selected authority is not Zamudio (OIC variant). */
const buildLRDDoctrack = (typeDoc, isOic) =>
  `Signed${typeDoc ? ` (${typeDoc})` : ""} by ${
    isOic ? "LRD (OIC) Chief" : "LRD Chief"
  } and forwarded to CDRR Director for signing`;

/* ── Success dialog shown after the step is submitted ── */
function SuccessModal({ info, closing, onDone, colors }) {
  return createPortal(
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1200,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(0,0,0,0.55)",
        backdropFilter: "blur(2px)",
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        style={{
          width: "min(360px, 92vw)",
          background: colors.cardBg,
          border: `1px solid ${colors.cardBorder}`,
          borderRadius: "14px",
          boxShadow: "0 20px 50px rgba(0,0,0,0.45)",
          padding: "1.5rem 1.4rem 1.2rem",
          textAlign: "center",
        }}
      >
        <div
          style={{
            width: 52,
            height: 52,
            margin: "0 auto 0.8rem",
            borderRadius: "50%",
            background: "rgba(16,185,129,0.15)",
            color: "#10b981",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "1.6rem",
            fontWeight: 700,
          }}
        >
          ✓
        </div>
        <h3
          style={{
            margin: "0 0 0.4rem",
            fontSize: "0.95rem",
            color: colors.textPrimary,
          }}
        >
          Successfully Submitted
        </h3>
        <p
          style={{
            margin: "0 0 1.1rem",
            fontSize: "0.75rem",
            lineHeight: 1.6,
            color: colors.textSecondary,
          }}
        >
          <strong style={{ color: colors.textPrimary }}>{info.step}</strong> for
          DTN <strong style={{ color: colors.textPrimary }}>{info.dtn}</strong>{" "}
          has been completed.
          {info.nextStep && (
            <>
              <br />
              Next step:{" "}
              <strong style={{ color: "#2196F3" }}>{info.nextStep}</strong>
            </>
          )}
        </p>
        <button
          autoFocus
          onClick={onDone}
          disabled={closing}
          style={{
            width: "100%",
            padding: "0.6rem",
            background: "#2196F3",
            border: "none",
            borderRadius: "8px",
            color: "#fff",
            fontSize: "0.8rem",
            fontWeight: 700,
            cursor: closing ? "wait" : "pointer",
          }}
        >
          {closing ? "Closing..." : "Done"}
        </button>
      </div>
    </div>,
    document.body,
  );
}

/* ── Dialog for validation and submission errors ── */
function ErrorModal({ error, onClose, colors }) {
  return createPortal(
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1200,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(0,0,0,0.55)",
        backdropFilter: "blur(2px)",
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        style={{
          width: "min(360px, 92vw)",
          background: colors.cardBg,
          border: `1px solid ${colors.cardBorder}`,
          borderRadius: "14px",
          boxShadow: "0 20px 50px rgba(0,0,0,0.45)",
          padding: "1.5rem 1.4rem 1.2rem",
          textAlign: "center",
        }}
      >
        <div
          style={{
            width: 52,
            height: 52,
            margin: "0 auto 0.8rem",
            borderRadius: "50%",
            background: "rgba(239,68,68,0.15)",
            color: "#ef4444",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "1.6rem",
            fontWeight: 700,
          }}
        >
          !
        </div>
        <h3
          style={{
            margin: "0 0 0.4rem",
            fontSize: "0.95rem",
            color: colors.textPrimary,
          }}
        >
          {error.title}
        </h3>
        <p
          style={{
            margin: "0 0 1.1rem",
            fontSize: "0.75rem",
            lineHeight: 1.6,
            color: colors.textSecondary,
            wordBreak: "break-word",
          }}
        >
          {error.message}
        </p>
        <button
          autoFocus
          onClick={onClose}
          style={{
            width: "100%",
            padding: "0.6rem",
            background: "#2196F3",
            border: "none",
            borderRadius: "8px",
            color: "#fff",
            fontSize: "0.8rem",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          OK
        </button>
      </div>
    </div>,
    document.body,
  );
}

/* ─── Component ───────────────────────────────────────────────── */
export function Step4ActionForm({
  record,
  editedFields,
  colors,
  onClose,
  onSuccess,
  entryType = "",
  cprSlot,
  onCprOpenChange,
  active = true,
}) {
  const [formData, setFormData] = useState({
    currentUserDisplay: "",
    assignee: "",
    decision: "",
    action: "",
    remarks: "",
    doctrackRemarks: "",
    decisionResult: "",
    decisionAuthorityId: null,
    decisionAuthorityName: "",
  });
  const [loading, setLoading] = useState(false);
  const [successInfo, setSuccessInfo] = useState(null);
  const [closing, setClosing] = useState(false);
  const [errorInfo, setErrorInfo] = useState(null);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [assigneeOptions, setAssigneeOptions] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [autoAssignee, setAutoAssignee] = useState(null);
  const [autoAssigneeId, setAutoAssigneeId] = useState(null);
  const [workingDays, setWorkingDays] = useState(DEFAULT_WORKING_DAYS);
  const [deadlineDate, setDeadlineDate] = useState(() =>
    addWorkingDays(todayStr(), DEFAULT_WORKING_DAYS),
  );
  const [authorityOptions, setAuthorityOptions] = useState([]);
  const [loadingAuthority, setLoadingAuthority] = useState(false);

  // changes start
  const [doctrackEnabled, setDoctrackEnabled] = useState(true);
  // changes end

  // ── Signed date for OD-Releasing doctrack remarks (optional, default: today) ──
  const [signedDate, setSignedDate] = useState(todayStr());
  const [canReturnToSE, setCanReturnToSE] = useState(false);
  const [loadingSeCheck, setLoadingSeCheck] = useState(false);
  const [nextStepActive, setNextStepActive] = useState(false);
  const [assignees, setAssignees] = useState([]);
  // ── Second assignee for the parallel S&E Statistician log ──
  const [statisticianAssignee, setStatisticianAssignee] = useState("");
  const [statisticianOptions, setStatisticianOptions] = useState([]);
  const [loadingStatisticians, setLoadingStatisticians] = useState(false);

  // ── QA "For Approval" approval fields ──
  const [approvalFields, setApprovalFields] = useState(() => {
    const init = {};
    QE_APPROVAL_FIELD_KEYS.forEach((k) => {
      init[k] = record[k] ?? "";
    });
    return init;
  });

  const [typeDocIsOthers, setTypeDocIsOthers] = useState(() => {
    const val = record["typeDocReleased"] ?? "";
    return (
      val !== "" &&
      ![
        "CPR",
        "Certificate",
        "Letter",
        "LOD",
        "COPP",
        "CFS",
        "GLE",
        "Letter for non acceptance",
        "Product classification",
      ].includes(val)
    );
  });

  const handleApprovalField = (key, val) =>
    setApprovalFields((p) => ({ ...p, [key]: val }));

  const today = todayStr();
  const currentStep = record.applicationStep;
  const nextStep = getNextStep(currentStep, formData.decision);
  const nextGroupId = STEP_GROUP_MAP[nextStep] ?? null;
  const isForCompliance = formData.decision === "For Compliance";
  const isReturnToEvaluator = RETURNS_TO_EVALUATOR(
    currentStep,
    formData.decision,
  );
  const isParallelSE = formData.decision === "Endorsed to S&E (Parallel)";
  const isParallelSEStatistician =
    formData.decision === PARALLEL_SE_STATISTICIAN_DECISION ||
    formData.decision === PARALLEL_SUPERVISOR_DECISION;
  // Compliance keeps working while S&E evaluates, so it needs a deadline too
  const isComplianceParallel = currentStep === "Compliance" && isParallelSE;
  const isUnclaimedNext = UNCLAIMED_STEPS.includes(nextStep);
  const needsAssignee =
    nextStep !== null &&
    !isForCompliance &&
    !nextStepActive &&
    !isUnclaimedNext;
  const isMultiAssignee = MULTI_ASSIGNEE_STEPS.includes(nextStep);
  const hasAssignee = isMultiAssignee
    ? assignees.length > 0
    : !!formData.assignee;
  const isLRDChiefAdmin = currentStep === "LRD Chief Admin";
  const isPRSDDChiefAdmin = currentStep === "PRSDD Chief Admin";
  const isODReleasing = currentStep === "OD-Releasing";
  const isODReleasingDecision =
    isODReleasing &&
    formData.decision === "Scanned and Endorsed to Releasing Officer";
  // Shows the approval fields section (any decision + For Approval action)
  const isQEForApproval =
    (currentStep === "Quality Evaluation" || currentStep === "Compliance") &&
    formData.action === "For Approval";

  // Required validation only applies when Endorse to Supervisor
  const isQEApprovalRequired =
    (currentStep === "Quality Evaluation" || currentStep === "Compliance") &&
    formData.decision === "Endorsed to Supervisor" &&
    formData.action === "For Approval";

  // Dynamic required fields
  const effectiveRequiredFields = new Set(QE_APPROVAL_REQUIRED_FIELDS);
  if (approvalFields.typeDocReleased === "Certificate") {
    effectiveRequiredFields.delete("secpa");
  }

  // Action dropdown key
  const actionKey = `${currentStep}_${formData.decision}`;
  const baseActionConfig = ACTION_CONFIG[actionKey] ?? null;
  const actionConfig = (() => {
    if (!baseActionConfig) return null;
    if (
      actionKey === "Quality Evaluation_Endorsed to Checker" &&
      entryType === "CANCELLATION OF CPR"
    ) {
      return {
        ...baseActionConfig,
        options: ["For Approval", "For Disapproval"],
      };
    }
    return baseActionConfig;
  })();

  console.log("🔍 actionConfig final:", actionConfig?.options);
  console.log(
    "🔍 condition check:",
    actionKey === "Quality Evaluation_Endorsed to Checker",
    "&&",
    entryType === "CANCELLATION OF CPR",
  );
  console.log(
    "🔍 entryType length:",
    entryType?.length,
    "| expected:",
    "CANCELLATION OF CPR".length,
  );

  const availableDecisions = (
    STEP_DECISIONS[currentStep] ?? ["Approved", "Rejected"]
  ).filter((d) => d !== "Returned to S&E Evaluator" || canReturnToSE);

  const dirtyFields = computeFieldChanges(
    record,
    editedFields,
    FIELD_LABEL_MAP,
    currentStep,
  );

  useEffect(() => {
    if (!nextStep || !record?.mainDbId) {
      setNextStepActive(false);
      return;
    }
    (async () => {
      try {
        const data = await getApplicationLogs(record.mainDbId);
        const logs = Array.isArray(data) ? data : [];
        const activeSteps = getActiveStepNames(currentStep, nextStep);
        setNextStepActive(
          logs.some(
            (l) =>
              activeSteps.includes(l.application_step) &&
              ACTIVE_LOG_STATUSES.includes(l.application_status),
          ),
        );
      } catch {
        setNextStepActive(false);
      }
    })();
  }, [nextStep, currentStep, record?.mainDbId]);

  /* ── Shared label style ── */
  const labelStyle = {
    display: "block",
    fontSize: "0.72rem",
    fontWeight: "700",
    color: colors.textPrimary,
    marginBottom: "0.4rem",
    textTransform: "uppercase",
    letterSpacing: "0.04em",
  };

  /* ── Format a YYYY-MM-DD string to "Month D, YYYY" ── */
  const formatSignedDate = (dateStr) => {
    if (!dateStr) return "";
    const d = new Date(dateStr + "T00:00:00");
    return d.toLocaleDateString("en-US", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  /* ── Build doctrack string for OD-Releasing ── */
  const buildODReleasingDoctrack = (dateStr) =>
    `Signed (${formatSignedDate(dateStr)}) by CDRR Director, for scanning`;

  /* ── Init current user ── */
  useEffect(() => {
    const user = getUser();
    if (user) {
      setCurrentUser(user);
      setFormData((p) => ({ ...p, currentUserDisplay: user.username }));
    }
  }, []);

  useEffect(() => {
    if (currentStep !== "Quality Evaluation" || !record?.mainDbId) return;
    (async () => {
      try {
        setLoadingSeCheck(true);
        const data = await getApplicationLogs(record.mainDbId);
        const logs = Array.isArray(data) ? data : [];

        const hasCompletedSE = logs.some(
          (l) =>
            l.application_step === "S&E" &&
            l.application_status === "COMPLETED",
        );

        const seInProgress = logs.some(
          (l) =>
            (l.application_step === "S&E" ||
              l.application_step === "S&E Supervisor" ||
              l.application_step === "S&E Checker") &&
            l.application_status === "IN PROGRESS",
        );

        setCanReturnToSE(hasCompletedSE && !seInProgress);
      } catch {
        setCanReturnToSE(false);
      } finally {
        setLoadingSeCheck(false);
      }
    })();
  }, [currentStep, record?.mainDbId]);

  /* ── Load previous evaluator when "Return to Evaluator" is selected ── */
  useEffect(() => {
    if (!isReturnToEvaluator || !record?.mainDbId) {
      setAutoAssignee(null);
      return;
    }
    (async () => {
      try {
        const data = await getApplicationLogs(record.mainDbId);
        const logs = Array.isArray(data) ? data : [];
        const targetStep =
          formData.decision === "Returned to LRD"
            ? "LRD Chief Admin"
            : formData.decision === "Returned to S&E Evaluator" ||
                formData.decision === "Checked and Returned to S&E Evaluator" ||
                formData.decision === "Signed and Returned to S&E Evaluator" ||
                formData.decision === "Return to S&E Evaluator" ||
                formData.decision === PARALLEL_SUPERVISOR_DECISION
              ? "S&E"
              : formData.decision === "Returned to Quality Evaluation" ||
                  (currentStep === "PRSDD Supervisor" &&
                    formData.decision === "Returned to Evaluator") ||
                  (currentStep === "PRSDD QA Admin" &&
                    formData.decision === "Returned to Evaluator") // ← dagdag
                ? "PRSDD Quality Evaluation"
                : "Quality Evaluation";

        const prevEval = findPreviousEvaluator(logs, currentStep, targetStep);
        console.log("🔍 prevEval object:", prevEval); // ← tingnan sa browser console
        setAutoAssignee(prevEval?.username ?? prevEval);
        setAutoAssigneeId(
          prevEval?.user_id ?? prevEval?.userId ?? prevEval?.id ?? null,
        );
        setAutoAssignee(prevEval?.username ?? prevEval);
        setAutoAssigneeId(
          prevEval?.user_id ?? prevEval?.userId ?? prevEval?.id ?? null,
        );
        if (prevEval) {
          setFormData((p) => ({
            ...p,
            assignee: prevEval?.username ?? prevEval,
          }));
        }
      } catch {
        setAutoAssignee(null);
      }
    })();
  }, [isReturnToEvaluator, record?.mainDbId, currentStep, formData.decision]);

  /* ── Load assignee user list for next step ── */
  useEffect(() => {
    if (!needsAssignee || !nextGroupId) {
      setAssigneeOptions([]);
      return;
    }
    (async () => {
      try {
        setLoadingUsers(true);
        setAssigneeOptions(await getUsersByGroup(nextGroupId));
      } catch {
        setAssigneeOptions([]);
      } finally {
        setLoadingUsers(false);
      }
    })();
  }, [nextGroupId, needsAssignee]);

  /* ── Load S&E Statistician users for the parallel endorsement ── */
  useEffect(() => {
    if (!isParallelSEStatistician) {
      setStatisticianOptions([]);
      setStatisticianAssignee("");
      return;
    }
    (async () => {
      try {
        setLoadingStatisticians(true);
        setStatisticianOptions(
          await getUsersByGroup(STEP_GROUP_MAP[SE_STATISTICIAN_STEP]),
        );
      } catch {
        setStatisticianOptions([]);
      } finally {
        setLoadingStatisticians(false);
      }
    })();
  }, [isParallelSEStatistician]);

  /* ── Prefill the previous Compliance deadline for a parallel endorsement ── */
  useEffect(() => {
    if (!isComplianceParallel || !record?.mainDbId) return;
    (async () => {
      try {
        const data = await getApplicationLogs(record.mainDbId);
        const ownLog = (Array.isArray(data) ? data : []).find(
          (l) => l.id === record.id,
        );
        if (!ownLog?.deadline_date) return; // keep the default deadline
        const dateOnly = String(ownLog.deadline_date).slice(0, 10);
        setDeadlineDate(dateOnly);
        setWorkingDays(countWorkingDays(todayStr(), dateOnly));
      } catch {
        // keep the default deadline
      }
    })();
  }, [isComplianceParallel, record?.mainDbId, record?.id]);

  /* ── Load Decision Authority users (LRD Chief Admin or OD-Releasing) ── */
  useEffect(() => {
    if (!isLRDChiefAdmin && !isPRSDDChiefAdmin && !isODReleasing) {
      setAuthorityOptions([]);
      return;
    }
    (async () => {
      try {
        setLoadingAuthority(true);
        const groupId = isODReleasing
          ? OD_RELEASING_AUTHORITY_GROUP_ID
          : isPRSDDChiefAdmin
            ? PRSDD_AUTHORITY_GROUP_ID
            : LRD_AUTHORITY_GROUP_ID;
        const users = await getUsersByGroup(groupId);
        setAuthorityOptions(users);
      } catch {
        setAuthorityOptions([]);
      } finally {
        setLoadingAuthority(false);
      }
    })();
  }, [isLRDChiefAdmin, isPRSDDChiefAdmin, isODReleasing]);

  const handleWorkingDaysChange = (days) => {
    setWorkingDays(days);
    setDeadlineDate(addWorkingDays(today, days));
  };
  const handleDeadlineDateChange = (dateStr) => {
    setDeadlineDate(dateStr);
    setWorkingDays(countWorkingDays(today, dateStr));
  };

  /* ── Signed date change — updates doctrack remarks in sync ── */
  const handleSignedDateChange = (dateStr) => {
    setSignedDate(dateStr);
    if (formData.decision === "Scanned and Endorsed to Releasing Officer") {
      setFormData((p) => ({
        ...p,
        doctrackRemarks: buildODReleasingDoctrack(dateStr),
      }));
    }
  };

  /* Apply a Type Doc Released value and sync the LRD doctrack remarks */
  const applyTypeDoc = (val) => {
    handleApprovalField("typeDocReleased", val);
    if (isLRDChiefAdmin) {
      const name = formData.decisionAuthorityName?.toLowerCase() ?? "";
      const isOic = !!name && !name.includes("zamudio");
      setFormData((p) => ({
        ...p,
        doctrackRemarks: buildLRDDoctrack(val, isOic),
      }));
    }
  };

  const handleTypeDocSelect = (val) => {
    if (val === "Others") {
      setTypeDocIsOthers(true);
      applyTypeDoc(""); // clear so the user can type a custom value
    } else {
      setTypeDocIsOthers(false);
      applyTypeDoc(val);
    }
  };

  const handleChange = (f, v) => {
    setFormData((p) => {
      const updated = { ...p, [f]: v };
      if (f === "decision") {
        updated.action = "";
        updated.assignee = "";
        setAssignees([]);
        setStatisticianAssignee("");
        updated.decisionResult = "";
        updated.decisionAuthorityId = null;
        updated.decisionAuthorityName = "";
        if (!RETURNS_TO_EVALUATOR(currentStep, v)) setAutoAssignee(null);

        // ── Dynamic doctrack remarks for OD-Releasing (uses signedDate state) ──
        if (v === "Scanned and Endorsed to Releasing Officer") {
          updated.doctrackRemarks = buildODReleasingDoctrack(signedDate);
        } else if (
          currentStep === "LRD Chief Admin" &&
          v === "Endorsed to OD-Receiving"
        ) {
          // Include the selected document type in the default remarks
          updated.doctrackRemarks = buildLRDDoctrack(
            approvalFields.typeDocReleased,
            false,
          );
        } else {
          // Check step-specific override first, then fall back to global
          updated.doctrackRemarks =
            STEP_DECISION_DOCTRACK[currentStep]?.[v] ??
            DECISION_DOCTRACK[v] ??
            "";
        }
      }
      return updated;
    });
  };

  const resolveAssigneeId = (username) =>
    assigneeOptions.find((u) => u.username === username)?.id ?? null;

  const isApprovalDateInvalid =
    isQEForApproval &&
    isExpiryInvalid(approvalFields.secpaIssuedOn, approvalFields.secpaExpDate);

  /* ── Validation ── */
  const isSubmitDisabled =
    loading ||
    !!successInfo ||
    isApprovalDateInvalid ||
    !formData.decision ||
    !formData.doctrackRemarks.trim() ||
    ((isForCompliance || isComplianceParallel) && !deadlineDate) ||
    (actionConfig && !formData.action) ||
    ((isLRDChiefAdmin || isPRSDDChiefAdmin || isODReleasing) &&
      !formData.decisionResult) ||
    ((isLRDChiefAdmin || isPRSDDChiefAdmin || isODReleasing) &&
      !formData.decisionAuthorityId) ||
    (needsAssignee &&
      !isReturnToEvaluator &&
      (loadingUsers || assigneeOptions.length === 0 || !hasAssignee)) ||
    (needsAssignee && isReturnToEvaluator && !formData.assignee) ||
    (isParallelSEStatistician &&
      (loadingStatisticians ||
        statisticianOptions.length === 0 ||
        !statisticianAssignee)) ||
    (isQEApprovalRequired &&
      [...effectiveRequiredFields].some(
        (k) => !approvalFields[k]?.toString().trim(),
      ));
  const infoText = !formData.decision
    ? "Select a decision to proceed."
    : isForCompliance
      ? `Your log will be completed and a Compliance log will be self-assigned to you (${currentUser?.username ?? ""}) with deadline: ${deadlineDate}.`
      : isParallelSEStatistician
        ? formData.decision === PARALLEL_SUPERVISOR_DECISION
          ? `Your log will be completed. Parallel "S&E" and "S&E Statistician" logs will be created for the evaluator and the assigned Statistician.`
          : `Your log will be completed. Parallel "S&E Supervisor" and "S&E Statistician" logs will be created for the assigned users.`
        : nextStepActive
          ? `Your log will be completed. An existing "${nextStep}" log is already in progress — no new log will be created.`
          : isUnclaimedNext
            ? `Your log will be completed and an unassigned "${nextStep}" log will be placed in the Unclaimed tab. Any ${nextStep} group member can claim it.`
            : isReturnToEvaluator && autoAssignee
              ? `Your log will be completed and automatically returned to the previous ${formData.decision === "Returned to LRD" ? "LRD Chief Admin" : "evaluator"}: ${autoAssignee}.`
              : nextStep
                ? isMultiAssignee
                  ? `Your log will be completed and a new "${nextStep}" log will be created for each selected user. The first one to complete it will automatically close the others.`
                  : `Your log will be completed and a new "${nextStep}" log will be created for the assigned user.`
                : "Your log will be completed. This is the final step — no further assignment needed.";

  console.log("🔍 entryType received:", entryType);
  console.log("🔍 record.entryType:", record.entryType);
  console.log("🔍 actionKey:", actionKey);
  console.log("🔍 baseActionConfig:", baseActionConfig);
  console.log("🔍 currentStep:", currentStep);
  console.log("🔍 formData.decision:", formData.decision);
  console.log("🔍 availableDecisions:", availableDecisions);
  console.log("🔍 STEP_DECISIONS[currentStep]:", STEP_DECISIONS[currentStep]);
  console.log("🔍 actionConfig final options:", actionConfig?.options);
  const inp = {
    width: "100%",
    padding: "0.55rem 0.75rem",
    background: colors.inputBg,
    border: `1px solid ${colors.inputBorder}`,
    borderRadius: "7px",
    color: colors.textPrimary,
    fontSize: "0.82rem",
    outline: "none",
    transition: "border-color 0.2s",
    boxSizing: "border-box",
  };

  /* ── Submit ── */
  const handleSubmit = async () => {
    const needsDecisionDetails =
      isLRDChiefAdmin || isPRSDDChiefAdmin || isODReleasing;

    // The first failed rule is shown to the user
    const invalid = [
      [!formData.decision, "Please select an Action."],
      [actionConfig && !formData.action, "Please select a Recommendation."],
      [needsAssignee && !hasAssignee, "Please assign a next user."],
      [
        isParallelSEStatistician && !statisticianAssignee,
        "Please assign an S&E Statistician.",
      ],
      [
        needsDecisionDetails && !formData.decisionResult,
        "Please select a Decision Result.",
      ],
      [
        needsDecisionDetails && !formData.decisionAuthorityId,
        "Please select a Decision Authority.",
      ],
      [
        !record.id || !record.mainDbId,
        "Cannot submit because the record IDs are missing.",
      ],
    ].find(([failed]) => failed);

    if (invalid) {
      setErrorInfo({ title: "Incomplete Submission", message: invalid[1] });
      return;
    }

    setLoading(true);
    try {
      const now = new Date();
      const formattedDateTime = new Date(
        now.getTime() + 8 * 60 * 60 * 1000,
      ).toISOString();

      // Compute approval field changes
      const approvalDirtyFields =
        isQEForApproval || isLRDChiefAdmin
          ? QE_APPROVAL_FIELD_KEYS.filter((k) => {
              const oldVal = (record[k] ?? "").toString();
              const newVal = (approvalFields[k] ?? "").toString();
              return oldVal !== newVal;
            }).map((k) => ({
              field_name: k,
              field_label: QE_APPROVAL_FIELD_LABELS[k] ?? k,
              old_value: (record[k] ?? "").toString(),
              new_value: (approvalFields[k] ?? "").toString(),
              step_context: currentStep,
            }))
          : [];

      const allDirtyFields = [...dirtyFields, ...approvalDirtyFields];

      // Save field edits
      if (allDirtyFields.length > 0) {
        await createFieldAuditLog({
          main_db_id: record.mainDbId,
          log_id: record.id,
          session_id: crypto.randomUUID(),
          changes: allDirtyFields,
        });
        const updatePayload = {};
        dirtyFields.forEach((c) => {
          const dbKey = FIELD_KEY_TO_DB[c.field_name];
          if (dbKey) updatePayload[dbKey] = c.new_value;
        });
        if (Object.keys(updatePayload).length > 0)
          await updateUploadReport(record.mainDbId, updatePayload);
      }

      // ── Save QA "For Approval" fields / LRD Type Doc Released ──
      if (isQEForApproval || isLRDChiefAdmin) {
        const approvalPayload = {};
        QE_APPROVAL_FIELD_KEYS.forEach((k) => {
          const currentVal = approvalFields[k];
          const originalVal = record[k] ?? "";
          if (currentVal !== originalVal) {
            const dbKey = FIELD_KEY_TO_DB[k] ?? k;
            approvalPayload[dbKey] = currentVal;
          }
        });
        if (Object.keys(approvalPayload).length > 0) {
          await updateUploadReport(record.mainDbId, approvalPayload);
        }
      }

      const indexData = await getLastApplicationLogIndex(record.mainDbId);
      const nextIndex = (indexData.last_index ?? 0) + 1;

      // The parent of every new log is the log being completed right now,
      // not the highest index in the application (they differ when logs run in parallel).
      const currentLogs = await getApplicationLogs(record.mainDbId);
      const currentLogRecord = (
        Array.isArray(currentLogs) ? currentLogs : []
      ).find((l) => l.id === record.id);
      const currentLogIndex =
        currentLogRecord?.del_index ?? indexData.last_index;

      if (doctrackEnabled) {
        const doctrackResult = await createDoctrackLogByRsn(
          String(record.dtn),
          formData.doctrackRemarks || "",
          currentUser?.id ?? null,
          currentUser?.alias || "",
        );

        if (!doctrackResult) {
          setErrorInfo({
            title: "Submission Cancelled",
            message: "Failed to insert the Doctrack log.",
          });
          setLoading(false);
          return;
        }
      }

      // Complete current log
      await updateApplicationLog(record.id, {
        application_status: "COMPLETED",
        application_decision: formData.decision,
        application_remarks: formData.remarks || "",
        doctrack_remarks: formData.doctrackRemarks || "",
        action_type: isLRDChiefAdmin
          ? "Decision Recorded"
          : actionConfig
            ? formData.action
            : "",
        accomplished_date: formattedDateTime,
        del_last_index: 0,
        del_thread: "Close",
        ...(isLRDChiefAdmin || isPRSDDChiefAdmin || isODReleasing
          ? {
              decision_result: formData.decisionResult,
              decision_authority_id: formData.decisionAuthorityId,
              decision_authority_name: formData.decisionAuthorityName,
            }
          : {}),
        ...(allDirtyFields.length > 0
          ? {
              edited_fields: Object.fromEntries(
                allDirtyFields.map((c) => [c.field_name, c.new_value]),
              ),
            }
          : {}),
      });

      if (isODReleasing) {
        try {
          await updateUploadReport(record.mainDbId, {
            DB_DECISION_RESULT: formData.decisionResult || "",
            DB_DECISION_AUTHORITY: formData.decisionAuthorityName || "",
            DB_DECISION_SIGNED_DATE: signedDate || null,
          });
        } catch (err) {
          console.warn(
            "⚠️ OD-Releasing report update failed (non-fatal):",
            err.message,
          );
        }
      }

      // Auto-close sibling logs when one of several assignees completes the step
      if (MULTI_ASSIGNEE_STEPS.includes(currentStep)) {
        const stepLogs = await getApplicationLogs(record.mainDbId);
        const siblings = (Array.isArray(stepLogs) ? stepLogs : []).filter(
          (l) =>
            l.application_step === currentStep &&
            l.application_status === "IN PROGRESS" &&
            l.id !== record.id,
        );
        for (const s of siblings) {
          await updateApplicationLog(s.id, {
            application_status: "COMPLETED",
            application_decision: "Completed by another assignee",
            application_remarks:
              "Auto-closed: another assignee completed this task first.",
            accomplished_date: formattedDateTime,
            del_last_index: 0,
            del_thread: "Close",
          });
        }
      }

      const effectiveNextStep =
        nextStep ?? (isForCompliance ? "Compliance" : null);

      if (effectiveNextStep) {
        let assignedUser, assignedUserId;

        if (isForCompliance) {
          assignedUser = currentUser?.username || formData.currentUserDisplay;
          assignedUserId = currentUser?.id ?? null;
        } else if (isReturnToEvaluator) {
          assignedUser = formData.assignee;
          assignedUserId =
            autoAssigneeId ?? resolveAssigneeId(assignedUser) ?? null;
        } else {
          assignedUser = formData.assignee;
          assignedUserId = resolveAssigneeId(assignedUser);
        }

        // ── Check if next step already has an IN PROGRESS log ──
        const allLogs = await getApplicationLogs(record.mainDbId);
        const logsArr = Array.isArray(allLogs) ? allLogs : [];
        const activeSteps = getActiveStepNames(currentStep, effectiveNextStep);
        const nextStepAlreadyActive = logsArr.some(
          (l) =>
            activeSteps.includes(l.application_step) &&
            ACTIVE_LOG_STATUSES.includes(l.application_status),
        );

        if (!nextStepAlreadyActive) {
          const targets = isUnclaimedNext
            ? [{ name: null, id: null }]
            : isMultiAssignee && !isForCompliance && !isReturnToEvaluator
              ? assignees.map((uname) => ({
                  name: uname,
                  id: resolveAssigneeId(uname),
                }))
              : [{ name: assignedUser, id: assignedUserId }];

          for (let i = 0; i < targets.length; i++) {
            await createApplicationLog({
              main_db_id: record.mainDbId,
              application_step: effectiveNextStep,
              user_name: targets[i].name,
              application_status: isUnclaimedNext ? "UNCLAIMED" : "IN PROGRESS",
              application_decision: "",
              application_remarks: "",
              start_date: formattedDateTime,
              accomplished_date: null,
              del_index: nextIndex + i,
              del_previous: currentLogIndex,
              del_last_index: 1,
              del_thread: "Open",
              user_id: targets[i].id,
              ...(isForCompliance
                ? { deadline_date: deadlineDate, working_days: workingDays }
                : {}),
            });
          }
        }
      }

      if (isParallelSE) {
        try {
          const parallelIndexData = await getLastApplicationLogIndex(
            record.mainDbId,
          );
          const parallelNextIndex = (parallelIndexData.last_index ?? 0) + 1;

          await createApplicationLog({
            main_db_id: record.mainDbId,
            application_step: currentStep, // "Quality Evaluation" or "Compliance"
            user_name: currentUser?.username || formData.currentUserDisplay,
            application_status: "IN PROGRESS",
            application_decision: "",
            application_remarks: "",
            start_date: formattedDateTime,
            accomplished_date: null,
            del_index: parallelNextIndex,
            del_previous: currentLogIndex,
            del_last_index: 1,
            del_thread: "Open",
            user_id: currentUser?.id ?? null,
            // The continuation Compliance log keeps the (possibly edited) deadline
            ...(isComplianceParallel
              ? { deadline_date: deadlineDate, working_days: workingDays }
              : {}),
          });
        } catch (err) {
          console.warn(
            "⚠️ Failed to create parallel continuation log (non-fatal):",
            err.message,
          );
        }
      }

      if (isParallelSEStatistician) {
        const statUser = statisticianOptions.find(
          (u) => u.username === statisticianAssignee,
        );

        // Reuse the index data fetched before the Supervisor log was created,
        // so both parallel logs point to the same parent (the S&E log).
        // The Supervisor log took `nextIndex`, so the Statistician takes the next one.
        await createApplicationLog({
          main_db_id: record.mainDbId,
          application_step: SE_STATISTICIAN_STEP,
          user_name: statisticianAssignee,
          application_status: "IN PROGRESS",
          application_decision: "",
          application_remarks: "",
          start_date: formattedDateTime,
          accomplished_date: null,
          del_index: nextIndex + 1,
          del_previous: currentLogIndex,
          del_last_index: 1,
          del_thread: "Open",
          user_id: statUser?.id ?? null,
        });
      }

      console.log(
        "🔍 currentStep:",
        currentStep,
        "| decision:",
        formData.decision,
      );
      if (
        currentStep === "Releasing Officer" &&
        formData.decision === "Released"
      ) {
        // PHT (UTC+8) adjusted date
        const phtDate = new Date(now.getTime() + 8 * 60 * 60 * 1000);
        const dateReleasedStr = phtDate.toISOString().slice(0, 10); // "YYYY-MM-DD"

        await updateUploadReport(record.mainDbId, {
          DB_APP_STATUS: "COMPLETED",
          DB_DATE_RELEASED: dateReleasedStr,
        });

        // ── CPR API — fetch fresh record para makuha ang DB_DECISION_RESULT ──
        console.log("✅ Entered CPR block, fetching fresh record...");
        try {
          const fresh = await getUploadReport(record.mainDbId);
          console.log(
            "🔍 Fresh DB_DECISION_RESULT:",
            fresh?.DB_DECISION_RESULT,
          );
          if (fresh?.DB_DECISION_RESULT === "For issuance of CPR") {
            const cprResult = await bulkCreateFromDtns(
              [record.dtn],
              currentUser?.username ?? null,
            );
            console.log("✅ CPR insert result:", cprResult);
          }
        } catch (cprErr) {
          console.warn("⚠️ CPR API failed (non-fatal):", cprErr.message);
        }
      }

      setSuccessInfo({
        step: currentStep,
        dtn: record.dtn,
        nextStep: effectiveNextStep,
      });
    } catch (err) {
      setErrorInfo({ title: "Submission Failed", message: err.message });
    } finally {
      setLoading(false);
    }
  };

  // Refresh the list and close the record only after the user acknowledges
  const handleDone = async () => {
    setClosing(true);
    try {
      await onSuccess?.();
    } finally {
      onClose();
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
      {successInfo && (
        <SuccessModal
          info={successInfo}
          closing={closing}
          onDone={handleDone}
          colors={colors}
        />
      )}
      {errorInfo && (
        <ErrorModal
          error={errorInfo}
          onClose={() => setErrorInfo(null)}
          colors={colors}
        />
      )}

      {/* Record context banner */}
      <div
        style={{
          padding: "0.75rem 1rem",
          background:
            "linear-gradient(135deg, rgba(33,150,243,0.08), rgba(33,150,243,0.03))",
          border: "1px solid rgba(33,150,243,0.2)",
          borderRadius: "8px",
          display: "flex",
          gap: "0.75rem",
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        {[
          { label: "DTN", value: cleanValue(record.dtn), accent: true },
          { label: "Brand", value: cleanValue(record.prodBrName) },
          { label: "Current Step", value: cleanValue(currentStep) },
        ].map(({ label, value, accent }, i) => (
          <div
            key={i}
            style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}
          >
            {i > 0 && (
              <div
                style={{
                  width: "1px",
                  height: "28px",
                  background: colors.cardBorder,
                }}
              />
            )}
            <div>
              <div
                style={{
                  fontSize: "0.6rem",
                  fontWeight: "700",
                  color: accent ? "#2196F3" : colors.textTertiary,
                  textTransform: "uppercase",
                  letterSpacing: "0.08em",
                }}
              >
                {label}
              </div>
              <div
                style={{
                  fontSize: accent ? "0.95rem" : "0.82rem",
                  fontWeight: accent ? "800" : "600",
                  color: colors.textPrimary,
                }}
              >
                {value}
              </div>
            </div>
          </div>
        ))}
        {nextStep && !nextStepActive && (
          <>
            <div style={{ fontSize: "1rem", color: colors.textTertiary }}>
              →
            </div>
            <div>
              <div
                style={{
                  fontSize: "0.6rem",
                  fontWeight: "700",
                  color: colors.textTertiary,
                  textTransform: "uppercase",
                  letterSpacing: "0.08em",
                }}
              >
                Next Step
              </div>
              <div
                style={{
                  fontSize: "0.82rem",
                  fontWeight: "600",
                  color: "#2196F3",
                }}
              >
                {nextStep}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Dirty fields banner */}
      {dirtyFields.length > 0 && (
        <div
          style={{
            padding: "0.65rem 0.85rem",
            background: "rgba(245,158,11,0.08)",
            border: "1px solid rgba(245,158,11,0.3)",
            borderRadius: "7px",
          }}
        >
          <div
            style={{
              fontSize: "0.72rem",
              fontWeight: "700",
              color: "#b45309",
              marginBottom: "0.4rem",
            }}
          >
            ✎ {dirtyFields.length} field{dirtyFields.length > 1 ? "s" : ""}{" "}
            edited — will be saved with this submission
          </div>
          <div
            style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}
          >
            {dirtyFields.map((c) => (
              <div
                key={c.field_name}
                style={{
                  display: "flex",
                  gap: "0.4rem",
                  fontSize: "0.68rem",
                  color: colors.textSecondary,
                  alignItems: "flex-start",
                }}
              >
                <span
                  style={{
                    fontWeight: "600",
                    color: colors.textPrimary,
                    minWidth: "120px",
                    flexShrink: 0,
                  }}
                >
                  {c.field_label}:
                </span>
                <span
                  style={{
                    color: "#ef4444",
                    textDecoration: "line-through",
                    wordBreak: "break-all",
                  }}
                >
                  {c.old_value || <em>empty</em>}
                </span>
                <span style={{ color: colors.textTertiary }}>→</span>
                <span style={{ color: "#10b981", wordBreak: "break-all" }}>
                  {c.new_value || <em>empty</em>}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Handled By */}
      <div>
        <label style={labelStyle}>
          Handled By (You) <span style={{ color: "#2196F3" }}>●</span>
        </label>
        <input
          type="text"
          value={formData.currentUserDisplay}
          readOnly
          style={{
            ...inp,
            background: colors.badgeBg,
            cursor: "not-allowed",
            fontWeight: "600",
          }}
        />
        {currentUser && (
          <p
            style={{
              fontSize: "0.68rem",
              color: colors.textTertiary,
              marginTop: "0.3rem",
              marginBottom: 0,
            }}
          >
            👤 Logged in as: {currentUser.username}
          </p>
        )}
      </div>

      {/* ACTION */}
      <div>
        <label style={labelStyle}>
          ACTION <span style={{ color: "#ef4444" }}>*</span>
        </label>
        <select
          value={formData.decision}
          onChange={(e) => handleChange("decision", e.target.value)}
          style={{ ...inp, cursor: "pointer" }}
          onFocus={(e) => {
            e.target.style.borderColor = "#2196F3";
          }}
          onBlur={(e) => {
            e.target.style.borderColor = colors.inputBorder;
          }}
        >
          <option value="">Select Action...</option>
          {availableDecisions.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      {/* Action (conditional) */}
      {actionConfig && (
        <div>
          <label style={labelStyle}>
            RECOMMENDATION <span style={{ color: "#ef4444" }}>*</span>
          </label>
          <select
            value={formData.action}
            onChange={(e) => handleChange("action", e.target.value)}
            style={{ ...inp, cursor: "pointer" }}
            onFocus={(e) => {
              e.target.style.borderColor = "#2196F3";
            }}
            onBlur={(e) => {
              e.target.style.borderColor = colors.inputBorder;
            }}
          >
            <option value="">Select Recommendation...</option>
            {actionConfig.options.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
          {!formData.action && (
            <p
              style={{
                fontSize: "0.68rem",
                color: "#ef4444",
                marginTop: "0.3rem",
                marginBottom: 0,
              }}
            >
              ⚠️ {actionConfig.warning}
            </p>
          )}
        </div>
      )}

      {isQEForApproval && (
        <div
          style={{
            padding: "0.85rem 1rem",
            background: "rgba(33,150,243,0.05)",
            border: "1px solid rgba(33,150,243,0.2)",
            borderRadius: "8px",
          }}
        >
          <div
            style={{
              fontSize: "0.72rem",
              fontWeight: "700",
              color: "#2196F3",
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              paddingBottom: "0.4rem",
              marginBottom: "0.65rem",
              borderBottom: "1px solid rgba(33,150,243,0.15)",
            }}
          >
            📋 Approval Fields
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "0.6rem",
            }}
          >
            {QE_APPROVAL_FIELD_KEYS.filter(
              (key) =>
                !CPR_ONLY_KEYS.includes(key) ||
                approvalFields.typeDocReleased === "CPR",
            ).map((key) => {
              const isDate = QE_APPROVAL_DATE_FIELDS.has(key);
              const isMultiline = QE_APPROVAL_MULTILINE_FIELDS.has(key);

              // IPALIT:
              if (key === "typeDocReleased") {
                const selectVal = typeDocIsOthers
                  ? "Others"
                  : approvalFields[key];

                return (
                  <div key={key}>
                    <label style={labelStyle}>
                      {QE_APPROVAL_FIELD_LABELS[key]}
                      {effectiveRequiredFields.has(key) && (
                        <span style={{ color: "#ef4444" }}></span>
                      )}
                    </label>
                    {isQEApprovalRequired &&
                      effectiveRequiredFields.has(key) &&
                      !approvalFields[key]?.toString().trim() && (
                        <p
                          style={{
                            fontSize: "0.65rem",
                            color: "#ef4444",
                            margin: "0.2rem 0 0",
                          }}
                        >
                          ⚠️ Required
                        </p>
                      )}
                    <select
                      value={selectVal}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === "Others") {
                          setTypeDocIsOthers(true);
                          handleApprovalField(key, ""); // clear para makapag-type
                        } else {
                          setTypeDocIsOthers(false);
                          handleApprovalField(key, val);
                        }
                      }}
                      style={{ ...inp, cursor: "pointer" }}
                      onFocus={(e) => {
                        e.target.style.borderColor = "#2196F3";
                      }}
                      onBlur={(e) => {
                        e.target.style.borderColor = colors.inputBorder;
                      }}
                    >
                      <option value="">Select type...</option>
                      {TYPE_DOC_OPTIONS.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>

                    {typeDocIsOthers && (
                      <input
                        type="text"
                        value={approvalFields[key]}
                        onChange={(e) =>
                          handleApprovalField(key, e.target.value)
                        }
                        placeholder="Please specify..."
                        style={{ ...inp, marginTop: "0.4rem" }}
                        autoFocus
                        onFocus={(e) => {
                          e.target.style.borderColor = "#2196F3";
                        }}
                        onBlur={(e) => {
                          e.target.style.borderColor = colors.inputBorder;
                        }}
                      />
                    )}
                  </div>
                );
              }

              return (
                <div
                  key={key}
                  style={{
                    gridColumn: CPR_ONLY_KEYS.includes(key)
                      ? "1 / -1"
                      : undefined,
                  }}
                >
                  <label style={labelStyle}>
                    {QE_APPROVAL_FIELD_LABELS[key]}
                    {effectiveRequiredFields.has(key) && (
                      <span style={{ color: "#ef4444" }}></span>
                    )}
                  </label>
                  {isQEApprovalRequired &&
                    effectiveRequiredFields.has(key) &&
                    !approvalFields[key]?.toString().trim() && (
                      <p
                        style={{
                          fontSize: "0.65rem",
                          color: "#ef4444",
                          margin: "0.2rem 0 0",
                        }}
                      >
                        ⚠️ Required
                      </p>
                    )}
                  {key === "secpaExpDate" && isApprovalDateInvalid && (
                    <p
                      style={{
                        fontSize: "0.65rem",
                        color: "#ef4444",
                        margin: "0 0 0.2rem",
                      }}
                    >
                      Expiry Date must be later than the Issuance Date.
                    </p>
                  )}
                  {key === "cprCond" ? (
                    <CprConditionPicker
                      value={approvalFields[key]}
                      onChange={(v) => handleApprovalField(key, v)}
                      colors={colors}
                    />
                  ) : isMultiline ? (
                    <textarea
                      value={approvalFields[key]}
                      onChange={(e) => handleApprovalField(key, e.target.value)}
                      rows={3}
                      style={{
                        ...inp,
                        resize: "vertical",
                        fontFamily: "inherit",
                      }}
                      onFocus={(e) => {
                        e.target.style.borderColor = "#2196F3";
                      }}
                      onBlur={(e) => {
                        e.target.style.borderColor = colors.inputBorder;
                      }}
                    />
                  ) : (
                    <input
                      type={isDate ? "date" : "text"}
                      min={
                        key === "secpaExpDate"
                          ? dayAfter(approvalFields.secpaIssuedOn)
                          : undefined
                      }
                      value={approvalFields[key]}
                      onChange={(e) => handleApprovalField(key, e.target.value)}
                      style={{ ...inp, cursor: isDate ? "pointer" : "text" }}
                      onFocus={(e) => {
                        e.target.style.borderColor = "#2196F3";
                      }}
                      onBlur={(e) => {
                        e.target.style.borderColor = colors.inputBorder;
                      }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
      {active &&
        isQEForApproval &&
        approvalFields.typeDocReleased === "CPR" && (
          <CprPreviewPanel
            record={record}
            editedFields={{
              ...editedFields,
              ...Object.fromEntries(
                CPR_ONLY_KEYS.filter(
                  (k) => approvalFields[k] !== (record[k] ?? ""),
                ).map((k) => [k, approvalFields[k]]),
              ),
            }}
            supervisor={nextStep === "Supervisor" ? formData.assignee : ""}
            approvalFields={approvalFields}
            colors={colors}
            slot={cprSlot}
            onOpenChange={onCprOpenChange}
          />
        )}

      {/* Decision Result — LRD Chief Admin or OD-Releasing */}
      {(isLRDChiefAdmin || isPRSDDChiefAdmin || isODReleasing) && (
        <div>
          <label style={labelStyle}>
            Decision Result <span style={{ color: "#ef4444" }}>*</span>
          </label>
          <select
            value={formData.decisionResult}
            onChange={(e) => handleChange("decisionResult", e.target.value)}
            style={{ ...inp, cursor: "pointer" }}
            onFocus={(e) => {
              e.target.style.borderColor = "#2196F3";
            }}
            onBlur={(e) => {
              e.target.style.borderColor = colors.inputBorder;
            }}
          >
            <option value="">Select result...</option>
            {(isLRDChiefAdmin || isPRSDDChiefAdmin) && (
              <option value="Signed">Signed</option>
            )}
            {isODReleasing && (
              <>
                <option value="For issuance of CPR">For issuance of CPR</option>
                <option value="For issuance of LOD">For issuance of LOD</option>
                <option value="For issuance of Certificate">
                  For issuance of Certificate
                </option>
                <option value="For issuance of Letter">
                  For issuance of Letter
                </option>
                <option value="For issuance of COPP">
                  For issuance of COPP
                </option>
                <option value="For issuance of CFS">For issuance of CFS</option>
                <option value="For issuance of GLE">For issuance of GLE</option>
                <option value="For issuance of Letter for non acceptance">
                  For issuance of Letter for non acceptance
                </option>
                <option value="For issuance of Product classification">
                  For issuance of Product classification
                </option>
              </>
            )}
          </select>
          {!formData.decisionResult && formData.decision && (
            <p
              style={{
                fontSize: "0.68rem",
                color: "#ef4444",
                marginTop: "0.3rem",
                marginBottom: 0,
              }}
            >
              ⚠️ Decision Result is required.
            </p>
          )}
        </div>
      )}

      {/* Decision Authority — LRD Chief Admin or OD-Releasing */}
      {(isLRDChiefAdmin || isPRSDDChiefAdmin || isODReleasing) && (
        <div>
          <label style={labelStyle}>
            Decision Authority <span style={{ color: "#ef4444" }}>*</span>
          </label>
          {loadingAuthority ? (
            <div
              style={{
                ...inp,
                display: "flex",
                alignItems: "center",
                gap: "0.4rem",
                color: colors.textTertiary,
              }}
            >
              <span
                style={{
                  display: "inline-block",
                  width: "12px",
                  height: "12px",
                  border: "2px solid #2196F330",
                  borderTopColor: "#2196F3",
                  borderRadius: "50%",
                  animation: "spin 0.6s linear infinite",
                }}
              />
              Loading authority users...
            </div>
          ) : (
            <select
              value={formData.decisionAuthorityId ?? ""}
              onChange={(e) => {
                const selected = authorityOptions.find(
                  (u) => String(u.id) === e.target.value,
                );
                if (selected) {
                  const fullName =
                    selected.first_name &&
                    (selected.last_name || selected.surname)
                      ? `${selected.first_name} ${selected.last_name ?? selected.surname}`
                      : selected.username;

                  // ── Dynamic doctrack remarks para sa LRD Chief Admin ──
                  const isMMZamudio = fullName
                    ?.toLowerCase()
                    .includes("zamudio");
                  const lrdDoctrack = isPRSDDChiefAdmin
                    ? "Signed by PRSDD Chief and forwarded to CDRR Director for signing"
                    : isLRDChiefAdmin
                      ? buildLRDDoctrack(
                          approvalFields.typeDocReleased,
                          !isMMZamudio,
                        )
                      : null;

                  setFormData((p) => ({
                    ...p,
                    decisionAuthorityId: selected.id,
                    decisionAuthorityName: fullName,
                    ...(lrdDoctrack ? { doctrackRemarks: lrdDoctrack } : {}),
                  }));
                } else {
                  setFormData((p) => ({
                    ...p,
                    decisionAuthorityId: null,
                    decisionAuthorityName: "",
                  }));
                }
              }}
              // onChange={(e) => {
              //   const selected = authorityOptions.find(
              //     (u) => String(u.id) === e.target.value,
              //   );
              //   if (selected) {
              //     handleChange("decisionAuthorityId", selected.id);
              //     const fullName =
              //       selected.first_name &&
              //       (selected.last_name || selected.surname)
              //         ? `${selected.first_name} ${selected.last_name ?? selected.surname}`
              //         : selected.username;
              //     handleChange("decisionAuthorityName", fullName);
              //   } else {
              //     handleChange("decisionAuthorityId", null);
              //     handleChange("decisionAuthorityName", "");
              //   }
              // }}
              style={{ ...inp, cursor: "pointer" }}
              onFocus={(e) => {
                e.target.style.borderColor = "#2196F3";
              }}
              onBlur={(e) => {
                e.target.style.borderColor = colors.inputBorder;
              }}
            >
              <option value="">Select authority...</option>
              {authorityOptions.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.first_name && (u.last_name || u.surname)
                    ? `${u.username} - ${u.first_name} ${u.last_name ?? u.surname}`
                    : u.username}
                </option>
              ))}
            </select>
          )}
          {!loadingAuthority && authorityOptions.length === 0 && (
            <p
              style={{
                fontSize: "0.68rem",
                color: "#ef4444",
                marginTop: "0.3rem",
                marginBottom: 0,
              }}
            >
              ⚠️ No authority users found.
            </p>
          )}
        </div>
      )}
      {/* Type Doc Released — LRD Chief Admin only */}
      {isLRDChiefAdmin && (
        <div>
          <label style={labelStyle}>Type Doc Released</label>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <select
              value={
                typeDocIsOthers ? "Others" : approvalFields.typeDocReleased
              }
              onChange={(e) => handleTypeDocSelect(e.target.value)}
              style={{ ...inp, flex: 1, minWidth: 0, cursor: "pointer" }}
              onFocus={(e) => {
                e.target.style.borderColor = "#2196F3";
              }}
              onBlur={(e) => {
                e.target.style.borderColor = colors.inputBorder;
              }}
            >
              <option value="">Select type...</option>
              {TYPE_DOC_OPTIONS.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>

            {active && approvalFields.typeDocReleased === "CPR" && (
              <div style={{ flexShrink: 0 }}>
                <CprPreviewPanel
                  record={record}
                  editedFields={editedFields}
                  approvalFields={{
                    regNo: editedFields.regNo ?? approvalFields.regNo,
                    secpaExpDate:
                      editedFields.secpaExpDate ?? approvalFields.secpaExpDate,
                    secpaIssuedOn:
                      editedFields.secpaIssuedOn ??
                      approvalFields.secpaIssuedOn,
                  }}
                  colors={colors}
                  slot={cprSlot}
                  onOpenChange={onCprOpenChange}
                  defaultOpen={false}
                />
              </div>
            )}
          </div>
          {typeDocIsOthers && (
            <input
              type="text"
              value={approvalFields.typeDocReleased}
              onChange={(e) => applyTypeDoc(e.target.value)}
              placeholder="Please specify..."
              style={{ ...inp, marginTop: "0.4rem" }}
              autoFocus
            />
          )}
          <p
            style={{
              fontSize: "0.68rem",
              color: colors.textTertiary,
              marginTop: "0.3rem",
              marginBottom: 0,
            }}
          >
            📄 Changing this will update the Doctrack Remarks automatically.
          </p>
        </div>
      )}

      {/* Compliance Deadline (For Compliance, or Compliance parallel to S&E) */}
      {(isForCompliance || isComplianceParallel) && (
        <DeadlinePicker
          deadlineDate={deadlineDate}
          workingDays={workingDays}
          onDeadlineChange={handleDeadlineDateChange}
          onWorkingDaysChange={handleWorkingDaysChange}
          colors={colors}
        />
      )}

      {/* Remarks */}
      <div>
        <label style={labelStyle}>Remarks</label>
        <textarea
          value={formData.remarks}
          onChange={(e) => handleChange("remarks", e.target.value)}
          placeholder="Enter your remarks and findings..."
          rows={3}
          style={{ ...inp, resize: "vertical", fontFamily: "inherit" }}
          onFocus={(e) => {
            e.target.style.borderColor = "#2196F3";
          }}
          onBlur={(e) => {
            e.target.style.borderColor = colors.inputBorder;
          }}
        />
      </div>

      {/* Signed Date Picker — OD-Releasing only, shown when decision is selected */}
      {isODReleasingDecision && (
        <div>
          <label style={labelStyle}>
            Signed Date{" "}
            <span
              style={{
                fontSize: "0.65rem",
                fontWeight: "400",
                color: colors.textTertiary,
                textTransform: "none",
              }}
            >
              (used in Doctrack Remarks)
            </span>
          </label>
          <input
            type="date"
            value={signedDate}
            onChange={(e) => handleSignedDateChange(e.target.value)}
            style={{ ...inp, cursor: "pointer" }}
            onFocus={(e) => {
              e.target.style.borderColor = "#2196F3";
            }}
            onBlur={(e) => {
              e.target.style.borderColor = colors.inputBorder;
            }}
          />
          <p
            style={{
              fontSize: "0.68rem",
              color: colors.textTertiary,
              marginTop: "0.3rem",
              marginBottom: 0,
            }}
          >
            📅 Default is today. Changing this will update the Doctrack Remarks
            below automatically.
          </p>
        </div>
      )}

      {/* start changes */}
      {/* Doctrack Remarks */}
      <div>
        <label
          style={{
            ...labelStyle,
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "0.4rem",
          }}
        >
          <span>
            Doctrack Remarks <span style={{ color: "#ef4444" }}>*</span>
          </span>
          {/* ── Doctrack Toggle ── */}
          <span
            onClick={() => setDoctrackEnabled((prev) => !prev)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.35rem",
              fontSize: "0.65rem",
              fontWeight: 600,
              cursor: "pointer",
              padding: "0.1rem 0.5rem 0.1rem 0.35rem",
              borderRadius: "20px",
              border: `1px solid ${doctrackEnabled ? "#4CAF5050" : "#ef444450"}`,
              background: doctrackEnabled ? "#4CAF5015" : "#ef444415",
              color: doctrackEnabled ? "#4CAF50" : "#ef4444",
              userSelect: "none",
              transition: "all 0.2s",
              textTransform: "none",
              letterSpacing: "normal",
            }}
          >
            <span
              style={{
                width: 22,
                height: 11,
                borderRadius: 11,
                background: doctrackEnabled ? "#4CAF50" : "#ef4444",
                display: "inline-block",
                position: "relative",
                transition: "background 0.2s",
                flexShrink: 0,
              }}
            >
              <span
                style={{
                  position: "absolute",
                  top: 2,
                  left: doctrackEnabled ? 13 : 2,
                  width: 7,
                  height: 7,
                  borderRadius: "50%",
                  background: "#fff",
                  transition: "left 0.2s",
                }}
              />
            </span>
            {doctrackEnabled ? "ON" : "OFF"}
          </span>
        </label>

        {/* Doctrack Remarks */}
        {/* <div>
        <label style={labelStyle}>
          Doctrack Remarks <span style={{ color: "#ef4444" }}>*</span>
        </label> */}

        {/* end changes */}
        <textarea
          value={formData.doctrackRemarks}
          onChange={(e) => handleChange("doctrackRemarks", e.target.value)}
          rows={2}
          style={{ ...inp, resize: "vertical", fontFamily: "inherit" }}
          onFocus={(e) => {
            e.target.style.borderColor = "#2196F3";
          }}
          onBlur={(e) => {
            e.target.style.borderColor = colors.inputBorder;
          }}
        />
      </div>

      {/* Assignee */}
      {needsAssignee && (
        <div>
          <label style={labelStyle}>
            Assign to {nextStep}{" "}
            <span
              style={{
                fontSize: "0.65rem",
                fontWeight: "400",
                color: colors.textTertiary,
              }}
            >
              ({nextStep} Group)
            </span>{" "}
            <span style={{ color: "#ef4444" }}>*</span>
            {isReturnToEvaluator && autoAssignee && (
              <span
                style={{
                  marginLeft: "0.5rem",
                  fontSize: "0.6rem",
                  fontWeight: "700",
                  color: "#10b981",
                  background: "rgba(16,185,129,0.1)",
                  padding: "0.1rem 0.4rem",
                  borderRadius: "4px",
                }}
              >
                🔒 Auto-detected
              </span>
            )}
          </label>

          {/* Auto-assigned info box */}
          {isReturnToEvaluator && autoAssignee && (
            <div
              style={{
                marginBottom: "0.5rem",
                padding: "0.5rem 0.75rem",
                background: "rgba(16,185,129,0.07)",
                border: "1px solid rgba(16,185,129,0.25)",
                borderRadius: "6px",
                fontSize: "0.72rem",
                color: "#047857",
              }}
            >
              ↩️ Automatically returning to previous{" "}
              {formData.decision === "Returned to LRD"
                ? "LRD Chief Admin"
                : formData.decision === "Returned to S&E Evaluator" ||
                    currentStep === "S&E Supervisor" ||
                    currentStep === "S&E Checker" ||
                    currentStep === "S&E Statistician"
                  ? "S&E"
                  : "evaluator"}
              : <strong>{autoAssignee}</strong>
            </div>
          )}

          {loadingUsers && !isReturnToEvaluator ? (
            <div
              style={{
                ...inp,
                display: "flex",
                alignItems: "center",
                gap: "0.4rem",
                color: colors.textTertiary,
              }}
            >
              <span
                style={{
                  display: "inline-block",
                  width: "12px",
                  height: "12px",
                  border: "2px solid #2196F330",
                  borderTopColor: "#2196F3",
                  borderRadius: "50%",
                  animation: "spin 0.6s linear infinite",
                }}
              />
              Loading users...
            </div>
          ) : isMultiAssignee ? (
            <div>
              <div
                style={{
                  maxHeight: 160,
                  overflowY: "auto",
                  border: `1px solid ${
                    assignees.length > 0 ? "#2196F3" : colors.inputBorder
                  }`,
                  borderRadius: "7px",
                  background: colors.inputBg,
                }}
              >
                {assigneeOptions.map((u) => {
                  const checked = assignees.includes(u.username);
                  return (
                    <label
                      key={u.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "0.5rem",
                        padding: "0.45rem 0.75rem",
                        cursor: "pointer",
                        fontSize: "0.8rem",
                        color: colors.textPrimary,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setAssignees((prev) =>
                            checked
                              ? prev.filter((n) => n !== u.username)
                              : [...prev, u.username],
                          )
                        }
                        style={{ accentColor: "#2196F3" }}
                      />
                      {u.username}
                      {u.first_name
                        ? ` — ${u.first_name} ${u.surname ?? ""}`
                        : ""}
                    </label>
                  );
                })}
              </div>
              <p
                style={{
                  fontSize: "0.68rem",
                  color: colors.textTertiary,
                  marginTop: "0.3rem",
                  marginBottom: 0,
                }}
              >
                Select one or more users. Whoever completes the task first will
                automatically close the other users' logs.
              </p>
            </div>
          ) : (
            <AssigneeSearchDropdown
              value={formData.assignee}
              onChange={(v) => handleChange("assignee", v)}
              options={assigneeOptions}
              placeholder={`Select ${nextStep}...`}
              colors={colors}
              inp={inp}
              readOnly={isReturnToEvaluator && !!autoAssignee}
            />
          )}

          {!isReturnToEvaluator &&
            !loadingUsers &&
            assigneeOptions.length === 0 && (
              <p
                style={{
                  fontSize: "0.68rem",
                  color: "#ef4444",
                  marginTop: "0.3rem",
                  marginBottom: 0,
                }}
              >
                ⚠️ No users found in {nextStep} group.
              </p>
            )}
        </div>
      )}

      {/* S&E Statistician assignee (parallel endorsement) */}
      {isParallelSEStatistician && (
        <div>
          <label style={labelStyle}>
            Assign to {SE_STATISTICIAN_STEP}{" "}
            <span style={{ color: "#ef4444" }}>*</span>
          </label>
          {loadingStatisticians ? (
            <div
              style={{
                ...inp,
                color: colors.textTertiary,
              }}
            >
              Loading users...
            </div>
          ) : (
            <AssigneeSearchDropdown
              value={statisticianAssignee}
              onChange={setStatisticianAssignee}
              options={statisticianOptions}
              placeholder={`Select ${SE_STATISTICIAN_STEP}...`}
              colors={colors}
              inp={inp}
            />
          )}
          {!loadingStatisticians && statisticianOptions.length === 0 && (
            <p
              style={{
                fontSize: "0.68rem",
                color: "#ef4444",
                marginTop: "0.3rem",
                marginBottom: 0,
              }}
            >
              ⚠️ No users found in {SE_STATISTICIAN_STEP} group.
            </p>
          )}
        </div>
      )}

      {/* Compliance self-assign notice */}
      {isForCompliance && (
        <div
          style={{
            padding: "0.6rem 0.85rem",
            background: "rgba(16,185,129,0.08)",
            border: "1px solid rgba(16,185,129,0.25)",
            borderRadius: "7px",
            fontSize: "0.75rem",
            color: colors.textSecondary,
          }}
        >
          ✅ Compliance log will be self-assigned to you:{" "}
          <strong>{currentUser?.username}</strong>
        </div>
      )}

      {/* Info box */}
      <div
        style={{
          padding: "0.75rem 1rem",
          background: "rgba(33,150,243,0.06)",
          border: "1px solid rgba(33,150,243,0.2)",
          borderRadius: "7px",
          display: "flex",
          gap: "0.6rem",
          alignItems: "flex-start",
        }}
      >
        <span style={{ fontSize: "0.9rem" }}>ℹ️</span>
        <p
          style={{
            fontSize: "0.75rem",
            color: colors.textSecondary,
            lineHeight: "1.5",
            margin: 0,
          }}
        >
          {infoText}
        </p>
      </div>

      {/* Submit */}
      <button
        onClick={handleSubmit}
        disabled={isSubmitDisabled}
        style={{
          width: "100%",
          padding: "0.7rem",
          background: isSubmitDisabled
            ? "#2196F380"
            : "linear-gradient(135deg, #2196F3, #1976D2)",
          border: "none",
          borderRadius: "8px",
          color: "#fff",
          fontSize: "0.85rem",
          fontWeight: "700",
          cursor: isSubmitDisabled ? "not-allowed" : "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "0.4rem",
          boxShadow: isSubmitDisabled
            ? "none"
            : "0 3px 10px rgba(33,150,243,0.3)",
          transition: "all 0.2s",
        }}
        onMouseEnter={(e) => {
          if (!isSubmitDisabled)
            e.currentTarget.style.transform = "translateY(-1px)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = "none";
        }}
      >
        {loading ? (
          <>
            <span
              style={{
                display: "inline-block",
                width: "13px",
                height: "13px",
                border: "2px solid #ffffff40",
                borderTopColor: "#fff",
                borderRadius: "50%",
                animation: "spin 0.6s linear infinite",
              }}
            />
            Submitting...
          </>
        ) : (
          <>
            ✓ Complete {currentStep}
            {dirtyFields.length > 0
              ? ` + Save ${dirtyFields.length} Edit${dirtyFields.length > 1 ? "s" : ""}`
              : ""}
          </>
        )}
      </button>
    </div>
  );
}
