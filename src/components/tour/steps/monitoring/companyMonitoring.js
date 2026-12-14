// src/components/tour/steps/monitoring/companyMonitoring.js
// "How this page works" for Monitoring → Company Monitoring (tab key
// companymonitoring). Targets are data-tour="cm-..." tags in
// components/monitoring/companyMonitoring/CompanyMonitoringView.jsx,
// "ck-..." in KpiRecordsModal.jsx (the list behind a tile) and "ce-..." in
// CompanyExportPdfModal.jsx.
// The numbers only show once a company is picked; before that their steps
// are left out and the empty box is shown instead.
// Rules checked against app/crud/company_monitoring.py.

const S_PICK = "Pick companies";
const S_NUM = "The numbers";
const S_MORE = "Evaluators and applications";

const q = (sel) => document.querySelector(sel);
// the first tile that opens a list (Received first)
const firstTile = () =>
  ["received", "processed", "open", "within", "beyond", "tat"]
    .map((k) => q(`[data-tour="cm-kpi-${k}"][title]`))
    .find(Boolean) || null;
const openFirstTile = () => firstTile()?.click();
const noTile = () =>
  firstTile() ? null : "No applications for these companies and dates, so there is no list to open.";
const exportOff = () =>
  q('[data-tour="cm-export"]')?.disabled ? "The report can be made once the numbers have loaded." : null;

// ── The sample company: the walkthrough picks one so the body can be shown ──
// It does what a user would do: types "INC" in the search, ticks the first
// company in the list (the search puts the most applications first) and
// presses "Show 1 selected". Leaving the walk presses Clear again, but only
// if the walkthrough picked it. Nothing is saved (the page keeps no picks).
let pickedSample = false;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const waitSel = async (sel, ms) => {
  const t0 = performance.now();
  while (performance.now() - t0 < ms) {
    const el = q(sel);
    if (el) return el;
    await sleep(120);
  }
  return null;
};
const pickSample = async () => {
  pickedSample = false;
  if (q('[data-tour="cm-picked"]')) return; // companies already picked: use them
  const input = q('[data-tour="cm-search"]');
  if (!input) return;
  input.focus();
  // set the value the way typing does, so the page sees it
  const setValue = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  setValue.call(input, "INC");
  input.dispatchEvent(new Event("input", { bubbles: true }));
  const box = await waitSel('[data-tour="cm-sugs"] input[type="checkbox"]', 8000);
  if (!box) return;
  box.click();
  await sleep(150);
  const apply = q('[data-tour="cm-apply"]');
  if (!apply || apply.disabled) return;
  apply.click();
  pickedSample = true;
};
const clearSample = async () => {
  if (pickedSample) q('[data-tour="cm-clear"]')?.click();
  pickedSample = false;
};

// ── "Open a list": the applications behind a tile ──
const S_LIST = "The list";
const LIST_INSIDE = [
  {
    target: "ck-header",
    section: S_LIST,
    title: "What this list is",
    body: "Which tile you opened, for which companies and dates, and how many applications.",
  },
  {
    target: "ck-graph",
    section: S_LIST,
    action: "click",
    title: "The graph",
    body:
      "Received vs released (and still open), released by document type, and " +
      "within vs beyond the charter. Click a bar to show only those in the table.",
  },
  {
    target: "ck-filters",
    section: S_LIST,
    action: "pick",
    title: "Search and filters",
    body:
      "Search a DTN or drug, and narrow by status (released or still open), " +
      "document type or result (within or beyond the charter).",
  },
  {
    target: "ck-table",
    section: S_LIST,
    title: "The applications",
    body: "One row per application, with its dates, TAT, charter result and evaluator.",
  },
  {
    target: "ck-dtn",
    section: S_LIST,
    action: "click",
    title: "The DTN",
    body: "Click a DTN to see its Doctrack details.",
  },
  {
    target: "ck-actions",
    section: S_LIST,
    action: "click",
    title: "Actions",
    body: "Opens the full record or the application's logs.",
  },
  {
    target: "ck-pages",
    section: S_LIST,
    action: "click",
    title: "Pages",
    body: "How many there are, and Prev / Next.",
  },
  {
    target: "ck-close",
    section: S_LIST,
    action: "click",
    title: "Close",
    body: "Closes the list. Esc does the same.",
  },
];

// ── "Show me inside": the Export PDF window ──
const S_PDF = "Export PDF report";
const EXPORT_INSIDE = [
  {
    target: "ce-all",
    section: S_PDF,
    action: "click",
    title: "Select all",
    body: "Ticks or unticks every part of the report.",
  },
  {
    target: "ce-sec-overview",
    section: S_PDF,
    action: "click",
    title: "KPIs & TAT formula",
    body: "The tiles and how the TAT is worked out.",
  },
  {
    target: "ce-sec-periods",
    section: S_PDF,
    action: "click",
    title: "Received vs Processed",
    body: "The chart and the per month / per year table.",
  },
  {
    target: "ce-sec-evaluators",
    section: S_PDF,
    action: "click",
    title: "Evaluators",
    body: "The evaluators table.",
  },
  {
    target: "ce-sec-applications",
    section: S_PDF,
    action: "click",
    title: "Applications",
    body: "Every application on all pages, with its TAT.",
  },
  {
    target: "ce-cancel",
    section: S_PDF,
    action: "click",
    title: "Cancel",
    body: "Closes the window without making a report.",
  },
  {
    target: "ce-generate",
    section: S_PDF,
    action: "click",
    title: "Generate PDF",
    body:
      "Builds the report with the current filters (always light so it prints " +
      "well) and downloads it. The walkthrough does not press it.",
  },
];

