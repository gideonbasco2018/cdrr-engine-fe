// src/components/tour/steps/pages/userInsights.js
// "How this page works" for User Insights (pages/EvaluatorsMonitoringPage.jsx).
// Targets are data-tour="ui-..." tags on the page; the popups it opens have
// their own tags: er-... (EvaluatorRecordsModal), ym-... (YearMonthsModal) and
// ep-... (ExportPdfModal). A popup's tags show only once its data has loaded,
// so the walk starts when there is something to show.
// Counting rules: see crud/evaluator_monitoring.py.

import { HELP_STEP } from "../shared";

const S_PICK = "Pick a person";
const S_NUMBERS = "Their numbers";
const S_RANK = "Companies and drugs";

const LOAD_MS = 15000; // a long list can take a while
const FAIL_TEXT = "It didn't load. Close any open window and try again.";

const S_LIST = "Application list";
const LIST_INSIDE = [
  {
    target: "er-header",
    section: S_LIST,
    title: "What this list is",
    body: "The name or period you clicked, how many applications it has and their average TAT.",
  },
  {
    target: "er-spellings",
    section: S_LIST,
    title: "Spellings counted together",
    body: "The different ways the name was typed. They are counted as one.",
  },
  {
    target: "er-search",
    section: S_LIST,
    action: "type",
    title: "Search",
    body: "Type a DTN, company, drug, brand, document type or status to narrow the list.",
  },
  {
    target: "er-table",
    fitCard: true,
    section: S_LIST,
    action: "click",
    title: "The applications",
    body: "One row for each application, with its dates and TAT.",
    tips: ["Click a column title to sort."],
  },
  {
    target: "er-actions",
    section: S_LIST,
    action: "click",
    title: "Actions",
    body: "Opens this application's details, its application log or its Doctrack details.",
  },
  {
    target: "er-export",
    section: S_LIST,
    action: "click",
    title: "Export Excel",
    body: "Downloads the rows you see, after your search and sort.",
  },
  {
    target: "er-pager",
    section: S_LIST,
    action: "click",
    title: "Pages",
    body: "Previous and Next move through the list, 50 rows at a time.",
  },
];

const S_YEAR = "A year by month";
const YEAR_INSIDE = [
  {
    target: "ym-header",
    section: S_YEAR,
    title: "The year, month by month",
    body: "Months with nothing received or released are left out.",
  },
  {
    target: "ym-table",
    fitCard: true,
    section: S_YEAR,
    action: "click",
    title: "Months",
    body: "What was received and released in each month.",
    tips: [
      "Click a month for its summary.",
      "Click a number to see those applications.",
    ],
  },
];

const S_PDF = "PDF report";
const PDF_INSIDE = [
  {
    target: "ep-sections",
    section: S_PDF,
    action: "pick",
    title: "What goes in the PDF",
    body: "Tick the parts you want. This browser remembers your choice.",
  },
  {
    target: "ep-generate",
    section: S_PDF,
    action: "click",
    title: "Generate PDF",
    body: "Downloads the report. It follows your current filters. Cancel closes without downloading.",
  },
];

const openList = (selector) => ({
  title: "Application list",
  steps: LIST_INSIDE,
  label: "Open a list",
  clickSelector: selector,
  waitMs: LOAD_MS,
  failText: FAIL_TEXT,
});

// Nobody picked yet: "Begin Walkthrough" lets the user pick a person first.
const loaded = () => !!document.querySelector('[data-tour="ui-who"]');
export const USER_INSIGHTS_PICK = {
  needed: () => !loaded(),
  done: loaded,
  focus: () => {
    const box = document.querySelector('[data-tour="ui-search"] input');
    box?.scrollIntoView({ block: "nearest" });
    box?.focus(); // opens the list of people
    box?.click();
  },
  text: "Pick a person in the search box to continue.",
  resumeAt: "ui-filters",
};

export const USER_INSIGHTS_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to User Insights",
    body: "How one person's applications went: how many, and how fast.",
  },
  {
    target: "ui-search",
    section: S_PICK,
    action: "type",
    title: "Search a person",
    body: "Type a name or code, or click the box to list everyone A–Z.",
  },
  {
    target: "ui-filters",
    section: S_PICK,
    action: "pick",
    title: "Year, Month, Category and Role",
    body: "Narrow what is counted.",
    tips: [
      "Month works after you pick a year.",
      "Category: CPR, FGMP or both.",
      "Role: tick the steps whose work you want to see.",
    ],
  },
  {
    target: "ui-who",
    section: S_NUMBERS,
    action: "click",
    title: "The person and Download PDF",
    body: "Who you are looking at and the period. Download PDF makes a report of this page.",
    inside: { title: "PDF report", steps: PDF_INSIDE, label: "Show the PDF options", clickSelector: "button" },
  },
  {
    target: "ui-periods",
    fitCard: true,
    section: S_NUMBERS,
    action: "click",
    title: "Received and Released",
    body: "How many applications the person received and released, by year or by month.",
    tips: [
      "Click a number to see those applications.",
      "With All years, click a year to see its months.",
    ],
    counted:
      "Received = every application they handled, open or closed, by the date " +
      "received. Released = those with a Date Released, by that date.",
    inside: {
      title: "A year by month",
      steps: YEAR_INSIDE,
      label: "Open a year",
      clickSelector: '[role="button"]',
      waitMs: LOAD_MS,
      failText: FAIL_TEXT,
      unavailable: () =>
        document.querySelector('[data-tour="ui-periods"] [role="button"]')
          ? null
          : "Pick All years to open a year's months.",
    },
  },
  {
    target: "ui-sources",
    fitCard: true,
    section: S_NUMBERS,
    action: "click",
    title: "Where the TAT dates came from",
    body:
      "TAT is the time taken, in working days. This shows whether the start and " +
      "end dates came from the application log or from a backup date.",
    tips: ["Click a line to show only those in Companies and Drugs. Clear filter undoes it."],
  },
  {
    target: "ui-companies",
    fitCard: true,
    section: S_RANK,
    action: "click",
    title: "Companies",
    body: "Companies ranked by average TAT. Rank 1 is the fastest.",
    tips: ["Click a column title to sort, use Search, or click a row to see its applications."],
    counted:
      "Only closed applications (with a Date Released) that have a usable TAT. " +
      "A company with few applications can rank high, so check Total Apps.",
    inside: openList("tbody tr"),
  },
  {
    target: "ui-drugs",
    fitCard: true,
    section: S_RANK,
    action: "click",
    title: "Drugs or Product line",
    body: "The same ranking by generic name. FGMP has no drug, so it ranks the product line.",
    tips: ["Click a row to see its applications."],
    inside: openList("tbody tr"),
  },
  {
    target: "ui-skipped",
    fitCard: true,
    section: S_RANK,
    action: "click",
    title: "Skipped Applications",
    body: "Closed applications left out of the TAT, grouped by reason.",
    tips: ["Show list shows each one."],
  },
  {
    target: "ui-formula",
    section: S_RANK,
    title: "How it is computed",
    body: "The full rules behind the numbers on this page.",
  },
  HELP_STEP,
];
