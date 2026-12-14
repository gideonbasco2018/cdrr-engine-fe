// src/components/tour/steps/monitoring/index.js
// Which Monitoring tab uses which walkthrough steps.
// Key = the tab key in MonitoringPage.jsx. A tab with no entry shows no
// "How this page works" button. To add a tab: write its steps file here and
// mark the tab's parts with data-tour="..." (see ../../PageTour.jsx).
import { ANALYTICS_TOUR_STEPS } from "./analytics";
import { RECORDS_TOUR_STEPS } from "./records";
import { FGMP_TOUR_STEPS } from "./fgmp";
import { BACKLOG_PROJECTION_TOUR_STEPS } from "./backlogProjection";
import { GENERIC_DRUGS_TOUR_STEPS } from "./genericDrugs";
import { CAPACITY_IMPACT_TOUR_STEPS } from "./capacityImpact";
import { WORKLOAD_TOUR_STEPS } from "./workload";
import { TEAM_OVERVIEW_TOUR_STEPS } from "./teamOverview";
import { RELEASED_PER_WEEK_TOUR_STEPS } from "./releasedPerWeek";
import { IN_PROGRESS_BY_YEAR_TOUR_STEPS } from "./inProgressByYear";
import { TOP_APPLICANTS_TOUR_STEPS } from "./topApplicants";
import { COMPANY_MONITORING_TOUR_STEPS } from "./companyMonitoring";
import { FASTEST_PROCESSING_TOUR_STEPS } from "./fastestProcessing";
import { FRP_TAT_TOUR_STEPS } from "./frpTat";
import { FRP_MONITORING_TOUR_STEPS } from "./frpMonitoring";
import { PROCESSING_TREND_TOUR_STEPS } from "./processingTrend";
import { PRIORITY_MEDS_TOUR_STEPS } from "./priorityMeds";
import { CLIDP_ESERVICES_TOUR_STEPS } from "./clidpEservices";
import { ACTIVITY_FEED_TOUR_STEPS } from "./activityFeed";
import { USERS_TOUR_STEPS } from "./users";

export const MONITORING_TOURS = {
  analytics: ANALYTICS_TOUR_STEPS,
  records: RECORDS_TOUR_STEPS,
  gmpanalytics: FGMP_TOUR_STEPS,
  backlogprojection: BACKLOG_PROJECTION_TOUR_STEPS,
  genericdrugs: GENERIC_DRUGS_TOUR_STEPS,
  hiringimpact: CAPACITY_IMPACT_TOUR_STEPS,
  evalapptypes: WORKLOAD_TOUR_STEPS,
  teamoverview: TEAM_OVERVIEW_TOUR_STEPS,
  releasedperweek: RELEASED_PER_WEEK_TOUR_STEPS,
  inprogressbyyear: IN_PROGRESS_BY_YEAR_TOUR_STEPS,
  topcompanies: TOP_APPLICANTS_TOUR_STEPS,
  companymonitoring: COMPANY_MONITORING_TOUR_STEPS,
  fastestprocessing: FASTEST_PROCESSING_TOUR_STEPS,
  frptat: FRP_TAT_TOUR_STEPS,
  frpmonitoring: FRP_MONITORING_TOUR_STEPS,
  processingtrend: PROCESSING_TREND_TOUR_STEPS,
  prioritymeds: PRIORITY_MEDS_TOUR_STEPS,
  clidpeservices: CLIDP_ESERVICES_TOUR_STEPS,
  activity: ACTIVITY_FEED_TOUR_STEPS,
  users: USERS_TOUR_STEPS,
};
