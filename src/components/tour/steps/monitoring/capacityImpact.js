// src/components/tour/steps/monitoring/capacityImpact.js
// "How this page works" for Monitoring → Capacity Impact (tab key
// hiringimpact). Targets are data-tour="hi-..." tags in
// components/monitoring/hiringImpact/HiringImpactView.jsx.
// The marker on the charts only shows once a "Capacity added in" month is
// set; before that its step is left out.
// Rules checked against app/crud/hiring_impact.py (get_hiring_impact_series)
// and HiringImpactView.jsx (stats: before = up to 12 months before the
// marked month, after = the marked month to the end of the range).

const S_SET = "Choose the months";
const S_CMP = "Before and after";
const S_CHART = "The charts";
const S_TABLE = "Month by month";

export const CAPACITY_IMPACT_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to Capacity Impact",
    body:
      "Did added staff make a difference? See received, released and the " +
      "backlog each month, before and after the month capacity was added.",
  },

  // ── Choose the months ──
  {
    target: "hi-from",
    section: S_SET,
    action: "pick",
    title: "From",
    body: "The first month shown. Everything on the page follows this range.",
  },
  {
    target: "hi-to",
    section: S_SET,
    action: "pick",
    title: "To",
    body: "The last month shown. It starts at the current month.",
    tips: ["The range can be up to 10 years (120 months)."],
  },
  {
    target: "hi-mark",
    section: S_SET,
    action: "pick",
    title: "Capacity added in",
    body:
      "The month the new staff started. The page compares the months before " +
      "it with the months from it onward.",
    tips: [
      "It needs at least one month of data before it.",
      "Your choice is kept in this browser for next time.",
    ],
  },
  {
    target: "hi-filters",
    section: S_SET,
    action: "pick",
    title: "Filters",
    body:
      "Entry Type, App Type, Classification, App Status and Processing Type. " +
      "Pick one or more in each to look at only those applications. Entry " +
      "Type starts at ORIGINAL.",
    tips: ["Clear all filters puts them back to the start (ORIGINAL only)."],
    counted:
      "The filters apply to every number on the page, so received, released " +
      "and the backlog always describe the same applications. App Status uses " +
      "today's status, since past statuses are not kept.",
  },
  {
    target: "hi-export",
    section: S_SET,
    action: "click",
    title: "Export PDF",
    body:
      "Downloads a PDF report (A4, light so it prints well): the before and " +
      "after numbers, both charts, the monthly table and how it is computed.",
  },

  // ── Before and after ──
  {
    target: "hi-stat-received",
    section: S_CMP,
    title: "Did more documents come in?",
    body:
      "Applications received per month on average, before and after, and the " +
      "change in %.",
    counted:
      "Received = a valid Date Received in that month, any status. Before = " +
      "the average of up to 12 months just before the marked month. After = " +
      "the average from the marked month to the end of the range.",
  },
  {
    target: "hi-stat-released",
    section: S_CMP,
    title: "Did we release more documents?",
    body:
      "Applications released per month on average, before and after. Green " +
      "when releases went up, red when they went down.",
    counted:
      "Released = status COMPLETED with a valid Date Released in that month " +
      "(the same rule as the Analytics chart). Averages as in the card before.",
  },
  {
    target: "hi-stat-backlog",
    section: S_CMP,
    title: "Did the backlog go down?",
    body:
      "The backlog at the end of the month before capacity was added, against " +
      "the backlog now (the last month of the range). Green when it went down.",
  },
  {
    target: "hi-insight",
    section: S_CMP,
    title: "In short",
    body:
      "One sentence on what happened since capacity was added: how many came " +
      "in, how many were released, and why the backlog went up or down.",
    tips: ["With no month set, this line asks you to pick one."],
  },

  // ── The charts ──
  {
    target: "hi-chart-rr",
    section: S_CHART,
    action: "hover",
    title: "Received vs released per month",
    body:
      "Blue = received, green = released, one pair of bars per month. Point " +
      "at a month to see its numbers.",
  },
  {
    target: "hi-chart-backlog",
    section: S_CHART,
    action: "hover",
    title: "Backlog at the end of each month",
    body: "How many were still in progress at each month end. Point at a month to see its number.",
    counted:
      "Backlog = received on or before the month end and not released by " +
      "then: still IN PROGRESS now, or COMPLETED with a release month after it. " +
      "The system keeps only today's status, so past months are rebuilt from " +
      "the dates.",
  },
  {
    target: "hi-marker",
    section: S_CHART,
    action: "click",
    title: "The \"Capacity added\" line",
    body:
      "The orange line marks the month capacity was added; the shaded part is " +
      "after it. Drag the line to another month to compare from there.",
    tips: ["With no month set, click a month on a chart to place the line."],
  },

  // ── Month by month ──
  {
    target: "hi-table",
    section: S_TABLE,
    title: "Monthly breakdown",
    body:
      "One row per month: received, released, Net, backlog and backlog " +
      "change. Months from the marked month on are tinted orange.",
    counted:
      "Net = Received − Released in the same month (red = more came in). " +
      "Backlog change = this month's backlog − last month's (red = it grew). " +
      "Total row: sums of received and released; the backlog is the last month's.",
  },
  {
    target: "hi-how",
    section: S_TABLE,
    action: "click",
    title: "How is this computed?",
    body: "Opens a short explanation of Net, Backlog and Backlog change, with this range's own numbers as examples.",
  },
  {
    target: "hi-order",
    section: S_TABLE,
    action: "click",
    title: "Newest or oldest first",
    body: "Switches the order of the months in the table.",
  },
  {
    target: "hi-backlog-cell",
    section: S_TABLE,
    action: "hover",
    title: "Backlog details",
    body:
      "Point at a backlog number to see what it is made of (still in progress " +
      "+ released later) and a check against the month before.",
    tips: [
      "A small difference in the check comes from records with a missing or invalid date.",
    ],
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
