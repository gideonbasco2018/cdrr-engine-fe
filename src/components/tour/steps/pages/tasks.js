// src/components/tour/steps/pages/tasks.js
// "How this page works" for Tasks (pages/TaskPage.jsx) — the CPR workflow
// tasks, not FGMP Tasks.
// Targets are data-tour="tk-..." tags in pages/TaskPage.jsx,
// components/tasks/QuickFilters.jsx and components/tasks/DataTable/index.jsx.
// Rules checked against the page: Sent By, Last Modified, Category and Target
// Until wait for Search (Enter in Sent By); Starred / Targeted apply at once;
// Quick Filter counts come from the open tab's tasks; one DTN jumps to its tab.
// Opening anything on a task marks it read, so the walkthrough only shows the
// row menu and never clicks an item, ticks a row or opens a task.

import { waitTag, HELP_STEP } from "../shared";

const S_FIND = "Finding tasks";
const S_FILTER = "Filters";
const S_TABLE = "Your tasks";

// ── "Show me inside" a row's ⋮ menu. Which items show depends on the tab;
// the walkthrough skips the ones that are not there. It closes like a popup
// (the clear layer behind it).
const S_MENU = "Row menu";
const MENU_INSIDE = [
  {
    target: "tk-act-claim",
    section: S_MENU,
    action: "click",
    title: "Claim Task",
    body: "Take this task so it moves to your My Tasks. Only in Unclaimed.",
  },
  {
    target: "tk-act-details",
    section: S_MENU,
    action: "click",
    title: "View Details",
    body:
      "Opens the task: its full details, documents, logs, and the form to act on it. " +
      "Double-clicking the row does the same.",
  },
  {
    target: "tk-act-applogs",
    section: S_MENU,
    action: "click",
    title: "Application Logs",
    body: "Every step the application went through: who held it, when, and its status.",
  },
  {
    target: "tk-act-changelog",
    section: S_MENU,
    action: "click",
    title: "Change Log",
    body: "The changes made to this record: old and new values, who changed them and when.",
  },
  {
    target: "tk-act-doctrack",
    section: S_MENU,
    action: "click",
    title: "View Doctrack Details",
    body: "The application's Doctrack record.",
  },
];

