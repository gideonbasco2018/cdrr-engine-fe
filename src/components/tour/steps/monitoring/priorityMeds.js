// src/components/tour/steps/monitoring/priorityMeds.js
// "How this page works" for Monitoring → Priority Meds (tab key
// prioritymeds). Targets are data-tour tags in
// components/monitoring/priorityMeds/: pm-* (PriorityMedsView.jsx,
// BreakdownPanel.jsx), pr-* (the records list shown under the chart) and
// pq-* (the same list opened as a popup, PriorityMedsRecordsModal.jsx).
// Rules checked against app/crud/priority_meds.py (_base_conditions,
// _entry_type_conditions).

const S_PICK = "Choose what to see";
const S_NUM = "The numbers";
const S_LIST = "The applications";

const openTotal = () => document.querySelector('[data-tour="pm-total-num"]')?.click();
const noTotal = () =>
  document.querySelector('[data-tour="pm-total-num"][title]')
    ? null
    : "No in-progress applications for this program and entry type, so there is no list to open.";

// the list steps, for the copy under the chart (pr) or the popup (pq)
const listSteps = (p, popup) => [
  {
    target: `${p}-header`,
    section: S_LIST,
    title: popup ? "The list" : "The list under the chart",
    body: "Every in-progress application behind the total, with how many there are.",
  },
  {
    target: `${p}-tools`,
    section: S_LIST,
    action: "type",
    title: "Search and Export",
    body: "Search a DTN, generic or brand name. Export Excel downloads the list as it is filtered now.",
  },
  {
    target: `${p}-generic`,
    section: S_LIST,
    action: "pick",
    title: "Generic names",
    body:
      "Show only some generic names: open the list, search, tick one or more " +
      "(or Select all). Each picked name shows as a chip you can remove.",
  },
  {
    target: `${p}-table`,
    section: S_LIST,
    title: "The applications",
    body: "One row per application with its generic and brand name and its details.",
  },
  {
    target: `${p}-pages`,
    section: S_LIST,
    action: "click",
    title: "Pages",
    body: "How many there are, and Prev / Next.",
  },
  ...(popup
    ? [
        {
          target: `${p}-close`,
          section: S_LIST,
          action: "click",
          title: "Close",
          body: "Closes the list. Esc does the same.",
        },
      ]
    : []),
];

export const PRIORITY_MEDS_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to Priority Meds",
    body:
      "How many applications for priority medicines (cancer, rare disease, " +
      "vaccines, TB and HIV) are still in progress.",
  },

  // ── Choose what to see ──
  {
    target: "pm-tabs",
    section: S_PICK,
    action: "click",
    title: "Programs",
    body: "Cancer Meds, Rare Disease Meds, Flu Vaccines, Pneumococcal Vaccines, TB Meds or HIV Meds.",
    counted:
      "Each program counts applications whose status is IN PROGRESS and whose " +
      "pharmaceutical category or generic name belongs to it (for example, " +
      "TB leaves out DPP-4 diabetes medicines).",
  },
  {
    target: "pm-entry",
    section: S_PICK,
    action: "click",
    title: "Entry Type",
    body: "All, or click one or more entry types. It starts at ORIGINAL.",
    counted: "Applications with no entry type count as ORIGINAL.",
  },

  // ── The numbers ──
  {
    target: "pm-total",
    section: S_NUM,
    action: "click",
    title: "Total In-Progress Applications",
    body: "How many applications of this program are still in progress. Click the number to see them.",
    inside: {
      title: "The list",
      steps: listSteps("pq", true),
      open: openTotal,
      label: "Open a list",
      unavailable: noTotal,
    },
  },
  {
    target: "pm-table",
    section: S_NUM,
    title: "Breakdown Table",
    body: "The total split by pharmaceutical category, with each one's count.",
  },
  {
    target: "pm-export",
    section: S_NUM,
    action: "click",
    title: "Export Excel",
    body: "Downloads an Excel file with two sheets: the Summary (this breakdown) and the Pending Details (the applications).",
  },
  {
    target: "pm-chart",
    section: S_NUM,
    action: "hover",
    title: "The chart",
    body: "The same breakdown as bars. Point at a bar for its number.",
  },

  // ── The list under the chart ──
  ...listSteps("pr", false),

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
