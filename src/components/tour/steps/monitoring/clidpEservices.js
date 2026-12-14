// src/components/tour/steps/monitoring/clidpEservices.js
// "How this page works" for Monitoring → Priority Meds (CLIDP) (tab key
// clidpeservices). Targets are data-tour tags: cl-* in
// components/monitoring/clidpEservices/ClidpEservicesView.jsx and
// ClidpBreakdownPanel.jsx, cq-* in components/monitoring/shared/
// RecordsListModal.jsx (used only by this tab).
// The numbers come from the eServices database; when it cannot be reached
// the page shows an error and the number steps are left out.

const S_PICK = "Choose what to see";
const S_NUM = "The numbers";
const S_LIST = "The applications";

const openTotal = () => document.querySelector('[data-tour="cl-total-num"]')?.click();
const noTotal = () =>
  document.querySelector('[data-tour="cl-total-num"][title]')
    ? null
    : "No applications for this group, status and step, so there is no list to open.";

const LIST_INSIDE = [
  {
    target: "cq-header",
    section: S_LIST,
    title: "The list",
    body: "Every application behind the total, with how many there are.",
  },
  {
    target: "cq-tools",
    section: S_LIST,
    action: "type",
    title: "Search and Export",
    body:
      "Search an application number, generic or brand name. Export Excel " +
      "downloads the list as it is filtered now.",
  },
  {
    target: "cq-generic",
    section: S_LIST,
    action: "pick",
    title: "Generic names",
    body: "Show only some generic names: open the list, search, tick one or more. Each shows as a chip you can remove.",
  },
  {
    target: "cq-table",
    section: S_LIST,
    title: "The applications",
    body: "One row per application, by application number, with its product details.",
  },
  {
    target: "cq-pages",
    section: S_LIST,
    action: "click",
    title: "Pages",
    body: "How many there are, and Prev / Next.",
  },
  {
    target: "cq-close",
    section: S_LIST,
    action: "click",
    title: "Close",
    body: "Closes the list. Esc does the same.",
  },
];

export const CLIDP_ESERVICES_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to Priority Meds (CLIDP)",
    body: "Priority medicine applications filed through eServices, by drug group, status and current step.",
  },

  // ── Choose what to see ──
  {
    target: "cl-groups",
    section: S_PICK,
    action: "click",
    title: "Drug groups",
    body: "One tab per drug group. Everything below is for the group you pick.",
  },
  {
    target: "cl-status",
    section: S_PICK,
    action: "click",
    title: "Pending or Completed",
    body: "Switch between applications still pending and those completed.",
  },
  {
    target: "cl-refresh",
    section: S_PICK,
    action: "click",
    title: "Refresh",
    body: "Loads the numbers again from eServices.",
  },
  {
    target: "cl-step",
    section: S_PICK,
    action: "click",
    title: "Current Step",
    body:
      "Only applications at one step: Application, Pre-assessment, Evaluation, " +
      "Quality Assurance, Approval or Payment. All = every step.",
    tips: ["Completed starts on Approval; Pending starts on All."],
  },

  // ── The numbers ──
  {
    target: "cl-total",
    section: S_NUM,
    action: "click",
    title: "Total applications",
    body:
      "How many Pending (or Completed) applications match, at the step you " +
      "picked. Click the number to see them.",
    inside: {
      title: "The list",
      steps: LIST_INSIDE,
      open: openTotal,
      label: "Open a list",
      unavailable: noTotal,
    },
  },
  {
    target: "cl-table",
    section: S_NUM,
    title: "Breakdown Table",
    body: "The total split into its categories, with each one's count.",
  },
  {
    target: "cl-chart",
    section: S_NUM,
    action: "hover",
    title: "The chart",
    body: "The same breakdown as bars. Point at a bar for its number.",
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