const BODY_STEPS = [
  // ── The numbers ──
  {
    target: "cm-kpis",
    section: S_NUM,
    action: "click",
    title: "The tiles",
    body:
      "Received, Processed, Still open, Avg TAT, Within charter and Beyond " +
      "charter. Click a tile to see its applications.",
    counted:
      "Processed = COMPLETED with a valid Date Released. Still open = " +
      "received in the period and not released yet. TAT = working days " +
      "(Mon–Fri) from Date Received to Date Released; the day received is " +
      "not counted. Within = TAT at or under the application's Citizen's " +
      "Charter timeline; Beyond = over it.",
    inside: {
      title: "The list",
      steps: LIST_INSIDE,
      open: openFirstTile,
      label: "Open a list",
      unavailable: noTile,
    },
  },
  {
    target: "cm-export",
    section: S_NUM,
    action: "click",
    title: "Export PDF",
    body: "Makes a PDF report of these companies. You choose what goes in it first.",
    inside: { title: "Export PDF report", steps: EXPORT_INSIDE, unavailable: exportOff },
  },
  {
    target: "cm-period",
    section: S_NUM,
    action: "click",
    title: "Per month or per year",
    body:
      "A chart and a table per month (one year picked) or per year. Click a " +
      "Received number to see those applications, or a released count to see their document types.",
  },
  {
    target: "cm-view",
    section: S_NUM,
    action: "click",
    title: "Guide, By Received, By Released",
    body:
      "By Received: of the applications received in each period, how many " +
      "got released (at any date). By Released: how many were released in " +
      "each period, whenever they came in. ⓘ Guide explains the numbers.",
  },

  // ── Evaluators and applications ──
  {
    target: "cm-evals",
    section: S_MORE,
    action: "click",
    title: "Evaluators",
    body:
      "Each Quality Evaluation evaluator, with how many applications and " +
      "their average TAT. Click one to show only theirs in the list below.",
    counted:
      "The evaluator = the latest user on the Quality Evaluation step (the " +
      "same rule as Top Applicants).",
  },
  {
    target: "cm-appsearch",
    section: S_MORE,
    action: "type",
    title: "Search the applications",
    body: "Type a DTN or a drug name.",
  },
  {
    target: "cm-sort",
    section: S_MORE,
    action: "pick",
    title: "Sort",
    body: "Newest received first, or longest TAT first.",
  },
  {
    target: "cm-apps",
    section: S_MORE,
    title: "The applications",
    body:
      "Each application with its dates, TAT (to today if not released yet), " +
      "charter timeline, result and evaluator.",
  },
  {
    target: "cm-pages",
    section: S_MORE,
    title: "Pages",
    body: "25 per page. Use Prev and Next to move between pages.",
  },

];

// "Show me with a sample company": the picked company, then the body
const SAMPLE_INSIDE = [
  {
    target: "cm-picked",
    section: S_PICK,
    title: "A sample company",
    body:
      "The walkthrough picked the company with the most applications that has " +
      "INC in its name, so you can see the numbers. It is removed again when you leave this part.",
  },
  ...BODY_STEPS,
];

export const COMPANY_MONITORING_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to Company Monitoring",
    body:
      "Pick one or more companies and see what was received, what was " +
      "processed, how long each application took, and who evaluated it.",
  },

  // ── Pick companies ──
  {
    target: "cm-search",
    section: S_PICK,
    action: "type",
    title: "Search a company",
    body: "Type at least 2 letters of the company name, then pick from the list.",
    tips: [
      "If you pick names that differ only by spelling, capital letters or punctuation, you are asked whether they are the same company. Same = counted as one.",
    ],
    inside: {
      title: "Sample company",
      steps: SAMPLE_INSIDE,
      open: pickSample,
      onLeave: clearSample,
      waitMs: 15000, // searching and loading the numbers can take a while
      label: "Show me with a sample company",
      // a company is already picked: its numbers are walked in the next steps
      unavailable: () =>
        q('[data-tour="cm-picked"]')
          ? "You already picked a company, so its numbers are shown in the next steps."
          : null,
      failText: "No company with INC in its name was found, so there is nothing to show. Pick a company yourself, then open the walkthrough again.",
    },
  },
  {
    target: "cm-filters",
    section: S_PICK,
    action: "pick",
    title: "Years and month",
    body:
      "Pick one or more years. With exactly one year you can also pick a " +
      "month. Clear removes the companies and starts over.",
  },
  {
    target: "cm-picked",
    section: S_PICK,
    action: "click",
    title: "Your companies",
    body:
      "Every company you picked. A combined one shows how many spellings it " +
      "covers (point at it to see them). Click ✕ to remove one.",
  },
  {
    target: "cm-empty",
    section: S_PICK,
    title: "Nothing picked yet",
    body: "Once you pick a company above, its numbers show here.",
  },

  // the body: shown straight away when a company is already picked
  ...BODY_STEPS,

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
