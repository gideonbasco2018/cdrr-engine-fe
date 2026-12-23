// src/components/tour/steps/pages/cprModification.js
// "How this page works" for CPR Modification Services
// (pages/ApplicationCorrectionPage.jsx). The page is 3 screens: DTN lookup →
// "Application Found" popup → the 3-step form. One walkthrough covers them;
// steps whose part isn't showing are left out, so it explains the screen
// you're on. The ? button sits under popups, so it can't be pressed while the
// "Application Found" popup is open; the sample walk below shows it instead.
// Targets are data-tour="cm-..." tags in components/applicationCorrection/
// (DTNEntryScreen, LoadingModal, CorrectionPage, ConfirmDateModal,
// StepIndicator, AllDetails, DeckerDecisionForm, ReviewStep).
// Rules checked against app/crud/cpr_correction.py (verify_dtn: numeric DTN,
// must exist, status must be COMPLETED; verify saves nothing) and ReviewStep
// (submit: Doctrack log if on, new record IN PROGRESS, logs, documents).
//
// Sample steps (user asked, 2026-12-18; they follow Verify as normal steps,
// not a "Show me" option): finds a COMPLETED
// application (read-only list), types its DTN, presses Verify, fills the popup
// with sample values (new DTN 00000000000000), presses Proceed, Next, the date
// popup's Confirm, picks a decision and presses Next to reach Review & Submit.
// None of these save anything — they only move the page along. It NEVER
// presses Confirm & Submit. Going back to the lookup steps, or closing the
// walkthrough (cprModificationExit, passed as TourButton onExit), presses
// Cancel, so the page is back on the empty lookup screen. If the walkthrough is
// opened while you're already in the popup or your own form, the sample steps
// are skipped so your work is never touched.

import { q, qs, sleep, waitFor, HELP_STEP } from "../shared";
import { getUploadReports } from "../../../../api/reports";

const S_LOOKUP = "Find the application";
const S_FORM = "The form";
const S_SAMPLE = "Sample application";

// ── Sample walk helpers ──
const SAMPLE_NEW_DTN = "00000000000000";
const SAMPLE_ENTRY = "CORRECTION";
const SAMPLE_SUBJECT = "Sample subject (walkthrough only, not saved)";
const SAMPLE_DECISION = "For Quality Evaluation";
let sampleDtn = null;
let sampleActive = false; // the walkthrough's sample is on the screen now

// set a box's value the way typing does, so the page sees it
const PROTOS = { INPUT: window.HTMLInputElement, TEXTAREA: window.HTMLTextAreaElement, SELECT: window.HTMLSelectElement };
const setValue = (el, value) => {
  if (!el || el.value === value) return;
  const proto = PROTOS[el.tagName];
  if (!proto) return;
  Object.getOwnPropertyDescriptor(proto.prototype, "value").set.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
};
const click = (key) => {
  const el = q(key);
  if (el && !el.disabled) el.click();
  return !!el;
};
// wait until test() is true (or `ms` passes)
const until = async (test, ms = 3000) => {
  const t0 = performance.now();
  while (performance.now() - t0 < ms) {
    if (test()) return true;
    await sleep(100);
  }
  return test();
};

const inForm = () => !!q("cm-form-head");
const popupOpen = () => !!q("cm-summary");
const formStep = () => (q("cm-review") ? 3 : q("cm-decision") ? 2 : 1);

// close whatever the sample opened and go back to the empty lookup screen
const backToLookup = async () => {
  if (q("cm-date")) click("cm-date-cancel");
  if (inForm()) click("cm-cancel");
  await sleep(150);
  if (q("cm-popup-cancel")) click("cm-popup-cancel");
  if (q("cm-popup-back")) click("cm-popup-back");
  await until(() => !!q("cm-old-dtn"), 3000);
};

// type a DTN on the lookup screen and press Verify; true = found and COMPLETED
const lookUp = async (dtn) => {
  const input = qs('[data-tour="cm-old-dtn"] input');
  if (!input) return false;
  setValue(input, dtn);
  await sleep(80);
  click("cm-verify");
  await until(() => popupOpen() || !!q("cm-popup-back"), 12000);
  return popupOpen();
};

const ensurePopup = async () => {
  if (popupOpen()) return;
  await backToLookup();
  if (!sampleDtn || !(await lookUp(sampleDtn))) throw new Error("no sample");
};

// fill the popup's boxes up to `upto` (1 = new DTN, 2 = + entry type, 3 = + subject)
const fillPopup = async (upto) => {
  await ensurePopup();
  setValue(qs('[data-tour="cm-new-dtn"] input'), SAMPLE_NEW_DTN);
  if (upto >= 2) setValue(qs('[data-tour="cm-entry-type"] select'), SAMPLE_ENTRY);
  if (upto >= 3) setValue(qs('[data-tour="cm-subject"] textarea'), SAMPLE_SUBJECT);
  await sleep(120);
};

