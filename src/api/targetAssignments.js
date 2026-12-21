// src/api/targetAssignments.js
import API from "./axios";

// ─────────────────────────────────────────────
// GET /api/target_assignments/lead-assignments/my-team
// Team members assigned to the logged-in lead, with task/target counts
// ─────────────────────────────────────────────
export const getMyTeam = async () => {
  try {
    const response = await API.get("/target_assignments/lead-assignments/my-team");
    return response.data;
  } catch (error) {
    const errorMessage = error.response?.data?.detail || error.message || "Failed to fetch team";
    throw new Error(errorMessage);
  }
};

// ─────────────────────────────────────────────
// GET /api/target_assignments/lead-assignments/my-team/{memberUserId}/tasks
// Active tasks currently held by a given team member
// ─────────────────────────────────────────────
export const getMemberTasks = async (memberUserId) => {
  try {
    const response = await API.get(
      `/target_assignments/lead-assignments/my-team/${memberUserId}/tasks`
    );
    return response.data;
  } catch (error) {
    const errorMessage = error.response?.data?.detail || error.message || "Failed to fetch member tasks";
    throw new Error(errorMessage);
  }
};

// ─────────────────────────────────────────────
// GET /api/target_assignments/lead-assignments/my-team/{memberUserId}/tasks/targeted
// Lightweight — only tasks with an active target. Used by the Team Diagram.
// ─────────────────────────────────────────────
export const getMemberTargetedTasks = async (memberUserId) => {
  try {
    const response = await API.get(
      `/target_assignments/lead-assignments/my-team/${memberUserId}/tasks/targeted`
    );
    return response.data;
  } catch (error) {
    const errorMessage =
      error.response?.data?.detail ||
      error.message ||
      "Failed to fetch targeted tasks";
    throw new Error(errorMessage);
  }
};


// ─────────────────────────────────────────────
// GET /api/target_assignments/lead-assignments/all-teams
// Admin/monitoring view — every active team across all leads
// ─────────────────────────────────────────────
export const getAllTeams = async () => {
  try {
    const response = await API.get("/target_assignments/lead-assignments/all-teams");
    return response.data;
  } catch (error) {
    const errorMessage = error.response?.data?.detail || error.message || "Failed to fetch all teams";
    throw new Error(errorMessage);
  }
};

// ─────────────────────────────────────────────
// GET /api/target_assignments/lead-assignments/all-teams/{memberUserId}/tasks
// Admin/monitoring view — tasks for any member, regardless of who leads them
// ─────────────────────────────────────────────
export const getAllTeamsMemberTasks = async (memberUserId) => {
  try {
    const response = await API.get(
      `/target_assignments/lead-assignments/all-teams/${memberUserId}/tasks`
    );
    return response.data;
  } catch (error) {
    const errorMessage = error.response?.data?.detail || error.message || "Failed to fetch member tasks";
    throw new Error(errorMessage);
  }
};

export const getAllTeamsMemberInProgressTasks = async (
  memberUserId,
  {
    page = 1,
    pageSize = 20,
    dtn,
    dateFrom,
    dateTo,
    step,
    appType,
    productClass,
    processingType,
    entryType,
    directorsTarget,
    sortBy,
    sortDir,
  } = {}
) => {
  try {
    const response = await API.get(
      `/target_assignments/lead-assignments/all-teams/${memberUserId}/tasks/in-progress`,
      {
        params: {
          page,
          page_size: pageSize,
          dtn: dtn || undefined,
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
          step: step || undefined,
          app_type: appType || undefined,
          product_class: productClass || undefined,
          processing_type: processingType || undefined,
          entry_type: entryType || undefined,
          directors_target: directorsTarget || undefined,
          sort_by: sortBy || undefined,
          sort_dir: sortDir || undefined,
        },
      }
    );
    return response.data;
  } catch (error) {
    const errorMessage =
      error.response?.data?.detail ||
      error.message ||
      "Failed to fetch in-progress tasks";
    throw new Error(errorMessage);
  }
};

