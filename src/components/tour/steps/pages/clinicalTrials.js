// src/components/tour/steps/pages/clinicalTrials.js
// "How this page works" for the Clinical Trials page (pages/ClinicalTrialPage.jsx).
// Targets are data-tour="ct-..." tags in ClinicalTrialPage.jsx and
// components/clinicalTrial/RowActionMenu.jsx.
// Rules checked against the page (Quick Filter counts come from the first
// 1000 trials, unfiltered) and app/crud/clinical_trial.py (search fields).
// The walkthrough opens a row's menu to show it; it never presses Upload,
// Export, Download Template or a menu item.

import { waitTag, HELP_STEP } from "../shared";

const S_QUICK = "Quick Filters";
const S_TOP = "Top of the page";
const S_TABLE = "The trials";

// ── "Show me inside" a row's ⋮ menu (RowActionMenu.jsx) ──
const S_MENU = "Row menu";
const MENU_INSIDE = [
  {
    target: "ct-act-view",
    section: S_MENU,
    action: "click",
    title: "View Details",
    body: "All the trial's details, grouped, with its drugs.",
  },
  {
    target: "ct-act-update",
    section: S_MENU,
    action: "click",
    title: "Update",
    body: "Change the trial's details. You check the changes before they are saved.",
  },
  {
    target: "ct-act-log",
    section: S_MENU,
    action: "click",
    title: "View Change Logs",
    body: "Every change made to this trial: old and new values, who changed them and when.",
  },
];

export const CLINICAL_TRIALS_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to Clinical Trials",
    body: "Every clinical trial in one table. Filter it, search it, export it, or upload new ones.",
  },
  // ── Quick Filters ──
  {
    target: "ct-quick",
    section: S_QUICK,
    action: "click",
    title: "Quick Filters",
    body:
      "Study Phase and Type of Drug, each with how many it has. Click one to " +
      "show only those in the table; All removes it.",
    tips: [
      "Click a list's title to fold it.",
      "◀ hides the panel. A purple number then shows how many Quick Filters are on.",
    ],
    counted:
      "The numbers are for all trials; the search and the other list do not " +
      "change them. Type of Drug counts drugs, so a trial with two drugs of " +
      "that type counts twice.",
  },
  // ── Top of the page ──
  {
    target: "ct-tabs",
    section: S_TOP,
    action: "click",
    title: "All Trials",
    body: "How many trials there are in all. Clicking it removes the Quick Filters.",
  },
  {
    target: "ct-export",
    section: S_TOP,
    action: "click",
    title: "Export",
    body:
      "Saves every trial that matches your search and Quick Filters (all " +
      "pages) as an Excel file. The number is how many trials it will save.",
  },
  {
    target: "ct-template",
    section: S_TOP,
    action: "click",
    title: "Download Template",
    body: "The Excel file to fill in before you upload new trials.",
  },
  {
    target: "ct-upload",
    section: S_TOP,
    action: "click",
    title: "Upload New Trial",
    body:
      "Pick a filled-in template (.xlsx). A preview shows what will be added " +
      "first; nothing is saved until you confirm it.",
    tips: ["After the upload, a note shows how many rows were added or skipped, and why."],
  },
  // ── The trials ──
  {
    target: "ct-search",
    section: S_TABLE,
    action: "type",
    title: "Search",
    body:
      "Looks in Protocol Number, Study Title, Sponsor, CRO, CT Reference " +
      "Number, IL Approval Number and IP Name. The table updates as you type.",
  },
  {
    target: "ct-head",
    section: S_TABLE,
    title: "Data",
    body: "How many trials match. Tick rows in the table and it shows how many you ticked.",
  },
  {
    target: "ct-rows",
    section: S_TABLE,
    title: "One row per drug",
    body:
      "A trial with three drugs shows on three rows: the trial's details " +
      "repeat, the drug columns change. It still counts as one trial.",
    tips: ["The table is wide: scroll it sideways to see every column."],
    before: waitTag("ct-rows"),
  },
  {
    target: "ct-row-actions",
    section: S_TABLE,
    action: "click",
    title: "Row menu",
    body: "The ⋮ at the end of a row opens its menu: View Details, Update and View Change Logs.",
    before: waitTag("ct-row-actions"),
    inside: { title: "Row menu", steps: MENU_INSIDE, close: "menu", label: "Show me the menu" },
  },
  {
    target: "ct-pages",
    section: S_TABLE,
    action: "click",
    title: "Pages",
    body: "Pick how many trials to show (10 to 100) and use ‹ and › to move one page.",
  },
  HELP_STEP,
];
