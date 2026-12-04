// src/api/backlogProjection.js
import API from "./axios";

// GET /api/analytics/backlog-projection
// Returns: { data: [...monthly series], in_progress, entry_types: [{ key, in_progress }] }
export const getBacklogProjectionBasis = async ({
  from,
  to,
  excludeEntryTypes,
}) => {
  try {
    const response = await API.get("/analytics/backlog-projection", {
      params: {
        date_from: from,
        date_to: to,
        exclude_entry_types: excludeEntryTypes || undefined,
      },
    });
    return response.data;
  } catch (error) {
    throw new Error(
      error.response?.data?.detail ||
        error.message ||
        "Failed to fetch backlog projection data",
    );
  }
};