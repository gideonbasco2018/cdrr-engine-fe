// src/components/tour/steps/monitoring/activityFeed.js
// "How this page works" for Monitoring → Activity Feed (tab key activity).
// Targets are data-tour="af-..." tags in
// components/monitoring/activityFeed/ActivityFeedView.jsx.
// The rows are the most recent application steps (dashboard recent
// applications), refreshed every 30 seconds.

const S_TOP = "The feed";

export const ACTIVITY_FEED_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to Activity Feed",
    body: "A live list of what users did on applications most recently.",
  },
  {
    target: "af-header",
    section: S_TOP,
    title: "Activity Feed",
    body:
      "A real-time log of user actions, with the time it was last updated. " +
      "It refreshes by itself every 30 seconds.",
  },
  {
    target: "af-controls",
    section: S_TOP,
    action: "pick",
    title: "Rows per page",
    body: "Choose how many activities to show on one page.",
  },
  {
    target: "af-refresh",
    section: S_TOP,
    action: "click",
    title: "Refresh",
    body: "Loads the newest activities right away, without waiting for the next automatic refresh.",
  },
  {
    target: "af-search",
    section: S_TOP,
    action: "type",
    title: "Search activity",
    body: "Type a person's name, a product or an action (for example approved) to find it in the feed.",
  },
  {
    target: "af-row",
    section: S_TOP,
    title: "One activity",
    body:
      "Who did what (for example completed or approved an application), on " +
      "which product and DTN.",
  },
  {
    target: "af-status",
    section: S_TOP,
    title: "Status",
    body: "The application's status after that action, in its own colour.",
  },
  {
    target: "af-time",
    section: S_TOP,
    title: "When",
    body: "How long ago it happened, and the date.",
  },
  {
    target: "af-footer",
    section: S_TOP,
    action: "click",
    title: "Pages",
    body: "How many activities are shown out of the total, and the page buttons.",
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
