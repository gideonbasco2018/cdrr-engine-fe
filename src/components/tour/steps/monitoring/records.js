// src/components/tour/steps/monitoring/records.js
// "How this page works" for Monitoring → Records.
// Targets are data-tour="..." marks in records/TasksPerUser.jsx and
// records/AllRecords.jsx. Rules checked against app/crud/monitoring.py
// (get_users_task_summary, _build_all_records_query, _timeline).

const S_USERS = "Tasks per User";
const S_ALL = "All Records";

export const RECORDS_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to Records",
    body:
      "Who did which step on each CPR application: task counts per person on " +
      "the left, every step on the right.",
  },

  // ── Tasks per User ──
  {
    target: "records-users",
    section: S_USERS,
    title: "Tasks per User",
    body:
      "Every active user with how many task steps they have: ALL, ✅ " +
      "completed and ⏳ in progress. The thin bar under a name shows the " +
      "completed (green) and in-progress (amber) share.",
    counted:
      "Counts task steps in the application log, not applications: one " +
      "application passed through someone twice counts twice. Re-assign and " +
      "re-route entries are left out. ✅ = steps with status COMPLETED, ⏳ = " +
      "steps with status IN PROGRESS. Only active users are listed.",
  },
  {
    target: "records-user-filters",
    section: S_USERS,
    action: "type",
    title: "Find a person or a group",
    body:
      "Type part of a name to find a user. Pick a group (for example the " +
      "evaluators) to list only its members.",
  },
  {
    target: "records-user-row",
    tryIt: true,
    section: S_USERS,
    action: "click",
    title: "Show one person's records",
    body:
      "Click a name to load that person's task steps in All Records. Click " +
      "one of their numbers (ALL, ✅ or ⏳) to show only those steps.",
    tips: [
      "A blue \"Showing:\" bar appears above the table; its ✕ Clear goes back.",
      "Click the same number again to undo it.",
    ],
  },

  // ── All Records ──
  {
    target: "records-all",
    section: S_ALL,
    title: "All Records",
    body:
      "One row per task step: the DTN, who did it, the drug, the dates, the " +
      "step, whether it is within the time limit, and its status. The table " +
      "stays empty until you search or pick a person.",
    counted:
      "Timeline = calendar days from Date Received to Date Released (or to " +
      "today if not released), compared with the Citizen's Charter days of " +
      "that application: Within or Beyond. Date Decked/Assigned = when the " +
      "step before it was finished.",
  },
  {
    target: "records-filters",
    section: S_ALL,
    action: "pick",
    title: "Set your filters",
    body:
      "Narrow the list by DTN, Step (you can tick several), Entry Type, " +
      "Status, and the Date Received From Center range.",
    tips: ["Press Enter in the DTN box to search right away."],
  },
  {
    target: "records-latest",
    section: S_ALL,
    action: "click",
    title: "Latest log only",
    body:
      "On: one row per application, its most recent step. Off: every step " +
      "of every application. Use it to see where each application is now.",
  },
  {
    target: "records-first",
    section: S_ALL,
    action: "click",
    title: "First occurrence only",
    body:
      "Use it with a Step filter: shows only the first time each application " +
      "reached that step (the first S&E, not the second or third time it came " +
      "back).",
  },
  {
    target: "records-search",
    tryIt: true,
    section: S_ALL,
    action: "click",
    title: "Search and Reset",
    body:
      "Click Search to load the records with your filters. A dot (•) on it " +
      "means you changed a filter and have not searched yet. Reset clears " +
      "every filter.",
  },
  {
    target: "records-report",
    section: S_ALL,
    action: "click",
    title: "Generate Report",
    body:
      "Downloads every record that matches your filters as an Excel file. " +
      "The number on the button is how many rows it will have.",
  },
  {
    target: "records-dtn-range",
    section: S_ALL,
    action: "pick",
    title: "DTN Date Range",
    body:
      "Filter by the date inside the DTN number itself (its first 8 digits " +
      "are the date). Pick a year, then a month and day if you need them, for " +
      "From and To. ✕ Clear range removes it.",
  },
  {
    target: "records-headers",
    section: S_ALL,
    action: "click",
    title: "Sort the table",
    body:
      "Click a column name with an arrow to sort by it, for example DTN, " +
      "User or Date Received. Click again to reverse the order.",
  },
  {
    target: "records-row-actions",
    tryIt: true,
    section: S_ALL,
    action: "click",
    title: "Open an application",
    body:
      "The Actions button on each row opens View Details (the full record), " +
      "Application Logs (every step it went through) or Doctrack Details.",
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
