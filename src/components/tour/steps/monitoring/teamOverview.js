// src/components/tour/steps/monitoring/teamOverview.js
// "How this page works" for Monitoring → Team Overview (tab key
// teamoverview). Targets are data-tour="to-..." tags in
// components/monitoring/teamOverview/TeamOverviewView.jsx, and "lr-..." in
// its LrdAccomplishmentModal.jsx.
// "Open a unit" clicks the first unit card (and later its first member) so
// the parts that only show after a click can be walked; nothing is saved.
// Rules checked against app/crud/target_assignment.py
// (get_member_in_progress_counts_map, get_lrd_accomplishment_report,
// classify_accomplishment_type).

const S_UNITS = "Units";
const S_UNIT = "Inside a unit";
const S_MEMBER = "One member";

const q = (key) => document.querySelector(`[data-tour="${key}"]`);
const waitFor = (key, ms = 3000) =>
  new Promise((resolve) => {
    const t0 = performance.now();
    const tick = () => (q(key) || performance.now() - t0 > ms ? resolve() : setTimeout(tick, 100));
    tick();
  });

// open the first unit (a unit card stays open when clicked again)
const openFirstUnit = () => q("to-unit")?.click();
// open the first member of the opened unit, unless one is already open
// (clicking an open member's card would close it)
const openFirstMember = async () => {
  if (!q("to-tasks")) q("to-member")?.click();
  await waitFor("to-tasks");
};

// ── "Open a unit": the parts that show once a unit is clicked ──
const UNIT_INSIDE = [
  {
    target: "to-unit-years",
    section: S_UNIT,
    action: "click",
    title: "In progress per year",
    body:
      "On the opened unit: how many of its tasks are still in progress, per " +
      "year received. Click a year to list those tasks.",
    before: () => waitFor("to-unit-years"),
  },
  {
    target: "to-breakdown-tabs",
    section: S_UNIT,
    action: "click",
    title: "In-progress breakdown",
    body: "Count the unit's in-progress tasks By Step, By App Type, By Product Class or By Processing Type.",
  },
  {
    target: "to-bars",
    section: S_UNIT,
    action: "click",
    title: "The bars",
    body:
      "One bar per step (or type). Point at a bar to see how many each member " +
      "has; click it to list those tasks under All Tasks.",
    before: () => waitFor("to-bars"),
  },
  {
    target: "to-view-tabs",
    section: S_UNIT,
    action: "click",
    title: "Members or All Tasks",
    body:
      "Members shows a card for each person. All Tasks lists every " +
      "in-progress task of the unit in one table, with a Member column.",
  },
  {
    target: "to-members",
    section: S_UNIT,
    action: "click",
    title: "Members",
    body:
      "Each card: the person, their role, how many tasks they have in " +
      "progress, and that number per year received. Click a card to see " +
      "their tasks; click a year to see only that year's.",
  },
  {
    target: "to-tasks",
    section: S_MEMBER,
    title: "Their in-progress tasks",
    body:
      "Every task the member still has open: DTN, date received, product " +
      "class, app type, processing type, entry type, step and status.",
    before: openFirstMember,
  },
  {
    target: "to-filters",
    section: S_MEMBER,
    action: "type",
    title: "Filter and sort",
    body:
      "Type or pick under a column to filter by it (the date has from and to). " +
      "Click a column name to sort; a bar above shows how many filters are on, with Clear filters.",
  },
  {
    target: "to-dtn",
    section: S_MEMBER,
    action: "click",
    title: "The DTN",
    body: "Click a DTN to open its Doctrack details.",
  },
  {
    target: "to-row-actions",
    section: S_MEMBER,
    action: "click",
    title: "Actions",
    body: "View Details (the full record) or View Application Logs (every step it went through).",
  },
  {
    target: "to-completed",
    section: S_MEMBER,
    title: "Their completed tasks",
    body:
      "Below: the tasks the member finished, with the date they finished " +
      "each one. Same filters, sorting and actions as above.",
    before: () => waitFor("to-completed"),
  },
  {
    target: "to-range",
    section: S_MEMBER,
    action: "pick",
    title: "Which days",
    body: "Today, the last 7, 30 or 90 days, this month or last month. It starts at the last 7 days.",
  },
  {
    target: "to-days",
    section: S_MEMBER,
    action: "click",
    title: "One day",
    body: "How many were finished each day. Click a day to list only that day; All goes back.",
  },
];

