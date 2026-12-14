// src/components/tour/steps/gmpQueue.js
// "How this page works" for the FGMP Queue page (pages/GMPQueuePage.jsx).
// Targets are data-tour="gq-..." marks in GMPQueuePage.jsx and
// components/gmp/queue/QueueFilters.jsx, QueueTable.jsx.
// Steps whose part is not on screen are left out (e.g. Duplicates outside
// Per DTN, the buttons that only show after ticking rows).
// Rules checked against app/crud/gmp_record.py (tabs: _decked_subquery;
// Near Deadline / Beyond: _gmp_timeline_level) and the page's
// ALLOWED_UPDATE_INFO_GROUPS.

import { DOCUMENTS_INSIDE, APP_LOG_INSIDE, CHANGE_LOG_INSIDE, DOCTRACK_INSIDE, waitTag } from "./gmpShared";

const S_TOP = "Top of the page";
const S_FIND = "Finding applications";
const S_TABLE = "The list";

// ── "Show me inside" walks: over the popup / menu a step opens ──
// Targets are data-tour marks inside them: gqa-* in GMPQueuePage.jsx's
// AdvancedFilterModal, docs-* in gmp/shared/ApplicationDocumentsPanel.jsx,
// gq-act-<id> on the menu items in gmp/queue/QueueTable.jsx (ActionMenu).

const S_ADV = "Advanced Filters";
const ADVANCED_INSIDE = [
  {
    target: "gqa-step",
    section: S_ADV,
    action: "pick",
    title: "Current Step",
    body: "Only applications whose open task is at this step right now, for example Evaluator or Checker.",
  },
  {
    target: "gqa-holder",
    section: S_ADV,
    action: "pick",
    title: "Held by",
    body:
      "Only applications held by this person right now. Each name shows how " +
      "many they hold; pick a step first to see only the people at that step.",
  },
  {
    target: "gqa-decked-to",
    section: S_ADV,
    action: "pick",
    title: "Decked to (first deck)",
    body:
      "Only applications that were first decked to this person, wherever they " +
      "are now. Each name shows how many; Anyone = no filter.",
    tips: [
      "With a person picked, the Decked Date range below applies to that first deck, and the names' counts follow those dates.",
    ],
    counted:
      "First deck = the earliest Evaluator task of the application. Each " +
      "application counts once, for the person it was first decked to.",
  },
  {
    target: "gqa-rec",
    section: S_ADV,
    action: "pick",
    title: "Recommendation",
    body:
      "Only applications whose latest recommendation is this one (the same as " +
      "the Recommendation column). The numbers follow the step and person you picked.",
  },
  {
    target: "gqa-general",
    section: S_ADV,
    action: "type",
    title: "General filters",
    body:
      "Related DTN, entry type, category, issuance type, LTO company, who " +
      "uploaded it and when, and the Date Received range.",
  },
  {
    target: "gqa-columns",
    section: S_ADV,
    action: "type",
    title: "Column filters",
    body:
      "Type in a box to search one column only, such as Reference No, LTO " +
      "Number, Address, Foreign Manufacturer or Remarks.",
  },
  {
    target: "gqa-dates",
    section: S_ADV,
    action: "pick",
    title: "Date filters",
    body:
      "From-to ranges for Released, End, Date Printed, Compliance Docs and " +
      "Decked Date. Fill in one side only to get everything before or after a date.",
    counted:
      "Decked Date = when the Decker last forwarded the application to the " +
      "Evaluator. With Decked to picked, it is the date of that first deck instead.",
  },
  {
    target: "gqa-reset",
    section: S_ADV,
    action: "click",
    title: "Reset",
    body: "Empties every box in this window, so you can start over.",
  },
  {
    target: "gqa-cancel",
    section: S_ADV,
    action: "click",
    title: "Cancel",
    body: "Closes the window without changing the list.",
  },
  {
    target: "gqa-apply",
    section: S_ADV,
    action: "click",
    title: "Apply Filters & Search",
    body: "Runs the filters. Each one you set shows as a chip above the list, where you can remove it.",
  },
];

// ── The popups the Actions menu opens ──
// dk-* GMPDeckModal.jsx, ai-* GMPApplicationInfoModal.jsx, ua-*
// UpdateAppInfoModal.jsx, ra-* GMPReassignmentModal.jsx, rr-*
// GMPRerouteModal.jsx. The walkthrough only lights up their buttons; it
// never presses Deck, Save, Reopen or Confirm.

