// src/components/tour/steps/gmpTasks.js
// "How this page works" for the FGMP Tasks page (pages/GMPTasksPage.jsx).
// Targets are data-tour="gt-..." marks in GMPTasksPage.jsx,
// components/gmp/tasks/TasksTable.jsx and GMPPostEvalStrip.jsx; "gq-quick"
// is the shared Quick Filters panel (gmp/queue/QueueFilters.jsx); "docs-..."
// the shared documents panel; "wf-..." the task window (WorkflowModal.jsx).
// The popups each action opens are walked too (shared walks in gmpShared.js).
// Steps whose part is not on screen are left out (e.g. My Tasks / Unclaimed
// only on OD Receiving and OD Releasing, New / From Checker only on
// Evaluator and Checker).
// Rules checked against GMPTasksPage.jsx (taskOriginKind, claimable steps,
// GMP_BULK_ENDORSE_CONFIG) and, for Near Deadline / Beyond, the same rule as
// the FGMP Queue (app/crud/gmp_record.py _gmp_timeline_level).

import { DOCUMENTS_INSIDE, APP_LOG_INSIDE, CHANGE_LOG_INSIDE, DOCTRACK_INSIDE } from "./gmpShared";

const S_TOP = "Top of the page";
const S_FIND = "Finding tasks";
const S_TABLE = "Your tasks";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const q = (key) => document.querySelector(`[data-tour="${key}"]`);

// ── The task window: open the first task, and move it to step n (1-4) ──
// Opening = a double-click on the first row (the same as doing it by hand).
// Moving = pressing the window's own Next / Back; nothing is saved by that.
// On Unclaimed the page does not open a task (claim it first), so the
// walkthrough says so instead of offering to open one.
const notClaimed = () =>
  document.querySelector('[data-tour="gt-table"][data-unclaimed]')
    ? "This task isn't yours yet, so it can't be opened. Claim it first, or open the walkthrough on My Tasks."
    : null;

const openFirstTask = () =>
  q("gt-row-first")?.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true }));
async function wfGoTo(n) {
  for (let k = 0; k < 6; k++) {
    const cur = Number(q("wf-step-no")?.dataset.step || 0);
    if (!cur || cur === n) break;
    const btn = q(cur < n ? "wf-next" : "wf-back");
    if (!btn) break;
    btn.click();
    await sleep(260);
  }
  await sleep(120); // let the step draw
}

const S_WF = "The task window";
const TASK_INSIDE = [
  {
    target: "wf-header",
    section: S_WF,
    title: "The application",
    body: "The step you are working on, and the application's DTN and reference number.",
    before: () => wfGoTo(1),
  },
  {
    target: "wf-fullscreen",
    section: S_WF,
    action: "click",
    title: "Full screen",
    body: "Makes the window fill the screen; click again to make it smaller.",
  },
  {
    target: "wf-close",
    section: S_WF,
    action: "click",
    title: "Close",
    body: "Closes the window. Anything you typed is kept as a draft and comes back when you open the task again.",
  },
  {
    target: "wf-steps",
    section: S_WF,
    title: "The four steps",
    body:
      "Details, Documents, Logs and Action. Go through them in order with " +
      "Next; you send the task on in the last one.",
  },
  {
    target: "wf-body-1",
    section: S_WF,
    title: "1 · Details",
    body:
      "The application's information. Fix or fill in fields here; changes " +
      "are saved when you press Submit in the last step.",
    before: () => wfGoTo(1),
  },
  {
    target: "wf-next",
    section: S_WF,
    action: "click",
    title: "Next and Back",
    body: "Move between the four steps. The middle of this bar says which step you are on.",
  },
  {
    target: "docs-drop",
    section: S_WF,
    action: "click",
    title: "2 · Documents",
    body:
      "Add files for this application (drop them here or click), and see the " +
      "ones already uploaded. The same as the Documents column.",
    before: () => wfGoTo(2),
  },
  {
    target: "docs-list",
    section: S_WF,
    action: "click",
    title: "The files",
    body: "Every file of this application, grouped by category. Click one to see it on the right.",
    before: () => wfGoTo(2),
  },
  {
    target: "wf-body-3",
    section: S_WF,
    title: "3 · Logs",
    body: "Every step the application went through, with who handled it, when, and their remarks.",
    before: () => wfGoTo(3),
  },
  {
    target: "wf-action",
    section: S_WF,
    action: "pick",
    title: "4 · Action",
    body:
      "Choose what happens next: forward, return, or your decision. The " +
      "boxes below change with what you pick (for example who to assign it to).",
    before: () => wfGoTo(4),
  },
  {
    target: "wf-remarks",
    section: S_WF,
    action: "type",
    title: "Remarks",
    body: "Optional notes. They are saved in the Application Logs with this step.",
    before: () => wfGoTo(4),
  },
  {
    target: "wf-doctrack",
    section: S_WF,
    action: "type",
    title: "Doctrack Remarks",
    body:
      "What is written to Doctrack (FIS) for this step. Turn the switch off " +
      "only if you already updated FIS yourself.",
    before: () => wfGoTo(4),
  },
  {
    target: "wf-submit",
    section: S_WF,
    action: "click",
    title: "Submit",
    body:
      "Sends the task on and saves your changes. The walkthrough does not " +
      "press it; when you are ready, you do.",
    before: () => wfGoTo(4),
  },
];