// ── "Show me inside": the LRD Accomplishment report ──
const S_LRD = "LRD Accomplishment";
const LRD_INSIDE = [
  {
    target: "lr-controls",
    section: S_LRD,
    action: "pick",
    title: "Dates",
    body:
      "The range for the main report (it starts at Jan 1 – Nov 30 of this " +
      "year) and the two supervisor periods compared at the bottom.",
  },
  {
    target: "lr-apply",
    section: S_LRD,
    action: "click",
    title: "Apply",
    body: "Runs the report again with the dates you set.",
  },
  {
    target: "lr-export",
    section: S_LRD,
    action: "click",
    title: "Export",
    body: "PDF (charts and tables) or Excel (sheets you can edit).",
  },
  {
    target: "lr-team",
    section: S_LRD,
    action: "pick",
    title: "Team",
    body: "All teams, or one team. The charts and the two tables below follow it.",
    before: () => waitFor("lr-team"),
  },
  {
    target: "lr-charts",
    section: S_LRD,
    action: "click",
    title: "Month by month",
    body:
      "Left: received vs accomplished. Right: the same per accomplishment " +
      "type (switch between Accomplished and Received). Click a point to see the tasks behind it.",
    counted:
      "Only the evaluators' work counts. Received = applications received " +
      "by the center in the range and routed to an evaluator of the team. " +
      "Accomplished = applications an evaluator of the team finished in the " +
      "range; if it came back to the team, only the first finish counts.",
  },
  {
    target: "lr-types",
    section: S_LRD,
    action: "click",
    title: "Per accomplishment type",
    body:
      "Received, accomplished and rate for CDR, Variation, Cert - COPP, GLE " +
      "and Others. Click a number to see its tasks.",
    counted:
      "The type comes from the application type: COPP / CPP = Cert - COPP, " +
      "GLE or labeling exemption = GLE, any Variation = Variation, then " +
      "Initial, Renewal, Monitored Release, re-application = CDR. Anything " +
      "else = Others (a note at the top lists those).",
  },
  {
    target: "lr-apptypes",
    section: S_LRD,
    action: "click",
    title: "Per application type",
    body: "Each application type, the group it was put in, and its received, accomplished and rate.",
  },
  {
    target: "lr-teams",
    section: S_LRD,
    action: "click",
    title: "Per team",
    body: "Each team with its supervisor, number of evaluators, received, accomplished and rate.",
    counted: "Supervisors and statisticians are not counted as evaluators.",
  },
  {
    target: "lr-periods",
    section: S_LRD,
    action: "click",
    title: "Supervisor periods",
    body: "For each team, received vs accomplished in Period 1 and Period 2, side by side.",
  },
  {
    target: "lr-close",
    section: S_LRD,
    action: "click",
    title: "Close",
    body: "Closes the report. Esc does the same.",
  },
];

export const TEAM_OVERVIEW_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to Team Overview",
    body:
      "Every unit and its members, with how many tasks each one still has in " +
      "progress. Read only: nothing here can be changed.",
  },

  // ── Units ──
  {
    target: "to-units",
    section: S_UNITS,
    action: "click",
    title: "The units",
    body:
      "One card per unit: its in-progress total, number of members and unit " +
      "head, busiest first. Point at a card to see its members; click it to open the unit.",
    tips: [
      "The colour shows how busy a unit is against the busiest one: red = 70% or more, orange = 40% or more, blue = less.",
    ],
    counted:
      "In progress = the members' tasks whose status is not finished " +
      "(Completed, Closed, Released) or stopped (Cancelled, Rejected, Denied). " +
      "It counts tasks, so an application at two steps counts twice.",
    inside: { title: "Inside a unit", steps: UNIT_INSIDE, open: openFirstUnit, label: "Open a unit" },
  },
  {
    target: "to-lrd",
    section: S_UNITS,
    action: "click",
    title: "LRD Accomplishment",
    body:
      "A report of what the evaluators received and accomplished, per team, " +
      "month and type, with two supervisor periods compared.",
    inside: { title: "LRD Accomplishment", steps: LRD_INSIDE },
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
