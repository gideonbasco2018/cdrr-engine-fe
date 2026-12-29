// src/pages/TaskPage.jsx
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  getWorkflowTasks,
  getUnclaimedTasks,
  markWorkflowTaskAsRead,
} from "../api/workflow-tasks";
import { getColorScheme } from "../components/tasks/ColorScheme";

import { mapWorkflowTask } from "../components/tasks/taskUtils";
import { getUser } from "../api/auth";

import QuickFilters from "../components/tasks/QuickFilters";
import DataTable from "../components/tasks/DataTable";
import { TourButton } from "../components/tour/TourButton";
import { TASKS_TOUR_STEPS } from "../components/tour/steps/pages/tasks";

import ProcessFlowModal from "../components/tasks/ProcessFlowModal";
/* ================================================================== */
/*  Active filter Chip                                                  */
/* ================================================================== */
function Chip({ label, onRemove, colors }) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.3rem",
        padding: "0.2rem 0.6rem",
        borderRadius: "12px",
        background: colors.badgeBg,
        border: `1px solid ${colors.cardBorder}`,
        fontSize: "0.72rem",
        color: colors.textSecondary,
      }}
    >
      {label}
      <button
        onClick={onRemove}
        style={{
          background: "transparent",
          border: "none",
          cursor: "pointer",
          color: colors.textTertiary,
          padding: 0,
          fontSize: "0.7rem",
          lineHeight: 1,
        }}
      >
        ✕
      </button>
    </span>
  );
}

