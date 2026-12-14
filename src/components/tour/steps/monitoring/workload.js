// src/components/tour/steps/monitoring/workload.js
// "How this page works" for Monitoring → Workload (tab key evalapptypes).
// Targets are data-tour="wl-..." tags in
// components/monitoring/evaluatorAppTypes/UnitDailyActivity.jsx, and
// "wr-..." in its WorkloadRecordsModal.jsx (walked with "Show me inside").
// Rules checked against app/crud/monitoring.py (get_evaluator_daily_activity).

const S_SET = "Choose what to see";
const S_SUM = "The numbers";
const S_TABLES = "The tables";

// the first number in the tables that opens a list of applications
const firstNumber = () =>
  document.querySelector('[data-tour="wl-num"]') ||
  document.querySelector('[data-tour="wl-members"] [title="Click to view applications"]') ||
  document.querySelector('[data-tour="wl-grid"] [title="Click to view applications"]');
const openFirstNumber = () => firstNumber()?.click();
const noNumber = () =>
  firstNumber() ? null : "No applications in this period, so there is no list to open. Pick another period first.";

// ── "Show me inside": the list of applications behind a number ──
const S_LIST = "The applications list";
const LIST_INSIDE = [
  {
    target: "wr-header",
    section: S_LIST,
    title: "What this list is",
    body:
      "Who, Decked or Tasks done, which period and which step, and how many " +
      "applications are in the list.",
    tips: [
      "In a Tasks done list, the status is the application's status today: a task can be done while the application is still in progress.",
    ],
  },
  {
    target: "wr-search",
    section: S_LIST,
    action: "type",
    title: "Search DTN",
    body: "Type a DTN to find it in the list.",
  },
  {
    target: "wr-filters",
    section: S_LIST,
    action: "click",
    title: "Status and Doc Type",
    body:
      "Click a status to show only those (the number is how many). Pick a " +
      "document type on the right. Clear puts everything back.",
  },
  {
    target: "wr-dates",
    section: S_LIST,
    action: "pick",
    title: "Date ranges",
    body: "Show only applications received, or released, between two dates.",
  },
  {
    target: "wr-table",
    section: S_LIST,
    title: "The applications",
    body:
      "One row per application: who had it, the step, the date it was decked " +
      "and the date it was done, the received and released dates, status and product.",
  },
  {
    target: "wr-dtn",
    section: S_LIST,
    action: "click",
    title: "The DTN",
    body: "Click a DTN to see its Doctrack details.",
  },
  {
    target: "wr-actions",
    section: S_LIST,
    action: "click",
    title: "Actions",
    body: "Opens View Details (the full record) or View Application Logs (every step it went through).",
  },
  {
    target: "wr-pages",
    section: S_LIST,
    action: "click",
    title: "Pages",
    body: "How many there are, and Prev / Next to move between pages.",
  },
  {
    target: "wr-export",
    section: S_LIST,
    action: "click",
    title: "Export Excel",
    body: "Downloads the list as it is filtered now as an Excel file.",
  },
  {
    target: "wr-close",
    section: S_LIST,
    action: "click",
    title: "Close",
    body: "Closes the list. Esc does the same.",
  },
];

export const WORKLOAD_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to Workload",
    body:
      "How many tasks were decked to each unit and person, and how many they " +
      "finished, per day, month or year.",
  },

  // ── Choose what to see ──
  {
    target: "wl-step",
    section: S_SET,
    action: "pick",
    title: "Step",
    body:
      "Which step to count, for example Quality Evaluation (the default) or " +
      "Checking. All steps counts every step.",
    counted:
      "With All steps, an application that went through two steps counts " +
      "once for each step.",
  },
  {
    target: "wl-filters",
    section: S_SET,
    action: "click",
    title: "Per Day, Per Month or Per Year",
    body:
      "Per Day shows the days of the month you pick, Per Month the months of " +
      "the year you pick, Per Year every year.",
    tips: ["Per Day: weekends with no records are left out."],
  },
  {
    target: "wl-units",
    section: S_SET,
    action: "click",
    title: "Units",
    body:
      "All units, then each unit with its decked and done totals and a small " +
      "trend line. Click a unit to see its members.",
  },

  // ── The numbers ──
  {
    target: "wl-kpis",
    section: S_SUM,
    title: "Totals",
    body:
      "For what you are looking at: Decked, Done, Net (decked − done), Rate " +
      "(done ÷ decked) and the averages per day, month or year.",
    counted:
      "Decked = tasks handed to the person in that period: the date the step " +
      "before them was finished (or the task's start date if there is none). " +
      "Done = tasks they finished in that period. Each counts by its own date, " +
      "so a task decked in October and done in November counts in each month " +
      "once. One application counts once per person per period. Averages " +
      "divide by the days (months, years) that had any activity.",
  },
  {
    target: "wl-chart",
    section: S_SUM,
    action: "hover",
    title: "The chart",
    body:
      "Blue = decked, green = done. Point at a date to see its numbers above " +
      "the chart.",
  },

  // ── The tables ──
  {
    target: "wl-members",
    section: S_TABLES,
    action: "click",
    title: "Units or members",
    body:
      "Decked, Done, Net, Rate and the average done for each unit (or, inside " +
      "a unit, each member). Click a number to see its applications.",
    tips: [
      "All units: click a row to open that unit.",
      "Inside a unit: click a member's row to show only them in the chart; click again to go back.",
    ],
    inside: {
      title: "Applications list",
      steps: LIST_INSIDE,
      open: openFirstNumber,
      label: "Open a list",
      unavailable: noNumber,
    },
  },
  {
    target: "wl-grid",
    section: S_TABLES,
    action: "click",
    title: "Counts per day, month or year",
    body:
      "Each cell is decked / done for one date and one unit or member, with " +
      "the Total row at the bottom. Click a number to see its applications.",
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
