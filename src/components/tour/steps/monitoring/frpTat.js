// src/components/tour/steps/monitoring/frpTat.js
// "How this page works" for Monitoring → FRP TAT (tab key frptat).
// Targets are data-tour="ft-..." tags in
// components/monitoring/frpTat/FRPTatView.jsx.
// Rules checked against app/crud/analytics.py (get_analytics_frp_tat_trend)
// and the page's passCount / exceededCount code.

const S_FILT = "Choose what to see";
const S_NUM = "The numbers";

export const FRP_TAT_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to FRP TAT",
    body:
      "How long FRP and CRP applications take, from received to released, " +
      "month by month, against their Citizen's Charter timeline.",
  },

  // ── Choose what to see ──
  {
    target: "ft-years",
    section: S_FILT,
    action: "click",
    title: "Years",
    body: "All, or click one or more years. Reset (when shown) clears the years and the month.",
  },
  {
    target: "ft-month",
    section: S_FILT,
    action: "pick",
    title: "Month",
    body: "All months, or one month of the year.",
  },
  {
    target: "ft-basis",
    section: S_FILT,
    action: "click",
    title: "Based on",
    body:
      "Date Received puts each application in the month it came in; Date " +
      "Released puts it in the month it was released.",
  },
  {
    target: "ft-tracks",
    section: S_FILT,
    action: "click",
    title: "Day tracks",
    body:
      "One tab per Citizen's Charter timeline (for example 20-Day Track). " +
      "Everything below is for the track you pick; Unknown = no timeline recorded.",
  },

  // ── The numbers ──
  {
    target: "ft-cards",
    section: S_NUM,
    action: "hover",
    title: "The cards",
    body:
      "Total applications, the overall average TAT, the best and the longest, " +
      "the pass rate and the months exceeded. Point at a card to see it split " +
      "by LOD, eNOD and CPR.",
    counted:
      "Only FRP and CRP applications that are COMPLETED with a valid Date " +
      "Received (Central) and Date Released. TAT = working days between the " +
      "two. Pass rate = months whose average TAT is within the track's days, " +
      "out of all months (green 80% or more, amber 50% or more, red less). " +
      "Months exceeded = months whose average is over the track's days.",
  },
  {
    target: "ft-current",
    section: S_NUM,
    title: "Current month",
    body: "This month's numbers so far, with the document types released.",
  },
  {
    target: "ft-charts",
    section: S_NUM,
    action: "hover",
    title: "The charts",
    body:
      "The average TAT per month with the track's target line, the average " +
      "by document type, and a target heatmap per month and year. Point at a " +
      "month to see its numbers.",
  },
  {
    target: "ft-more",
    section: S_NUM,
    action: "hover",
    title: "More charts",
    body: "Applications volume: how many were received each month, stacked by document type.",
  },
  {
    target: "ft-table",
    section: S_NUM,
    action: "hover",
    title: "Month by month",
    body:
      "Each month's applications, average, shortest and longest TAT, how far " +
      "it is from the target, and whether it passed. Point at a cell for its split by document type.",
  },
  {
    target: "ft-pages",
    section: S_NUM,
    action: "click",
    title: "Pages",
    body: "Move between pages of months.",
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
