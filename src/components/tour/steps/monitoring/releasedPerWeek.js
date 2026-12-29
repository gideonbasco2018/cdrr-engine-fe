// src/components/tour/steps/monitoring/releasedPerWeek.js
// "How this page works" for Monitoring → Released per Week (tab key
// releasedperweek). Targets are data-tour="rw-..." tags in
// components/monitoring/releasedPerWeek/ReleasedPerWeekView.jsx (main page)
// and "rq-..." in its ReleasedModal (the list behind a number).
// The page shows nothing until Search is pressed, so "Show me the results"
// presses it (it only loads data) and walks what appears.
// Rules checked against app/crud/target_assignment.py (_released_rows,
// get_released_by_week, _completed_query, _allowed_steps, _week_start).

import { q, HELP_STEP } from "../shared";

const S_FILT = "Choose what to see";
const S_RES = "The results";

// press Search only if nothing has been loaded yet
const showResults = () => {
  if (q("rw-empty")) q("rw-search")?.click();
};
// the first "current task" number in the person × week table
const firstNumber = () => {
  const btns = document.querySelectorAll('[data-tour="rw-matrix"] tbody button');
  return [...btns].find((b) => /current task/i.test(b.title || "")) || btns[0] || null;
};
const openFirstNumber = () => firstNumber()?.click();
const noNumber = () =>
  firstNumber() ? null : "No numbers in the table yet. Pick other filters and Search first.";

// ── "Open a list": the popup behind a number ──
const S_LIST = "The list";
const LIST_INSIDE = [
  {
    target: "rq-header",
    section: S_LIST,
    title: "What this list is",
    body:
      "Who it is for (or All evaluators), whether it is current-task work or " +
      "released applications, how many, and the weeks and filters it follows.",
  },
  {
    target: "rq-dup",
    section: S_LIST,
    action: "click",
    title: "Highlight duplicates",
    body:
      "Current-task lists only: marks in yellow the DTNs the same person " +
      "finished more than once, and lists them on the right. Click a DTN there to show only it.",
  },
  {
    target: "rq-tools",
    section: S_LIST,
    action: "type",
    title: "Search and filter",
    body:
      "Search a DTN or brand. Current-task lists can also be narrowed to some " +
      "actions (All actions).",
  },
  {
    target: "rq-rerouted",
    section: S_LIST,
    action: "click",
    title: "Include re-routed",
    body:
      "Released lists only. ON also counts applications that reached Quality " +
      "Evaluation through a re-route, under the evaluator who had them there. " +
      "OFF (the default) counts only the regular Quality Evaluation.",
    counted:
      "A re-routed Quality Evaluation is used only when the application has no " +
      "regular one; if it was re-routed more than once, the latest person counts.",
  },
  {
    target: "rq-download",
    section: S_LIST,
    action: "click",
    title: "Download",
    body:
      "Pick 📄 PDF report or 📊 Excel file. Either one has the list as it is " +
      "filtered now. The number is how many rows it will have.",
  },
  {
    target: "rq-table",
    section: S_LIST,
    title: "The applications",
    body:
      "One row per task (or released application): the date, DTN and brand, " +
      "who handled it, and the application's type, class and status.",
    tips: ["Released lists show the Evaluator (Quality Evaluation) and S&E in separate columns."],
  },
  {
    target: "rq-dtn",
    section: S_LIST,
    action: "click",
    title: "The DTN",
    body: "Click a DTN to open its Doctrack details.",
  },
  {
    target: "rq-actions",
    section: S_LIST,
    action: "click",
    title: "Details and Logs",
    body: "Details opens the full record; Logs shows every step it went through.",
  },
  {
    target: "rq-side",
    section: S_LIST,
    action: "click",
    title: "The panel on the right",
    body:
      "Current-task lists: counts By action and By step (click one to filter " +
      "the list), a calendar of the days things were finished (click a day), " +
      "a count per user, and the applications still in progress per current step.",
    tips: [
      "Released lists show the calendar by released date, the year each was received, and the count per evaluator.",
      "Click a person (or a year) to show only theirs in the list; click it again to show everyone.",
    ],
  },
  {
    target: "rq-pages",
    section: S_LIST,
    action: "click",
    title: "Pages",
    body: "How many there are, how many to show per page, and Prev / Next.",
  },
  {
    target: "rq-close",
    section: S_LIST,
    action: "click",
    title: "Close",
    body: "Closes the list. Esc does the same.",
  },
];

