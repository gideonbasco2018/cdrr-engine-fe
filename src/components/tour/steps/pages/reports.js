// src/components/tour/steps/pages/reports.js
// "How this page works" for the CDRR Reports page (pages/ReportsPage.jsx).
// Targets are data-tour="rp-..." tags in pages/ReportsPage.jsx and
// components/reports/FilterBar.jsx, ReportsDataTable.jsx.
// Rules checked against the page (Quick Filter counts come from
// /main-db/app-types etc. and follow the other Quick Filters only) and
// app/crud/main_db.py (the search box fields).
// The walkthrough opens the Advanced panel and a row's menu to show them; it
// never presses Search, Export or a menu item.

import { q, sleep, waitTag, HELP_STEP } from "../shared";

const S_QUICK = "Quick Filters";
const S_FIND = "Finding records";
const S_TABLE = "The records";

// ── "Show me inside" the Advanced panel (FilterBar.jsx). It is part of the
// page, not a popup, so leaving the walk clicks Advanced again to fold it,
// only when the walkthrough was the one that opened it.
// Shared with Assignment / Queue (assignmentQueue.js): same FilterBar.
const S_ADV = "Advanced filters";
let advOpenedByTour = false;
export const openAdvanced = () => {
  if (q("rp-adv-general")) return;
  q("rp-advanced")?.click();
  advOpenedByTour = true;
};
export const closeAdvanced = () => {
  if (advOpenedByTour && q("rp-adv-general")) q("rp-advanced")?.click();
  advOpenedByTour = false;
};
export const ADVANCED_INSIDE = [
  {
    target: "rp-adv-general",
    section: S_ADV,
    action: "type",
    title: "General Filters",
    body:
      "DTN Number, Entry Type, Est. Category, LTO Company, Brand Name, Generic " +
      "Name, Dosage Form, Type Doc Released, Uploaded By and the Upload Date, " +
      "Date Received Center and Date Released ranges.",
    tips: [
      "∅ No Date beside a date range finds the records with no date there.",
      "Fill in only From or only To to get everything after or before a date.",
    ],
  },
  {
    target: "rp-adv-supply",
    section: S_ADV,
    action: "type",
    title: "Supply Chain Filters",
    body:
      "Manufacturer, Trader, Importer, Distributor and Repacker, each with its " +
      "country. The tag beside the title shows how many are filled in.",
  },
  {
    target: "rp-adv-search",
    section: S_ADV,
    action: "click",
    title: "Apply Filters & Search",
    body:
      "Nothing changes in the table until you press this. The number on it is " +
      "how many filters are filled in.",
  },
];

// ── The Export popup (reports/ExportColumnsModal.jsx, tags ex-*). Shared with
// Assignment / Queue. The steps after the Export button open the popup and
// walk through it; neighbouring steps press its Cancel (closeExport). Never
// presses Export (N columns).
const S_EXPORT = "Export";
export const until = async (test, ms = 3000) => {
  const t0 = performance.now();
  while (performance.now() - t0 < ms) {
    if (test()) return true;
    await sleep(100);
  }
  return test();
};
export const closeExport = async () => {
  if (!q("ex-box")) return;
  q("ex-cancel")?.click();
  await until(() => !q("ex-box"), 1500);
};
// open it from the page's Export button (false = skip: greyed out, 0 records).
// `closeOthers` closes the page's other walkthrough popups first.
const openExportFrom = (buttonKey, closeOthers) => async () => {
  if (!q("ex-box")) {
    if (closeOthers) await closeOthers();
    const btn = q(buttonKey);
    if (!btn || btn.disabled) return false;
    btn.click();
  }
  // wait for the column list to load
  await until(() => !!document.querySelector('[data-tour="ex-groups"] input[type="checkbox"]'), 6000);
};
export const exportPopupSteps = (buttonKey, closeOthers) => {
  const before = openExportFrom(buttonKey, closeOthers);
  return [
    {
      target: "ex-groups",
      section: S_EXPORT,
      action: "click",
      title: "Select columns to include",
      body:
        "Export opens this first. The columns come in groups, with how many each " +
        "has. Tick a group's box to pick or drop the whole group, or tick columns one by one.",
      before,
    },
    {
      target: "ex-picks",
      section: S_EXPORT,
      action: "click",
      title: "Select All / Clear All",
      body:
        "Pick every column, or none. Fewer columns means a faster export; the line " +
        "above shows how many are picked.",
      before,
    },
    {
      target: "ex-buttons",
      section: S_EXPORT,
      action: "click",
      title: "Export or Cancel",
      body:
        "Export (N columns) makes the Excel file with the columns you picked. Cancel " +
        "closes this without exporting.",
      tips: ["Export is greyed out when no column is picked."],
      before,
    },
  ];
};
export const reportsExit = closeExport;

