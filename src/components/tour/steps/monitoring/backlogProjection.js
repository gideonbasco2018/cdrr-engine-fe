// src/components/tour/steps/monitoring/backlogProjection.js
// "How this page works" for Monitoring → Backlog Projection.
// Targets are data-tour="bp-..." marks in
// components/monitoring/backlogProjection/BacklogProjectionView.jsx.
// The results (scenarios, chart, staff needed) only show once Current staff
// is filled in; before that their steps are left out of the walkthrough.
// Rules checked against app/crud/hiring_impact.py
// (get_backlog_projection_basis, get_hiring_impact_series) and
// backlogProjection/projectionModel.jsx (project, staffNeeded).

const S_SET = "Your numbers";
const S_RES = "The projection";

export const BACKLOG_PROJECTION_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to Backlog Projection",
    body:
      "An estimate of when the In Progress backlog will be cleared, with the " +
      "staff we have now or with added staff.",
  },

  // ── Your numbers ──
  {
    target: "bp-settings",
    section: S_SET,
    title: "The settings",
    body:
      "Everything the estimate is based on. Change any box and the results " +
      "below update at once. Your settings are kept in this browser for next time.",
  },
  {
    target: "bp-field-currentStaff",
    section: S_SET,
    action: "type",
    title: "Current staff",
    body:
      "How many people are working on the applications now. Fill this in " +
      "first: the results only appear once it is set.",
    tips: ["Filled it in just now? Open this walkthrough again to see the results explained too."],
    counted:
      "Output per person = average released per month ÷ current staff. New " +
      "staff are counted with that same output.",
  },
  {
    target: "bp-field-customAdded",
    section: S_SET,
    action: "type",
    title: "Custom added staff",
    body:
      "Your own \"what if\": how many people to add. It becomes the Custom " +
      "line in the results, next to the ready-made +20, +50 and Double.",
  },
  {
    target: "bp-field-hireMonth",
    section: S_SET,
    action: "pick",
    title: "New staff start",
    body: "The month the added staff begin working. Before that month they add nothing.",
  },
  {
    target: "bp-field-rampMonths",
    section: S_SET,
    action: "type",
    title: "Training months",
    body:
      "How long new staff take to reach full speed. During training their " +
      "output grows a little each month.",
    counted:
      "Output grows in equal steps from the start month. With 3 training " +
      "months: 25%, 50%, 75%, then 100% from the 4th month.",
  },
  {
    target: "bp-field-productivity",
    section: S_SET,
    action: "type",
    title: "New staff output %",
    body:
      "How much a fully trained new person does compared with current staff. " +
      "100 = the same, 80 = a bit less.",
  },
  {
    target: "bp-field-target",
    section: S_SET,
    action: "type",
    title: "Remaining backlog goal",
    body:
      "When to call it done. 0 = the backlog is fully cleared; 500 = when " +
      "500 or fewer are left.",
  },
  {
    target: "bp-field-window",
    section: S_SET,
    action: "pick",
    title: "Average based on",
    body:
      "Which months the averages come from: the last 3, 6 or 12. A short " +
      "window follows recent changes; a long one is steadier.",
    counted:
      "Only full months count; the current month is left out because it is " +
      "not over yet.",
  },
  {
    target: "bp-export",
    section: S_SET,
    action: "click",
    title: "Export PDF",
    body: "Downloads the settings and all results as a PDF. It works once Current staff is filled in.",
  },
  {
    target: "bp-entry-types",
    section: S_SET,
    action: "pick",
    title: "Entry types",
    body:
      "Click to open the list, then untick the entry types that should not " +
      "count. The number next to each is how many of that type are in progress now.",
    counted:
      "Unticked types are left out of everything: the backlog, the averages " +
      "and the projection.",
  },

  // ── The projection (shown once Current staff is filled in) ──
  {
    target: "bp-baseline",
    section: S_RES,
    title: "The starting point",
    body:
      "The backlog today, and how many applications come in and go out in an " +
      "average month.",
    counted:
      "Backlog = applications with status IN PROGRESS now. Received = " +
      "applications with a valid Date Received in the month. Released = " +
      "status COMPLETED with a valid Date Released in the month.",
  },
  {
    target: "bp-scenarios",
    section: S_RES,
    title: "Scenarios",
    body:
      "One row per staffing choice: no added staff, +20, +50, double, and your " +
      "custom number. Read across to see how long each one takes and the " +
      "month the goal is reached.",
    tips: [
      "Net reduction in green = the backlog shrinks each month; red = it keeps growing.",
    ],
    counted:
      "Capacity = average released per month + added staff × output per person " +
      "× New staff output %. Net reduction = capacity − received per month. " +
      "Each month: backlog + received − capacity, with training and start " +
      "month taken into account. Looks ahead up to 20 years.",
  },
  {
    target: "bp-chart",
    section: S_RES,
    title: "Projected backlog",
    body:
      "The same scenarios as lines, month by month, for up to 5 years. Each " +
      "color matches the dot in the Scenarios table. A line that reaches the " +
      "bottom means the backlog is cleared.",
  },
  {
    target: "bp-targets",
    section: S_RES,
    title: "Added staff needed",
    body:
      "How many people to add to reach the goal within 6, 12, 24 or 36 months. " +
      "\"Not possible\" means no number of new staff gets there in time, for " +
      "example because they start too late.",
    counted:
      "The smallest number of added staff whose projection reaches the goal " +
      "within that many months, using your start month, training and output %.",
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