// ── "Show me the results": what appears after Search ──
const RESULTS_INSIDE = [
  {
    target: "rw-tiles",
    section: S_RES,
    title: "This week at a glance",
    body:
      "Released this week so far (and the change against last week), last " +
      "week, the average per full week, and the total for the weeks you picked.",
    before: () =>
      new Promise((resolve) => {
        const t0 = performance.now();
        const tick = () => (q("rw-tiles") || performance.now() - t0 > 15000 ? resolve() : setTimeout(tick, 150));
        tick();
      }),
  },
  {
    target: "rw-cards",
    section: S_RES,
    action: "click",
    title: "Per week",
    body:
      "One card per week, this week first: how many were released, the change " +
      "against the week before, and a bar. Click a week to see what was released.",
    counted:
      "Weeks run Monday to Sunday. Released = the OD-Releasing (or Releasing " +
      "Officer) step was finished; the latest finish date decides the week.",
  },
  {
    target: "rw-matrix",
    section: S_RES,
    action: "click",
    title: "Person × week",
    body:
      "One row per person, two columns per week, the total for all weeks on " +
      "the right and the All row at the bottom. Darker cells = more. Click any " +
      "number to see the list behind it.",
    counted:
      "Based on current Task = every task the person finished themselves " +
      "that week, released or not; an application that comes back to them " +
      "counts again. Based on Application Released = released applications; " +
      "everyone who handled one of the chosen steps on it gets one credit, " +
      "once per application.",
    inside: {
      title: "The list",
      steps: LIST_INSIDE,
      open: openFirstNumber,
      label: "Open a list",
      unavailable: noNumber,
    },
  },
];

export const RELEASED_PER_WEEK_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to Released per Week",
    body:
      "How many applications were released each week, and what each person " +
      "finished, over the last weeks.",
  },

  // ── Choose what to see ──
  {
    target: "rw-weeks",
    section: S_FILT,
    action: "pick",
    title: "How many weeks",
    body: "The last 4, 8, 12, 26 or 52 weeks, counting this week.",
  },
  {
    target: "rw-toolbar",
    section: S_FILT,
    action: "pick",
    title: "Steps, app types and entry types",
    body:
      "Steps = whose work gets the credit (S&E, Quality Evaluation, Checking, " +
      "Supervisor ...). App types and entry types narrow the applications. " +
      "Each list has Select all.",
  },
  {
    target: "rw-search",
    section: S_FILT,
    action: "click",
    title: "Search",
    body:
      "Loads the data with the filters you picked. It lights up whenever a " +
      "filter changed and has not been applied yet.",
    // loading the weeks can take a while: wait up to 20 s for the results
    inside: { title: "The results", steps: RESULTS_INSIDE, open: showResults, label: "Show me the results", waitMs: 20000 },
  },
  {
    target: "rw-empty",
    section: S_FILT,
    title: "Nothing loaded yet",
    body: "The page stays empty until you press Search.",
  },
  {
    target: "rw-refresh",
    section: S_FILT,
    action: "click",
    title: "Refresh",
    body: "Loads the same filters again, to get the latest numbers.",
  },
  {
    target: "rw-export",
    section: S_FILT,
    action: "click",
    title: "Export Excel",
    body: "Downloads what is shown as an Excel file.",
  },

  HELP_STEP,
];
