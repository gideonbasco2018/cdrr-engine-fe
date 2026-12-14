// src/components/tour/steps/monitoring/fgmp.js
// "How this page works" for Monitoring → FGMP Monitoring & Analytics.
// The tab has two inner tabs (🩺 Monitoring, 📈 Analytics); only the open
// one is on the page, so the tour shows the steps of that one and skips the
// rest (PageTour leaves out every step whose part is not on the page).
// Targets are data-tour="..." marks in components/gmp/dashboard/*.
// Rules checked against app/crud/gmp_analytics.py.

const S_TOP = "Top of the page";
const S_NOW = "Monitoring · Right now";
const S_STEP = "Monitoring · Applications by step";
const S_LIVE = "Monitoring · Live application status";
const S_WORK = "Monitoring · Workload & backlog";
const S_NOD = "Monitoring · Compliance status";
const S_A = "Analytics";

export const FGMP_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to FGMP Monitoring & Analytics",
    body:
      "FGMP applications: what is happening now (Monitoring) and over time " +
      "(Analytics). This walkthrough covers the inner tab that is open.",
  },

  // ── Top of the page (both inner tabs) ──
  {
    target: "fgmp-tabs",
    section: S_TOP,
    action: "click",
    title: "Monitoring or Analytics",
    body:
      "Switch between the two inner tabs. Monitoring = live work and what " +
      "needs attention. Analytics = history, breakdowns and data checks.",
  },
  {
    target: "fgmp-filters",
    section: S_TOP,
    action: "pick",
    title: "Year and Month",
    body:
      "Pick a year (then a month, if you want) to look at the applications " +
      "received in that time. Most numbers below follow these boxes.",
    counted:
      "Filters by Date Received. Data completeness and Workflow step timing " +
      "always use every record, whatever is picked here.",
  },
  {
    target: "fgmp-countby",
    section: S_TOP,
    action: "click",
    title: "Count by Reference, DTN or Both",
    body:
      "By Reference counts each issuance on its own. By DTN counts each " +
      "application once, even when it has several issuances. Both shows the two " +
      "sets of tiles.",
    counted:
      "One DTN can hold several reference records (for example a Certificate " +
      "and a later NFI). A DTN is Completed only when every issuance under it " +
      "is finished; if any one is still open, the DTN is On Process.",
  },
  {
    target: "fgmp-export",
    tryIt: true,
    section: S_TOP,
    action: "click",
    title: "Export PDF",
    body:
      "Choose which parts of the open inner tab to include, then download them " +
      "as a PDF.",
  },

  // ── Monitoring: right now ──
  {
    target: "fgmp-kpis",
    section: S_NOW,
    title: "The main numbers (by reference record)",
    body:
      "Total Records, Released, On Process, Disapproved and the average " +
      "turnaround time (Avg TAT). The small line in each tile shows the same " +
      "number day by day.",
    counted:
      "Released = status RELEASED or COMPLETED. On Process = not finished " +
      "(not released, completed, disapproved or cancelled) and sitting at a " +
      "workflow step. Avg TAT = working days (Mon-Fri) from Date Received to " +
      "Released Date, for records that have both dates.",
  },
  {
    target: "fgmp-trend",
    section: S_NOW,
    title: "Trend Overview",
    body:
      "Received, released, in progress and disapproved applications over " +
      "time. It follows the Year and Month at the top, and has its own boxes " +
      "too.",
    tips: [
      "Point at the chart to read the values.",
      "Click a name above the chart to hide or show its line.",
      "Click the chart to zoom in: a year opens its months, a month opens its days.",
    ],
  },
  {
    target: "fgmp-dtn-kpis",
    section: S_NOW,
    title: "The main numbers (by DTN)",
    body:
      "The same idea counted per application (DTN): how many are completed, " +
      "still on process or disapproved, and how many DTNs have more than one " +
      "issuance.",
  },

  // ── Monitoring: applications by step ──
  {
    target: "fgmp-pipeline",
    tryIt: true,
    section: S_STEP,
    action: "click",
    title: "Where every open application sits",
    body:
      "How many open applications are waiting at each step, from Decking to " +
      "OD Releasing. A big number at one step means work is piling up there.",
    tips: [
      "Point at a step to see its average hand-over time.",
      "Click a step to list its applications, oldest first.",
    ],
    counted:
      "Open = not finished and sitting at a workflow step right now. The " +
      "list behind a step always has exactly that step's number.",
  },

  // ── Monitoring: live status ──
  {
    target: "fgmp-app-table",
    section: S_LIVE,
    title: "Application monitoring",
    body:
      "The live status of each application: its current step, status, " +
      "evaluator, when it was received, and how many days it has been pending.",
  },
  {
    target: "fgmp-app-filters",
    section: S_LIVE,
    action: "type",
    title: "Find an application",
    body:
      "Type a DTN or an establishment name. Narrow it further by step or by " +
      "evaluator with the two boxes next to it.",
  },
  {
    target: "fgmp-app-view",
    section: S_LIVE,
    action: "click",
    title: "Table or Plot",
    body:
      "Table lists the applications. Plot puts each one on a chart: when it " +
      "was received (across) against how long it has taken (up), colored " +
      "green = released, blue = in progress, red = disapproved. High dots are " +
      "the slow ones.",
  },

  // ── Monitoring: workload & backlog ──
  {
    target: "fgmp-release-rate",
    section: S_WORK,
    title: "Release rate",
    body: "The share of all records that reached final release.",
    counted: "Release rate = Released ÷ Total Records × 100.",
  },
  {
    target: "fgmp-workload",
    section: S_WORK,
    action: "hover",
    title: "Evaluator workload",
    body:
      "Open tasks per evaluator, most first. Point at a bar to see that " +
      "evaluator's average turnaround time.",
    counted:
      "The evaluator is whoever has the latest Evaluator step in the " +
      "application log. Open = not finished and at a workflow step. Avg TAT = " +
      "working days from Date Received to Released Date. Top 15 shown.",
  },
  {
    target: "fgmp-aging",
    section: S_WORK,
    title: "Backlog aging",
    body:
      "Open applications grouped by how long ago they were received: 0-5, " +
      "6-10, 11-20 and 20+ days. Watch the 20+ group.",
    counted: "Calendar days from Date Received to today (weekends included).",
  },

  // ── Monitoring: compliance ──
  {
    target: "fgmp-nod",
    section: S_NOD,
    title: "Compliance status (NOD)",
    body:
      "How often applications get a Notice of Deficiency (NOD), how many per " +
      "record on average, how long applicants take to send compliance papers, " +
      "and how many are still waiting for them.",
    counted:
      "NOD Rate = records with at least one NOD ÷ all records. Compliance " +
      "turnaround = days from the last NOD to Compliance Docs Received. " +
      "Awaiting Compliance = has a NOD, no compliance papers yet, and still open.",
  },

  // ── Analytics inner tab ──
  {
    target: "fgmp-countries",
    section: S_A,
    action: "type",
    title: "By manufacturer country",
    body:
      "Applications per country of the foreign manufacturer. A green dot " +
      "marks a PIC/S member country.",
    tips: [
      "Search a country, or show All, PIC/S or Non-PIC/S only.",
      "A warning row lists addresses the system can't read; fix them on the record.",
    ],
    counted:
      "The country is read from the end of the manufacturer address, so an " +
      "unusual address can be missed or misread.",
  },
  {
    target: "fgmp-monthly",
    section: S_A,
    action: "click",
    title: "Month by month",
    body:
      "One row per month. Click a column name to sort by it (for example the " +
      "month with the most received, or the slowest Avg TAT).",
    counted:
      "Received, Released, Disapproved and On process follow the applications " +
      "received that month. Output = applications released that month, " +
      "whenever they were received.",
  },
  {
    target: "fgmp-breakdowns",
    section: S_A,
    action: "hover",
    title: "Breakdowns",
    body:
      "Volume by establishment category, the top establishments, type of " +
      "issuance, transaction type, and how many issuances share one DTN. Point " +
      "at a bar to see its share of the total.",
  },
  {
    target: "fgmp-nod-dist",
    section: S_A,
    title: "NOD count distribution",
    body: "How many records got 0, 1, 2 ... up to 5 deficiency notices.",
  },
  {
    target: "fgmp-completeness",
    tryIt: true,
    section: S_A,
    action: "click",
    title: "Data completeness",
    body:
      "How well Date Received, Released Date and Type of Issuance are filled " +
      "in, overall and per year. Click a red number to see the records that " +
      "need fixing.",
    counted:
      "Released Date is only expected when the status is RELEASED or " +
      "COMPLETED. Type of Issuance is expected then, or when a Released Date " +
      "exists. Uses every record, not the Year/Month at the top.",
  },
  {
    target: "fgmp-step-timing",
    section: S_A,
    title: "Workflow step timing",
    body:
      "The average time each step takes, Decking to OD Releasing. The longest " +
      "bar is where applications wait the most.",
    counted:
      "From each finished step's start to its finish in the application " +
      "log, with weekends taken out. Uses every record.",
  },

  {
    target: "tour-button",
    section: "Help",
    title: "Open this walkthrough again",
    body:
      "Use this button any time. Switch to the other inner tab first to get " +
      "its walkthrough.",
    tips: [
      "In the way? Drag it up to the top-right corner, or back down. It stays where you put it.",
      "Don't need it? Rest the mouse on it for 1 second, then click the small × to hide it on this page until you log in again.",
    ],
  },
];
