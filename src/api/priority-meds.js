// src/api/priority-meds.js

import API from "./axios";

// Arrays are sent as repeated keys, which FastAPI expects for List[str]
const serializeParams = (params) => {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    if (Array.isArray(value)) value.forEach((v) => sp.append(key, v));
    else sp.append(key, value);
  });
  return sp.toString();
};

const get = async (url, params, fallback) => {
  try {
    const response = await API.get(url, {
      params,
      paramsSerializer: serializeParams,
    });
    return response.data;
  } catch (error) {
    throw new Error(error.response?.data?.detail || error.message || fallback);
  }
};

const breakdown = (program) => (params) =>
  get(
    `/monitoring/priority-meds/${program}`,
    params,
    "Failed to fetch breakdown",
  );

export const getCancerMedsBreakdown = breakdown("cancer");
export const getRareDiseaseBreakdown = breakdown("rare-disease");
export const getFluVaccineBreakdown = breakdown("flu-vaccines");
export const getPneumococcalBreakdown = breakdown("pneumococcal");
export const getTbMedsBreakdown = breakdown("tb-meds");
export const getHivMedsBreakdown = breakdown("hiv-meds");

export const getPriorityMedsRecords = (params) =>
  get(
    "/monitoring/priority-meds/records",
    params,
    "Failed to fetch priority meds records",
  );

export const getPriorityMedsGenericNames = (params) =>
  get(
    "/monitoring/priority-meds/records/generic-names",
    params,
    "Failed to fetch generic names",
  );

export const getEntryTypeOptions = () =>
  get(
    "/monitoring/all-records/entry-types",
    undefined,
    "Failed to fetch entry types",
  );