// src/components/tour/steps/monitoring/fastestProcessing.js
// "How this page works" for Monitoring → Fastest Processing (tab key
// fastestprocessing). Targets are data-tour="fp-..." tags in
// components/monitoring/fastestProcessing/FastestProcessingView.jsx. Its
// numbers open the same records list as Analytics (YearRecordsModal), so
// that walk is reused from ./analytics (RECORDS_INSIDE).
// Rules checked against the page's two "How it is counted" notes.
import { RECORDS_INSIDE } from "./analytics";

const S_FILT = "Choose what to see";
const S_APPS = "Fastest applications";
const S_COS = "Fastest companies";

const openReleasedTile = () =>
  document.querySelector('[data-tour="fp-tile-open"]')?.click();
const noReleased = () =>
  document.querySelector('[data-tour="fp-tile-open"]')
    ? null
    : "Nothing was released in this period, so there is no list to open.";

export const FASTEST_PROCESSING_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to Fastest Processing",
    body:
      "The applications that were processed in the fewest working days, and " +
      "the companies whose applications are processed fastest on average.",
  },

  // ── Choose what to see ──
  {
    target: "fp-year",
    section: S_FILT,
    action: "pick",
    title: "Year",
    body: "The year the applications were released.",
  },
  {
    target: "fp-month",
    section: S_FILT,
    action: "pick",
    title: "Month (released)",
    body: "All months of the year, or one release month.",
  },
  {
    target: "fp-top",
    section: S_FILT,
    action: "click",
    title: "Top 10, 20 or 50",
    body: "How many applications and companies to list.",
  },
  {
    target: "fp-min",
    section: S_FILT,
    action: "click",
    title: "Companies: min. apps",
    body:
      "Only companies with at least this many CPR and Cert released are " +
      "ranked, so one quick application does not put a company on top.",
  },
  {
    target: "fp-tiles",
    section: S_FILT,
    action: "click",
    title: "At a glance",
    body:
      "How many were released, the average and the fastest processing time, " +
      "and how many companies are ranked. Click the released tile to see its applications.",
    inside: {
      title: "Records list",
      steps: RECORDS_INSIDE,
      open: openReleasedTile,
      label: "Open a list",
      unavailable: noReleased,
    },
  },

  // ── Fastest applications ──
  {
    target: "fp-apps-filters",
    section: S_APPS,
    action: "pick",
    title: "Entry Type, App Type, CPR / Cert",
    body:
      "Narrow the list to an entry type and some app types, and show CPR, " +
      "Cert or both. The tiles above follow the same choice.",
  },
  {
    target: "fp-apps",
    section: S_APPS,
    title: "The fastest applications",
    body:
      "Ranked by working days from received to released, fewest first (gold, " +
      "silver, bronze for the top 3), with the company, product, dates and evaluator.",
  },
  {
    target: "fp-dtn",
    section: S_APPS,
    action: "click",
    title: "The DTN",
    body: "Click a DTN to see its Doctrack details.",
  },
  {
    target: "fp-row-actions",
    section: S_APPS,
    action: "click",
    title: "Actions",
    body: "View Details (the full record) or View Application Logs (every step it went through).",
  },
  {
    target: "fp-apps-how",
    section: S_APPS,
    title: "How it is counted",
    body: "The rules behind this list, written under it.",
    counted:
      "Processing time = working days (Mon–Fri; holidays are not taken out) " +
      "from Date Received (Center) to Date Released. The month is the release " +
      "month. Ties go to the earlier release date. The evaluator = the user on " +
      "the Quality Evaluation step (rerouted counted, reassigned skipped).",
  },

  // ── Fastest companies ──
  {
    target: "fp-cos",
    section: S_COS,
    title: "The fastest companies",
    body:
      "Companies ranked by the average working days of their CPR and Cert " +
      "released in the period, fastest first.",
  },
  {
    target: "fp-co-row",
    section: S_COS,
    action: "click",
    title: "One company",
    body:
      "Its rank, average days, and the number of apps, CPR and Cert (click " +
      "any of them to see those applications). Click the row to see each " +
      "evaluator's share and own average.",
  },
  {
    target: "fp-expand",
    section: S_COS,
    action: "click",
    title: "Expand all",
    body: "Opens (or closes) the evaluator rows of every company at once.",
  },
  {
    target: "fp-cos-how",
    section: S_COS,
    title: "How it is counted",
    body: "The rules behind the company ranking.",
    counted:
      "Company = the LTO company name (the same names are combined). Only " +
      "companies with at least the chosen number of applications are ranked.",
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