/* ================================================================== */
/*  Loading spinner / progress bar                                      */
/* ================================================================== */
function LoadingSpinner({ darkMode, colors, progress }) {
  useEffect(() => {
    const style = document.createElement("style");
    style.id = "progress-bar-anim";
    style.textContent = `
      @keyframes bar-transition { from { width: 0% } }
    `;
    if (!document.getElementById("progress-bar-anim"))
      document.head.appendChild(style);
  }, []);

  const label =
    progress < 50
      ? "Fetching your tasks…"
      : progress < 100
        ? "Almost done…"
        : "Done!";

  return (
    <div
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "0.75rem",
      }}
    >
      <p
        style={{
          fontSize: "0.72rem",
          fontWeight: 600,
          color: colors.textTertiary,
          margin: 0,
          letterSpacing: "0.04em",
          transition: "opacity 0.3s",
        }}
      >
        {label}
      </p>
      <div
        style={{
          width: 160,
          height: 2,
          background: darkMode
            ? "rgba(33,150,243,0.15)"
            : "rgba(33,150,243,0.12)",
          borderRadius: 2,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${progress}%`,
            background: "#2196F3",
            borderRadius: 2,
            transition: "width 0.5s cubic-bezier(0.4,0,0.2,1)",
          }}
        />
      </div>
      <p
        style={{
          fontSize: "0.65rem",
          color: colors.textTertiary,
          margin: 0,
          opacity: 0.6,
        }}
      >
        {progress}%
      </p>
    </div>
  );
}
/* ================================================================== */
/*  TaskPage                                                            */
/* ================================================================== */
const EMPTY_DRAFT = {
  sentBy: "",
  lastModifiedFrom: "",
  lastModifiedTo: "",
  estCat: "",
  targetDateFrom: "",
  targetDateTo: "",
};

function TaskPage({ darkMode }) {
  const [data, setData] = useState([]);
  const [activeTab, setActiveTab] = useState(null);
  const [selectedRows, setSelectedRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadProgress, setLoadProgress] = useState(0);
  const [currentUser, setCurrentUser] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [sortBy, setSortBy] = useState("created_at");
  const [sortOrder, setSortOrder] = useState("desc");
  const [readIds, setReadIds] = useState(new Set());
  const [searchInput, setSearchInput] = useState("");
  const [allStepsData, setAllStepsData] = useState([]);
  const [unclaimedData, setUnclaimedData] = useState([]);
  const [claimableSteps, setClaimableSteps] = useState([]);
  const [subTab, setSubTab] = useState("mine");
  const [showProcessFlow, setShowProcessFlow] = useState(false);
  // Applied filters — these drive fetching and filtering
  const [filters, setFilters] = useState({
    dtn: null,
    appType: "",
    prescription: "",
    appStatus: "",
    processingType: "",
    sentBy: "",
    lastModifiedFrom: "",
    lastModifiedTo: "",
    estCat: "",
    starredOnly: false,
    targetedOnly: false,
    targetDateFrom: "",
    targetDateTo: "",
  });
  // Draft values of the toolbar inputs — applied only when Search is clicked
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [visibleColumnKeys, setVisibleColumnKeys] = useState(null);
  const colors = getColorScheme(darkMode);

  useEffect(() => {
    const user = getUser();
    setCurrentUser(user || null);
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [filters, activeTab, subTab]);

  // Keep the draft in sync whenever the applied toolbar filters change
  // (chip removal, "Clear all", Quick Filters, etc.)
  useEffect(() => {
    setDraft({
      sentBy: filters.sentBy,
      lastModifiedFrom: filters.lastModifiedFrom,
      lastModifiedTo: filters.lastModifiedTo,
      estCat: filters.estCat,
      targetDateFrom: filters.targetDateFrom,
      targetDateTo: filters.targetDateTo,
    });
  }, [
    filters.sentBy,
    filters.lastModifiedFrom,
    filters.lastModifiedTo,
    filters.estCat,
    filters.targetDateFrom,
    filters.targetDateTo,
  ]);

  const hasPendingChanges =
    draft.sentBy !== filters.sentBy ||
    draft.lastModifiedFrom !== filters.lastModifiedFrom ||
    draft.lastModifiedTo !== filters.lastModifiedTo ||
    draft.estCat !== filters.estCat ||
    draft.targetDateFrom !== filters.targetDateFrom ||
    draft.targetDateTo !== filters.targetDateTo;

  const applySearch = () => {
    setFilters((f) => ({
      ...f,
      sentBy: draft.sentBy,
      lastModifiedFrom: draft.lastModifiedFrom,
      lastModifiedTo: draft.lastModifiedTo,
      estCat: draft.estCat,
      targetDateFrom: draft.targetDateFrom,
      targetDateTo: draft.targetDateTo,
    }));
  };

  // Clear some toolbar fields in both the draft and the applied filters
  const clearFields = (patch) => {
    setDraft((d) => ({ ...d, ...patch }));
    setFilters((f) => ({ ...f, ...patch }));
  };

  // Fetch 1 — for the tabs and their counts (no application_step filter)
  const fetchAllSteps = useCallback(async () => {
    if (!currentUser?.id) return;
    setLoading(true);
    setLoadProgress(0);
    try {
      const res = await getWorkflowTasks({
        page: 1,
        page_size: 10000,
        user_id: currentUser.id,
        only_latest_per_thread: false,
        del_last_index: 1,
        del_thread: "Open",
      });
      const mapped = (res.data || []).map((t, i) => mapWorkflowTask(t, i));
      setAllStepsData(mapped);

      // Unassigned tasks this user may claim (based on group membership)
      let claimable = [];
      try {
        const unclaimedRes = await getUnclaimedTasks();
        claimable = unclaimedRes.claimable_steps || [];
        setClaimableSteps(claimable);
        setUnclaimedData(
          (unclaimedRes.data || []).map((t, i) => mapWorkflowTask(t, i)),
        );
      } catch (e) {
        console.error(e);
        setClaimableSteps([]);
        setUnclaimedData([]);
      }

      const firstStep = mapped.length
        ? mapped[0].applicationStep
        : claimable[0];
      const initialTab = !activeTab && firstStep ? firstStep : activeTab;
      if (!activeTab && firstStep) setActiveTab(initialTab);

      setLoadProgress(50);

      // Manually trigger the table fetch with the resolved tab
      if (initialTab && currentUser?.id) {
        const isFrontendSort =
          sortBy === "log_sent_by" || sortBy === "log_last_modified";
        const res2 = await getWorkflowTasks({
          page: 1,
          page_size: 10000,
          sort_by: isFrontendSort ? "created_at" : sortBy,
          sort_order: isFrontendSort ? "desc" : sortOrder,
          user_id: currentUser.id,
          only_latest_per_thread: false,
          del_last_index: 1,
          del_thread: "Open",
          ...(filters.dtn ? {} : { application_step: initialTab }),
          ...(filters.appType && { app_type: filters.appType }),
          ...(filters.prescription && { prescription: filters.prescription }),
          ...(filters.appStatus && { application_status: filters.appStatus }),
          ...(filters.processingType && {
            processing_type: filters.processingType,
          }),
          ...(filters.estCat && { est_cat: filters.estCat }),
          ...(filters.dtn && { dtn: filters.dtn }),
        });

        const mapped2 = (res2.data || []).map((t, i) => mapWorkflowTask(t, i));
        setData(mapped2);
        setSelectedRows([]);

        const alreadyRead = new Set(
          (res2.data || []).filter((t) => t.is_read === 1).map((t) => t.id),
        );
        setReadIds((prev) => new Set([...prev, ...alreadyRead]));
      }
    } catch (e) {
      console.error(e);
      setAllStepsData([]);
      setData([]);
    } finally {
      setLoadProgress(100);
      setTimeout(() => setLoading(false), 400);
    }
    // Only backend-handled filters should trigger a refetch.
    // Frontend-only filters (sentBy, dates, starred, targeted) must not.
  }, [
    currentUser,
    sortBy,
    sortOrder,
    filters.dtn,
    filters.appType,
    filters.prescription,
    filters.appStatus,
    filters.processingType,
    filters.estCat,
  ]);

  // Fetch 2 — for the actual table data (with application_step + filters)
  const fetchTasks = useCallback(async () => {
    if (!currentUser?.id || !activeTab) return;
    setLoading(true);
    try {
      const isFrontendSort =
        sortBy === "log_sent_by" || sortBy === "log_last_modified";

      const res = await getWorkflowTasks({
        page: 1,
        page_size: 10000,
        sort_by: isFrontendSort ? "created_at" : sortBy,
        sort_order: isFrontendSort ? "desc" : sortOrder,
        user_id: currentUser.id,
        only_latest_per_thread: false,
        del_last_index: 1,
        del_thread: "Open",
        ...(filters.dtn ? {} : { application_step: activeTab }),
        ...(filters.appType && { app_type: filters.appType }),
        ...(filters.prescription && { prescription: filters.prescription }),
        ...(filters.appStatus && { application_status: filters.appStatus }),
        ...(filters.processingType && {
          processing_type: filters.processingType,
        }),
        ...(filters.estCat && { est_cat: filters.estCat }),
        ...(filters.dtn && { dtn: filters.dtn }),
      });

      const mapped = (res.data || []).map((t, i) => mapWorkflowTask(t, i));
      setData(mapped);
      setSelectedRows([]);

      // Auto-switch the main tab when searching by DTN
      if (filters.dtn && mapped.length > 0) {
        const found = mapped[0];
        if (found.applicationStep && found.applicationStep !== activeTab) {
          setActiveTab(found.applicationStep);
        }
      }
      const alreadyRead = new Set(
        (res.data || []).filter((t) => t.is_read === 1).map((t) => t.id),
      );
      setReadIds((prev) => new Set([...prev, ...alreadyRead]));
    } catch (e) {
      console.error(e);
      setData([]);
    } finally {
      setLoadProgress(100);
      setTimeout(() => setLoading(false), 400);
    }
  }, [
    currentUser,
    sortBy,
    sortOrder,
    activeTab,
    filters.dtn,
    filters.appType,
    filters.prescription,
    filters.appStatus,
    filters.processingType,
    filters.estCat,
  ]);

  useEffect(() => {
    fetchAllSteps();
  }, [fetchAllSteps]);

  const isInitialLoad = useRef(true);

  useEffect(() => {
    if (isInitialLoad.current) {
      isInitialLoad.current = false;
      return;
    }
    if (activeTab) fetchTasks();
  }, [fetchTasks]);

  const markAsRead = useCallback(async (id) => {
    setReadIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    await markWorkflowTaskAsRead(id);
  }, []);

  const handleTabChange = (step) => {
    setActiveTab(step);
    setSubTab("mine");
    setSelectedRows([]);
  };

  // Tabs and counts — from allStepsData (unfiltered)
  const steps = useMemo(
    () =>
      Array.from(
        new Set([
          ...allStepsData.map((d) => d.applicationStep),
          ...claimableSteps,
        ]),
      ),
    [allStepsData, claimableSteps],
  );
  const stepCounts = useMemo(
    () =>
      steps.reduce((acc, step) => {
        acc[step] = allStepsData.filter(
          (d) => d.applicationStep === step,
        ).length;
        return acc;
      }, {}),
    [steps, allStepsData],
  );
  const stepUnreadCounts = useMemo(
    () =>
      steps.reduce((acc, step) => {
        acc[step] = allStepsData.filter(
          (d) => d.applicationStep === step && !readIds.has(d.id),
        ).length;
        return acc;
      }, {}),
    [steps, allStepsData, readIds],
  );

  const stepTargetedCounts = useMemo(
    () =>
      steps.reduce((acc, step) => {
        acc[step] = allStepsData.filter(
          (d) => d.applicationStep === step && d.is_targeted,
        ).length;
        return acc;
      }, {}),
    [steps, allStepsData],
  );

  const stepUnclaimedCounts = useMemo(
    () =>
      steps.reduce((acc, step) => {
        acc[step] = unclaimedData.filter(
          (d) => d.applicationStep === step,
        ).length;
        return acc;
      }, {}),
    [steps, unclaimedData],
  );

  const isClaimStep = claimableSteps.includes(activeTab);
  const isUnclaimedView = isClaimStep && subTab === "unclaimed";

  // tabData — all tasks of the user for the active step (already filtered by step in the backend)
  const tabData = useMemo(() => {
    if (isUnclaimedView) {
      const dtnList = filters.dtn ? String(filters.dtn).split(",") : null;
      return unclaimedData.filter(
        (d) =>
          d.applicationStep === activeTab &&
          (!dtnList ||
            dtnList.includes(String(d.dtn)) ||
            dtnList.includes(String(d.oldRsn))),
      );
    }
    // A single DTN shows its record regardless of step (the tab auto-switches).
    // Multiple DTNs stay scoped to the active tab so bulk actions never mix steps.
    const isMultiDtn = !!filters.dtn && String(filters.dtn).includes(",");
    return filters.dtn && !isMultiDtn
      ? data
      : data.filter((d) => d.applicationStep === activeTab);
  }, [data, unclaimedData, activeTab, filters.dtn, isUnclaimedView]);
  // The backend already handles appType, prescription, appStatus,
  // processingType, estCat, and search — only the filters below remain on the frontend.
  const filteredData = useMemo(() => {
    const filtered = tabData.filter((r) => {
      const mstar = !filters.starredOnly || r.is_starred === 1;
      // sentBy — frontend only because the backend has no param for it
      const msb =
        !filters.sentBy ||
        (r.sentBy ?? "")
          .trim()
          .toLowerCase()
          .includes(filters.sentBy.trim().toLowerCase());

      // lastModified date range — frontend only
      const from = filters.lastModifiedFrom
        ? new Date(filters.lastModifiedFrom)
        : null;
      const to = filters.lastModifiedTo
        ? new Date(filters.lastModifiedTo + "T23:59:59")
        : null;
      const lm = r.lastModified ? new Date(r.lastModified) : null;
      const mfrom = !from || (lm && lm >= from);
      const mto = !to || (lm && lm <= to);

      // targeted only — frontend only
      const mtarget = !filters.targetedOnly || r.is_targeted === true;

      // target end-date range — frontend only
      const tfrom = filters.targetDateFrom
        ? new Date(filters.targetDateFrom)
        : null;
      const tto = filters.targetDateTo
        ? new Date(filters.targetDateTo + "T23:59:59")
        : null;
      const ted = r.target_end_date ? new Date(r.target_end_date) : null;
      const mtfrom = !tfrom || (ted && ted >= tfrom);
      const mtto = !tto || (ted && ted <= tto);

      return mstar && msb && mfrom && mto && mtarget && mtfrom && mtto;
    });
    // Frontend sort for fields the backend cannot sort
    if (sortBy === "log_sent_by" || sortBy === "log_last_modified") {
      filtered.sort((a, b) => {
        let valA, valB;
        if (sortBy === "log_sent_by") {
          valA = (a.sentBy ?? "").trim().toLowerCase();
          valB = (b.sentBy ?? "").trim().toLowerCase();
        } else {
          valA = a.lastModified ? new Date(a.lastModified).getTime() : 0;
          valB = b.lastModified ? new Date(b.lastModified).getTime() : 0;
        }
        if (valA < valB) return sortOrder === "asc" ? -1 : 1;
        if (valA > valB) return sortOrder === "asc" ? 1 : -1;
        return 0;
      });
    }

    // "Starred Only" is meant to reflect the order the user worked through
    // and starred each task — not whatever column the table happens to be
    // sorted by. Order by starred_at (earliest-starred first) so the list —
    // and anything generated from it, like a transmittal — matches that
    // work sequence.
    if (filters.starredOnly) {
      filtered.sort((a, b) => {
        const ta = a.starred_at ? new Date(a.starred_at).getTime() : 0;
        const tb = b.starred_at ? new Date(b.starred_at).getTime() : 0;
        if (ta !== tb) return ta - tb;
        return a.id - b.id;
      });
    }

    return filtered;
  }, [tabData, filters, sortBy, sortOrder]);

  const handleSelectAll = () => {
    const filteredIds = filteredData.map((r) => r.id);
    const allFilteredSelected = filteredIds.every((id) =>
      selectedRows.includes(id),
    );
    if (allFilteredSelected) {
      setSelectedRows((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedRows((prev) => [...new Set([...prev, ...filteredIds])]);
    }
  };

  const handleSelectRow = (id) =>
    setSelectedRows((prev) =>
      prev.includes(id) ? prev.filter((r) => r !== id) : [...prev, id],
    );

  const handleSort = (key, order) => {
    setSortBy(key);
    setSortOrder(order);
  };

  const indexOfFirstRow = (currentPage - 1) * rowsPerPage;
  const displayedTotal = filteredData.length;
  const displayedPages = Math.ceil(displayedTotal / rowsPerPage) || 1;

  const paginatedData = filteredData.slice(
    indexOfFirstRow,
    indexOfFirstRow + rowsPerPage,
  );

  const hasActiveFilters =
    filters.dtn ||
    filters.appType ||
    filters.prescription ||
    filters.appStatus ||
    filters.processingType ||
    filters.sentBy ||
    filters.lastModifiedFrom ||
    filters.lastModifiedTo ||
    filters.estCat;

  const emptyLabel = isUnclaimedView
    ? "No unclaimed tasks right now."
    : "No pending tasks — all caught up!";
  const emptyIcon = "✅";

  // Compact shared styles
  const inputStyle = (active) => ({
    padding: "0.25rem 0.5rem",
    background: colors.inputBg,
    border: `1px solid ${active ? "#4CAF50" : colors.inputBorder}`,
    borderRadius: 6,
    color: colors.textPrimary,
    fontSize: "0.68rem",
    outline: "none",
    colorScheme: darkMode ? "dark" : "light",
  });

  const labelStyle = {
    fontSize: "0.65rem",
    color: colors.textTertiary,
    fontWeight: 600,
    whiteSpace: "nowrap",
  };

  const dividerStyle = {
    width: 1,
    height: 22,
    background: colors.cardBorder,
    flexShrink: 0,
  };

  return (
    <div
      style={{
        background: colors.pageBg,
        height: "100vh",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "row",
        overflow: "hidden",
      }}
    >
      {/* ── Quick Filters Sidebar ── */}
      <QuickFilters
        data={tabData}
        filters={filters}
        onFiltersChange={(f) => setFilters(f)}
        searchInput={searchInput}
        onSearchInputChange={setSearchInput}
        colors={colors}
        darkMode={darkMode}
      />

      {/* ── Main content ── */}
      <div
        style={{
          flex: 1,
          minWidth: 0,
          display: "flex",
          flexDirection: "column",
          padding: "0.75rem",
          gap: "0.4rem",
          overflow: "hidden",
        }}
      >
        {loading && (
          <LoadingSpinner
            darkMode={darkMode}
            colors={colors}
            progress={loadProgress}
          />
        )}
        {/* ── Main step tabs ── */}
        {!loading && steps.length > 0 && (
          <div
            data-tour="tk-tabs"
            style={{
              display: "flex",
              gap: "0.15rem",
              borderBottom: `2px solid ${colors.cardBorder}`,
              flexShrink: 0,
            }}
          >
            {steps.map((step) => {
              const isActive = activeTab === step;
              const count = stepCounts[step] ?? 0;
              const unread = stepUnreadCounts[step] ?? 0;
              const targeted = stepTargetedCounts[step] ?? 0;
              const unclaimed = stepUnclaimedCounts[step] ?? 0;
              return (
                <button
                  key={step}
                  onClick={() => handleTabChange(step)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.45rem",
                    padding: "0.35rem 0.85rem",
                    border: "none",
                    background: "transparent",
                    borderBottom: isActive
                      ? "3px solid #2196F3"
                      : "3px solid transparent",
                    color: isActive ? colors.textPrimary : colors.textSecondary,
                    fontWeight: isActive ? 600 : 500,
                    cursor: "pointer",
                    fontSize: "0.78rem",
                    transition: "color .15s",
                    position: "relative",
                    marginBottom: "-2px",
                  }}
                >
                  {step}
                  {targeted > 0 && (
                    <span
                      title={`${targeted} targeted task${targeted > 1 ? "s" : ""}`}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "2px",
                        minWidth: "1.2rem",
                        height: "1.2rem",
                        padding: "0 0.35rem",
                        borderRadius: "999px",
                        fontSize: "0.65rem",
                        fontWeight: 700,
                        lineHeight: 1,
                        background: "rgba(34,197,94,0.15)",
                        border: "1px solid rgba(34,197,94,0.4)",
                        color: "#22c55e",
                      }}
                    >
                      🎯 {targeted}
                    </span>
                  )}
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      minWidth: "1.2rem",
                      height: "1.2rem",
                      padding: "0 0.35rem",
                      borderRadius: "999px",
                      fontSize: "0.65rem",
                      fontWeight: 700,
                      lineHeight: 1,
                      background: isActive
                        ? "#2196F3"
                        : darkMode
                          ? "rgba(255,255,255,0.12)"
                          : "rgba(0,0,0,0.10)",
                      color: isActive ? "#fff" : colors.textSecondary,
                      transition: "background .15s, color .15s",
                    }}
                  >
                    {count}
                  </span>
                  {unclaimed > 0 && (
                    <span
                      title={`${unclaimed} unclaimed task${unclaimed > 1 ? "s" : ""}`}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "2px",
                        minWidth: "1.2rem",
                        height: "1.2rem",
                        padding: "0 0.35rem",
                        borderRadius: "999px",
                        fontSize: "0.65rem",
                        fontWeight: 700,
                        lineHeight: 1,
                        background: "rgba(245,158,11,0.15)",
                        border: "1px solid rgba(245,158,11,0.4)",
                        color: "#f59e0b",
                      }}
                    >
                      🕓 {unclaimed}
                    </span>
                  )}
                  {unread > 0 && (
                    <span
                      style={{
                        position: "absolute",
                        top: 4,
                        right: 2,
                        width: 8,
                        height: 8,
                        borderRadius: "50%",
                        background: "#ef4444",
                        border: "1.5px solid " + colors.pageBg,
                      }}
                    />
                  )}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setShowProcessFlow(true)}
              style={{
                marginLeft: "auto",
                alignSelf: "center",
                marginBottom: "0.25rem",
                flexShrink: 0,
                padding: "0.3rem 0.8rem",
                border: "none",
                borderRadius: 999,
                background: "linear-gradient(135deg,#2196F3,#1976d2)",
                color: "#fff",
                fontSize: "0.68rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              📜 Process Flow
            </button>
          </div>
        )}
        {/* ── Sub-tabs (steps that have an Unclaimed queue) ── */}
        {!loading && isClaimStep && (
          <div data-tour="tk-claim" style={{ display: "flex", gap: "0.4rem", flexShrink: 0 }}>
            {[
              {
                key: "mine",
                label: "My Tasks",
                count: stepCounts[activeTab] ?? 0,
                accent: "#2196F3",
              },
              {
                key: "unclaimed",
                label: "Unclaimed",
                count: stepUnclaimedCounts[activeTab] ?? 0,
                accent: "#f59e0b",
              },
            ].map(({ key, label, count, accent }) => {
              const on = subTab === key;
              return (
                <button
                  key={key}
                  onClick={() => {
                    setSubTab(key);
                    setSelectedRows([]);
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.35rem",
                    padding: "0.25rem 0.75rem",
                    borderRadius: 999,
                    border: `1px solid ${on ? accent : colors.cardBorder}`,
                    background: on ? `${accent}26` : "transparent",
                    color: on ? accent : colors.textSecondary,
                    fontSize: "0.7rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {label}
                  <span
                    style={{
                      minWidth: "1.1rem",
                      height: "1.1rem",
                      padding: "0 0.3rem",
                      borderRadius: 999,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "0.6rem",
                      fontWeight: 700,
                      background: on ? accent : colors.badgeBg,
                      color: on ? "#fff" : colors.textSecondary,
                    }}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
        {/* ── Filters + Search + Selection — single row ── */}
        {!loading && steps.length > 0 && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              flexWrap: "wrap",
              flexShrink: 0,
            }}
          >
            {/* Sent By */}
            <div
              data-tour="tk-sender"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.35rem",
              }}
            >
              <span style={labelStyle}>👤 Sent By</span>
              <div style={{ position: "relative" }}>
                <input
                  type="text"
                  placeholder="Search sender..."
                  value={draft.sentBy}
                  onChange={(e) =>
                    setDraft({ ...draft, sentBy: e.target.value })
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") applySearch();
                  }}
                  style={{
                    ...inputStyle(draft.sentBy),
                    width: 110,
                    paddingRight: draft.sentBy ? "1.4rem" : "0.5rem",
                  }}
                  onFocus={(e) => (e.target.style.borderColor = "#4CAF50")}
                  onBlur={(e) =>
                    (e.target.style.borderColor = draft.sentBy
                      ? "#4CAF50"
                      : colors.inputBorder)
                  }
                />
                {draft.sentBy && (
                  <button
                    onClick={() => clearFields({ sentBy: "" })}
                    style={{
                      position: "absolute",
                      right: "0.35rem",
                      top: "50%",
                      transform: "translateY(-50%)",
                      background: "none",
                      border: "none",
                      color: colors.textTertiary,
                      cursor: "pointer",
                      fontSize: "0.65rem",
                      padding: 0,
                    }}
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            <div style={dividerStyle} />

            {/* Last Modified */}
            <div
              data-tour="tk-modified"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.35rem",
              }}
            >
              <span style={labelStyle}>🕓 Last Modified</span>
              <input
                type="date"
                value={draft.lastModifiedFrom}
                onChange={(e) =>
                  setDraft({ ...draft, lastModifiedFrom: e.target.value })
                }
                style={inputStyle(draft.lastModifiedFrom)}
              />
              <span style={{ fontSize: "0.65rem", color: colors.textTertiary }}>
                to
              </span>
              <input
                type="date"
                value={draft.lastModifiedTo}
                onChange={(e) =>
                  setDraft({ ...draft, lastModifiedTo: e.target.value })
                }
                style={inputStyle(draft.lastModifiedTo)}
              />
              {(draft.lastModifiedFrom || draft.lastModifiedTo) && (
                <button
                  onClick={() =>
                    clearFields({ lastModifiedFrom: "", lastModifiedTo: "" })
                  }
                  style={{
                    background: "none",
                    border: "none",
                    color: "#ef4444",
                    cursor: "pointer",
                    fontSize: "0.65rem",
                    padding: 0,
                    fontWeight: 600,
                  }}
                >
                  ✕
                </button>
              )}
            </div>

            <div style={dividerStyle} />

            {/* Category */}
            <div
              data-tour="tk-category"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.35rem",
              }}
            >
              <span style={labelStyle}>🗂️ Category</span>
              <select
                value={draft.estCat}
                onChange={(e) => setDraft({ ...draft, estCat: e.target.value })}
                style={{
                  ...inputStyle(draft.estCat),
                  cursor: "pointer",
                  color: draft.estCat
                    ? colors.textPrimary
                    : colors.textTertiary,
                }}
              >
                <option value="">All</option>
                {Array.from(
                  new Set(
                    data.map((r) => r.estCat).filter((v) => v && v !== "N/A"),
                  ),
                )
                  .sort()
                  .map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
              </select>
              {draft.estCat && (
                <button
                  onClick={() => clearFields({ estCat: "" })}
                  style={{
                    background: "none",
                    border: "none",
                    color: "#ef4444",
                    cursor: "pointer",
                    fontSize: "0.65rem",
                    padding: 0,
                    fontWeight: 600,
                  }}
                >
                  ✕
                </button>
              )}
            </div>

            {/* Starred filter */}
            <button
              data-tour="tk-starred"
              onClick={() =>
                setFilters({ ...filters, starredOnly: !filters.starredOnly })
              }
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.3rem",
                padding: "0.22rem 0.6rem",
                borderRadius: 5,
                border: `1px solid ${filters.starredOnly ? "#f59e0b" : colors.cardBorder}`,
                background: filters.starredOnly
                  ? "rgba(245,158,11,0.15)"
                  : "transparent",
                color: filters.starredOnly ? "#f59e0b" : colors.textTertiary,
                fontSize: "0.62rem",
                fontWeight: 600,
                cursor: "pointer",
                transition: "all .15s",
              }}
            >
              ★{/* ── starred count badge ── */}
              {(() => {
                const count = tabData.filter((r) => r.is_starred === 1).length;
                return count > 0 ? (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      minWidth: "0.9rem",
                      height: "0.9rem",
                      padding: "0 0.2rem",
                      background: filters.starredOnly
                        ? "#f59e0b"
                        : "rgba(245,158,11,0.3)",
                      borderRadius: 999,
                      fontSize: "0.55rem",
                      fontWeight: 800,
                      color: filters.starredOnly ? "#000" : "#f59e0b",
                    }}
                  >
                    {count}
                  </span>
                ) : null;
              })()}
              Starred Only
            </button>

            <div style={dividerStyle} />

            {/* Targeted Only */}
            <button
              data-tour="tk-targeted"
              onClick={() =>
                setFilters({
                  ...filters,
                  targetedOnly: !filters.targetedOnly,
                })
              }
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.3rem",
                padding: "0.22rem 0.6rem",
                borderRadius: 5,
                border: `1px solid ${filters.targetedOnly ? "#22c55e" : colors.cardBorder}`,
                background: filters.targetedOnly
                  ? "rgba(34,197,94,0.15)"
                  : "transparent",
                color: filters.targetedOnly ? "#22c55e" : colors.textTertiary,
                fontSize: "0.62rem",
                fontWeight: 600,
                cursor: "pointer",
                transition: "all .15s",
              }}
            >
              🎯
              {(() => {
                const count = tabData.filter((r) => r.is_targeted).length;
                return count > 0 ? (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      minWidth: "0.9rem",
                      height: "0.9rem",
                      padding: "0 0.2rem",
                      background: filters.targetedOnly
                        ? "#22c55e"
                        : "rgba(34,197,94,0.3)",
                      borderRadius: 999,
                      fontSize: "0.55rem",
                      fontWeight: 800,
                      color: filters.targetedOnly ? "#000" : "#22c55e",
                    }}
                  >
                    {count}
                  </span>
                ) : null;
              })()}
              Targeted Only
            </button>

            {/* Target Date range */}
            <div
              data-tour="tk-target"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.35rem",
              }}
            >
              <span style={labelStyle}>🎯 Target Until</span>
              <input
                type="date"
                value={draft.targetDateFrom}
                onChange={(e) =>
                  setDraft({ ...draft, targetDateFrom: e.target.value })
                }
                style={inputStyle(draft.targetDateFrom)}
              />
              <span style={{ fontSize: "0.65rem", color: colors.textTertiary }}>
                to
              </span>
              <input
                type="date"
                value={draft.targetDateTo}
                onChange={(e) =>
                  setDraft({ ...draft, targetDateTo: e.target.value })
                }
                style={inputStyle(draft.targetDateTo)}
              />
              {(draft.targetDateFrom || draft.targetDateTo) && (
                <button
                  onClick={() =>
                    clearFields({ targetDateFrom: "", targetDateTo: "" })
                  }
                  style={{
                    background: "none",
                    border: "none",
                    color: "#ef4444",
                    cursor: "pointer",
                    fontSize: "0.65rem",
                    padding: 0,
                    fontWeight: 600,
                  }}
                >
                  ✕
                </button>
              )}
            </div>

            <div style={dividerStyle} />

            {/* Search button — applies the draft filters */}
            <button
              data-tour="tk-search-btn"
              onClick={applySearch}
              title="Apply filters (Enter)"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.3rem",
                padding: "0.25rem 0.8rem",
                borderRadius: 5,
                border: "none",
                background: hasPendingChanges
                  ? "linear-gradient(135deg,#2196F3,#1976d2)"
                  : darkMode
                    ? "rgba(255,255,255,0.08)"
                    : "rgba(0,0,0,0.08)",
                color: hasPendingChanges ? "#fff" : colors.textTertiary,
                fontSize: "0.68rem",
                fontWeight: 700,
                cursor: "pointer",
                boxShadow: hasPendingChanges
                  ? "0 1px 4px rgba(33,150,243,0.35)"
                  : "none",
                transition: "all .15s",
              }}
            >
              🔍 Search
            </button>

            {/* Selection indicator */}
            {selectedRows.length > 0 && (
              <>
                <div style={dividerStyle} />
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.4rem",
                    padding: "0.2rem 0.6rem",
                    background: darkMode
                      ? "rgba(33,150,243,0.12)"
                      : "rgba(33,150,243,0.08)",
                    border: "1px solid rgba(33,150,243,0.3)",
                    borderRadius: 6,
                  }}
                >
                  <span
                    style={{
                      fontSize: "0.68rem",
                      color: "#2196F3",
                      fontWeight: 700,
                      whiteSpace: "nowrap",
                    }}
                  >
                    ✔ {selectedRows.length} record
                    {selectedRows.length > 1 ? "s" : ""} selected
                  </span>
                  <button
                    onClick={() => setSelectedRows([])}
                    style={{
                      fontSize: "0.65rem",
                      color: "#ef4444",
                      background: "transparent",
                      border: "none",
                      cursor: "pointer",
                      padding: 0,
                      fontWeight: 600,
                      whiteSpace: "nowrap",
                    }}
                  >
                    ✕ Clear
                  </button>
                </div>
              </>
            )}
          </div>
        )}
        {/* ── Active filter chips ── */}
        {hasActiveFilters && (
          <div
            data-tour="tk-chips"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              flexWrap: "wrap",
              flexShrink: 0,
            }}
          >
            <span style={{ fontSize: "0.75rem", color: colors.textTertiary }}>
              Active filters:
            </span>
            {filters.dtn && (
              <Chip
                label={
                  String(filters.dtn).includes(",")
                    ? `DTNs: ${String(filters.dtn).split(",").length} selected`
                    : `DTN: ${filters.dtn}`
                }
                onRemove={() => {
                  setSearchInput("");
                  setFilters({ ...filters, dtn: null });
                }}
                colors={colors}
              />
            )}
            {filters.appType && (
              <Chip
                label={`App Type: ${filters.appType}`}
                onRemove={() => setFilters({ ...filters, appType: "" })}
                colors={colors}
              />
            )}
            {filters.prescription && (
              <Chip
                label={`Prescription: ${filters.prescription}`}
                onRemove={() => setFilters({ ...filters, prescription: "" })}
                colors={colors}
              />
            )}
            {filters.appStatus && (
              <Chip
                label={`Status: ${filters.appStatus}`}
                onRemove={() => setFilters({ ...filters, appStatus: "" })}
                colors={colors}
              />
            )}
            {filters.processingType && (
              <Chip
                label={`Processing Type: ${filters.processingType}`}
                onRemove={() => setFilters({ ...filters, processingType: "" })}
                colors={colors}
              />
            )}
            {filters.sentBy && (
              <Chip
                label={`Sent By: "${filters.sentBy}"`}
                onRemove={() => setFilters({ ...filters, sentBy: "" })}
                colors={colors}
              />
            )}
            {filters.lastModifiedFrom && (
              <Chip
                label={`From: ${filters.lastModifiedFrom}`}
                onRemove={() =>
                  setFilters({ ...filters, lastModifiedFrom: "" })
                }
                colors={colors}
              />
            )}

            {filters.lastModifiedTo && (
              <Chip
                label={`To: ${filters.lastModifiedTo}`}
                onRemove={() => setFilters({ ...filters, lastModifiedTo: "" })}
                colors={colors}
              />
            )}
            {filters.starredOnly && (
              <Chip
                label="⭐ Starred Only"
                onRemove={() => setFilters({ ...filters, starredOnly: false })}
                colors={colors}
              />
            )}
            {filters.targetedOnly && (
              <Chip
                label="🎯 Targeted Only"
                onRemove={() => setFilters({ ...filters, targetedOnly: false })}
                colors={colors}
              />
            )}
            {filters.targetDateFrom && (
              <Chip
                label={`Target From: ${filters.targetDateFrom}`}
                onRemove={() => setFilters({ ...filters, targetDateFrom: "" })}
                colors={colors}
              />
            )}
            {filters.targetDateTo && (
              <Chip
                label={`Target To: ${filters.targetDateTo}`}
                onRemove={() => setFilters({ ...filters, targetDateTo: "" })}
                colors={colors}
              />
            )}

            <button
              onClick={() => {
                setSearchInput("");
                setDraft(EMPTY_DRAFT);
                setFilters({
                  dtn: null,
                  appType: "",
                  prescription: "",
                  appStatus: "",
                  processingType: "",
                  sentBy: "",
                  lastModifiedFrom: "",
                  lastModifiedTo: "",
                  estCat: "",
                  starredOnly: false,
                  targetedOnly: false,
                  targetDateFrom: "",
                  targetDateTo: "",
                });
              }}
              style={{
                fontSize: "0.72rem",
                color: "#ef4444",
                background: "transparent",
                border: "none",
                cursor: "pointer",
                padding: "0.15rem 0.4rem",
              }}
            >
              Clear all
            </button>
          </div>
        )}

        {!loading && filteredData.length === 0 && (
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.75rem",
              color: colors.textTertiary,
              background: colors.cardBg,
              border: `1px solid ${colors.cardBorder}`,
              borderRadius: 12,
              minHeight: 0,
            }}
          >
            <span style={{ fontSize: "2.5rem" }}>{emptyIcon}</span>
            <p
              style={{
                fontSize: ".75rem",
                fontWeight: 600,
                color: colors.textSecondary,
                margin: 0,
              }}
            >
              {emptyLabel}
            </p>
            {hasActiveFilters && (
              <p style={{ fontSize: "0.82rem", margin: 0 }}>
                Try clearing your filters.
              </p>
            )}
          </div>
        )}
        {!loading && filteredData.length > 0 && (
          <div style={{ flex: 1, minHeight: 0 }}>
            <DataTable
              data={paginatedData}
              fullData={filteredData}
              selectedRows={selectedRows}
              onSelectRow={handleSelectRow}
              onSelectAll={handleSelectAll}
              currentPage={currentPage}
              rowsPerPage={rowsPerPage}
              totalRecords={displayedTotal}
              totalPages={displayedPages}
              onPageChange={setCurrentPage}
              onRowsPerPageChange={(e) => {
                setRowsPerPage(Number(e.target.value));
                setCurrentPage(1);
              }}
              colors={colors}
              darkMode={darkMode}
              activeTab={activeTab}
              isUnclaimedView={isUnclaimedView}
              onRefresh={async () => {
                await fetchAllSteps();
                await fetchTasks();
              }}
              onClearSelections={() => setSelectedRows([])}
              indexOfFirstRow={indexOfFirstRow}
              indexOfLastRow={Math.min(
                indexOfFirstRow + rowsPerPage,
                displayedTotal,
              )}
              sortBy={sortBy}
              sortOrder={sortOrder}
              onSort={handleSort}
              readIds={readIds}
              onMarkAsRead={markAsRead}
              visibleColumnKeys={visibleColumnKeys}
              onVisibleColumnKeysChange={setVisibleColumnKeys}
            />
          </div>
        )}
      </div>

      {showProcessFlow && (
        <ProcessFlowModal
          onClose={() => setShowProcessFlow(false)}
          colors={colors}
          darkMode={darkMode}
        />
      )}
    </div>
  );
}

export default TaskPage;