const S_DK = "Deck Application";
const DECK_INSIDE = [
  {
    target: "dk-header",
    section: S_DK,
    title: "The application",
    body: "The DTN and establishment of the application you are decking.",
  },
  {
    target: "dk-decker",
    section: S_DK,
    title: "Decker (You)",
    body: "Your name, filled in for you. It cannot be changed.",
  },
  {
    target: "dk-decision",
    section: S_DK,
    action: "pick",
    title: "Decision",
    body:
      "Pick Forwarded to Evaluator. Two more boxes then appear: the Evaluator " +
      "to assign it to, and the Doctrack Remarks.",
  },
  {
    target: "dk-evaluator",
    section: S_DK,
    action: "pick",
    title: "Assign Evaluator",
    body: "Who gets the application next. Only people in the FGMP Evaluator group are listed.",
  },
  {
    target: "dk-remarks",
    section: S_DK,
    action: "type",
    title: "Decker Remarks",
    body: "Optional notes. They are saved in the Application Logs with the Decking step.",
  },
  {
    target: "dk-doctrack",
    section: S_DK,
    action: "type",
    title: "Doctrack Remarks",
    body:
      "What is written to Doctrack (FIS). It is filled in for you; turn the " +
      "switch off only if you already updated FIS yourself.",
  },
  {
    target: "dk-cancel",
    section: S_DK,
    action: "click",
    title: "Cancel",
    body: "Closes the window without decking.",
  },
  {
    target: "dk-submit",
    section: S_DK,
    action: "click",
    title: "Deck Application",
    body:
      "Decks it: the Decking step is closed and the Evaluator's task is made. " +
      "The walkthrough does not press it.",
  },
];

const S_AI = "Application Information";
const APP_INFO_INSIDE = [
  {
    target: "ai-header",
    section: S_AI,
    title: "The application",
    body: "The establishment's name. Everything here is read only, except Reopen.",
    tips: ["Click a section's title to fold it or open it."],
  },
  {
    target: "ai-stats",
    section: S_AI,
    title: "Key facts",
    body: "DTN, status, current step, LTO number, category, transaction type, and aging.",
  },
  {
    target: "ai-establishment",
    section: S_AI,
    title: "Establishment",
    body: "Name, LTO number, category, transaction type, Related DTN and address.",
  },
  {
    target: "ai-reopen",
    section: S_AI,
    action: "click",
    title: "Reopen",
    body:
      "Sends the application back to Decking under a follow-up DTN. You type " +
      "the DTN first; nothing happens until you press Reopen to Decking.",
  },
  {
    target: "ai-manufacturer",
    section: S_AI,
    title: "Foreign Manufacturer",
    body: "The manufacturer's name and address, and the product line.",
  },
  {
    target: "ai-certificate",
    section: S_AI,
    title: "Certificate",
    body: "SECPA number, certificate number, type of issuance, validity and decision.",
  },
  {
    target: "ai-added",
    section: S_AI,
    title: "Added Type of Issuance",
    body: "Other types of issuance added under the same DTN, each with its own reference and certificate numbers.",
    before: waitTag("ai-added"),
  },
  {
    target: "ai-remarks",
    section: S_AI,
    action: "click",
    title: "Remarks",
    body:
      "The application's remarks and the remarks typed at each step. When " +
      "there is more than one, click to see them all.",
  },
  {
    target: "ai-dates",
    section: S_AI,
    title: "Dates & Timeline",
    body: "Date received, released, processed time, end date, timeline, date printed and compliance documents received.",
  },
  {
    target: "ai-nod",
    section: S_AI,
    title: "Notice of Deficiency",
    body: "The dates of the 1st to 5th Notice of Deficiency.",
  },
  {
    target: "ai-workflow",
    section: S_AI,
    title: "Workflow & Upload",
    body: "The current step and evaluator, and who uploaded the application and when.",
  },
  {
    target: "ai-close",
    section: S_AI,
    action: "click",
    title: "Close",
    body: "Closes the window.",
  },
];

