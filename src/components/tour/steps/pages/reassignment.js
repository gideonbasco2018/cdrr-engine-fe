// src/components/tour/steps/pages/reassignment.js
// "How this page works" for Reassignment / Reroute (pages/ReassignmentPage.jsx).
// Targets are data-tour tags: ag-* in components/assignment/AssignmentTable.jsx,
// rs-* in ReassignAllModal.jsx, ro-* in RerouteAllModal.jsx.
// Rules checked against the page and app/crud/application_logs.py
// get_open_tasks (open task = the latest log of an application whose thread is
// still Open; one DTN = partial match, several = that list).
//
// The Reassign / Reroute popups open only with ticked rows, so the steps after
// those buttons tick the FIRST row (a tick saves nothing) when none is ticked,
// open the popup and walk through it. Neighbouring steps press Close and untick
// the row again; so does closing the walkthrough (reassignmentExit = onExit).
// It never presses Reassign (N) / Reroute (N) and never fills anything in.

import { q, sleep, waitTag, HELP_STEP } from "../shared";

const S_TOOLS = "Tools";
const S_FIND = "Finding tasks";
const S_LIST = "Open tasks";
const S_RS = "Reassign";
const S_RO = "Reroute";

const until = async (test, ms = 3000) => {
  const t0 = performance.now();
  while (performance.now() - t0 < ms) {
    if (test()) return true;
    await sleep(100);
  }
  return test();
};

let tickedByTour = false;
const firstBox = () => document.querySelector('[data-tour="ag-rows"] input[type="checkbox"]');
const anyTicked = () => !!document.querySelector('[data-tour="ag-rows"] input[type="checkbox"]:checked');

// close the popup the walkthrough opened, and untick its row
const closeAll = async () => {
  if (q("rs-head")) q("rs-close")?.click();
  if (q("ro-head")) q("ro-close")?.click();
  await until(() => !q("rs-head") && !q("ro-head"), 1500);
  if (tickedByTour) {
    const box = firstBox();
    if (box?.checked) box.click();
    tickedByTour = false;
  }
};
export const reassignmentExit = closeAll;

// open the Reassign ("rs") or Reroute ("ro") popup; false = skip (no rows)
const openPopup = (pre) => async () => {
  if (q(`${pre}-head`)) return;
  if (q(pre === "rs" ? "ro-head" : "rs-head")) {
    q(pre === "rs" ? "ro-close" : "rs-close")?.click();
    await until(() => !q("rs-head") && !q("ro-head"), 1500);
  }
  if (!anyTicked()) {
    const box = firstBox();
    if (!box) return false;
    box.click();
    tickedByTour = true;
    await until(anyTicked, 1000);
  }
  const btn = q(pre === "rs" ? "ag-reassign" : "ag-reroute");
  if (!btn) return false;
  await until(() => !btn.disabled, 1000);
  btn.click();
  if (!(await until(() => !!q(`${pre}-head`), 2000))) return false;
};