// ─────────────────────────────────────────────
// GET /api/target_assignments/lead-assignments/all-teams/{memberUserId}/tasks/completed
// Monitoring — tasks the member COMPLETED in the last `days` days (default 7),
// plus daily_counts for the day chips. Read-only.
// ─────────────────────────────────────────────
export const getAllTeamsMemberCompletedTasks = async (
  memberUserId,
  {
    page = 1,
    pageSize = 20,
    days = 7,
    dtn,
    dateFrom,
    dateTo,
    completedFrom,
    completedTo,
    step,
    appType,
    productClass,
    processingType,
    entryType,
    sortBy,
    sortDir,
  } = {}
) => {
  try {
    const response = await API.get(
      `/target_assignments/lead-assignments/all-teams/${memberUserId}/tasks/completed`,
      {
        params: {
          page,
          page_size: pageSize,
          days,
          dtn: dtn || undefined,
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
          completed_from: completedFrom || undefined,
          completed_to: completedTo || undefined,
          step: step || undefined,
          app_type: appType || undefined,
          product_class: productClass || undefined,
          processing_type: processingType || undefined,
          entry_type: entryType || undefined,
          sort_by: sortBy || undefined,
          sort_dir: sortDir || undefined,
        },
      }
    );
    return response.data;
  } catch (error) {
    const errorMessage =
      error.response?.data?.detail ||
      error.message ||
      "Failed to fetch completed tasks";
    throw new Error(errorMessage);
  }
};

// ─────────────────────────────────────────────
// POST /api/target_assignments/target-assignments
// Marks a task (application_log) as target, with a target date range
// ─────────────────────────────────────────────
export const markAsTarget = async (applicationLogId, { targetStartDate, targetEndDate, remarks = "" }) => {
  try {
    const response = await API.post("/target_assignments/target-assignments", {
      application_log_id: applicationLogId,
      target_start_date: targetStartDate,
      target_end_date: targetEndDate,
      remarks,
    });
    return response.data;
  } catch (error) {
    const errorMessage = error.response?.data?.detail || error.message || "Failed to mark task as target";
    throw new Error(errorMessage);
  }
};

// ─────────────────────────────────────────────
// POST /api/target_assignments/target-assignments/bulk
// Marks several tasks as target at once, same date range/remarks
// ─────────────────────────────────────────────
export const bulkMarkAsTarget = async (
  applicationLogIds,
  { targetStartDate, targetEndDate, remarks = "" }
) => {
  try {
    const response = await API.post("/target_assignments/target-assignments/bulk", {
      application_log_ids: applicationLogIds,
      target_start_date: targetStartDate,
      target_end_date: targetEndDate,
      remarks,
    });
    return response.data;
  } catch (error) {
    const errorMessage = error.response?.data?.detail || error.message || "Failed to bulk-mark tasks as target";
    throw new Error(errorMessage);
  }
};

// ─────────────────────────────────────────────
// DELETE /api/target_assignments/target-assignments/{applicationLogId}
// Unmarks a task as target
// ─────────────────────────────────────────────
export const unmarkAsTarget = async (applicationLogId) => {
  try {
    const response = await API.delete(
      `/target_assignments/target-assignments/${applicationLogId}`
    );
    return response.data;
  } catch (error) {
    const errorMessage = error.response?.data?.detail || error.message || "Failed to unmark task as target";
    throw new Error(errorMessage);
  }
};
// ─────────────────────────────────────────────
// POST /api/target_assignments/target-assignments/directors-target
// Marks a task as Director's Target (system-wide, not lead-scoped)
// ─────────────────────────────────────────────
export const markAsDirectorsTarget = async (
  logId,
  { targetStartDate, targetEndDate, remarks = "" },
) => {
  try {
    const response = await API.post(
      "/target_assignments/target-assignments/directors-target",
      {
        application_log_id: logId,
        target_start_date: targetStartDate,
        target_end_date: targetEndDate,
        remarks,
      },
    );
    return response.data;
  } catch (error) {
    const errorMessage =
      error.response?.data?.detail ||
      error.message ||
      "Failed to mark task as director's target";
    throw new Error(errorMessage);
  }
};

// ─────────────────────────────────────────────
// POST /api/target_assignments/target-assignments/directors-target/bulk
// Marks several tasks as Director's Target at once, same date range/remarks
// ─────────────────────────────────────────────
export const bulkMarkAsDirectorsTarget = async (
  logIds,
  { targetStartDate, targetEndDate, remarks = "" },
) => {
  try {
    const response = await API.post(
      "/target_assignments/target-assignments/directors-target/bulk",
      {
        application_log_ids: logIds,
        target_start_date: targetStartDate,
        target_end_date: targetEndDate,
        remarks,
      },
    );
    return response.data;
  } catch (error) {
    const errorMessage =
      error.response?.data?.detail ||
      error.message ||
      "Failed to bulk-mark tasks as director's target";
    throw new Error(errorMessage);
  }
};

// ─────────────────────────────────────────────
// DELETE /api/target_assignments/target-assignments/directors-target/{logId}
// Unmarks a task as Director's Target
// ─────────────────────────────────────────────
export const unmarkAsDirectorsTarget = async (logId) => {
  try {
    const response = await API.delete(
      `/target_assignments/target-assignments/directors-target/${logId}`,
    );
    return response.data;
  } catch (error) {
    const errorMessage =
      error.response?.data?.detail ||
      error.message ||
      "Failed to unmark task as director's target";
    throw new Error(errorMessage);
  }
};

