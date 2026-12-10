// src/api/hiringImpact.js
import API from "./axios";

// Kept so the view's sample-data banner keeps working; always false now.
export const IS_MOCK = false;

// filters: { entry_types, app_types, classifications, statuses, processing_types }
// Each value is a pipe-separated string; empty values are not sent.
export const getHiringImpactSeries = async ({ from, to, filters = {} }) => {
  try {
    const params = { date_from: from, date_to: to };
    Object.entries(filters).forEach(([k, v]) => {
      if (v) params[k] = v;
    });
    const response = await API.get("/analytics/hiring-impact", { params });
    return response.data.data;
  } catch (error) {
    const errorMessage =
      error.response?.data?.detail ||
      error.message ||
      "Failed to fetch hiring impact data";
    throw new Error(errorMessage);
  }
};

// Returns: { entry_types: [{ key, count }], app_types, classifications, statuses, processing_types }
export const getHiringImpactFilterOptions = async () => {
  try {
    const response = await API.get("/analytics/hiring-impact/filter-options");
    return response.data;
  } catch (error) {
    const errorMessage =
      error.response?.data?.detail ||
      error.message ||
      "Failed to fetch filter options";
    throw new Error(errorMessage);
  }
};