// get the form to step n (1-3); moving forward only presses Proceed, Next,
// the date popup's Confirm, and picks a decision — none of them save
const ensureForm = async (n) => {
  if (!inForm()) {
    await fillPopup(3);
    click("cm-proceed");
    if (!(await until(inForm, 12000))) throw new Error("form did not open");
  }
  // the date popup is open (from the step before): forward = Confirm, back = Cancel
  if (q("cm-date")) {
    click(n >= 2 ? "cm-date-ok" : "cm-date-cancel");
    await until(() => !q("cm-date"), 3000);
  }
  for (let guard = 0; guard < 8 && formStep() !== n; guard++) {
    const cur = formStep();
    if (cur > n) {
      click("cm-back");
      await until(() => formStep() < cur, 3000);
    } else if (cur === 1) {
      click("cm-next");
      if (!(await until(() => !!q("cm-date-ok"), 3000))) throw new Error("no date popup");
      click("cm-date-ok");
      await until(() => formStep() === 2, 3000);
    } else {
      // step 2: pick a decision (the page then picks a person at random)
      setValue(qs('[data-tour="cm-decision"] select'), SAMPLE_DECISION);
      // Next works once the person is picked (the list loads first)
      await until(() => {
        if (formStep() === 3) return true;
        click("cm-next");
        return false;
      }, 10000);
    }
  }
  if (formStep() !== n) throw new Error("could not reach step");
  await sleep(150);
};

const startSample = async () => {
  sampleDtn = null;
  let rows = [];
  try {
    const res = await getUploadReports({ page: 1, pageSize: 20, app_status: "COMPLETED" });
    rows = res?.data || [];
  } catch {
    return;
  }
  const picks = rows
    .filter((r) => /^\d+$/.test(String(r.DB_DTN ?? "")) && r.DB_DATE_RECEIVED_CENT && r.DB_DATE_RECEIVED_CENT !== "N/A")
    .slice(0, 4);
  for (const r of picks) {
    if (await lookUp(String(r.DB_DTN))) {
      sampleDtn = String(r.DB_DTN);
      sampleActive = true;
      return;
    }
    await backToLookup();
  }
};

// undo the sample (only if the walkthrough made it)
const endSample = async () => {
  if (!sampleActive) return;
  sampleActive = false;
  await backToLookup();
};
export const cprModificationExit = endSample;

// a sample step's `before`: start the sample from the lookup screen if needed,
// then bring the page to the right screen. false = skip the step (you're in
// your own popup or form, or no sample could be found).
const sample = (fn) => async () => {
  if (!sampleActive) {
    if (!q("cm-old-dtn")) return false;
    await startSample();
    if (!sampleActive) return false;
  }
  await fn();
};
// the steps about your own form: skipped while the sample is showing
const notDuringSample = () => (sampleActive ? false : undefined);

const SAMPLE_STEPS = [
  {
    target: "cm-summary",
    section: S_SAMPLE,
    title: "A sample: Application Found",
    body:
      "Here's what happens next, with a sample. The walkthrough looked up a COMPLETED " +
      "application and pressed Verify. Its DTN, company, product, application type " +
      "and date received show here. Nothing is saved.",
    before: sample(ensurePopup),
  },
  {
    target: "cm-new-dtn",
    section: S_SAMPLE,
    action: "type",
    title: "New DTN",
    body: "The DTN the new record will use. It must be different from the old one. 📋 shows its Doctrack.",
    tips: ["The sample uses 00000000000000, a made-up number."],
    before: sample(() => fillPopup(1)),
  },
  {
    target: "cm-entry-type",
    section: S_SAMPLE,
    action: "pick",
    title: "Entry Type",
    body: "Correction, Reconstruction, Validity Extension, Cancellation of CPR, Surrender due to PAC or Appeal. The form's title follows it.",
    before: sample(() => fillPopup(2)),
  },
  {
    target: "cm-subject",
    section: S_SAMPLE,
    action: "type",
    title: "Subject",
    body: "Required. Copy App Details fills it from the new DTN's Doctrack.",
    before: sample(() => fillPopup(3)),
  },
  {
    target: "cm-proceed",
    section: S_SAMPLE,
    action: "click",
    title: "Proceed to Correction Form",
    body: "Opens the form. Cancel goes back to the lookup.",
    before: sample(() => fillPopup(3)),
  },
  {
    target: "cm-form-head",
    section: S_SAMPLE,
    title: "The form",
    body: "The title follows the Entry Type, with the new DTN below it. Cancel goes back to the lookup; Back goes one step back; Next goes on.",
    before: sample(() => ensureForm(1)),
  },
  {
    target: "cm-steps",
    section: S_SAMPLE,
    title: "3 steps",
    body: "Application Details → Decker Decision → Review & Submit. The lit one is where you are.",
    before: sample(() => ensureForm(1)),
  },
  {
    target: "cm-details",
    section: S_SAMPLE,
    title: "Application Details",
    body: "Everything on the original application. This part is read-only.",
    before: sample(() => ensureForm(1)),
  },
  {
    target: "cm-side",
    section: S_SAMPLE,
    action: "type",
    title: "Subject, Fees and Documents",
    body: "You can still change the Subject here. Fees are shown as they are. Drop files in Supporting Documents (or click it); they upload when you submit.",
    before: sample(() => ensureForm(1)),
  },
  {
    target: "cm-date",
    section: S_SAMPLE,
    action: "pick",
    title: "Confirm Date Received (Central)",
    body: "Next on step 1 asks you to check this date. Change it if the saved one is wrong, then Confirm.",
    before: sample(async () => {
      await ensureForm(1);
      click("cm-next");
      await waitFor("cm-date", 3000);
    }),
  },
  {
    target: "cm-decision",
    section: S_SAMPLE,
    action: "pick",
    title: "Decker Decision",
    body: "Your name is filled in. Pick a decision: someone from that group is picked at random to get it (Auto-assign). Turn Auto-assign off to choose the person yourself.",
    tips: ["Doctrack Remarks fill in by themselves from the decision; you can change them."],
    before: sample(() => ensureForm(2)),
  },
  {
    target: "cm-review",
    section: S_SAMPLE,
    title: "Review & Submit",
    body: "Check everything. Confirm & Submit creates the new record under the new DTN, sends it to the person picked, and uploads the documents. The sample stops here and never presses it.",
    counted: "It also adds a Doctrack log (when that's on) and the activity logs. It can't be undone.",
    before: sample(() => ensureForm(3)),
  },
];