export const REASSIGNMENT_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to Reassignment / Reroute",
    body: "Every open task in one list. Give tasks to someone else, or send them to another step.",
  },
  // ── Tools ──
  {
    target: "ag-check",
    section: S_TOOLS,
    action: "click",
    title: "Check All / Uncheck All",
    body: "Ticks or unticks every task on this page. You can also tick rows one by one.",
    before: closeAll,
  },
  {
    target: "ag-reassign",
    section: S_TOOLS,
    action: "click",
    title: "Reassign",
    body:
      "Gives the ticked tasks to another person, at the same step. The number is " +
      "how many are ticked. Greyed out until you tick at least one.",
    before: closeAll,
  },
  {
    target: "rs-head",
    section: S_RS,
    title: "Reassign All by Task",
    body:
      "The window Reassign opens, with how many tasks you ticked. If none was " +
      "ticked, the walkthrough ticked the first row to show it; nothing is saved.",
    before: openPopup("rs"),
  },
  {
    target: "rs-bulk",
    section: S_RS,
    action: "pick",
    title: "Fill all rows",
    body:
      "Pick a person, a reason or remarks here, then Apply to all to put it on " +
      "every row at once.",
    tips: [
      "Reasons: Evaluator on leave, Workload balancing, Expertise mismatch, Evaluator request, Supervisory directive, Others.",
    ],
    before: openPopup("rs"),
  },
  {
    target: "rs-table",
    section: S_RS,
    action: "pick",
    title: "One row per task",
    body:
      "Who has it now and since when. Fill in Reassigned to and Reason for each " +
      "row (Remarks is optional). The people listed are the ones in that step's group.",
    before: openPopup("rs"),
  },
  {
    target: "rs-buttons",
    section: S_RS,
    action: "click",
    title: "Close or Reassign",
    body:
      "Reassign (N) moves only the rows that have a person and a reason, and keeps " +
      "a record of who, why and when. Close leaves without changing anything.",
    before: openPopup("rs"),
  },
  {
    target: "ag-reroute",
    section: S_TOOLS,
    action: "click",
    title: "Reroute",
    body:
      "Sends the ticked tasks to a different step. The number is how many are " +
      "ticked. Greyed out until you tick at least one.",
    before: closeAll,
  },
  {
    target: "ro-head",
    section: S_RO,
    title: "Re-route All by Task",
    body:
      "The window Reroute opens, with how many tasks you ticked. If none was " +
      "ticked, the walkthrough ticked the first row to show it; nothing is saved.",
    before: openPopup("ro"),
  },
  {
    target: "ro-bulk",
    section: S_RO,
    action: "pick",
    title: "Fill all rows",
    body:
      "Pick a target step, a person, a reason or remarks here, then Apply to all " +
      "to put it on every row at once.",
    tips: [
      "Reasons include Missing documents, Incorrect classification, Additional evaluation needed, Compliance issue, Applicant request and System correction.",
    ],
    before: openPopup("ro"),
  },
  {
    target: "ro-table",
    section: S_RO,
    action: "pick",
    title: "One row per task",
    body:
      "Its current step and person. Fill in Target Step and Reason for each row; " +
      "Assign To is needed when the target step belongs to a group.",
    before: openPopup("ro"),
  },
  {
    target: "ro-buttons",
    section: S_RO,
    action: "click",
    title: "Close or Reroute",
    body:
      "Reroute (N) moves only the rows that are ready, and keeps a record of the " +
      "reason. Close leaves without changing anything.",
    before: openPopup("ro"),
  },
  // ── Finding tasks ──
  {
    target: "ag-step",
    section: S_FIND,
    action: "pick",
    title: "All Steps",
    body: "Show only the open tasks at one step.",
    before: closeAll,
  },
  {
    target: "ag-search",
    section: S_FIND,
    action: "type",
    title: "Search DTN",
    body:
      "Type a DTN, or paste many (comma or new line). One DTN finds any DTN that " +
      "contains it; many find exactly those.",
    tips: ["Press Ctrl+Enter or Search to run it."],
  },
  {
    target: "ag-search-btn",
    section: S_FIND,
    action: "click",
    title: "Search",
    body: "Runs the search. Clear the box and press it again to see every task.",
  },
  // ── Open tasks ──
  {
    target: "ag-columns",
    section: S_LIST,
    title: "Columns",
    body: "DTN, Old RSN, the step it's at, who has it (or Unassigned), when it last changed, and its status.",
    before: waitTag("ag-columns"),
  },
  {
    target: "ag-rows",
    section: S_LIST,
    action: "click",
    title: "One row per open task",
    body: "Each is the latest step of an application that is still open. Tick a row to pick it.",
    tips: ["Changing the page, the step filter or the search clears the ticks."],
  },
  {
    target: "ag-pages",
    section: S_LIST,
    action: "click",
    title: "Pages",
    body: "Pick how many rows to show (10 to 100), type a page number to jump to it, or use ‹ and › to move one page.",
  },
  HELP_STEP,
];
