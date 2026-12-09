// src/components/tour/steps/monitoring/index.js
// Which Monitoring tab uses which walkthrough steps.
// Key = the tab key in MonitoringPage.jsx. A tab with no entry shows no
// "How this page works" button. To add a tab: write its steps file here and
// mark the tab's parts with data-tour="..." (see ../../PageTour.jsx).
import { ANALYTICS_TOUR_STEPS } from "./analytics";
import { RECORDS_TOUR_STEPS } from "./records";
import { FGMP_TOUR_STEPS } from "./fgmp";
import { BACKLOG_PROJECTION_TOUR_STEPS } from "./backlogProjection";

export const MONITORING_TOURS = {
  analytics: ANALYTICS_TOUR_STEPS,
  records: RECORDS_TOUR_STEPS,
  gmpanalytics: FGMP_TOUR_STEPS,
  backlogprojection: BACKLOG_PROJECTION_TOUR_STEPS,
};