export const CPR_MODIFICATION_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to CPR Modification Services",
    body:
      "Make a new record from a finished application: Correction, Reconstruction, " +
      "Validity Extension, Cancellation of CPR, Surrender due to PAC or Appeal.",
  },
  // ── Screen 1: DTN lookup ──
  {
    target: "cm-old-dtn",
    section: S_LOOKUP,
    action: "type",
    title: "Old DTN",
    body: "Type the DTN of the original application (numbers only).",
    counted: "Only applications with status COMPLETED can be used.",
    before: endSample,
  },
  {
    target: "cm-verify",
    section: S_LOOKUP,
    action: "click",
    title: "Verify and Retrieve Application",
    body:
      "Looks the DTN up. It only checks; nothing is saved. You'll see a message " +
      "if it's not found or not COMPLETED.",
    tips: [
      "When it's found, a popup asks for the NEW DTN, the Entry Type and a Subject, then Proceed opens the form.",
      "The next steps show all of it with a sample.",
    ],
    before: endSample,
  },
  ...SAMPLE_STEPS,
  // ── Screen 3: the form (shown only once you're in it) ──
  {
    target: "cm-form-head",
    section: S_FORM,
    before: notDuringSample,
    action: "click",
    title: "The form",
    body:
      "The title follows the Entry Type you picked, with the new DTN below it. " +
      "Cancel goes back to the lookup; Back goes one step back; Next goes on.",
  },
  {
    target: "cm-steps",
    section: S_FORM,
    before: notDuringSample,
    title: "3 steps",
    body: "Application Details → Decker Decision → Review & Submit. The lit one is where you are.",
  },
  {
    target: "cm-details",
    section: S_FORM,
    before: notDuringSample,
    title: "Application Details",
    body: "Everything on the original application. This part is read-only.",
    tips: ["On step 1, Next first asks you to confirm the Date Received (Central)."],
  },
  {
    target: "cm-side",
    section: S_FORM,
    before: notDuringSample,
    action: "type",
    title: "Subject, Fees and Documents",
    body:
      "You can still change the Subject here. Fees are shown as they are. Drop " +
      "files in Supporting Documents (or click it) to add them; they upload when you submit.",
  },
  {
    target: "cm-decision",
    section: S_FORM,
    before: notDuringSample,
    action: "pick",
    title: "Decker Decision",
    body:
      "Your name is filled in. Pick a decision: someone from that group is picked " +
      "at random to get it (Auto-assign). Turn Auto-assign off to choose the " +
      "person yourself. Add remarks if needed.",
    tips: ["Doctrack Remarks fill in by themselves from the decision; you can change them."],
  },
  {
    target: "cm-review",
    section: S_FORM,
    before: notDuringSample,
    title: "Review & Submit",
    body:
      "Check everything. Confirm & Submit creates the new record under the new " +
      "DTN, sends it to the person you picked, and uploads the documents.",
    counted:
      "It also adds a Doctrack log (when that's on) and the activity logs. It " +
      "can't be undone.",
  },
  HELP_STEP,
];
