// src/components/tour/steps/pages/donation.js
// "How this page works" for the Donation page (pages/DonationPage.jsx).
// Targets are data-tour="dn-..." tags in DonationPage.jsx and
// components/donation/ActionMenu.jsx, StickyColumnsMenu.jsx, and "df-..."
// tags in AdvancedFilterModal.jsx.
// Rules checked against the page: tabs, search and filters all work on the
// loaded list (Pending = status For Evaluation; a date filter = that exact
// day; text filters = contains).
// The walkthrough opens the Filters popup and a row's menu to show them; it
// never presses Apply, Import, New Donation, Export or a menu item (never Delete).

import { waitTag, HELP_STEP } from "../shared";

const S_TOP = "Top of the page";
const S_FIND = "Finding records";
const S_TABLE = "The records";

// ── "Show me inside" the Filters popup (AdvancedFilterModal.jsx) ──
const S_FILTERS = "Filters";
const FILTERS_INSIDE = [
  {
    target: "df-fields",
    section: S_FILTERS,
    action: "type",
    title: "Filter by Column",
    body:
      "One box for each column. Text boxes find records that contain what you " +
      "type, a date finds that exact day, and Status is a list (Approved, " +
      "Disapproved, For Evaluation).",
  },
  {
    target: "df-reset",
    section: S_FILTERS,
    action: "click",
    title: "Reset",
    body: "Empties every box here. The table changes only when you press Apply Filters.",
  },
  {
    target: "df-apply",
    section: S_FILTERS,
    action: "click",
    title: "Apply Filters",
    body:
      "Shows only the records that match every box you filled in. Cancel (or " +
      "Esc) closes the window without changing anything.",
  },
];

// ── "Show me inside" a row's ⋮ menu (ActionMenu.jsx) ──
const S_MENU = "Row menu";
const MENU_INSIDE = [
  {
    target: "dn-act-info",
    section: S_MENU,
    action: "click",
    title: "Information",
    body: "All the details of this donation in one window.",
  },
  {
    target: "dn-act-update",
    section: S_MENU,
    action: "click",
    title: "Update Information",
    body: "Change the details, then check them before you save.",
  },
  {
    target: "dn-act-changelog",
    section: S_MENU,
    action: "click",
    title: "Change Log",
    body: "Every change made to this record: old and new values, who changed them and when.",
  },
  {
    target: "dn-act-delete",
    section: S_MENU,
    action: "click",
    title: "Delete",
    body: "Removes the record from the list. It asks you to confirm first.",
  },
];

export const DONATION_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to Donation",
    body: "Every donation record in one table. Filter it, search it, export it, or add new ones.",
  },
  // ── Top of the page ──
  {
    target: "dn-tabs",
    section: S_TOP,
    action: "click",
    title: "All, Approved and Pending",
    body:
      "Switch between every record, the approved ones and the pending ones. " +
      "The number on each tab is how many it holds.",
    counted: "Pending = status For Evaluation. Disapproved records show only under All Reports.",
  },
  {
    target: "dn-export",
    section: S_TOP,
    action: "click",
    title: "Export",
    body:
      "Pick the columns you want, then it saves the records shown now (after " +
      "the tab, search and filters, all pages) as an Excel file.",
  },
  {
    target: "dn-template",
    section: S_TOP,
    action: "click",
    title: "Download Template",
    body: "The Excel file to fill in before you import donations.",
  },
  {
    target: "dn-import",
    section: S_TOP,
    action: "click",
    title: "Import",
    body: "Opens a window to upload a filled-in template and add many records at once.",
  },
  {
    target: "dn-new",
    section: S_TOP,
    action: "click",
    title: "New Donation",
    body: "Opens a form to add one record by hand.",
  },
  // ── Finding records ──
  {
    target: "dn-head",
    section: S_FIND,
    title: "Donation Records",
    body: "How many records match the tab, search and filters.",
  },
  {
    target: "dn-search",
    section: S_FIND,
    action: "type",
    title: "Search",
    body:
      "Looks in Letter DTN, Registration DTN, Donation Registration No., " +
      "Donor, Donee, Product Name, Manufacturer and Batch/Lot No. The table " +
      "updates as you type.",
  },
  {
    target: "dn-filters",
    section: S_FIND,
    action: "click",
    title: "Filters",
    body: "Opens a window to filter by any column. The number on it is how many filters are on.",
    inside: { title: "Filters", steps: FILTERS_INSIDE, label: "Show me the filters" },
  },
  {
    target: "dn-pin",
    section: S_FIND,
    action: "click",
    title: "Pin Columns",
    body:
      "Tick columns to keep them fixed on the left while you scroll the table " +
      "sideways. The number shows how many are pinned; Clear unpins them all.",
  },
  {
    target: "dn-clear",
    section: S_FIND,
    action: "click",
    title: "Clear Filters",
    body: "Removes every filter at once. Shown only when a filter is on.",
  },
  {
    target: "dn-chips",
    section: S_FIND,
    action: "click",
    title: "Filters that are on",
    body: "One tag for each filter. Click its × to remove only that one.",
  },
  // ── The records ──
  {
    target: "dn-columns",
    section: S_TABLE,
    action: "click",
    title: "Sort by a column",
    body:
      "Click a column's title to sort by it; click it again to turn the order " +
      "around. The small × beside it removes the sort.",
    tips: ["The table is wide: scroll it sideways to see every column."],
  },
  {
    target: "dn-rows",
    section: S_TABLE,
    action: "click",
    title: "One row per record",
    body: "Double-click a row to open its Information. Tick rows and the top shows how many you ticked.",
    before: waitTag("dn-rows"),
  },
  {
    target: "dn-row-actions",
    section: S_TABLE,
    action: "click",
    title: "Row menu",
    body: "The ⋮ at the end of a row opens its menu: Information, Update Information, Change Log and Delete.",
    before: waitTag("dn-row-actions"),
    inside: { title: "Row menu", steps: MENU_INSIDE, close: "menu", label: "Show me the menu" },
  },
  {
    target: "dn-pages",
    section: S_TABLE,
    action: "click",
    title: "Pages",
    body: "Pick how many rows to show (25 to 200) and use « ‹ › » to move between pages.",
  },
  HELP_STEP,
];
