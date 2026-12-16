// src/components/tour/steps/pages/dashboard.js
// "How this page works" for the Dashboard page: one list for the Main
// Dashboard and one for the FGMP Dashboard. Targets are data-tour="db-..."
// tags in pages/DashboardPage.jsx, pages/dashboard/*DashboardView.jsx and
// components/dashboard/*.
// The two dashboards count "Completed" differently (see crud/dashboard_chart.py
// and crud/gmp_dashboard_chart.py), so their "counted" notes are not the same.

import { HELP_STEP } from "../shared";

const S_TOP = "Dashboard";
const S_NUMBERS = "Your numbers";
const S_LISTS = "Lists";

const IMPERSONATION = {
  target: "db-impersonation",
  section: S_TOP,
  action: "click",
  title: "Viewing as another user",
  body: "All numbers here are that person's. Stop Impersonation brings you back to your own.",
};

const SWITCH = {
  target: "db-switch",
  section: S_TOP,
  action: "click",
  title: "Which dashboard",
  body: "Main Dashboard is for the licensing unit. FGMP Dashboard is for the FGMP taskforce.",
  tips: ["The ◀ and ▶ buttons hide and show this list."],
};

const PERIOD = {
  target: "db-period",
  section: S_NUMBERS,
  action: "pick",
  title: "Pick the period",
  body:
    "Daily shows each day of one month, Monthly each month of one year, Yearly " +
    "all years. It changes the number cards, the chart, the circle and the table.",
};

// ── "Open a list": a Processing Type number (ProcessingTypeDetailModal.jsx,
// dp-* tags) ──
const S_PTYPE = "Processing type";
const firstPtypeNumber = () =>
  document.querySelector('[data-tour="db-ptype"] tbody button:not([disabled])');
const openPtype = () => firstPtypeNumber()?.click();
const noPtype = () =>
  firstPtypeNumber() ? null : "No received or completed tasks in this period, so there is nothing to open.";
const PTYPE_INSIDE = [
  {
    target: "dp-header",
    section: S_PTYPE,
    action: "pick",
    title: "Processing type, entry type and period",
    body:
      "Which processing type you opened. Narrow it to some entry types, and " +
      "count it Daily, Monthly or Yearly (pick the year or month when asked).",
  },
  {
    target: "dp-chart",
    section: S_PTYPE,
    action: "hover",
    title: "Chart and period table",
    body: "Received and completed over time for this processing type, with a table of the same numbers.",
  },
  {
    target: "dp-apps",
    section: S_PTYPE,
    action: "click",
    title: "The applications",
    body: "The tasks behind the number. Click a DTN for its Doctrack details; each row has an actions menu.",
  },
  {
    target: "dp-pages",
    section: S_PTYPE,
    action: "click",
    title: "Pages",
    body: "Move between pages of the list.",
  },
  {
    target: "dp-close",
    section: S_PTYPE,
    action: "click",
    title: "Close",
    body: "Closes the window.",
  },
];