const S_ACT = "Actions";
const ACTIONS_INSIDE = [
  {
    target: "gt-act-view_details",
    section: S_ACT,
    action: "click",
    title: "View Details",
    body: "Opens the task window (the same as double-clicking the row) to work on it.",
    inside: { title: "Task window", steps: TASK_INSIDE, label: "Open it", unavailable: notClaimed },
  },
  {
    target: "gt-act-documents",
    section: S_ACT,
    action: "click",
    title: "Documents",
    body: "The application's files: view them or add new ones (the same as the Documents column).",
    inside: { title: "Documents", steps: DOCUMENTS_INSIDE, label: "Open it" },
  },
  {
    target: "gt-act-app_logs",
    section: S_ACT,
    action: "click",
    title: "Application Logs",
    body: "Each step the application went through, with who handled it and when.",
    inside: { title: "Application Logs", steps: APP_LOG_INSIDE, label: "Open it" },
  },
  {
    target: "gt-act-change_log",
    section: S_ACT,
    action: "click",
    title: "Change Log",
    body: "Which fields were changed, from what to what, by whom, when and at which step.",
    inside: { title: "Change Log", steps: CHANGE_LOG_INSIDE, label: "Open it" },
  },
  {
    target: "gt-act-doctrack",
    section: S_ACT,
    action: "click",
    title: "View Doctrack Details",
    body: "The application's Doctrack record and its history.",
    inside: { title: "Doctrack Details", steps: DOCTRACK_INSIDE, label: "Open it" },
  },
];

