// src/components/tour/steps/monitoring/inProgressByYear.js
// "How this page works" for Monitoring → In Progress by Year (tab key
// inprogressbyyear). Targets are data-tour="ib-..." tags in
// components/monitoring/teamOverview/InProgressByYearView.jsx, "iq-..." in
// its DrilldownModal (the list behind a number) and "ie-..." in its
// ExportChoiceModal.
// Rules checked against app/crud/target_assignment.py
// (get_in_progress_year_matrix) and the page's splitUnitMembers /
// includeSupervisors code.

const S_TOOLS = "Choose what to see";
const S_TABLE = "The table";

// the first number in the table (a member's count for the first year)
const firstNumber = () => document.querySelector('[data-tour="ib-table"] tbody button[title]');
const openFirstNumber = () => firstNumber()?.click();
const noNumber = () =>
  firstNumber() ? null : "No in-progress tasks with these filters, so there is no list to open.";

// ── "Open a list": the tasks behind a number ──
const S_LIST = "The list";
const LIST_INSIDE = [
  {
    target: "iq-header",
    section: S_LIST,
    title: "What this list is",
    body: "Whose tasks (a member, a unit or all units), which year, and how many are in progress.",
  },
  {
    target: "iq-tools",
    section: S_LIST,
    action: "type",
    title: "Search and Export",
    body: "Search a DTN or brand. Export Excel downloads every row that matches what you see.",
  },
  {
    target: "iq-dtn",
    section: S_LIST,
    action: "click",
    title: "The tasks",
    body:
      "One row per in-progress task: DTN and brand, date received, product " +
      "class, app type, processing type, step and status. Click a DTN for its Doctrack details.",
  },
  {
    target: "iq-actions",
    section: S_LIST,
    action: "click",
    title: "Details and Logs",
    body: "Details opens the full record; Logs shows every step it went through.",
  },
  {
    target: "iq-steps",
    section: S_LIST,
    action: "click",
    title: "By step",
    body: "How many of these tasks are at each step. Click a step to show only those; click again to undo.",
  },
  {
    target: "iq-pages",
    section: S_LIST,
    action: "click",
    title: "Pages",
    body: "How many there are, how many to show per page, and Prev / Next.",
  },
  {
    target: "iq-close",
    section: S_LIST,
    action: "click",
    title: "Close",
    body: "Closes the list. Esc does the same.",
  },
];

// ── "Show me inside": the Export window ──
const S_EXP = "Export";
const EXPORT_INSIDE = [
  {
    target: "ie-options",
    section: S_EXP,
    action: "click",
    title: "PDF or Excel",
    body:
      "PDF to print or send, Excel to edit or compute. Either one follows the " +
      "filters you have set. The walkthrough does not press them.",
  },
  {
    target: "ie-close",
    section: S_EXP,
    action: "click",
    title: "Close",
    body: "Closes the window without exporting.",
  },
];

export const IN_PROGRESS_BY_YEAR_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to In Progress by Year",
    body:
      "Every unit and member, with their in-progress tasks split by the year " +
      "the application was received by the center.",
  },

  // ── Choose what to see ──
  {
    target: "ib-toolbar",
    section: S_TOOLS,
    action: "pick",
    title: "Units, app types, entry types and steps",
    body:
      "Narrow the table to some units, app types, entry types or steps. You " +
      "can pick more than one in each; the total at the left follows them.",
    counted:
      "A blank entry type counts as ORIGINAL, and a blank step as Unspecified.",
  },
  {
    target: "ib-supervisors",
    section: S_TOOLS,
    action: "click",
    title: "Supervisors",
    body:
      "On: supervisors' own tasks are shown and counted. Off: they are left " +
      "out, and their numbers are taken off the unit totals.",
  },
  {
    target: "ib-charts",
    section: S_TOOLS,
    action: "click",
    title: "Charts",
    body: "Shows or hides a chart beside each unit.",
  },
  {
    target: "ib-chartmode",
    section: S_TOOLS,
    action: "click",
    title: "By year or Members by year",
    body: "With Charts on: each unit's chart shows its total per year, or each member per year. Point at a bar for its number.",
  },
  {
    target: "ib-refresh",
    section: S_TOOLS,
    action: "click",
    title: "Refresh",
    body: "Loads the numbers again.",
  },
  {
    target: "ib-export",
    section: S_TOOLS,
    action: "click",
    title: "Export",
    body: "Saves the table as it is shown now, as PDF or Excel.",
    inside: { title: "Export", steps: EXPORT_INSIDE },
  },

  // ── The table ──
  {
    target: "ib-years",
    section: S_TABLE,
    title: "One column per year",
    body: "The year the application was received by the center, oldest first, then Total.",
    counted:
      "The year comes from Date Received (Center). Rows without a proper date " +
      "go under No date (only shown when there are some).",
  },
  {
    target: "ib-table",
    section: S_TABLE,
    action: "click",
    title: "Units and members",
    body:
      "Each unit, then one row per member with their in-progress tasks per " +
      "year. Click any number to see the tasks behind it.",
    counted:
      "In progress = tasks whose status is not finished (Completed, Closed, " +
      "Released) or stopped (Cancelled, Rejected, Denied), the same rule as " +
      "the Team Overview cards. It counts tasks, so the totals match those cards.",
    inside: {
      title: "The list",
      steps: LIST_INSIDE,
      open: openFirstNumber,
      label: "Open a list",
      unavailable: noNumber,
    },
  },
  {
    target: "ib-total",
    section: S_TABLE,
    action: "click",
    title: "Total, then supervisors",
    body:
      "Total = the member rows above it only. Below it come the supervisors " +
      "and statisticians with their own numbers (their names are also listed under the unit name).",
    tips: ["In Safety & Efficacy, only plain S&E members get a member row."],
  },
  {
    target: "ib-unittotal",
    section: S_TABLE,
    action: "click",
    title: "Unit total",
    body: "Everyone in the unit together. With Supervisors off, it is the members only.",
  },
  {
    target: "ib-grand",
    section: S_TABLE,
    action: "click",
    title: "Grand total",
    body: "All the units shown, per year and in total. Click a number to list those tasks.",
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