export const getUnitInProgressSummary = async (unitId) => {
  try {
    const response = await API.get(
      `/target_assignments/lead-assignments/all-teams/${unitId}/in-progress-summary`
    );
    return response.data;
  } catch (error) {
    const errorMessage = error.response?.data?.detail || error.message || "Failed to fetch unit summary";
    throw new Error(errorMessage);
  }
};


export const getUnitInProgressTasks = async (
  unitId,
  {
    page = 1,
    pageSize = 20,
    step,
    appType,
    productClass,
    processingType,
    dtn,
    dateFrom,
    dateTo,
    entryType,
    memberName,
    memberIds,
    directorsTarget,
    sortBy,
    sortDir,
  } = {}
) => {
  try {
    const response = await API.get(
      `/target_assignments/lead-assignments/all-teams/units/${unitId}/tasks/in-progress`,
      {
        params: {
          page,
          page_size: pageSize,
          step: step || undefined,
          app_type: appType || undefined,
          product_class: productClass || undefined,
          processing_type: processingType || undefined,
          dtn: dtn || undefined,
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
          entry_type: entryType || undefined,
          member_name: memberName || undefined,
          member_ids: memberIds || undefined,
          directors_target: directorsTarget || undefined,
          sort_by: sortBy || undefined,
          sort_dir: sortDir || undefined,
        },
      }
    );
    return response.data;
  } catch (error) {
    const errorMessage = error.response?.data?.detail || error.message || "Failed to fetch unit tasks";
    throw new Error(errorMessage);
  }
};

// ─────────────────────────────────────────────
// GET /api/target_assignments/lead-assignments/directors-targets/overview
// Org-wide snapshot for the Directors Monitoring tab
// ─────────────────────────────────────────────
export const getDirectorsTargetsOverview = async () => {
  try {
    const response = await API.get(
      "/target_assignments/lead-assignments/directors-targets/overview"
    );
    return response.data;
  } catch (error) {
    const errorMessage =
      error.response?.data?.detail ||
      error.message ||
      "Failed to fetch directors targets overview";
    throw new Error(errorMessage);
  }
};

// ─────────────────────────────────────────────
// GET /api/target_assignments/lead-assignments/directors-targets/list
// Paginated, filterable detailed list of every active Director's Target
// ─────────────────────────────────────────────
export const getDirectorsTargetsList = async ({
  page = 1,
  pageSize = 20,
  dtn,
  unitId,
  memberName,
  completionStatus,
  sortBy,
  sortDir,
} = {}) => {
  try {
    const response = await API.get(
      "/target_assignments/lead-assignments/directors-targets/list",
      {
        params: {
          page,
          page_size: pageSize,
          dtn: dtn || undefined,
          unit_id: unitId || undefined,
          member_name: memberName || undefined,
          completion_status: completionStatus || undefined,
          sort_by: sortBy || undefined,
          sort_dir: sortDir || undefined,
        },
      }
    );
    return response.data;
  } catch (error) {
    const errorMessage =
      error.response?.data?.detail ||
      error.message ||
      "Failed to fetch directors targets list";
    throw new Error(errorMessage);
  }
};

// ─────────────────────────────────────────────
// GET /api/target_assignments/lead-assignments/all-teams/units/{unitId}/in-progress-summary-by-member
// Per-member counts for one specific breakdown bar (e.g. step="Quality Evaluation")
// ─────────────────────────────────────────────
export const getUnitInProgressSummaryByMember = async (unitId, groupBy, label) => {
  try {
    const response = await API.get(
      `/target_assignments/lead-assignments/all-teams/units/${unitId}/in-progress-summary-by-member`,
      { params: { group_by: groupBy, label } }
    );
    return response.data;
  } catch (error) {
    const errorMessage =
      error.response?.data?.detail ||
      error.message ||
      "Failed to fetch member breakdown";
    throw new Error(errorMessage);
  }
};


// ─────────────────────────────────────────────
// GET /api/target_assignments/lead-assignments/all-teams/in-progress-by-year
// Monitoring — in-progress counts per Unit → Member × Year received. Read-only.
// ─────────────────────────────────────────────
// appType / entryType: "A|B|C" (selected values joined with "|")
export const getInProgressYearMatrix = async (appType, entryType, step) => {
  try {
    const response = await API.get(
      "/target_assignments/lead-assignments/all-teams/in-progress-by-year",
      {
        params: {
          app_type: appType || undefined,
          entry_type: entryType || undefined,
          step: step || undefined,
        },
      }
    );
    return response.data;
  } catch (error) {
    const errorMessage =
      error.response?.data?.detail ||
      error.message ||
      "Failed to fetch in-progress matrix";
    throw new Error(errorMessage);
  }
};