export const GMP_TASKS_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to FGMP Tasks",
    body: "The FGMP applications waiting for you, one tab per step you work on.",
  },

  // ── Top of the page ──
  {
    target: "gt-tabs",
    section: S_TOP,
    action: "click",
    title: "Step tabs",
    body:
      "One tab for each step you work on, with how many tasks you have there. " +
      "A yellow 🕓 number means unclaimed tasks you can take; a red dot on " +
      "Compliance means something is overdue.",
  },
  {
    target: "gt-posteval",
    section: S_TOP,
    action: "hover",
    title: "Post-Evaluation Status",
    body:
      "What happened to applications after you: how many were returned to " +
      "you, moved forward, or released. Point at a pill to see it per step.",
    tips: [
      "Click Returned to me to show only those tasks in your list.",
      "Click Moved forward, Released or See all to open the full list.",
    ],
  },
  {
    target: "gt-claim",
    section: S_TOP,
    action: "click",
    title: "My Tasks and Unclaimed",
    body:
      "My Tasks are yours. Unclaimed tasks wait for anyone in your group: " +
      "tick the ones you will take and press Claim Selected. You can open a " +
      "task once you have claimed it.",
  },

  // ── Finding tasks ──
  {
    target: "gt-search",
    section: S_FIND,
    action: "type",
    title: "Search",
    body: "Type anything: a DTN, an establishment, a name. The list updates as you type.",
    tips: [
      "Paste several DTNs at once (one per line or separated by commas) to find them all together.",
      "If a DTN is in another of your tabs, you are told which one.",
    ],
  },
  {
    target: "gt-sender",
    section: S_FIND,
    action: "type",
    title: "Search sender",
    body: "Only the tasks sent to you by this person.",
  },
  {
    target: "gt-starred",
    section: S_FIND,
    action: "click",
    title: "Starred",
    body: "Only the tasks you starred. Star a task with the ☆ at the start of its row.",
  },
  {
    target: "gt-deadline",
    section: S_FIND,
    action: "click",
    title: "Near Deadline and Beyond",
    body:
      "Only open tasks close to, or already past, their allowed time. Turn on " +
      "one or both.",
    tips: ["In the list, these rows are tinted yellow (near) or red (beyond)."],
    counted:
      "Working days (Mon-Fri) from Date Received to today, against the " +
      "application's timeline. With no timeline, PIC/S = 60 and Non-PIC/S = " +
      "153 working days. Near = 80% or more used; Beyond = past 100%.",
  },
  {
    target: "gt-origin",
    section: S_FIND,
    action: "click",
    title: "New or sent back",
    body:
      "Evaluator: New = straight from Decking; From Checker = the Checker " +
      "returned it for rework. Checker: New = first time checking; " +
      "Re-submitted = the Evaluator sent it back after you returned it.",
  },
  {
    target: "gq-quick",
    section: S_FIND,
    action: "click",
    title: "Quick Filters",
    body:
      "One click filters by status, category, transaction type, type of " +
      "issuance or recommendation. The number next to each is how many match.",
    tips: ["Click ◀ at the top to fold this panel to a thin strip and make room for the list."],
  },
  {
    target: "gt-count",
    section: S_FIND,
    action: "click",
    title: "Task count and active filters",
    body:
      "How many tasks match right now, and a chip for every Quick Filter that " +
      "is on. Click the × on a chip to remove it, or Clear all.",
  },
  {
    target: "gt-columns",
    section: S_TABLE,
    action: "pick",
    title: "Columns",
    body: "Choose which columns the list shows. Your choice is kept for next time.",
  },

  // ── Your tasks ──
  {
    target: "gt-table",
    section: S_TABLE,
    action: "click",
    title: "Your tasks",
    body:
      "One row per task. Double-click a row to open the task and work on it.",
    tips: ["Click a column name to sort by it; click again to reverse."],
    inside: { title: "Task window", steps: TASK_INSIDE, open: openFirstTask, label: "Open a task", unavailable: notClaimed },
  },
  {
    target: "gt-star",
    section: S_TABLE,
    action: "click",
    title: "Star",
    body: "Click ☆ to star a task you want to find again quickly; use Starred above to show only those.",
  },
  {
    target: "gt-row-docs",
    section: S_TABLE,
    action: "click",
    title: "Documents",
    body:
      "The file icon shows how many files are uploaded for the application " +
      "(the number on its corner). A dimmed icon with no number means none yet.",
    tips: ["Click it to open the Documents window: view the files, or add one."],
    inside: { title: "Documents", steps: DOCUMENTS_INSIDE },
  },
  {
    target: "gt-row-actions",
    section: S_TABLE,
    action: "click",
    title: "Actions on each row",
    body:
      "The button at the end of a row opens its menu: View Details, " +
      "Documents, Application Logs, Change Log and Doctrack Details.",
    inside: { title: "Actions", steps: ACTIONS_INSIDE, close: "menu", label: "Show me the menu" },
  },
  {
    target: "gt-select",
    section: S_TABLE,
    action: "click",
    title: "Tick tasks to work on several at once",
    body:
      "Tick the box on each task you want (or this top box for all). Buttons " +
      "for the ticked tasks then appear next to the search.",
    tips: [
      "Every tab: Generate Transmittal.",
      "Unclaimed: Claim Selected.",
      "Checker, QA Admin, LRD Chief Admin, OD Receiving and Signature Facilitator: Endorse Selected. OD Releasing: Release (End Task).",
      "Decking: Bulk Deck to Evaluator.",
    ],
  },
  {
    target: "gt-selected",
    section: S_TABLE,
    action: "click",
    title: "Ticked tasks",
    body: "How many tasks you ticked, and the buttons that act on all of them. Click ✕ to untick them all.",
  },
  {
    target: "gt-pages",
    section: S_TABLE,
    action: "pick",
    title: "Pages",
    body: "Choose how many rows to show per page, and move between pages.",
  },

  {
    target: "tour-button",
    section: "Help",
    title: "Open this walkthrough again",
    body: "Use this button any time you need a reminder.",
    tips: [
      "In the way? Drag it up to the top-right corner, or back down. It stays where you put it.",
      "Don't need it? Rest the mouse on it for 1 second, then click the small × to hide it on this page until you log in again.",
    ],
  },
];
