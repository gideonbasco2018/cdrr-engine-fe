// src/components/tour/steps/monitoring/analytics.js
// The steps of the "How this page works" tour of Monitoring → Analytics.
// Each `target` matches a data-tour="..." in AnalyticsView.jsx (or in
// ReceivedReleasedCard.jsx / PeriodsTable.jsx for that card).
//   section steps (no `action`): what a section shows + how it is counted
//   control steps (`action`)   : one button / chart / row and how to use it;
//                                skipped when that control is not on the page
// body/tips = for everyone; counted = how the numbers are made (supervisors).
// Keep these in step with the queries in app/crud/analytics.py and
// app/crud/evaluator_monitoring.py when a rule changes.

import { waitTag } from "../gmpShared";

const S_KPI = "Main numbers";

// ── "Show me inside" the records list (YearRecordsModal in AnalyticsView.jsx,
// tags rm-*). Opened from the first In Progress number of the year table, so
// the In Progress compare box and the By User panel show. The walkthrough
// only lights up Export; it never presses it.
const S_RM = "Records list";
const openFirstInProgress = () =>
  document.querySelector('[data-tour="year-inprogress"]')?.click();
// also used by Top Applicants (same popup)
export const RECORDS_INSIDE = [
  {
    target: "rm-asof",
    section: S_RM,
    action: "pick",
    title: "In Progress as of [date] vs [date]",
    body:
      "Pick two dates to see how many of this year's applications were still " +
      "in progress on each, and how many were cleared in between.",
  },
  {
    target: "rm-daily",
    section: S_RM,
    action: "click",
    title: "Daily reduction",
    body:
      "Opens calendars of each day between the two dates: how many were " +
      "released, how many came in, and the net reduction. Click a day to see " +
      "it split by processing type.",
    counted:
      "Released on a day = received that year before the day, COMPLETED and " +
      "released on it. Entered = received that year on the day and still " +
      "pending after it. Reduced = released − entered; all the days add up to " +
      "the Reduced number above.",
  },
  {
    target: "rm-search",
    section: S_RM,
    action: "type",
    title: "Search DTN",
    body: "Type a DTN to find it in this list.",
  },
  {
    target: "rm-filters",
    section: S_RM,
    action: "click",
    title: "Filters",
    body:
      "Status chips with how many each has, entry type, application type and " +
      "type of document released. Clear puts them all back.",
    before: waitTag("rm-filters"),
  },
  {
    target: "rm-table",
    section: S_RM,
    title: "The applications",
    body: "One row per application, with its dates, status, application type and who holds it now.",
    before: waitTag("rm-table"),
  },
  {
    target: "rm-user-col",
    section: S_RM,
    title: "Current User",
    body: "Who holds the application right now, under the step they hold it at.",
  },
  {
    target: "rm-users-btn",
    section: S_RM,
    action: "click",
    title: "By User",
    body:
      "Shows or hides the panel on the right that counts the applications per " +
      "person holding them. It is open by itself for In Progress lists.",
  },
  {
    target: "rm-users",
    section: S_RM,
    title: "By Current User",
    body: "Everyone holding these applications, with how many each has.",
    before: waitTag("rm-users"),
  },
  {
    target: "rm-steps",
    section: S_RM,
    action: "click",
    title: "By Step",
    body: "How many are at each step. Click a step to show only those in the list.",
    before: waitTag("rm-steps"),
  },
  {
    target: "rm-user-search",
    section: S_RM,
    action: "type",
    title: "Search user",
    body: "Find a person in the panel.",
  },
  {
    target: "rm-user-list",
    section: S_RM,
    action: "click",
    title: "Filter by person",
    body:
      "Click a name to show only their applications in the list. Click the " +
      "chip above to undo it.",
  },
  {
    target: "rm-release",
    section: S_RM,
    action: "click",
    title: "When were they released?",
    body:
      "Lists of applications received in a year only: of those received, how " +
      "many were released and when. Click a part to show only those in the list; click again to undo.",
  },
  {
    target: "rm-origin",
    section: S_RM,
    action: "click",
    title: "When were they received?",
    body:
      "Lists of applications released in a year (by release date) only: of " +
      "those released, when they were received. Click a part to show only those in the list.",
  },
  {
    target: "rm-export",
    section: S_RM,
    action: "click",
    title: "Export",
    body: "Saves the list as it is filtered now, as Excel (.xlsx) or PDF.",
  },
  {
    target: "rm-close",
    section: S_RM,
    action: "click",
    title: "Close",
    body: "Closes the list. Esc does the same.",
  },
];
const S_TREND = "Received, Released & In Progress";
const S_BREAK = "Received Breakdown";
const S_YEAR = "Year-by-Year Summary";
const S_QUAL = "Data Completeness";
const S_RR = "Received and Released by Year";
const S_CLASS = "Product Classification";
const S_DRUG = "Top Drug Applications";
const S_COUNTRY = "Top Countries";

