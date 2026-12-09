// src/components/tour/steps/gmpShared.js
// "Show me inside" walks for popups that both FGMP Queue and FGMP Tasks open:
// Documents (gmp/shared/ApplicationDocumentsPanel.jsx, docs-*), Application
// Logs (gmp/tasks/AppLogModal.jsx, al-*), Change Log / Field Audit Logs
// (gmp/tasks/FieldAuditModal.jsx, fa-*) and Doctrack Details
// (reports/actions/DoctrackModal.jsx, dt-*).

// A step's `before`: wait for a part that shows only once the popup's data
// has loaded (the list of logs, the changes). If it never shows (no data),
// the step is skipped.
export const waitTag = (key, ms = 3000) => () =>
  new Promise((resolve) => {
    const t0 = performance.now();
    const tick = () =>
      document.querySelector(`[data-tour="${key}"]`) || performance.now() - t0 > ms
        ? resolve()
        : setTimeout(tick, 100);
    tick();
  });

const S_DOCS = "Documents";
export const DOCUMENTS_INSIDE = [
  {
    target: "docs-category",
    section: S_DOCS,
    action: "pick",
    title: "Category",
    body: "Pick the category the files you add will be filed under, for example GENERAL.",
  },
  {
    target: "docs-drop",
    section: S_DOCS,
    action: "click",
    title: "Add files",
    body:
      "Drop files or a whole folder here, or click to pick files. Up to 200 MB " +
      "per file; zip and rar files are unpacked for you.",
  },
  {
    target: "docs-folder",
    section: S_DOCS,
    action: "click",
    title: "Select folder instead",
    body: "Pick a whole folder. Its subfolder names become the categories of the files inside.",
  },
  {
    target: "docs-list",
    section: S_DOCS,
    action: "click",
    title: "The files",
    body:
      "Every file of this application, grouped by category. Click a file to " +
      "see it on the right; the small arrow opens it in a new tab.",
  },
  {
    target: "docs-preview",
    section: S_DOCS,
    title: "Preview",
    body: "The file you picked, shown here without downloading it.",
  },
  {
    target: "docs-view-buttons",
    section: S_DOCS,
    action: "click",
    title: "Hide files and Full screen",
    body: "Hide files gives the preview the whole width. Full screen fills the screen; press Esc to come back.",
  },
];

const S_LOG = "Application Logs";
export const APP_LOG_INSIDE = [
  {
    target: "al-header",
    section: S_LOG,
    title: "Application Logs",
    body:
      "The application's DTN, how many steps are recorded, and how many are " +
      "completed or still in progress.",
  },
  {
    target: "al-card",
    section: S_LOG,
    title: "One step",
    body:
      "Each card is one step the application went through: who had it, its " +
      "status, the action and recommendation, when it was forwarded, when it " +
      "was done, and any remarks.",
    before: waitTag("al-card"),
  },
  {
    target: "al-deadline",
    section: S_LOG,
    title: "Compliance deadline",
    body:
      "On a step with a deadline: the due date, the working days allowed, the " +
      "days left, and On Track, Due Soon (3 working days or less) or Overdue.",
    before: waitTag("al-deadline", 300),
  },
  {
    target: "al-close",
    section: S_LOG,
    action: "click",
    title: "Close",
    body: "Closes the logs. Nothing here can be changed; it is a record only.",
  },
];

const S_CHG = "Change Log";
export const CHANGE_LOG_INSIDE = [
  {
    target: "fa-header",
    section: S_CHG,
    title: "Change Log",
    body: "The application's DTN, how many fields were changed, and in how many saves.",
  },
  {
    target: "fa-card",
    section: S_CHG,
    title: "One save",
    body:
      "Each card is one save: who made it, when, and at which step. The number " +
      "on the right is how many fields that save changed.",
    before: waitTag("fa-card"),
  },
  {
    target: "fa-toggle",
    section: S_CHG,
    action: "click",
    title: "Show or hide the changes",
    body: "Click the top of a card to fold its changes away, or open them again.",
    before: waitTag("fa-toggle"),
  },
  {
    target: "fa-change",
    section: S_CHG,
    title: "One changed field",
    body: "The field's name, its old value crossed out, then the new value in green.",
    before: waitTag("fa-change"),
  },
  {
    target: "fa-close",
    section: S_CHG,
    action: "click",
    title: "Close",
    body: "Closes the Change Log. It is a record only; nothing here can be changed.",
  },
];

const S_DT = "Doctrack Details";
export const DOCTRACK_INSIDE = [
  {
    target: "dt-header",
    section: S_DT,
    title: "Document Tracking Details",
    body: "The application's record in Doctrack (FIS), found by its DTN.",
  },
  {
    target: "dt-pdf",
    section: S_DT,
    action: "click",
    title: "Download Tracking Slip",
    body: "Saves the tracking slip as a PDF.",
    before: waitTag("dt-pdf"),
  },
  {
    target: "dt-info",
    section: S_DT,
    title: "Document Information",
    body:
      "The Doctrack record: RSN, Rec ID, classification, date received, " +
      "office source and status, then the application details and remarks.",
    before: waitTag("dt-info"),
  },
  {
    target: "dt-timeline",
    section: S_DT,
    title: "Activity Timeline",
    body: "Every entry logged for the document in Doctrack: the date, the remarks, and the user who logged it.",
    before: waitTag("dt-timeline"),
  },
  {
    target: "dt-close",
    section: S_DT,
    action: "click",
    title: "Close",
    body: "Closes the Doctrack details.",
  },
];
