// src/api/evaluatorMonitoring.js

import API from "./axios";

// role: "evaluator" | "checker"
// sources: "cpr", "fgmp" or "cpr,fgmp" (every call below takes it as a param)
export const searchEvaluators = async (
  q,
  limit = 15,
  role = "evaluator",
  sources = "cpr",
) => {
  const res = await API.get("/analytics/evaluator-monitoring/search", {
    params: { q, limit, role, sources },
  });
  return res.data;
};

// No user_id = every application (the Received and Released card of the
// Analytics tab): the calls below then use the /received-released routes,
// which count all applications and take no person or role.
const office = (params) => params.user_id == null;
const officeParams = ({ user_id, role, source, ...rest }) => rest; // eslint-disable-line no-unused-vars

export const getEvaluatorMonitoring = async (params = {}) => {
  const res = office(params)
    ? await API.get("/analytics/received-released", {
        params: officeParams(params),
      })
    : await API.get("/analytics/evaluator-monitoring", { params });
  return res.data;
};

export const getEvaluatorRecords = async (params = {}) => {
  const res = await API.get("/analytics/evaluator-monitoring/records", {
    params,
  });
  return res.data;
};

// The applications behind one Received / Released number of the period card
export const getEvaluatorPeriodRecords = async (params = {}) => {
  const res = office(params)
    ? await API.get("/analytics/received-released/period-records", {
        params: officeParams(params),
      })
    : await API.get("/analytics/evaluator-monitoring/period-records", {
        params,
      });
  return res.data;
};

// One month of one person: numbers, TAT, top companies / drugs / document types
export const getEvaluatorMonthSummary = async (params = {}) => {
  const res = office(params)
    ? await API.get("/analytics/received-released/month-summary", {
        params: officeParams(params),
      })
    : await API.get("/analytics/evaluator-monitoring/month-summary", {
        params,
      });
  return res.data;
};

// Every Type of Doc Released with its count (for the card's document type
// filter): [{ key, count }], key "__NONE__" = no document type
export const getOfficeDocTypes = async () => {
  const res = await API.get("/analytics/received-released/doc-types");
  return res.data;
};

// Every Entry Type with its count (for the card's entry type filter):
// [{ key, count }], key "__NONE__" = no entry type
export const getOfficeEntryTypes = async () => {
  const res = await API.get("/analytics/received-released/entry-types");
  return res.data;
};

// The years in which this person received or released something
export const getEvaluatorYears = async (params = {}) => {
  const res = await API.get("/analytics/evaluator-monitoring/years", { params });
  return res.data;
};
