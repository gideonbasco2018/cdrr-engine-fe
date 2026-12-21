// src/components/tour/steps/monitoring/frpMonitoring.js
// "How this page works" for Monitoring → FRP and CRP Monitoring (tab key
// frpmonitoring). Targets are data-tour="fm-..." tags in
// components/monitoring/frpMonitoring/FRPMonitoringView.jsx, and "fa-..."
// in its ApplicationsModal.jsx (the list behind a number).
// Wording follows the page's own labels and subtitles.

import { HELP_STEP } from "../shared";

const S_TOP = "At a glance";
const S_MORE = "Breakdowns";

const openTotal = () => document.querySelector('[data-tour="fm-kpi-all"]')?.click();

// ── "Open a list": the applications behind a number ──
const S_LIST = "The applications";
const LIST_INSIDE = [
  {
    target: "fa-header",
    section: S_LIST,
    title: "What this list is",
    body: "Which number you opened (all, released this month, pending compliance, overdue or a month) and how many applications.",
  },
  {
    target: "fa-tools",
    section: S_LIST,
    action: "type",
    title: "Search and filters",
    body:
      "Search a DTN, product or company; switch the list (all, released, " +
      "pending, overdue ...); Advanced filters narrows by company, brand, " +
      "generic name, dosage form, uploader, manufacturer and more. Clear all starts over.",
  },
  {
    target: "fa-content",
    section: S_LIST,
    title: "The applications",
    body:
      "One row per application with its type, status, document type, " +
      "product, company and category. A month opened from the trend chart " +
      "shows two lists side by side: received and released that month.",
  },
  {
    target: "fa-close",
    section: S_LIST,
    action: "click",
    title: "Close",
    body: "Closes the list.",
  },
];

export const FRP_MONITORING_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to FRP and CRP Monitoring",
    body:
      "How the Facilitated Review Pathway and Collaborative Registration " +
      "Procedure applications are doing: totals, status, trend and alerts.",
  },

  // ── At a glance ──
  {
    target: "fm-refresh",
    section: S_TOP,
    action: "click",
    title: "Refresh",
    body: "Loads every section again with the latest numbers.",
  },
  {
    target: "fm-period",
    section: S_TOP,
    action: "pick",
    title: "From – To",
    body:
      "Pick a received range: a From year (and month) and a To year (and " +
      "month). Leave a month blank for the whole year. ✕ clears it.",
    tips: [
      "The four numbers, the donuts, the countries and the categories follow it; with one year picked, the trend chart shows that year.",
      "Pending Compliance and Overdue always show right now, so they are not filtered.",
    ],
  },
  {
    target: "fm-kpis",
    section: S_TOP,
    action: "click",
    title: "The four numbers",
    body:
      "Total applications, released this month, pending compliance (waiting " +
      "for the client) and overdue (past the processing timeline). Click one " +
      "to see its applications; point at the total to see it split by status.",
    tips: [
      "With a From – To range picked, the first two become received and released in that range, and the list you open starts with the same dates.",
    ],
    inside: { title: "The applications", steps: LIST_INSIDE, open: openTotal, label: "Open a list" },
  },
  {
    target: "fm-status",
    section: S_TOP,
    title: "Application Type Distribution",
    body: "A donut of all FRP and CRP applications, split by application type.",
  },
  {
    target: "fm-doctypes",
    section: S_TOP,
    title: "Document Types",
    body: "A donut of the applications split by document type, most first.",
  },
  {
    target: "fm-trend",
    section: S_TOP,
    action: "click",
    title: "Received vs Released Trend",
    body:
      "Received and released per month. Click a month to see that month's " +
      "received and released applications side by side.",
  },

  // ── Breakdowns ──
  {
    target: "fm-countries",
    section: S_MORE,
    title: "Top Countries by Entity Type",
    body: "The top countries for each entity type: click a tab (manufacturer and the others) to switch, and page through them.",
  },
  {
    target: "fm-categories",
    section: S_MORE,
    title: "Product Category Breakdown",
    body: "How many applications fall in each product category.",
  },
  {
    target: "fm-compliance",
    section: S_MORE,
    title: "Compliance Monitoring",
    body:
      "FRP release compliance: pending requests, resolved, issued this month " +
      "and the average days waiting.",
  },
  {
    target: "fm-alerts",
    section: S_MORE,
    title: "Alerts & Notifications",
    body: "Things that need attention, grouped as critical, warning and info.",
  },
  {
    target: "fm-activity",
    section: S_MORE,
    title: "Recent Activity Feed",
    body: "The latest events on FRP and CRP applications.",
  },

  HELP_STEP,
];