const S_UA = "Update App Info";
const UPDATE_INFO_INSIDE = [
  {
    target: "ua-header",
    section: S_UA,
    title: "The application",
    body: "The establishment whose details you are editing.",
  },
  {
    target: "ua-mode",
    section: S_UA,
    title: "Editing",
    body:
      "This changes the application's details only, not its step, status or " +
      "logs. Only the fields you change are saved.",
  },
  {
    target: "ua-left",
    section: S_UA,
    action: "type",
    title: "Details",
    body: "Establishment, Foreign Manufacturer, Certificate and Remarks. Type in any box to change it.",
  },
  {
    target: "ua-right",
    section: S_UA,
    action: "type",
    title: "Dates",
    body: "Dates & Timeline and the Notice of Deficiency dates.",
  },
  {
    target: "ua-close",
    section: S_UA,
    action: "click",
    title: "Close",
    body: "Closes without saving.",
  },
  {
    target: "ua-review",
    section: S_UA,
    action: "click",
    title: "Review Changes",
    body:
      "Lights up once you change something. It first shows each change, old " +
      "and new; nothing is saved until you press Confirm & Save there.",
  },
];

const S_RA = "Application Re-assignment";
const REASSIGN_INSIDE = [
  {
    target: "ra-header",
    section: S_RA,
    title: "The application",
    body: "The DTN of the application you are moving to another person.",
  },
  {
    target: "ra-current",
    section: S_RA,
    title: "Where it is now",
    body: "The step it is at, and who holds it.",
  },
  {
    target: "ra-user",
    section: S_RA,
    action: "pick",
    title: "Assign To",
    body: "The new person. Only people at the same step are listed.",
  },
  {
    target: "ra-reason",
    section: S_RA,
    action: "pick",
    title: "Reason",
    body: "Why it is moved, for example Evaluator on leave or Workload balancing. Required.",
  },
  {
    target: "ra-remarks",
    section: S_RA,
    action: "type",
    title: "Additional Remarks",
    body: "Optional notes about the move.",
  },
  {
    target: "ra-cancel",
    section: S_RA,
    action: "click",
    title: "Cancel",
    body: "Closes without moving it.",
  },
  {
    target: "ra-submit",
    section: S_RA,
    action: "click",
    title: "Confirm Re-assignment",
    body:
      "Moves it to the new person. It lights up once Assign To and Reason are " +
      "filled in. The walkthrough does not press it.",
  },
];

const S_RR = "Application Re-route";
const REROUTE_INSIDE = [
  {
    target: "rr-header",
    section: S_RR,
    title: "The application",
    body: "The DTN of the application you are sending to a different step.",
  },
  {
    target: "rr-current",
    section: S_RR,
    title: "Where it is now",
    body: "The step it is at, and who holds it.",
  },
  {
    target: "rr-strip",
    section: S_RR,
    action: "click",
    title: "Workflow Steps",
    body:
      "Every step in order. Orange = where it is now; blue = where you are " +
      "sending it. Click a step to pick it.",
  },
  {
    target: "rr-target",
    section: S_RR,
    action: "pick",
    title: "Target Step",
    body:
      "The same choice as a list. Sending it to an earlier step shows a " +
      "warning that it may need a supervisor's approval.",
  },
  {
    target: "rr-user",
    section: S_RR,
    action: "pick",
    title: "Assign To",
    body: "Who gets it at the new step. Shown once you pick a step that has a group.",
  },
  {
    target: "rr-reason",
    section: S_RR,
    action: "pick",
    title: "Reason",
    body: "Why it is re-routed, for example Missing documents. Required.",
  },
  {
    target: "rr-remarks",
    section: S_RR,
    action: "type",
    title: "Additional Remarks",
    body: "Optional notes about the re-route.",
  },
  {
    target: "rr-cancel",
    section: S_RR,
    action: "click",
    title: "Cancel",
    body: "Closes without re-routing.",
  },
  {
    target: "rr-submit",
    section: S_RR,
    action: "click",
    title: "Confirm Re-route",
    body:
      "Sends it to the new step. It lights up once everything required is " +
      "filled in. The walkthrough does not press it.",
  },
];