export const TASKS_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to Tasks",
    body: "The applications waiting for you at each step. Find them, open them and move them along.",
  },
  // ── Finding tasks ──
  {
    target: "tk-dtn",
    section: S_FIND,
    action: "type",
    title: "Search a DTN",
    body:
      "Type a DTN or Old RSN and press Enter or Search DTN. If it's on another " +
      "tab, the page jumps to that tab.",
    tips: [
      "Flip the switch to Multiple DTNs to paste many at once (comma, space or new line). The button shows how many it read.",
      "Many DTNs stay on the tab you're on.",
    ],
  },
  {
    target: "tk-quick",
    section: S_FIND,
    action: "click",
    title: "Quick Filters",
    body:
      "Application Type, Classification, Status and Processing Type, each with " +
      "how many tasks it has. Click one to show only those; All removes it.",
    tips: [
      "Click a list's title to fold it.",
      "◀ hides the panel. A purple number then shows how many Quick Filters are on.",
    ],
    counted: "The numbers count the tasks on the tab you're on.",
  },
  {
    target: "tk-tabs",
    section: S_FIND,
    action: "click",
    title: "Step tabs",
    body: "One tab for each step you have tasks in. The number is how many tasks you have there.",
    tips: [
      "🎯 = how many are targeted. 🕓 = how many are waiting to be claimed.",
      "A red dot means there are tasks there you haven't opened yet.",
      "Switching tabs clears the rows you ticked.",
    ],
  },
  {
    target: "tk-claim",
    section: S_FIND,
    action: "click",
    title: "My Tasks / Unclaimed",
    body:
      "Some steps are shared by a group. Unclaimed are the tasks nobody has " +
      "taken yet; claim one and it moves to your My Tasks.",
  },
  // ── Filters ──
  {
    target: "tk-sender",
    section: S_FILTER,
    action: "type",
    title: "Sent By",
    body: "Show only tasks sent by someone whose name has these letters.",
  },
  {
    target: "tk-modified",
    section: S_FILTER,
    action: "pick",
    title: "Last Modified",
    body: "Show only tasks last changed between these two dates.",
  },
  {
    target: "tk-category",
    section: S_FILTER,
    action: "pick",
    title: "Category",
    body: "Show only one establishment category.",
  },
  {
    target: "tk-starred",
    section: S_FILTER,
    action: "click",
    title: "Starred Only",
    body:
      "Show only the tasks you starred, in the order you starred them. The " +
      "number is how many you starred on this tab.",
  },
  {
    target: "tk-targeted",
    section: S_FILTER,
    action: "click",
    title: "Targeted Only",
    body: "Show only the tasks set as targets. The number is how many are on this tab.",
  },
  {
    target: "tk-target",
    section: S_FILTER,
    action: "pick",
    title: "Target Until",
    body: "Show only targeted tasks whose target date falls between these two dates.",
  },
  {
    target: "tk-search-btn",
    section: S_FILTER,
    action: "click",
    title: "Search",
    body:
      "Sent By, Last Modified, Category and Target Until wait for this button " +
      "(or Enter in Sent By). It turns blue when there's something to apply.",
    tips: ["Starred Only and Targeted Only work right away."],
  },
  {
    target: "tk-chips",
    section: S_FILTER,
    action: "click",
    title: "Active filters",
    body: "Every filter that's on. ✕ on one removes it; Clear all removes them all.",
  },
  // ── Your tasks ──
  {
    target: "tk-head",
    section: S_TABLE,
    title: "Task Data",
    body:
      "How many tasks match. How to use opens the older guide for this table. A " +
      "Sorted by tag shows the sort, when there is one.",
    tips: ["Compliance tabs also show what each deadline color means."],
    before: waitTag("tk-head"),
  },
  {
    target: "tk-colpick",
    section: S_TABLE,
    action: "click",
    title: "Columns",
    body: "Tick the columns to show or hide them. Show All brings them all back.",
  },
  {
    target: "tk-columns",
    section: S_TABLE,
    action: "click",
    title: "Sort by a column",
    body: "Click a column's title to sort by it; click it again to turn the order around.",
    tips: [
      "The box at the left ticks every task on the list.",
      "The table is wide: scroll it sideways to see every column.",
    ],
  },
  {
    target: "tk-rows",
    section: S_TABLE,
    action: "click",
    title: "One row per task",
    body:
      "Bold rows, and a blue dot on ⋮, are tasks you haven't opened yet. " +
      "Double-click a row to open it.",
    tips: [
      "★ stars a task, to find it later with Starred Only.",
      "🎯 shows a targeted task and its target date.",
      "Click the DTN to see its Doctrack details.",
      "On Compliance tabs, the row's left edge shows how close the deadline is.",
      "Tick rows to work on many at once: Generate Transmittal (PDF, Excel or both), " +
        "Endorse Selected Applications or End Task (depends on the step), and " +
        "Claim Selected in Unclaimed. Close Task (Final) is turned off for now.",
    ],
  },
  {
    target: "tk-row-actions",
    section: S_TABLE,
    action: "click",
    title: "Row menu",
    body: "The ⋮ at the end of a row opens its menu. What's on it depends on the tab.",
    before: waitTag("tk-row-actions"),
    inside: { title: "Row menu", steps: MENU_INSIDE, label: "Show me the menu" },
  },
  {
    target: "tk-pages",
    section: S_TABLE,
    action: "click",
    title: "Pages",
    body: "Pick how many rows to show (10 to 100), type a page number to jump to it, or use ‹ and › to move one page.",
  },
  HELP_STEP,
];
