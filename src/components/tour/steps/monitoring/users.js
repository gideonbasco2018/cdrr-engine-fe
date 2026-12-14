// src/components/tour/steps/monitoring/users.js
// "How this page works" for Monitoring → Users (tab key users).
// Targets are data-tour="us-..." tags in
// components/monitoring/users/UsersView.jsx.
// The walkthrough only points at "View As"; it never presses it (that would
// open the confirm window to view the system as another user).

const S_TOP = "The users";
const S_CARD = "One user";

export const USERS_TOUR_STEPS = [
  {
    target: null,
    title: "Welcome to Users",
    body: "Everyone with an account, their role and status, and the groups they belong to.",
  },
  {
    target: "us-kpis",
    section: S_TOP,
    title: "The four numbers",
    body: "Total users, and how many are Active, Inactive and Suspended.",
  },
  {
    target: "us-search",
    section: S_TOP,
    action: "type",
    title: "Search",
    body: "Type a name, email or role to find a user.",
  },
  {
    target: "us-roles",
    section: S_TOP,
    action: "click",
    title: "Role",
    body: "Show only users with one role, or all.",
  },
  {
    target: "us-status",
    section: S_TOP,
    action: "click",
    title: "Status",
    body: "Show only Active, Inactive or Suspended users, or all.",
  },
  {
    target: "us-count",
    section: S_TOP,
    title: "Results",
    body: "How many users match your search and filters.",
  },

  // ── One user ──
  {
    target: "us-card",
    section: S_CARD,
    title: "A user card",
    body:
      "Their picture (or initials) with a dot for their status, name, email " +
      "and position.",
  },
  {
    target: "us-badges",
    section: S_CARD,
    title: "Role, status and groups",
    body: "Badges for the user's role and status, and for every group they belong to.",
  },
  {
    target: "us-viewas",
    section: S_CARD,
    action: "click",
    title: "View As",
    body:
      "See the system the way this user sees it. You are asked to confirm " +
      "first. It is off for suspended users. The walkthrough does not press it.",
    tips: [
      "While you view as someone, their card says VIEWING and the button becomes ✕ Stop. Press it to go back to your own view.",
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