// ─────────────────────────────────────────────
// GET /api/target_assignments/lead-assignments/all-teams/in-progress-step-summary
// In-progress count per step for one member OR one unit (optional year).
// ─────────────────────────────────────────────
export const getInProgressStepSummary = async ({
  unitId,
  memberUserId,
  year,
  appType,
  entryType,
  memberIds,
  unitIds,
  step,
} = {}) => {
  try {
    const response = await API.get(
      "/target_assignments/lead-assignments/all-teams/in-progress-step-summary",
      {
        params: {
          unit_id: unitId || undefined,
          member_user_id: memberUserId || undefined,
          year: year || undefined,
          app_type: appType || undefined,
          entry_type: entryType || undefined,
          member_ids: memberIds || undefined,
          unit_ids: unitIds || undefined,
          step: step || undefined,
        },
      }
    );
    return response.data;
  } catch (error) {
    const errorMessage =
      error.response?.data?.detail ||
      error.message ||
      "Failed to fetch step summary";
    throw new Error(errorMessage);
  }
};

// ─────────────────────────────────────────────
// GET /api/target_assignments/lead-assignments/all-teams/in-progress-tasks
// In-progress tasks across several units (unitIds = "1|2|3"). Read-only.
// ─────────────────────────────────────────────
export const getAllUnitsInProgressTasks = async ({
  unitIds,
  page = 1,
  pageSize = 20,
  dtn,
  dateFrom,
  dateTo,
  step,
  appType,
  entryType,
  memberIds,
  sortBy,
  sortDir,
} = {}) => {
  try {
    const response = await API.get(
      "/target_assignments/lead-assignments/all-teams/in-progress-tasks",
      {
        params: {
          unit_ids: unitIds,
          page,
          page_size: pageSize,
          dtn: dtn || undefined,
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
          step: step || undefined,
          app_type: appType || undefined,
          entry_type: entryType || undefined,
          member_ids: memberIds || undefined,
          sort_by: sortBy || undefined,
          sort_dir: sortDir || undefined,
        },
      }
    );
    return response.data;
  } catch (error) {
    const errorMessage =
      error.response?.data?.detail ||
      error.message ||
      "Failed to fetch tasks";
    throw new Error(errorMessage);
  }
};


// ─────────────────────────────────────────────
// GET /api/target_assignments/lead-assignments/all-teams/released-by-week
// Released applications per week per evaluator. appType / entryType: "A|B".
// ─────────────────────────────────────────────
export const getReleasedByWeek = async ({
  weeks = 12,
  appType,
  entryType,
  credit,
} = {}) => {
  try {
    const response = await API.get(
      "/target_assignments/lead-assignments/all-teams/released-by-week",
      {
        params: {
          weeks,
          app_type: appType || undefined,
          entry_type: entryType || undefined,
          credit: credit || undefined,
        },
      }
    );
    return response.data;
  } catch (error) {
    const errorMessage =
      error.response?.data?.detail ||
      error.message ||
      "Failed to fetch released per week";
    throw new Error(errorMessage);
  }
};

// ─────────────────────────────────────────────
// GET /api/target_assignments/lead-assignments/all-teams/released-tasks
// Paginated list of released applications (evaluatorId: "12", "12|15" or "none").
// ─────────────────────────────────────────────
export const getReleasedTasks = async ({
  page = 1,
  pageSize = 20,
  weeks = 12,
  weekStart,
  evaluatorId,
  dtn,
  appType,
  entryType,
  credit,
  sortBy,
  sortDir,
  includeRerouted,
} = {}) => {
  try {
    const response = await API.get(
      "/target_assignments/lead-assignments/all-teams/released-tasks",
      {
        params: {
          page,
          page_size: pageSize,
          weeks,
          week_start: weekStart || undefined,
          evaluator_id: evaluatorId || undefined,
          dtn: dtn || undefined,
          app_type: appType || undefined,
          entry_type: entryType || undefined,
          credit: credit || undefined,
          sort_by: sortBy || undefined,
          sort_dir: sortDir || undefined,
          include_rerouted: includeRerouted || undefined,
        },
      }
    );
    return response.data;
  } catch (error) {
    const errorMessage =
      error.response?.data?.detail ||
      error.message ||
      "Failed to fetch released tasks";
    throw new Error(errorMessage);
  }
};