// ── "Show me inside" a row's ⋮ menu (ReportsDataTable.jsx). It closes the
// same way a popup does (a click on the clear layer behind it).
const S_MENU = "Row menu";
const MENU_INSIDE = [
  {
    target: "rp-act-0",
    section: S_MENU,
    action: "click",
    title: "Application Logs",
    body: "Every step the application went through: who held it, when, and its status.",
  },
  {
    target: "rp-act-1",
    section: S_MENU,
    action: "click",
    title: "Application Information",
    body: "All the details of this record in one window.",
  },
  {
    target: "rp-act-2",
    section: S_MENU,
    action: "click",
    title: "Change Log",
    body: "The changes made to this record: old and new values, who changed them and when.",
  },
  {
    target: "rp-act-3",
    section: S_MENU,
    action: "click",
    title: "View Doctrack Details",
    body: "The application's Doctrack record.",
  },
];

export const REPORTS_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to CDRR Reports",
    body: "Every uploaded CDRR record in one table. Filter it, search it, and export what you need.",
  },
  // ── Quick Filters ──
  {
    target: "rp-quick",
    section: S_QUICK,
    action: "click",
    title: "Quick Filters",
    body:
      "Application Type, Classification, Application Status and Processing " +
      "Type, each with how many records it has. Click one to show only those " +
      "in the table; All removes it.",
    tips: [
      "Click a list's title to fold it.",
      "◀ hides the panel. A purple number then shows how many Quick Filters are on.",
    ],
    counted:
      "Each list's numbers follow the other Quick Filters you picked, not the " +
      "search box or Advanced. Picking an Application Type clears Classification " +
      "and Status; picking a Classification clears Status.",
  },
  // ── Top of the page ──
  {
    target: "rp-tabs",
    section: S_QUICK,
    action: "click",
    title: "Processing type tabs",
    body:
      "All Reports, Regular (no processing type) and each processing type, with " +
      "how many records each has. The same as Processing Type in Quick Filters.",
  },
  {
    target: "rp-export",
    section: S_FIND,
    action: "click",
    title: "Export",
    body:
      "Saves every record that matches your filters now (all pages) as an Excel " +
      "file. The number is how many records it will save. It first asks which columns you want.",
    before: closeExport,
  },
  ...exportPopupSteps("rp-export"),
  // ── Finding records ──
  {
    target: "rp-search",
    section: S_FIND,
    action: "type",
    title: "Search",
    before: closeExport,
    body:
      "Type a word to look in LTO Company, Brand Name, Generic Name, " +
      "Registration No., Est. Category, Manufacturer, Classification and " +
      "Processing Type. A number also finds that exact DTN.",
    tips: [
      "Paste many DTNs (one per line or with commas): a green tag shows how many were read. Press Ctrl+Enter or Search.",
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
    target: "rp-head",
    section: S_TABLE,
    title: "Reports Data",
    body: "How many records match everything you picked. A Sorted by tag shows the sort, when there is one.",
    before: waitTag("rp-head"),
  },
  {
    target: "rp-columns",
    section: S_TABLE,
    action: "click",
    title: "Sort by a column",
    body: "Click a column's title to sort by it; click it again to turn the order around.",
    tips: ["The table is wide: scroll it sideways to see every column."],
  },
  {
    target: "rp-rows",
    section: S_TABLE,
    action: "hover",
    title: "One row per record",
    body:
      "Rest the mouse on a row for a moment to see its Application History: " +
      "each step, who held it and how many days it took.",
  },
  {
    target: "rp-row-actions",
    section: S_TABLE,
    action: "click",
    title: "Row menu",
    body:
      "The ⋮ at the end of a row opens its menu: Application Logs, Application " +
      "Information, Change Log and View Doctrack Details.",
    before: waitTag("rp-row-actions"),
    inside: { title: "Row menu", steps: MENU_INSIDE, label: "Show me the menu" },
  },
  {
    target: "rp-pages",
    section: S_TABLE,
    action: "click",
    title: "Pages",
    body: "Pick how many rows to show (10 to 100), type a page number to jump to it, or use ‹ and › to move one page.",
  },
  HELP_STEP,
];