export const ANALYTICS_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to Analytics",
    body:
      "The numbers for every CPR application. Tip: almost every number here " +
      "opens the applications behind it.",
  },

  // ── Main numbers ──
  {
    target: "kpi",
    section: S_KPI,
    title: "The three main numbers",
    body:
      "Total is every application. In Progress is what is still being worked " +
      "on. Completed is what is finished.",
    counted:
      "Total = every record. In Progress = status IN PROGRESS. Completed = " +
      "status COMPLETED, any document type. A few records have another status " +
      "(ON-PROCESS, CANCELLED and so on), so In Progress + Completed can be a " +
      "little less than Total.",
  },
  {
    target: "kpi-inprogress",
    tryIt: true,
    section: S_KPI,
    action: "click",
    title: "In Progress: who has them",
    body:
      "Click this tile to open the list of open applications grouped by the " +
      "person holding them, so you can see where work is piling up.",
  },
  {
    target: "kpi-completed",
    section: S_KPI,
    action: "hover",
    title: "Completed: CPR and LOD",
    body:
      "Point at this tile (the ⓘ) to see how many CPR and LOD were released, " +
      "and how many released CPRs are still valid or already expired.",
    tips: ["Click any line in that box to see those applications."],
  },

  // ── Trend chart ──
  {
    target: "trend",
    section: S_TREND,
    title: "Received, Released & In Progress",
    body:
      "A line for each: how many applications came in, how many were " +
      "released, and how many of those received are still in progress, over " +
      "time.",
    counted:
      "Received = by Date Received. Released = status COMPLETED with a valid " +
      "Date Released, by that date. In Progress = received in that period and " +
      "still IN PROGRESS. Records with no usable date are left out of the lines.",
  },
  {
    target: "trend-group",
    section: S_TREND,
    action: "click",
    title: "By Month or By Year",
    body:
      "Choose how the chart groups the numbers: one point per month, or one " +
      "point per year. (Shown when more than one year is picked.)",
  },
  {
    target: "trend-years",
    section: S_TREND,
    action: "pick",
    title: "Pick the years",
    body:
      "Open this box and tick one or more years to show. With one year the " +
      "chart shows its months. The Received Breakdown next to it follows the " +
      "same years.",
    tips: ["The Entry Type box next to it narrows the chart to some entry types (or No Entry Type)."],
  },
  {
    target: "trend-chart",
    tryIt: true,
    section: S_TREND,
    action: "click",
    title: "Open the applications behind a point",
    body:
      "Click a point on a line to see the applications of that month or year. " +
      "Click a name in the legend above the chart (Received, Released, In " +
      "Progress) to see all of that line's applications.",
  },

  // ── Received breakdown ──
  {
    target: "breakdown",
    section: S_BREAK,
    title: "Received Breakdown",
    body:
      "Out of the applications received (in the years picked on the chart), " +
      "how many are released, still in progress, or something else.",
    counted:
      "Release rate = Released ÷ Received. Other = received apps that are " +
      "neither released nor in progress (for example ON-PROCESS or CANCELLED).",
  },
  {
    target: "breakdown-chart",
    tryIt: true,
    section: S_BREAK,
    action: "click",
    title: "Click a slice",
    body:
      "Click a slice of the ring (or its name in the list) to see those " +
      "applications.",
  },

  // ── Year-by-Year ──
  {
    target: "year-summary",
    section: S_YEAR,
    title: "Year-by-Year Summary",
    body:
      "One row per year: received, still in progress, released, the release " +
      "rate, and the released apps split by Type of Doc Released (CERT, CPR, " +
      "GLE, LOD ...).",
    counted:
      "Released here = status COMPLETED. The No Date row holds records whose " +
      "date can't be read or is blank, so they can't be placed in a year. Rate " +
      "= Released ÷ Received × 100.",
  },
  {
    target: "year-basis",
    section: S_YEAR,
    action: "click",
    title: "By Release Date or By Received Date",
    body:
      "By Release Date puts each released app in the year it was released. " +
      "By Received Date shows, for the apps received each year, how many are " +
      "released by now.",
    tips: [
      "Use By Received Date to follow one year's batch of applications.",
      "The Entry Type box next to it narrows the whole table to some entry types (or No Entry Type).",
    ],
  },
  {
    target: "year-table",
    tryIt: true,
    section: S_YEAR,
    action: "click",
    title: "Click a number in the table",
    body:
      "Every underlined number opens the list of its applications, for " +
      "example the CPR released in 2025, or the apps received in 2024 that are " +
      "still in progress.",
    tips: [
      "Point at the Rate to see how it was worked out.",
      "An In Progress number also shows \"In Progress as of [date] vs [date]\" at the top of its list: pick two dates to see how many were still in progress on each, and how many were cleared in between.",
    ],
    counted:
      "In Progress as of a date = received that year, on or before the date, " +
      "and either still IN PROGRESS now or COMPLETED with a release date " +
      "after that date. Reduced = first date − second date; Reduction rate = " +
      "Reduced ÷ the first date's number × 100.",
    inside: { title: "Records list", steps: RECORDS_INSIDE, open: openFirstInProgress },
  },
  {
    target: "year-export",
    section: S_YEAR,
    action: "click",
    title: "Export to Excel",
    body: "Downloads the table as shown (with the basis you picked) as an Excel file.",
  },

  // ── Data Completeness ──
  {
    target: "completeness",
    section: S_QUAL,
    title: "Data Completeness",
    body:
      "How well the records are filled in: Date Received, Date Released, " +
      "Type of Doc Released and Timeline (Citizen Charter), overall and per " +
      "year. Low numbers point to records that need fixing.",
    counted:
      "Date Released is only expected once an application is COMPLETED. Type " +
      "of Doc Released is expected when it is COMPLETED or already has a " +
      "release date. Timeline is expected on every record; blank or \"N/A\" " +
      "counts as missing. Completeness = complete records ÷ all records × 100.",
  },
  {
    target: "completeness-tiles",
    tryIt: true,
    section: S_QUAL,
    action: "click",
    title: "Find the records to fix",
    body:
      "Each tile shows how complete one field is. Click the red \"missing\" " +
      "number under a tile to see the records where that field is empty.",
  },
  {
    target: "completeness-table",
    tryIt: true,
    section: S_QUAL,
    action: "click",
    title: "Per year",
    body:
      "The same check year by year. Click a number to see those records, so " +
      "you can fix one year at a time.",
  },

  // ── Received and Released by Year ──
  {
    target: "received-released",
    section: S_RR,
    title: "Received and Released by Year",
    body:
      "For each year: how many were received and how many were released. Each " +
      "bar shows where its number went: received apps by the year they were " +
      "released (or not released yet), released apps by the year they were " +
      "received.",
    counted:
      "Received = by Date Received, open and closed apps. Released = status " +
      "COMPLETED with a valid Date Released (the same rule as the trend " +
      "chart).",
  },
  {
    target: "rr-doctype",
    section: S_RR,
    action: "pick",
    title: "Choose document types",
    body:
      "Tick one or more Types of Doc Released (CPR, CERT, LOD ...) to see only " +
      "those. Untick them all, or pick All document types, to go back.",
    tips: [
      "Most apps still in progress have no document type yet, so a type mostly shows released apps.",
    ],
  },
  {
    target: "rr-entrytype",
    section: S_RR,
    action: "pick",
    title: "Choose entry types",
    body:
      "Tick one or more Entry Types (Original, Correction, Appeal ...) to see " +
      "only those. It works together with the document types you picked.",
    tips: [
      "Many applications have no entry type recorded; pick No entry type to see them.",
      "Hidden when a person is picked, like the document types.",
    ],
  },
  {
    target: "rr-person",
    section: S_RR,
    action: "type",
    title: "Look at one person",
    body:
      "Type a name to see only the applications that person handled, then " +
      "choose the role (Evaluator, Checker or both). The × goes back to all " +
      "applications.",
  },
  {
    target: "periods-cell",
    section: S_RR,
    action: "hover",
    title: "See every part of a bar",
    body:
      "Only the biggest parts are written under a bar (\"+N more\" holds the " +
      "rest). Point at the cell to open all of them, in year order.",
    tips: [
      "Click the big number for all its applications.",
      "Click a part of the bar, or a line under it, for just that part (for example \"released in 2024\").",
    ],
  },
  {
    target: "periods-year",
    tryIt: true,
    section: S_RR,
    action: "click",
    title: "Open a year month by month",
    body:
      "Click a year to see the same card for each month of that year. There, " +
      "click a month for its summary: received, released, still open, and its " +
      "top companies, drugs and document types.",
  },
  {
    target: "periods-gap",
    tryIt: true,
    section: S_RR,
    action: "click",
    title: "Released with no received date",
    body:
      "These applications are released but have no usable Date Received, so " +
      "they can't be counted under a received year. That is why the two " +
      "\"released\" totals differ. Click to see them and fix their dates.",
  },

  // ── Product Classification ──
  {
    target: "classification",
    section: S_CLASS,
    title: "Product Classification",
    body:
      "Applications per product class (for example prescription or " +
      "over-the-counter), for Completed or In Progress apps.",
    counted:
      "Completed = status COMPLETED; In Progress = status IN PROGRESS. The " +
      "class comes from the product's prescription classification; apps with " +
      "it blank are left out.",
  },
  {
    target: "class-status",
    section: S_CLASS,
    action: "click",
    title: "Completed or In Progress",
    body:
      "Switch which applications the table and chart count. The number on " +
      "each button is how many there are.",
  },
  {
    target: "class-table",
    tryIt: true,
    section: S_CLASS,
    action: "click",
    title: "Click a number",
    body:
      "Click a number to see those applications. Under the table, the chart " +
      "shows the split; for Completed you can switch it between By Class and " +
      "By Doc (document type).",
  },

  // ── Top Drugs ──
  {
    target: "top-drugs",
    section: S_DRUG,
    title: "Top Drug Applications",
    body: "The drugs with the most applications, biggest first.",
    counted:
      "Ranked by the number of applications. The rate pill = CPR released ÷ " +
      "all applications of that drug.",
  },
  {
    target: "drug-search",
    section: S_DRUG,
    action: "type",
    title: "Search a drug",
    body:
      "Type part of a brand or generic name to find it. Press Esc to clear " +
      "the search.",
  },
  {
    target: "drug-row",
    tryIt: true,
    section: S_DRUG,
    action: "click",
    title: "Open a drug",
    body:
      "Click a drug to open its details: all its applications, their status " +
      "and document types, and a timeline.",
  },

  // ── Top Countries ──
  {
    target: "countries",
    section: S_COUNTRY,
    title: "Top Countries by Entity Type",
    body:
      "Where the companies behind the applications are from, by their role: " +
      "Manufacturer, Trader, Importer, Distributor or Repacker.",
    counted:
      "Each application is counted under the country written for the chosen " +
      "role (for example the manufacturer's country). Apps with that country " +
      "blank are left out. CPR = document type CPR with status COMPLETED.",
  },
  {
    target: "country-tabs",
    section: S_COUNTRY,
    action: "click",
    title: "Choose the role",
    body:
      "Switch between Manufacturer, Trader, Importer, Distributor and " +
      "Repacker. The list and the small numbers next to the tabs change with it.",
  },
  {
    target: "country-row",
    tryIt: true,
    section: S_COUNTRY,
    action: "click",
    title: "Open a country",
    body: "Click a country to see its applications for the chosen role.",
  },

  // ── Toolbar ──
  {
    target: "export-pdf",
    tryIt: true,
    action: "click",
    section: "Export and help",
    title: "Export PDF",
    body: "Makes a PDF report of this page.",
  },
  {
    target: "tour-button",
    section: "Help",
    title: "Open this walkthrough again",
    body:
      "This round ? button in the bottom-right corner explains whichever " +
      "Monitoring tab is open. Use it any time you need a reminder.",
    tips: [
      "In the way? Drag it up to the top-right corner, or back down. It stays where you put it.",
      "Don't need it? Rest the mouse on it for 1 second, then click the small × to hide it on this page until you log in again.",
    ],
  },
];
