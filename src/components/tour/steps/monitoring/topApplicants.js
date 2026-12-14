// src/components/tour/steps/monitoring/topApplicants.js
// "How this page works" for Monitoring → Top Applicants (tab key
// topcompanies). Targets are data-tour="ta-..." tags in
// components/monitoring/topCompanies/TopCompaniesView.jsx. A company's
// number opens the same records list as Analytics (YearRecordsModal), so its
// walk is reused from ./analytics (RECORDS_INSIDE).
// Rules checked against the page's own "How it is counted" note and
// app/crud/analytics.py (get_top_companies).
import { RECORDS_INSIDE } from "./analytics";

const S_FILT = "Choose what to see";
const S_LIST = "The companies";

const openFirstCompany = () =>
  document.querySelector('[data-tour="ta-num"]')?.click();

export const TOP_APPLICANTS_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to Top Applicants",
    body:
      "The companies with the most applications in a year or month, and which " +
      "evaluators handled them.",
  },

  // ── Choose what to see ──
  {
    target: "ta-year",
    section: S_FILT,
    action: "pick",
    title: "Year",
    body: "The year to count.",
  },
  {
    target: "ta-month",
    section: S_FILT,
    action: "pick",
    title: "Month",
    body: "All months of the year, or one month.",
  },
  {
    target: "ta-top",
    section: S_FILT,
    action: "click",
    title: "Top 10, 20 or 50",
    body: "How many companies to list.",
  },
  {
    target: "ta-basis",
    section: S_FILT,
    action: "click",
    title: "Month based on",
    body:
      "Date Received counts the applications received in the period; Date " +
      "Released counts the ones released in it.",
  },
  {
    target: "ta-tiles",
    section: S_FILT,
    title: "At a glance",
    body:
      "How many companies had applications in the period, the total number " +
      "of applications, and how much of that total the top companies hold.",
  },

  // ── The companies ──
  {
    target: "ta-row",
    section: S_LIST,
    action: "click",
    title: "One company",
    body:
      "Rank, company name and a bar for its number of applications (gold for " +
      "the top 3). Click the row to see its evaluators, each with a count and " +
      "share; click an evaluator to list their applications for this company.",
  },
  {
    target: "ta-num",
    section: S_LIST,
    action: "click",
    title: "The number",
    body: "Click it to see all of this company's applications in the period.",
    inside: {
      title: "Records list",
      steps: RECORDS_INSIDE,
      open: openFirstCompany,
      label: "Open a list",
    },
  },
  {
    target: "ta-expand",
    section: S_LIST,
    action: "click",
    title: "Expand all",
    body: "Opens (or closes) the evaluator breakdown of every company at once.",
  },
  {
    target: "ta-export",
    section: S_LIST,
    action: "click",
    title: "Export CSV",
    body: "Downloads the list with the evaluator breakdown, one row per company and evaluator.",
  },
  {
    target: "ta-how",
    section: S_LIST,
    title: "How it is counted",
    body: "The rules behind the numbers, written under the list.",
    counted:
      "Company = the LTO company name (the same names are combined). The " +
      "evaluator = the user on the Quality Evaluation step: rerouted entries " +
      "count, reassigned ones are skipped (the new person counts), and if " +
      "there are several, the latest. No such evaluator = Unassigned.",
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
