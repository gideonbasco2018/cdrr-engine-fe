// src/components/tour/steps/shared.js
// Small pieces that many walkthroughs use: finding and waiting for page
// parts, and the last "Open this walkthrough again" step.

// a page part by its data-tour tag, or by any CSS selector
export const q = (key) => document.querySelector(`[data-tour="${key}"]`);
export const qs = (sel) => document.querySelector(sel);

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// wait until a part shows (for parts that appear once data has loaded);
// gives the part, or null after `ms`
export const waitSel = async (sel, ms = 3000) => {
  const t0 = performance.now();
  while (performance.now() - t0 < ms) {
    const el = qs(sel);
    if (el) return el;
    await sleep(100);
  }
  return null;
};
export const waitFor = (key, ms = 3000) => waitSel(`[data-tour="${key}"]`, ms);

// A step's `before`: wait for a part that shows only once data has loaded.
// If it never shows (no data), the step is skipped.
export const waitTag = (key, ms = 3000) => () => waitFor(key, ms);

// ── "Show me inside" the records list (YearRecordsModal in AnalyticsView.jsx,
// tags rm-*). Used by Analytics, Top Applicants and Fastest Processing.
// Analytics opens it from the first In Progress number of the year table, so
// the In Progress compare box and the By User panel show. The walkthrough
// only lights up Export; it never presses it.
const S_RM = "Records list";
export const RECORDS_INSIDE = [
  {
    target: "rm-asof",
    section: S_RM,
    action: "pick",
    title: "In Progress as of [date] vs [date]",
    body:
      "Pick two dates to see how many of this year's applications were still " +
      "in progress on each, and how many were cleared in between.",
  },
  {
    target: "rm-daily",
    section: S_RM,
    action: "click",
    title: "Daily reduction",
    body:
      "Opens calendars of each day between the two dates: how many were " +
      "released, how many came in, and the net reduction. Click a day to see " +
      "it split by processing type.",
    counted:
      "Released on a day = received that year before the day, COMPLETED and " +
      "released on it. Entered = received that year on the day and still " +
      "pending after it. Reduced = released − entered; all the days add up to " +
      "the Reduced number above.",
  },
  {
    target: "rm-search",
    section: S_RM,
    action: "type",
    title: "Search DTN",
    body: "Type a DTN to find it in this list.",
  },
  {
    target: "rm-filters",
    section: S_RM,
    action: "click",
    title: "Filters",
    body:
      "Status chips with how many each has, entry type, application type and " +
      "type of document released. Clear puts them all back.",
    before: waitTag("rm-filters"),
  },
  {
    target: "rm-table",
    section: S_RM,
    title: "The applications",
    body: "One row per application, with its dates, status, application type and who holds it now.",
    before: waitTag("rm-table"),
  },
  {
    target: "rm-user-col",
    section: S_RM,
    title: "Current User",
    body: "Who holds the application right now, under the step they hold it at.",
  },
  {
    target: "rm-users-btn",
    section: S_RM,
    action: "click",
    title: "By User",
    body:
      "Shows or hides the panel on the right that counts the applications per " +
      "person holding them. It is open by itself for In Progress lists.",
  },
  {
    target: "rm-users",
    section: S_RM,
    title: "By Current User",
    body: "Everyone holding these applications, with how many each has.",
    before: waitTag("rm-users"),
  },
  {
    target: "rm-steps",
    section: S_RM,
    action: "click",
    title: "By Step",
    body: "How many are at each step. Click a step to show only those in the list, and only the people who have them.",
    before: waitTag("rm-steps"),
  },
  {
    target: "rm-user-search",
    section: S_RM,
    action: "type",
    title: "Search user",
    body: "Find a person in the panel.",
  },
  {
    target: "rm-user-list",
    section: S_RM,
    action: "click",
    title: "Filter by person",
    body:
      "Click a name to show only their applications in the list. Click the " +
      "chip above to undo it.",
  },
  {
    target: "rm-release",
    section: S_RM,
    action: "click",
    title: "When were they released?",
    body:
      "Lists of applications received in a year only: of those received, how " +
      "many were released and when. Click a part to show only those in the list; click again to undo.",
  },
  {
    target: "rm-origin",
    section: S_RM,
    action: "click",
    title: "When were they received?",
    body:
      "Lists of applications released in a year (by release date) only: of " +
      "those released, when they were received. Click a part to show only those in the list.",
  },
  {
    target: "rm-export",
    section: S_RM,
    action: "click",
    title: "Export",
    body: "Saves the list as it is filtered now, as Excel (.xlsx) or PDF.",
  },
  {
    target: "rm-close",
    section: S_RM,
    action: "click",
    title: "Close",
    body: "Closes the list. Esc does the same.",
  },
];

// ── The last step of every walkthrough: the ? button itself ──
export const helpStep = (body = "Use this button any time you need a reminder.") => ({
  target: "tour-button",
  section: "Help",
  title: "Open this walkthrough again",
  body,
  tips: [
    "In the way? Drag it up to the top-right corner, or back down. It stays where you put it.",
    "Don't need it? Rest the mouse on it for 1 second, then click the small × to hide it on this page until you log in again.",
  ],
});
export const HELP_STEP = helpStep();