export const DASHBOARD_MAIN_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to your Dashboard",
    body: "Your own work at a glance: what came to you, what you finished and what is still open.",
  },
  IMPERSONATION,
  SWITCH,
  PERIOD,
  {
    target: "db-kpis",
    section: S_NUMBERS,
    action: "click",
    title: "Number cards",
    body: "Total Received, Completed, On Process and Target for the period.",
    tips: ["Click Total Received, Completed or On Process to see the list behind the number."],
    counted:
      "These count tasks, not applications: an application that comes to you " +
      "twice counts twice. Received = given to you in the period. Completed = " +
      "finished in the period, even if received earlier. On Process = received " +
      "in the period and still open. Target shows 0 because no target is stored yet.",
  },
  {
    target: "db-chart",
    section: S_NUMBERS,
    action: "hover",
    title: "Trend chart",
    body: "How your numbers move over the period. The dots above the chart name each colour.",
    tips: ["Point at a day, month or year to see its numbers."],
  },
  {
    target: "db-breakdown",
    section: S_NUMBERS,
    title: "Status Breakdown",
    body: "Completed and On Process shown as parts of a circle, with Received in the middle.",
    counted:
      "The percent in the middle is Completed ÷ Received. It can pass 100% when " +
      "you finish many tasks that came to you earlier.",
  },
  {
    target: "db-table",
    section: S_NUMBERS,
    action: "click",
    title: "Data Table",
    body: "The same numbers, one row for each day, month or year, with a Total row.",
    tips: ["Click an underlined number to see the list behind it."],
    counted:
      "Total Received = tasks given to you on that date. Completed = tasks you " +
      "finished on that date, even if they were received earlier.",
  },
  {
    target: "db-ptype",
    section: S_NUMBERS,
    action: "click",
    title: "Processing Type Summary",
    body:
      "What you received and completed in the period, per processing type, " +
      "with chips per entry type (received / completed). Click a number to " +
      "see its details.",
    counted:
      "Received = tasks given to you in the period (the same as Total " +
      "Received). Completed = tasks you finished in the period (the same as Completed).",
    inside: {
      title: "Processing type",
      steps: PTYPE_INSIDE,
      open: openPtype,
      label: "Open a list",
      unavailable: noPtype,
    },
  },
  {
    target: "db-inprogress",
    section: S_LISTS,
    action: "click",
    title: "In Progress by Year",
    body: "Your open tasks, grouped by the year the application was received at central, then by step.",
    tips: ["Click the circle, a year or a step to see those applications."],
    counted: "All open tasks. The period picked above does not change this box.",
  },
  {
    target: "db-recent",
    section: S_LISTS,
    action: "click",
    title: "Recent Applications",
    body: "Your latest applications, with your step and its status.",
    tips: ["See all opens the full list."],
  },
  {
    target: "db-uploads",
    section: S_LISTS,
    action: "click",
    title: "Upload History",
    body: "The batches you uploaded by Excel import, with how many records each had.",
    tips: ["Pick From and To, then Filter. Clear removes the dates."],
  },
  HELP_STEP,
];

export const DASHBOARD_GMP_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to the FGMP Dashboard",
    body: "Your own FGMP work at a glance: what came to you, what is done and what is still open.",
  },
  IMPERSONATION,
  SWITCH,
  PERIOD,
  {
    target: "db-kpis",
    section: S_NUMBERS,
    action: "click",
    title: "Number cards",
    body: "Total Received, Completed, On Process and Target for the period.",
    tips: ["Click Total Received, Completed or On Process to see the list behind the number."],
    counted:
      "These count tasks, not applications: an application returned to you " +
      "counts again. Received = given to you in the period. Completed = those " +
      "tasks that are completed now. On Process = those still open. Target " +
      "shows 0 because no target is stored yet.",
  },
  {
    target: "db-chart",
    section: S_NUMBERS,
    action: "hover",
    title: "Trend chart",
    body: "How your numbers move over the period. The dots above the chart name each colour.",
    tips: ["Point at a day, month or year to see its numbers."],
  },
  {
    target: "db-breakdown",
    section: S_NUMBERS,
    title: "Status Breakdown",
    body: "Completed and On Process shown as parts of a circle, with Received in the middle.",
    counted: "The percent in the middle is Completed ÷ Received.",
  },
  {
    target: "db-table",
    section: S_NUMBERS,
    title: "Data Table",
    body: "The same numbers, one row for each day, month or year, with a Total row.",
    counted:
      "Both columns go by the date the task was given to you. Completed = how " +
      "many of that date's tasks are completed now, whenever you finished them.",
  },
  {
    target: "db-recent",
    section: S_LISTS,
    action: "click",
    title: "Recent Applications",
    body: "Your latest FGMP applications, with your step and its status.",
    tips: ["Click a row to see the application.", "See all opens the full list."],
  },
  {
    target: "db-posteval",
    section: S_LISTS,
    action: "click",
    title: "Post-Evaluation Status",
    body:
      "Applications you finished your part on that are not released yet, and " +
      "where each one is now.",
    tips: ["Click a row to see the application.", "See all opens the full list."],
    counted:
      "Moved forward = now with a later step. Returned to me = back on a step " +
      "you had completed. Applications just re-routed by an admin are left out.",
  },
  {
    target: "db-released",
    section: S_LISTS,
    action: "click",
    title: "Released",
    body: "How many released applications you worked on. Click to see them.",
    counted: "Each application is counted once.",
  },
  HELP_STEP,
];