// GET /api/target_assignments/lead-assignments/all-teams/completed-tasks
// Tasks a person finished themselves (their own step), per week. userId: "12" or "12|15"
export const getCompletedTasks = async ({
  page = 1,
  pageSize = 20,
  weeks = 12,
  weekStart,
  userId,
  dtn,
  appType,
  entryType,
  credit,
  action,
  step,
  day,
} = {}) => {
  try {
    const response = await API.get(
      "/target_assignments/lead-assignments/all-teams/completed-tasks",
      {
        params: {
          page,
          page_size: pageSize,
          weeks,
          week_start: weekStart || undefined,
          user_id: userId || undefined,
          dtn: dtn || undefined,
          app_type: appType || undefined,
          entry_type: entryType || undefined,
          credit: credit || undefined,
          action: action || undefined,
          step: step || undefined,
          day: day || undefined,
        },
      }
    );
    return response.data;
  } catch (error) {
    const errorMessage =
      error.response?.data?.detail ||
      error.message ||
      "Failed to fetch completed tasks";
    throw new Error(errorMessage);
  }
};


// GET /api/target_assignments/lead-assignments/all-teams/completed-summary
// Counts per action and per step for the completed popup graphs.
export const getCompletedSummary = async ({
  weeks = 12,
  weekStart,
  userId,
  appType,
  entryType,
  credit,
} = {}) => {
  try {
    const response = await API.get(
      "/target_assignments/lead-assignments/all-teams/completed-summary",
      {
        params: {
          weeks,
          week_start: weekStart || undefined,
          user_id: userId || undefined,
          app_type: appType || undefined,
          entry_type: entryType || undefined,
          credit: credit || undefined,
        },
      }
    );
    return response.data;
  } catch (error) {
    const errorMessage =
      error.response?.data?.detail ||
      error.message ||
      "Failed to fetch completed summary";
    throw new Error(errorMessage);
  }
};

// GET /api/target_assignments/lead-assignments/all-teams/released-filter-options
export const getReleasedFilterOptions = async () => {
  try {
    const response = await API.get(
      "/target_assignments/lead-assignments/all-teams/released-filter-options"
    );
    return response.data;
  } catch (error) {
    const errorMessage =
      error.response?.data?.detail ||
      error.message ||
      "Failed to fetch filter options";
    throw new Error(errorMessage);
  }
};


// ─────────────────────────────────────────────
// GET /api/target_assignments/lead-assignments/all-teams/lrd-accomplishment
// Per-team accomplishment (evaluator output) vs received, plus the two
// supervisor periods. Read-only.
// ─────────────────────────────────────────────
export const getLrdAccomplishment = async ({
  dateFrom,
  dateTo,
  p1From,
  p1To,
  p2From,
  p2To,
} = {}) => {
  try {
    const response = await API.get(
      "/target_assignments/lead-assignments/all-teams/lrd-accomplishment",
      {
        params: {
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
          p1_from: p1From || undefined,
          p1_to: p1To || undefined,
          p2_from: p2From || undefined,
          p2_to: p2To || undefined,
        },
      },
    );
    return response.data;
  } catch (error) {
    const errorMessage =
      error.response?.data?.detail ||
      error.message ||
      "Failed to fetch LRD accomplishment";
    throw new Error(errorMessage);
  }
};

// ─────────────────────────────────────────────
// GET /api/target_assignments/lead-assignments/all-teams/lrd-accomplishment-tasks
// Tasks behind a clicked number of the LRD accomplishment report. Read-only.
// ─────────────────────────────────────────────
export const getLrdAccomplishmentTasks = async ({
  metric,
  unitId,
  bucket,
  appType,
  month,
  period,
  dtn,
  page = 1,
  pageSize = 20,
  dateFrom,
  dateTo,
  p1From,
  p1To,
  p2From,
  p2To,
} = {}) => {
  try {
    const response = await API.get(
      "/target_assignments/lead-assignments/all-teams/lrd-accomplishment-tasks",
      {
        params: {
          metric,
          unit_id: unitId || undefined,
          bucket: bucket || undefined,
          app_type: appType || undefined,
          month: month || undefined,
          period: period || undefined,
          dtn: dtn || undefined,
          page,
          page_size: pageSize,
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
          p1_from: p1From || undefined,
          p1_to: p1To || undefined,
          p2_from: p2From || undefined,
          p2_to: p2To || undefined,
        },
      },
    );
    return response.data;
  } catch (error) {
    const errorMessage =
      error.response?.data?.detail ||
      error.message ||
      "Failed to fetch LRD tasks";
    throw new Error(errorMessage);
  }
};