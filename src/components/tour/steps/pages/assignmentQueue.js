// src/components/tour/steps/pages/assignmentQueue.js
// "How this page works" for Assignment / Queue (pages/DeckingPage.jsx).
// Targets are data-tour="aq-..." tags in pages/DeckingPage.jsx and
// components/reports/DataTable.jsx, UploadButton.jsx. The search bar is the
// same FilterBar as CDRR Reports, so its rp-... tags and Advanced walk are
// reused from reports.js.
// Rules checked against the page: switching tabs clears the Quick Filters and
// the ticked rows; an Application Type clears Classification and Status; a
// Classification clears Status; Find Duplicates checks the whole database.
// The walkthrough opens the Advanced panel and a row's menu to show them; it
// never ticks a row or presses Export, Upload, Deck or a menu item.
// Export and Download Template: the steps after each button open its popup
// (pressing the button only opens a popup) and walk through it; the step after
// presses Cancel. It never presses Export (N columns) or Yes, Download.
// Closing the walkthrough presses Cancel too (assignmentQueueExit = onExit).

import { q, waitTag, HELP_STEP } from "../shared";
import { ADVANCED_INSIDE, openAdvanced, closeAdvanced, until, closeExport, exportPopupSteps } from "./reports";

const S_TOP = "Tabs and buttons";
const S_TEMPLATE = "Download Template";

// close the Export / Download Template popup if the walkthrough's steps left one open
const closePopups = async () => {
  await closeExport();
  if (q("tp-box")) q("tp-cancel")?.click();
  await until(() => !q("tp-box"), 1500);
};
export const assignmentQueueExit = closePopups;
const openTemplate = async () => {
  if (q("tp-box")) return;
  await closePopups();
  q("aq-template")?.click();
  await until(() => !!q("tp-box"), 2000);
};
const S_FIND = "Finding records";
const S_TABLE = "The records";

// ── "Show me inside" a row's ⋮ menu (DataTable.jsx). The first item depends
// on the tab (Deck Application or Application Log); the walkthrough skips the
// one that is not there. It closes like a popup (the clear layer behind it).
const S_MENU = "Row menu";
const MENU_INSIDE = [
  {
    target: "aq-act-deck",
    section: S_MENU,
    action: "click",
    title: "Deck Application",
    body: "Assign this application to an evaluator. Only in Not Yet Decked.",
  },
  {
    target: "aq-act-applog",
    section: S_MENU,
    action: "click",
    title: "Application Log",
    body: "Every step the application went through: who held it, when, and its status. In Decked and All Reports.",
  },
  {
    target: "aq-act-0",
    section: S_MENU,
    action: "click",
    title: "Change Log",
    body: "The changes made to this record: old and new values, who changed them and when.",
  },
  {
    target: "aq-act-1",
    section: S_MENU,
    action: "click",
    title: "Application Information",
    body: "All the details of this record in one window.",
  },
  {
    target: "aq-act-2",
    section: S_MENU,
    action: "click",
    title: "Doctrack Details",
    body: "The application's Doctrack record.",
  },
  {
    target: "aq-act-3",
    section: S_MENU,
    action: "click",
    title: "Update Application Info",
    body: "Edit this record's details.",
  },
  {
    target: "aq-act-4",
    section: S_MENU,
    action: "click",
    title: "Update based on CPR",
    body: "Fill in this record's details from its CPR.",
  },
];