const S_ACT = "Actions";
const ACTIONS_INSIDE = [
  {
    target: "gq-act-deck",
    section: S_ACT,
    action: "click",
    title: "Deck Application",
    body: "Forwards the application to an Evaluator. It can also write the Doctrack log at the same time.",
    tips: ["Only on applications not decked yet."],
    inside: { title: "Deck Application", steps: DECK_INSIDE, label: "Open it" },
  },
  {
    target: "gq-act-app_info",
    section: S_ACT,
    action: "click",
    title: "Application Information",
    body: "Every detail of the application on one screen, read only.",
    inside: { title: "Application Information", steps: APP_INFO_INSIDE, label: "Open it" },
  },
  {
    target: "gq-act-app_log",
    section: S_ACT,
    action: "click",
    title: "Application Logs",
    body: "Each step the application went through, with who handled it and when.",
    inside: { title: "Application Logs", steps: APP_LOG_INSIDE, label: "Open it" },
  },
  {
    target: "gq-act-audit_log",
    section: S_ACT,
    action: "click",
    title: "Field Audit Logs",
    body: "Which fields were changed, from what to what, by whom, when and at which step.",
    inside: { title: "Field Audit Logs", steps: CHANGE_LOG_INSIDE, label: "Open it" },
  },
  {
    target: "gq-act-documents",
    section: S_ACT,
    action: "click",
    title: "Documents",
    body: "The application's files: view them or add new ones (the same as the Documents column).",
    inside: { title: "Documents", steps: DOCUMENTS_INSIDE, label: "Open it" },
  },
  {
    target: "gq-act-doctrack",
    section: S_ACT,
    action: "click",
    title: "Doctrack Details",
    body: "The application's Doctrack record and its history.",
    inside: { title: "Doctrack Details", steps: DOCTRACK_INSIDE, label: "Open it" },
  },
  {
    target: "gq-act-update_info",
    section: S_ACT,
    action: "click",
    title: "Update App Info",
    body: "Edit the application's main details, whatever step it is at.",
    tips: ["For FGMP Decker, Checker, QA Admin, LRD Chief Admin and IT."],
    inside: { title: "Update App Info", steps: UPDATE_INFO_INSIDE, label: "Open it" },
  },
  {
    target: "gq-act-reassign",
    section: S_ACT,
    action: "click",
    title: "Application Re-assignment",
    body: "Moves the application to another person at the same step, for example from one Evaluator to another.",
    tips: ["For FGMP Decker, Checker, QA Admin, LRD Chief Admin and IT."],
    inside: { title: "Re-assignment", steps: REASSIGN_INSIDE, label: "Open it" },
  },
  {
    target: "gq-act-reroute",
    section: S_ACT,
    action: "click",
    title: "Application Re-route",
    body: "Sends the application to a different step of the workflow.",
    tips: ["For FGMP Decker, Checker, QA Admin, LRD Chief Admin and IT."],
    inside: { title: "Re-route", steps: REROUTE_INSIDE, label: "Open it" },
  },
];

