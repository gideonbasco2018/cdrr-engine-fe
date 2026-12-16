// src/components/tour/steps/monitoring/processingTrend.js
// "How this page works" for Monitoring → Processing Trend (tab key
// processingtrend). Targets are data-tour="pt-..." tags in
// components/monitoring/processingTrend/ProcessingTrendView.jsx, and
// "pd-..." in its drill-down popup (the list behind a number).
// Only the open tab's parts are on screen; the other tabs' steps are left out
// (open the walkthrough again on another tab to see those).
// Rules checked against app/crud/monitoring.py (_period_balances,
// get_processing_trend, get_summary, _closed_without_release_date,
// _open_with_release_date).

import { helpStep } from "../shared";

const S_TOP = "Top of the page";
const S_FILT = "Filters (all tabs)";
const S_TREND = "Trend tab";
const S_BRK = "Breakdown tab";
const S_SUM = "Summary tab";

const firstRecordBtn = () =>
  document.querySelector('[data-tour="pt-trend-table"] [title="View records"]');
const openFirstRecords = () => firstRecordBtn()?.click();
const noRecords = () =>
  firstRecordBtn() ? null : "No numbers to open with these filters (or another tab is open).";

const COUNTED_STATUS =
  "The status decides: an application with an open status (IN PROGRESS or " +
  "ON-PROCESS) is not counted as released even if it has a release date, and " +
  "a closed one with no release date is not counted as pending.";

// ── "Open a list": the records behind a number ──
const S_LIST = "The records";
const LIST_INSIDE = [
  {
    target: "pd-header",
    section: S_LIST,
    title: "What this list is",
    body: "Which number you opened (received, released, carry over or in progress), the period, and how many records.",
  },
  {
    target: "pd-table",
    section: S_LIST,
    title: "The records",
    body: "One row per application with its details.",
  },
  {
    target: "pd-close",
    section: S_LIST,
    action: "click",
    title: "Close",
    body: "Closes the list.",
  },
];

// ── "Show me inside": Compare Years (ComparisonReportModal.jsx, pc-* tags) ──
const S_CMP = "Compare Years";
const COMPARE_INSIDE = [
  {
    target: "pc-years",
    section: S_CMP,
    action: "pick",
    title: "Compare … With …",
    body: "Pick the two years to compare. The page's filters still apply.",
  },
  {
    target: "pc-same",
    section: S_CMP,
    action: "click",
    title: "Same months only",
    body:
      "Only compare the months both years already have data for, so a year " +
      "still in progress is not set against a full year.",
  },
  {
    target: "pc-preview",
    section: S_CMP,
    title: "Preview",
    body:
      "The report as it will print: received and released for both years, " +
      "month by month, with the difference.",
  },
  {
    target: "pc-download",
    section: S_CMP,
    action: "click",
    title: "Download PDF",
    body: "Saves the report. It is off when both years are the same.",
  },
  {
    target: "pc-close",
    section: S_CMP,
    action: "click",
    title: "Close",
    body: "Closes the window. Esc does the same.",
  },
];

export const PROCESSING_TREND_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to Processing Trend",
    body:
      "Applications received and released over time, what was carried over " +
      "and what is still in progress, with breakdowns and a summary.",
  },

  // ── Top of the page ──
  {
    target: "pt-tabs",
    section: S_TOP,
    action: "click",
    title: "Trend, Breakdown, Summary",
    body:
      "Three views of the same filters. Trend = over time; Breakdown = split " +
      "by one field; Summary = tables of what is pending and where.",
  },
  {
    target: "pt-compare",
    section: S_TOP,
    action: "click",
    title: "Compare Years",
    body: "Puts two years side by side, month by month, and makes a PDF of it you can preview first.",
    inside: { title: "Compare Years", steps: COMPARE_INSIDE, label: "Show me inside" },
  },
  {
    target: "pt-excel",
    section: S_TOP,
    action: "click",
    title: "Excel",
    body: "Downloads the numbers as an Excel file.",
  },
  {
    target: "pt-pdf",
    section: S_TOP,
    action: "click",
    title: "PDF",
    body:
      "Downloads a PDF report (A4, light so it prints well): the totals, the " +
      "received vs released chart, the overall split and the tables.",
  },

  // ── Filters ──
  {
    target: "pt-cats",
    section: S_FILT,
    action: "pick",
    title: "Categories",
    body:
      "Doc Type, Processing Type, Entry Type, App Status, App Type (pick one " +
      "or more in each) and Classification. Every tab follows them.",
  },
  {
    target: "pt-dates",
    section: S_FILT,
    action: "pick",
    title: "Dates",
    body:
      "Filter by a Day Range, a Month Range or By Year (one or more years). " +
      "Quick Select fills in common ranges for you.",
  },
  {
    target: "pt-chips",
    section: S_FILT,
    action: "click",
    title: "Active filters",
    body: "A chip for every filter that is on. Click × on one to remove it.",
  },

  // ── Trend tab ──
  {
    target: "pt-groupby",
    section: S_TREND,
    action: "click",
    title: "Group by",
    body: "Monthly or Yearly rows.",
  },
  {
    target: "pt-trend-table",
    section: S_TREND,
    action: "click",
    title: "Period by period",
    body:
      "Each period's carry over, received, released and in progress. Click a " +
      "number to see its records.",
    counted:
      "Carry over = received before the period − released before it (a " +
      "balance, so it is not totaled). In progress = carry over + received − " +
      "released in the period. " + COUNTED_STATUS,
    inside: {
      title: "The records",
      steps: LIST_INSIDE,
      open: openFirstRecords,
      label: "Open a list",
      unavailable: noRecords,
    },
  },
  {
    target: "pt-donut",
    section: S_TREND,
    title: "Overall split",
    body: "Total received, total released, and in progress at the end of the range.",
  },

  // ── Breakdown tab ──
  {
    target: "pt-dimension",
    section: S_BRK,
    action: "click",
    title: "Split by",
    body:
      "Pick one field to split the numbers by: document type released, " +
      "processing type, entry type, status, application type or classification.",
  },
  {
    target: "pt-breakdown-chart",
    section: S_BRK,
    action: "hover",
    title: "The bars",
    body: "One bar per value of the field you picked. Point at a bar to see its numbers.",
  },

  // ── Summary tab ──
  {
    target: "pt-summary1",
    section: S_SUM,
    title: "Table 1 · Application Summary",
    body: "Per application type: carry over, received, processed and total pending for the range.",
    counted:
      "Carry over = received before the start and not released by then. " +
      "Processed = released within the range. Total pending = carry over + " +
      "received − processed. " + COUNTED_STATUS,
  },
  {
    target: "pt-summary2",
    section: S_SUM,
    title: "Table 2 · Overall Status of Applications",
    body: "Where the applications still in progress are right now.",
  },
  {
    target: "pt-status-chart",
    section: S_SUM,
    action: "hover",
    title: "The bar chart",
    body: "The in-progress applications per current step.",
  },
  {
    target: "pt-steps",
    section: S_SUM,
    title: "Step breakdown",
    body: "The same per step as a table, with each step's share.",
  },

  helpStep("Use this button any time you need a reminder. Open it on another tab to see that tab's parts."),
];