export const ASSIGNMENT_QUEUE_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to Assignment / Queue",
    body:
      "Uploaded applications wait here to be decked (assigned to an evaluator). " +
      "Find them, deck them, and keep track of the ones already decked.",
  },
  // ── Quick Filters ──
  {
    target: "aq-quick",
    section: S_TOP,
    action: "click",
    title: "Quick Filters",
    body:
      "Application Type, Classification, All Status and Processing Type, each " +
      "with how many records it has. Click one to show only those in the table; " +
      "All removes it.",
    tips: [
      "Click a list's title to fold it.",
      "◀ hides the panel. A purple number then shows how many Quick Filters are on.",
      "The Quick Filters you picked show as tags above the table; ✕ on a tag removes it.",
    ],
    counted:
      "Picking an Application Type clears Classification and Status; picking a " +
      "Classification clears Status.",
  },
  {
    target: "aq-tabs",
    section: S_TOP,
    action: "click",
    title: "Tabs",
    body:
      "All Reports, Not Yet Decked and Decked, with how many records each has.",
    tips: ["Switching tabs clears the Quick Filters and the rows you ticked."],
  },
  {
    target: "aq-export",
    section: S_TOP,
    action: "click",
    title: "Export",
    body:
      "Saves every record that matches your filters now (all pages) as an Excel " +
      "file. The number is how many records it will save. It first asks which columns you want.",
    before: closePopups,
  },
  ...exportPopupSteps("aq-export", closePopups),
  {
    target: "aq-template",
    section: S_TOP,
    action: "click",
    title: "Download Template",
    body: "Gets the Excel template to fill in before uploading. It asks you to confirm first.",
    before: closePopups,
  },
  {
    target: "tp-file",
    section: S_TEMPLATE,
    title: "Download Template?",
    body:
      "The file you get: upload_template.xlsx, the official FDA CDRR upload " +
      "template. Fill it in, then use Upload New Report.",
    before: openTemplate,
  },
  {
    target: "tp-buttons",
    section: S_TEMPLATE,
    action: "click",
    title: "Yes, Download or Cancel",
    body: "Yes, Download saves the file to your computer. Cancel closes this.",
    before: openTemplate,
  },
  {
    target: "aq-upload",
    section: S_TOP,
    action: "click",
    title: "Upload New Report",
    body:
      "Pick a filled-in Excel file. You check it on a confirm screen before it " +
      "uploads. Duplicates are skipped, and rows that fail are listed so you can fix them.",
    before: closePopups,
  },
  // ── Finding records (same bar as CDRR Reports) ──
  {
    target: "rp-search",
    section: S_FIND,
    action: "type",
    title: "Search",
    body:
      "Type a word to look in LTO Company, Brand Name, Generic Name, " +
      "Registration No., Est. Category, Manufacturer, Classification and " +
      "Processing Type. A number also finds that exact DTN.",
    tips: [
      "Paste many DTNs (one per line or with commas): a green tag shows how many were read. Press Ctrl+Enter or Search.",
      "After a paste, a yellow box lists the DTNs not found and the duplicates in your paste.",
    ],
  },
  {
    target: "rp-advanced",
    section: S_FIND,
    action: "click",
    title: "Advanced",
    body:
      "Opens more filters below the search box. The green number on it is how " +
      "many are on now.",
    inside: {
      title: "Advanced filters",
      steps: ADVANCED_INSIDE,
      open: openAdvanced,
      onLeave: closeAdvanced,
      label: "Show me the filters",
    },
  },
  {
    target: "rp-clear",
    section: S_FIND,
    action: "click",
    title: "Clear All",
    body: "Removes the search and every Advanced filter. Shown only when one is set.",
  },
  // ── The records ──
  {
    target: "aq-head",
    section: S_TABLE,
    title: "Data",
    body: "How many records match everything you picked. A Sorted by tag shows the sort, when there is one.",
    before: waitTag("aq-head"),
  },
  {
    target: "aq-dupes",
    section: S_TABLE,
    action: "click",
    title: "Find Duplicates",
    body:
      "Each click moves it: by DTN → by Reg No. → off. Duplicate rows turn " +
      "yellow. It checks the whole database, not just this page.",
    tips: ["Its small panel has Show duplicates only, and ✕ Clear to turn it off."],
  },
  {
    target: "aq-dblclick",
    section: S_TABLE,
    action: "click",
    title: "Double-click",
    body:
      "Pick what double-clicking a row opens: Application Information, Update " +
      "Application Info, Application Log or Doctrack Details.",
    tips: ["Your browser remembers your pick."],
  },
  {
    target: "aq-columns",
    section: S_TABLE,
    action: "click",
    title: "Columns",
    body: "Click a column's title to sort by it; click it again to turn the order around.",
    tips: [
      "The box at the left ticks every row on this page.",
      "The table is wide: scroll it sideways to see every column.",
    ],
  },
  {
    target: "aq-rows",
    section: S_TABLE,
    action: "hover",
    title: "One row per record",
    body:
      "Rest the mouse on a row for a moment to see its Application History: " +
      "each step, who held it and how many days it took.",
    tips: [
      "Tick rows to work on many at once. Add New Task shows at the top, and the " +
        "Data bar shows Generate Transmittal, plus Deck Applications in Not Yet " +
        "Decked, or Close Task (Final) and Cancel Application in Decked and All Reports.",
      "A gray file icon beside Old RSN shows the files uploaded for that DTN.",
    ],
  },
  {
    target: "aq-row-actions",
    section: S_TABLE,
    action: "click",
    title: "Row menu",
    body:
      "The ⋮ at the end of a row opens its menu. What's on it depends on the tab.",
    before: waitTag("aq-row-actions"),
    inside: { title: "Row menu", steps: MENU_INSIDE, label: "Show me the menu" },
  },
  {
    target: "aq-pages",
    section: S_TABLE,
    action: "click",
    title: "Pages",
    body: "Pick how many rows to show (10 to 100), type a page number to jump to it, or use ‹ and › to move one page.",
  },
  HELP_STEP,
];
