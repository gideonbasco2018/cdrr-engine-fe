// src/components/tour/steps/monitoring/genericDrugs.js
// "How this page works" for Monitoring → Generic Drugs.
// Targets are data-tour="gd-..." tags in
// components/monitoring/genericDrugs/GenericDrugsView.jsx, and "ge-..." in
// its ExportGenericPdfModal.jsx (walked with "Show me inside").
// The counts, list and Export only show once a generic name is picked; before
// that their steps are left out and the empty box is shown instead.
// Rules checked against app/crud/generic_monitoring.py.

const S_PICK = "Pick generic names";
const S_COUNT = "The counts";
const S_APPS = "The applications";

const exportOff = () =>
  document.querySelector('[data-tour="gd-export"]')?.disabled
    ? "Pick at least one generic name first. Export works once the counts have loaded."
    : null;

// ── "Show me inside": the Export PDF window ──
const S_PDF = "Export PDF report";
const EXPORT_INSIDE = [
  {
    target: "ge-all",
    section: S_PDF,
    action: "click",
    title: "Select all",
    body: "Ticks or unticks every part of the report at once.",
  },
  {
    target: "ge-sec-overview",
    section: S_PDF,
    action: "click",
    title: "KPIs & Status Breakdown",
    body: "The totals: applications, pending, registered (CPR), LOD and other.",
  },
  {
    target: "ge-sec-generics",
    section: S_PDF,
    action: "click",
    title: "Summary per Generic Name",
    body: "The table with one row per generic name you picked.",
  },
  {
    target: "ge-sec-applications",
    section: S_PDF,
    action: "click",
    title: "Applications List",
    body: "Every application of the picked names, as a list in the report.",
  },
  {
    target: "ge-group",
    section: S_PDF,
    action: "pick",
    title: "Applications to list",
    body:
      "Which applications go in that list: all, or only pending, registered " +
      "(CPR), LOD or other. It starts with the group you had open on the page.",
  },
  {
    target: "ge-cancel",
    section: S_PDF,
    action: "click",
    title: "Cancel",
    body: "Closes the window without making a report.",
  },
  {
    target: "ge-generate",
    section: S_PDF,
    action: "click",
    title: "Generate PDF",
    body:
      "Builds the report (A4, always light so it prints well) and downloads " +
      "it. The walkthrough does not press it.",
  },
];

export const GENERIC_DRUGS_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to Generic Drugs",
    body:
      "Pick one or more generic names, for example the cancer drugs, and see " +
      "how many of their applications are pending or registered.",
  },

  // ── Pick generic names ──
  {
    target: "gd-search",
    section: S_PICK,
    action: "type",
    title: "Search a generic name",
    body:
      "Type at least 2 letters of a generic name. Names that contain what you " +
      "typed show below, the most applications first.",
  },
  {
    target: "gd-results",
    section: S_PICK,
    action: "click",
    title: "Tick the ones you want",
    body:
      "Tick a name to add it; untick to take it out. The number on the right " +
      "is how many applications it has.",
    tips: ["Up to 30 names are shown. Type more letters to narrow the list."],
  },
  {
    target: "gd-tickall",
    section: S_PICK,
    action: "click",
    title: "Tick all results",
    body: "Adds every name in the list at once (or takes them all out again).",
  },
  {
    target: "gd-picked",
    section: S_PICK,
    action: "click",
    title: "Your picked names",
    body:
      "Every name you picked. Click ✕ on one to remove it, or Clear all to " +
      "start over.",
    tips: ["Your picks are kept in this browser, so they are still there next time."],
  },
  {
    target: "gd-empty",
    section: S_PICK,
    title: "Nothing picked yet",
    body:
      "Once you tick at least one name above, its counts and applications " +
      "show here.",
  },
  {
    target: "gd-export",
    section: S_PICK,
    action: "click",
    title: "Export PDF",
    body: "Makes a PDF report of the names you picked. You choose what goes in it first.",
    inside: { title: "Export PDF report", steps: EXPORT_INSIDE, unavailable: exportOff },
  },

  // ── The counts ──
  {
    target: "gd-kpis",
    section: S_COUNT,
    title: "Totals",
    body:
      "For all the picked names together, all years: every application, then " +
      "how many are pending, registered (CPR), LOD or other.",
    counted:
      "Pending = status is not COMPLETED. Registered = COMPLETED with Type of " +
      "Doc Released CPR. LOD = COMPLETED with LOD. Other = COMPLETED with any " +
      "other document type (or none).",
  },
  {
    target: "gd-table",
    section: S_COUNT,
    title: "Per generic name",
    body:
      "The same counts for each name you picked, most applications first, " +
      "with the Total at the bottom.",
    counted:
      "Names are matched without regard to spaces at the ends or capital " +
      "letters. Registered counts each CPR released, so a renewal of the same " +
      "product counts again.",
  },

  // ── The applications ──
  {
    target: "gd-groups",
    section: S_APPS,
    action: "click",
    title: "Show a group",
    body:
      "All, Pending, Registered (CPR), LOD or Other: the list below shows " +
      "only that group. The number on each is how many it has.",
  },
  {
    target: "gd-appsearch",
    section: S_APPS,
    action: "type",
    title: "Search the applications",
    body: "Type a DTN, brand, generic name or company to find it in the list.",
  },
  {
    target: "gd-apps",
    section: S_APPS,
    title: "The applications",
    body:
      "One row per application: DTN, generic and brand name, company, dates " +
      "received and released, status and the document released. The most " +
      "recently added to the system come first.",
  },
  {
    target: "gd-pages",
    section: S_APPS,
    action: "click",
    title: "Pages",
    body: "25 applications per page. Use Prev and Next to move between pages.",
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