export const GMP_QUEUE_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to the FGMP Queue",
    body:
      "Every FGMP application in one list: find them, deck them, and manage " +
      "them from here.",
  },

  // ── Top of the page ──
  {
    target: "gq-tabs",
    section: S_TOP,
    action: "click",
    title: "All Reports, Not Yet Decked, Decked",
    body:
      "Switch between every application, the ones still waiting to be decked, " +
      "and the ones already decked. The number on each tab is how many it holds.",
    counted:
      "Decked = the application log has a Decking step, or the status is " +
      "COMPLETED. Not Yet Decked = no Decking step and not COMPLETED.",
  },
  {
    target: "gq-view",
    section: S_TOP,
    action: "click",
    title: "Per DTN or All References",
    body:
      "Per DTN shows one row per application, with all its reference numbers " +
      "on that row. All References shows every reference number as its own row.",
  },
  {
    target: "gq-template",
    section: S_TOP,
    action: "click",
    title: "Download Template",
    body: "Downloads the Excel file to fill in before uploading new data.",
  },
  {
    target: "gq-upload",
    tryIt: true,
    section: S_TOP,
    action: "click",
    title: "Upload New Data",
    body: "Opens the upload window, where you send a filled-in template to add or update applications.",
  },
  {
    target: "gq-export",
    tryIt: true,
    section: S_TOP,
    action: "click",
    title: "Export",
    body:
      "Exports the applications in the list to Excel. You choose the columns " +
      "first. It follows the tab, search and filters you have set.",
  },

  // ── Finding applications ──
  {
    target: "gq-search",
    section: S_FIND,
    action: "type",
    title: "Search",
    body: "Type anything: a DTN, an establishment, a name. The list updates as you type.",
    tips: [
      "Paste several DTNs at once (one per line or separated by commas) to find them all together.",
      "After pasting, a line under the box tells you which DTNs were found and which were not.",
    ],
  },
  {
    target: "gq-advanced",
    section: S_FIND,
    action: "click",
    title: "Advanced filters",
    body:
      "More ways to narrow the list: date ranges (received, released, decked " +
      "and more), the current step and who holds it, and other fields.",
    inside: { title: "Advanced Filters", steps: ADVANCED_INSIDE },
  },
  {
    target: "gq-quick",
    section: S_FIND,
    action: "click",
    title: "Quick Filters",
    body:
      "One click filters by status, establishment category, transaction type " +
      "or type of issuance. The number next to each is how many match.",
    tips: ["Click ◀ at the top to fold this panel to a thin strip and make room for the list."],
  },
  {
    target: "gq-count",
    section: S_FIND,
    action: "click",
    title: "Record count and active filters",
    body:
      "How many applications match right now, and a chip for every filter " +
      "that is on. Click the × on a chip to remove that filter, or clear them all.",
  },
  {
    target: "gq-duplicates",
    section: S_FIND,
    action: "click",
    title: "Duplicates",
    body:
      "Shows only applications where two of their reference numbers have the " +
      "same Type of Issuance, which usually means a data-entry mistake to fix.",
    tips: ["Only available in the Per DTN view."],
  },
  {
    target: "gq-deadline",
    section: S_FIND,
    action: "click",
    title: "Near Deadline and Beyond",
    body:
      "Shows open applications that are close to, or already past, their " +
      "allowed time. Turn on one or both.",
    tips: ["In the list, these rows are tinted yellow (near) or red (beyond)."],
    counted:
      "Working days (Mon-Fri) from Date Received to today, against the " +
      "application's timeline. With no timeline, PIC/S = 60 and Non-PIC/S = " +
      "153 working days. Near = 80% or more used; Beyond = past 100%. " +
      "Released applications are not counted.",
  },

  // ── The list ──
  {
    target: "gq-dblclick",
    section: S_TABLE,
    action: "pick",
    title: "Double-click",
    body:
      "Choose what opens when you double-click a row: Application " +
      "Information, Application Logs, Field Audit Logs or Doctrack Details.",
  },
  {
    target: "gq-columns",
    section: S_TABLE,
    action: "pick",
    title: "Columns",
    body: "Choose which columns the list shows. Your choice is kept for next time.",
  },
  {
    target: "gq-table",
    section: S_TABLE,
    action: "click",
    title: "The list",
    body: "One row per application (or per reference number in All References).",
    tips: [
      "Click a column name to sort by it; click again to reverse.",
      "Double-click a row to open what you chose under Double-click.",
    ],
  },
  {
    target: "gq-row-docs",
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
    target: "gq-row-actions",
    section: S_TABLE,
    action: "click",
    title: "Actions on each row",
    body:
      "The button at the end of a row opens its menu: Application " +
      "Information, Application Logs, Field Audit Logs, Documents and " +
      "Doctrack Details. On Not Yet Decked it also has Deck Application.",
    tips: [
      "FGMP Decker, Checker, QA Admin, LRD Chief Admin and IT also get Update App Info, Re-assignment and Re-route.",
    ],
    inside: { title: "Actions", steps: ACTIONS_INSIDE, close: "menu", label: "Show me the menu" },
  },
  {
    target: "gq-select",
    section: S_TABLE,
    action: "click",
    title: "Tick rows to work on several at once",
    body:
      "Tick the box on each row you want (or this top box for the whole page). " +
      "Buttons for the ticked rows then appear above the list.",
    tips: [
      "Not Yet Decked: Deck Applications.",
      "All Reports: Generate Transmittal.",
      "All Reports and Decked: Re-assign and Re-route (same people as the row menu), and Close Task (Final).",
    ],
  },
  {
    target: "gq-selected",
    section: S_TABLE,
    action: "click",
    title: "Buttons for the ticked rows",
    body:
      "These act on every row you ticked. Close Task (Final) closes the " +
      "applications for good, so check the list before you use it.",
  },
  {
    target: "gq-pages",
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
