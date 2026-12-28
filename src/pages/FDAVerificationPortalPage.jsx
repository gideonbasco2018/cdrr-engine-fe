import { Fragment, useState, useEffect, useRef } from "react";
import {
  downloadTemplate,
  uploadExcelFile,
  getAllDrugs,
  getDrugById,
  cancelDrug,
  restoreDrug,
  updateDrug,
  exportDrugsToExcel,
} from "../api/fdaverifportal";

import {
  getDashboardStats,
  getEServicesDrugs,
  getEServicesStats,
  exportEServicesToExcel,
  getCombinedDrugs,
  exportCombinedToExcel,
} from "../api/fdaverifportal";
// Import auth API
import { getCurrentUser as fetchCurrentUser } from "../api/auth";

// Import Components
import FDAViewModal from "../components/fda/actions/FDAViewModal";
import FDAEditModal from "../components/fda/actions/FDAEditModal";
import FDACancelConfirmModal from "../components/fda/actions/FDACancelConfirmModal";
import FDADataTable from "../components/fda/FDADataTable";
import FDATablePagination from "../components/fda/FDATablePagination";
import FDAAuditLogModal from "../components/fda/actions/FDAAuditLogModal";
import FDAAnalyticsModal from "../components/fda/actions/FDAAnalyticsModal";
import FDAReasonModal from "../components/fda/actions/FDAReasonModal";

// Import filter utilities
import { calculateStats, isExpired } from "../utils/FDAFilterHelpers";

function FDAVerificationPortalPage({ darkMode }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(100);
  const [hideDuplicates, setHideDuplicates] = useState(true);
  const [hideCanceled, setHideCanceled] = useState(true);
  const [hideExpired, setHideExpired] = useState(true);
  const [counts, setCounts] = useState({});
  const [source, setSource] = useState("manual");
  const [esStats, setEsStats] = useState({});
  const [combinedStats, setCombinedStats] = useState({});
  const [ignoreFormat, setIgnoreFormat] = useState(true);
  const isEservices = source === "eservices";
  const isCombined = source === "combined";
  const [switching, setSwitching] = useState({ table: true, counts: true });
  const isBlocked = switching.table;
  const requestRef = useRef(0);

  const handleToggle = (setValue) => {
    requestRef.current += 1;
    setSwitching({ table: true, counts: true });
    setValue((prev) => !prev);
  };

  // Block mouse and keyboard input while a toggle is loading
  useEffect(() => {
    const root = document.getElementById("root");
    if (!root) return;
    root.inert = isBlocked;
    return () => {
      root.inert = false;
    };
  }, [isBlocked]);

  const [drugsData, setDrugsData] = useState([]);
  const [pagination, setPagination] = useState({});
  const [loading, setLoading] = useState(false);
  const [loadProgress, setLoadProgress] = useState(0);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState({
    totalProducts: 0,
    activeProducts: 0,
    manufacturers: 0,
    canceledProducts: 0,
    expiredProducts: 0,
    uploadedToday: 0,
    uploadedYesterday: 0,
    uploadedThisMonth: 0,
    duplicateProducts: 0,
  });
  const [historyDrug, setHistoryDrug] = useState(null);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState(null);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [bulkConfirmModal, setBulkConfirmModal] = useState({ open: false });
  // ✅ Advanced filters expanded state
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const [sortConfig, setSortConfig] = useState({ key: null, direction: "asc" });
  const [columnFilters, setColumnFilters] = useState({});
  // Store button refs for dropdown positioning
  const buttonRefs = useRef({});

  // Tab state
  const [activeTab, setActiveTab] = useState("all");

  // Modal states
  const [viewModal, setViewModal] = useState({ open: false, data: null });
  const [editModal, setEditModal] = useState({ open: false, data: null });
  const [cancelModal, setCancelModal] = useState({
    open: false,
    drugId: null,
    drugName: "",
    isCanceled: false,
  });

  const [cancelResult, setCancelResult] = useState(null);

  const closeCancelModal = () => {
    setCancelResult(null);
    setCancelModal({
      open: false,
      drugId: null,
      drugName: "",
      isCanceled: false,
    });
  };

  const [editResult, setEditResult] = useState(null);
  const [reasonPrompt, setReasonPrompt] = useState(null);

  // Filter states
  const [filters, setFilters] = useState({
    uploadedBy: "",
    dateUploadFrom: "",
    dateUploadTo: "",
  });

  // ==================== GET CURRENT USER FROM API ====================
  const [currentUser, setCurrentUser] = useState(null);
  const [userLoading, setUserLoading] = useState(true);

  useEffect(() => {
    const loadCurrentUser = async () => {
      try {
        setUserLoading(true);
        const userData = await fetchCurrentUser();
        setCurrentUser(userData);
      } catch (error) {
        console.error("❌ Error fetching current user:", error);
        const fallbackUsername = localStorage.getItem("username");
        if (fallbackUsername) {
          setCurrentUser({ username: fallbackUsername });
        } else {
          setCurrentUser(null);
          setSwitching({ table: false, counts: false });
        }
      } finally {
        setUserLoading(false);
      }
    };
    loadCurrentUser();
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    const fetchStats = async () => {
      try {
        const dashboardData = await getDashboardStats(currentUser.username);
        setStats({
          totalProducts: dashboardData.total_manual_application_released || 0,
          activeProducts: dashboardData.active_products || 0,
          expiredProducts: dashboardData.expired_products || 0,
          uploadedToday: dashboardData.uploads_today || 0,
          uploadedYesterday: dashboardData.uploads_yesterday || 0,
          uploadedThisMonth: dashboardData.uploads_this_month || 0,
          duplicateProducts: dashboardData.duplicate_records || 0,
          canceledProducts: dashboardData.cancelled_records || 0,
        });
      } catch (err) {
        console.error("❌ Failed to fetch dashboard stats:", err);
      }
    };
    fetchStats();
  }, [currentUser]);

  useEffect(() => {
    setSelectedIds(new Set());
  }, [
    source,
    activeTab,
    currentPage,
    pageSize,
    searchTerm,
    columnFilters,
    sortConfig,
    hideDuplicates,
    filters,
    hideCanceled,
    hideExpired,
  ]);

  // Badge counts for the three source tabs
  useEffect(() => {
    let isStale = false;
    const query = {
      page_size: 1,
      hide_duplicates: hideDuplicates,
      hide_canceled: hideCanceled,
      hide_expired: hideExpired,
      ignore_format: ignoreFormat,
    };
    const fetchers = {
      combined: getCombinedDrugs,
      manual: getAllDrugs,
      eservices: getEServicesDrugs,
    };

    setCounts({});
    Object.entries(fetchers).forEach(([key, fetcher]) => {
      fetcher(query)
        .then((res) => {
          if (isStale) return;
          setCounts((prev) => ({ ...prev, [key]: res.pagination?.total }));
        })
        .catch((err) => console.error(`Failed to load ${key} count:`, err));
    });

    return () => {
      isStale = true;
    };
  }, [hideDuplicates, hideCanceled, hideExpired, ignoreFormat, stats]);

  // Duplicate, expired and canceled counts
  useEffect(() => {
    getEServicesStats(ignoreFormat)
      .then(setEsStats)
      .catch((err) => console.error("Failed to load eServices stats:", err));

    if (!isCombined) return;

    const query = { page_size: 1, ignore_format: ignoreFormat };
    Promise.all([
      getCombinedDrugs({ ...query, duplicates_only: true }),
      getCombinedDrugs({ ...query, expired_only: true }),
      getCombinedDrugs({ ...query, include_canceled: true }),
    ])
      .then(([duplicates, expired, canceled]) =>
        setCombinedStats({
          duplicates: duplicates.pagination?.total,
          expired: expired.pagination?.total,
          canceled: canceled.pagination?.total,
        }),
      )
      .catch((err) => console.error("Failed to load combined stats:", err));
  }, [ignoreFormat, stats, isCombined]);

  // Color scheme
  const colors = darkMode
    ? {
        pageBg: "#0a0a0a",
        cardBg: "#181818",
        cardBorder: "#2a2a2a",
        textPrimary: "#fff",
        textSecondary: "#aaa",
        textTertiary: "#888",
        inputBg: "#222222",
        inputBorder: "#333333",
        tableBg: "#202020",
        tableRowEven: "#181818",
        tableRowOdd: "#1c1c1c",
        tableRowHover: "#262626",
        tableBorder: "#2c2c2c",
        tableText: "#ccc",
        tabActive: "#4CAF50",
        sidebarBg: "#0d0d0d",
        sidebarBorder: "#1a1a1a",
        sidebarSectionBg: "#111",
      }
    : {
        pageBg: "#f8f8f8",
        cardBg: "#ffffff",
        cardBorder: "#e5e5e5",
        textPrimary: "#000",
        textSecondary: "#666",
        textTertiary: "#999",
        inputBg: "#ffffff",
        inputBorder: "#e5e5e5",
        tableBg: "#ffffff",
        tableRowEven: "#ffffff",
        tableRowOdd: "#fafafa",
        tableRowHover: "#f0f0f0",
        tableBorder: "#e5e5e5",
        tableText: "#333",
        tabActive: "#4CAF50",
        sidebarBg: "#f0f0f0",
        sidebarBorder: "#e0e0e0",
        sidebarSectionBg: "#f8f8f8",
      };

  const canEditDrug = (drug) => {
    if (!currentUser) return false;
    if (currentUser.role === "Admin" || currentUser.role === "admin")
      return true;
    return drug.uploaded_by === currentUser.username;
  };

  // ✅ Tighter column widths to maximize table density
  const columns = [
    { key: "reference_number", label: "Reference Number", width: "150px" },
    { key: "generic_name", label: "Generic Name", width: "260px" },
    { key: "brand_name", label: "Brand Name", width: "200px" },
    { key: "dosage_strength", label: "Dosage Strength", width: "400px" },
    { key: "dosage_form", label: "Dosage Form", width: "170px" },
    { key: "classification", label: "Classification", width: "200px" },
    { key: "packaging", label: "Packaging", width: "350px" },
    {
      key: "pharmacologic_category",
      label: "Pharmacologic Category",
      width: "300px",
    },
    { key: "manufacturer", label: "Manufacturer", width: "260px" },
    { key: "country_of_origin", label: "Country", width: "150px" },
    { key: "trader", label: "Trader", width: "260px" },
    { key: "importer", label: "Importer", width: "260px" },
    { key: "distributor", label: "Distributor", width: "260px" },
    { key: "app_type", label: "App Type", width: "200px" },
    { key: "issuance_date", label: "Issuance Date", width: "150px" },
    { key: "expiry_date", label: "Expiry Date", width: "150px" },
    { key: "uploaded_by", label: "Uploaded By", width: "150px" },
    { key: "date_uploaded", label: "Date Uploaded", width: "250px" },
  ];

  const FILTERABLE_COLUMNS = [
    { key: "registration_number", label: "Registration No." },
    ...columns.filter(
      (col) =>
        ![
          "uploaded_by",
          "date_uploaded",
          "issuance_date",
          "expiry_date",
        ].includes(col.key),
    ),
  ];

  const findDuplicateRegistrationNumbers = (data) => {
    const registrationGroups = {};
    data.forEach((drug) => {
      if (drug.registration_number) {
        const regNum = drug.registration_number.trim();
        if (!registrationGroups[regNum]) registrationGroups[regNum] = [];
        registrationGroups[regNum].push(drug);
      }
    });
    return Object.keys(registrationGroups).filter((regNum) => {
      const nonCanceledCount = registrationGroups[regNum].filter(
        (drug) => drug.is_canceled !== "Y",
      ).length;
      return nonCanceledCount >= 2;
    });
  };

  const getQueryFilters = () => ({
    search: searchTerm,
    include_canceled: activeTab === "canceled",
    expired_only: activeTab === "expired",
    duplicates_only: activeTab === "duplicates",
    hide_duplicates: ["all", "eservices"].includes(activeTab) && hideDuplicates,
    hide_canceled: !["all", "eservices"].includes(activeTab) || hideCanceled,
    hide_expired: ["all", "eservices"].includes(activeTab) && hideExpired,
    uploaded_by: filters.uploadedBy || null,
    date_uploaded_from: filters.dateUploadFrom || null,
    date_uploaded_to: filters.dateUploadTo || null,
    sort_by: sortConfig.key,
    sort_order: sortConfig.direction,
    column_filters: columnFilters,
    ignore_format: ignoreFormat,
  });

  const fetchDrugs = async () => {
    if (!currentUser) return;
    const requestId = ++requestRef.current;
    setLoading(true);
    setError(null);
    try {
      const fetcher = {
        combined: getCombinedDrugs,
        manual: getAllDrugs,
        eservices: getEServicesDrugs,
      }[source];
      const response = await fetcher({
        page: currentPage,
        page_size: pageSize,
        ...getQueryFilters(),
      });
      if (requestId !== requestRef.current) return;
      setDrugsData(response.data || []);
      setPagination(response.pagination || {});
    } catch (err) {
      if (requestId !== requestRef.current) return;
      console.error("Error fetching drugs:", err);
      setError(err.response?.data?.detail || "Failed to fetch drug data");
      setDrugsData([]);
      setPagination({});
    } finally {
      if (requestId === requestRef.current) {
        setLoading(false);
        setSwitching((prev) => ({ ...prev, table: false }));
      }
    }
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [sortConfig, columnFilters]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    source,
    ignoreFormat,
    activeTab,
    hideDuplicates,
    hideCanceled,
    hideExpired,
    searchTerm,
    filters,
  ]);

  useEffect(() => {
    if (!currentUser) return;
    const delaySearch = setTimeout(() => {
      fetchDrugs();
    }, 500);
    return () => clearTimeout(delaySearch);
  }, [
    currentPage,
    pageSize,
    searchTerm,
    source,
    ignoreFormat,
    activeTab,
    currentUser,
    filters,
    sortConfig,
    columnFilters,
    hideDuplicates,
    hideCanceled,
    hideExpired,
  ]);

  const handleViewDetails = async (drugId) => {
    try {
      setLoading(true);
      const response = await getDrugById(drugId);
      setViewModal({ open: true, data: response.data });
    } catch (err) {
      alert(
        `❌ Failed to fetch details: ${err.response?.data?.detail || err.message}`,
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = async (drugId) => {
    try {
      setLoading(true);
      const response = await getDrugById(drugId);
      setEditModal({ open: true, data: response.data });
    } catch (err) {
      alert(
        `❌ Failed to fetch details: ${err.response?.data?.detail || err.message}`,
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSaveEdit = (formData) => {
    setReasonPrompt({
      title: "Reason for Change",
      required: true,
      onSubmit: (info) => saveEdit(formData, info),
    });
  };

  const saveEdit = async (formData, info) => {
    try {
      setLoading(true);
      await updateDrug(editModal.data.id, {
        registration_number: formData.registration_number,
        generic_name: formData.generic_name,
        brand_name: formData.brand_name,
        dosage_strength: formData.dosage_strength,
        dosage_form: formData.dosage_form,
        classification: formData.classification,
        packaging: formData.packaging,
        pharmacologic_category: formData.pharmacologic_category,
        manufacturer: formData.manufacturer,
        country_of_origin: formData.country_of_origin,
        trader: formData.trader,
        importer: formData.importer,
        distributor: formData.distributor,
        app_type: formData.app_type,
        issuance_date: formData.issuance_date,
        expiry_date: formData.expiry_date,
        ...info,
      });
      setEditResult({
        success: true,
        message: "Drug registration updated successfully.",
      });
      await fetchDrugs();
    } catch (err) {
      setEditResult({
        success: false,
        message: err.response?.data?.detail || err.message,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCancelClick = (drugId, drugName, isCanceled) => {
    setCancelModal({ open: true, drugId, drugName, isCanceled });
  };

  const handleCancelConfirm = () => {
    setReasonPrompt({
      title: cancelModal.isCanceled
        ? "Restore Registration"
        : "Reason for Cancellation",
      required: !cancelModal.isCanceled,
      onSubmit: confirmCancel,
    });
  };

  const confirmCancel = async (info) => {
    const { drugId, isCanceled } = cancelModal;
    setLoading(true);
    try {
      if (isCanceled) {
        await restoreDrug(drugId, info);
      } else {
        await cancelDrug(drugId, info);
      }
    } catch (err) {
      setCancelResult({
        success: false,
        message: err.response?.data?.detail || err.message,
      });
      setLoading(false);
      return;
    }

    setCancelResult({
      success: true,
      message: `Drug registration ${isCanceled ? "restored" : "canceled"} successfully.`,
    });
    await fetchDrugs();
    await refreshStatsOnly();
  };

  const handleDownloadTemplate = async () => {
    try {
      setLoading(true);
      const blob = await downloadTemplate();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `FDA_Drug_Registration_Template_${new Date().toISOString().split("T")[0]}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      alert("✅ Template downloaded successfully!");
    } catch (err) {
      alert(
        `❌ Failed to download template: ${err.response?.data?.detail || err.message}`,
      );
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (event) => {
    if (!currentUser) {
      alert("❌ User not logged in");
      return;
    }
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.name.endsWith(".xlsx") && !file.name.endsWith(".xls")) {
      alert("❌ Please upload an Excel file (.xlsx or .xls)");
      event.target.value = "";
      return;
    }
    try {
      setLoading(true);
      const response = await uploadExcelFile(file, currentUser.username);
      if (response.status === "success") {
        alert(
          `✅ Upload successful!\n\n${response.successful} records inserted successfully.\n\nUploaded by: ${currentUser.username}`,
        );
      } else if (response.status === "partial_success") {
        alert(
          `⚠️ Upload partially successful!\n\n✅ Successful: ${response.successful}\n❌ Failed: ${response.failed}\nUploaded by: ${currentUser.username}`,
        );
      }
      await fetchDrugs();
      const dashboardData = await getDashboardStats(currentUser.username);
      setStats({
        totalProducts: dashboardData.total_manual_application_released || 0,
        activeProducts: dashboardData.active_products || 0,
        expiredProducts: dashboardData.expired_products || 0,
        uploadedToday: dashboardData.uploads_today || 0,
        uploadedYesterday: dashboardData.uploads_yesterday || 0,
        uploadedThisMonth: dashboardData.uploads_this_month || 0,
        duplicateProducts: dashboardData.duplicate_records || 0,
        canceledProducts: dashboardData.cancelled_records || 0,
      });
    } catch (err) {
      alert(
        `❌ Failed to upload file: ${err.response?.data?.detail || err.message}`,
      );
    } finally {
      setLoading(false);
      event.target.value = "";
    }
  };

  const blockForTable = () => {
    requestRef.current += 1;
    setSwitching((prev) => ({ ...prev, table: true }));
  };

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > (pagination.total_pages || 1)) return;
    if (newPage === currentPage) return;
    blockForTable();
    setCurrentPage(newPage);
  };

  const handlePageSizeChange = (newSize) => {
    if (Number(newSize) === pageSize) return;
    blockForTable();
    setPageSize(Number(newSize));
    setCurrentPage(1);
  };

  const handleExportToExcel = async () => {
    try {
      setLoading(true);
      const exporter = {
        combined: exportCombinedToExcel,
        manual: exportDrugsToExcel,
        eservices: exportEServicesToExcel,
      }[source];
      const blob = await exporter(getQueryFilters());
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${source}_Export_${activeTab}_${new Date().toISOString().split("T")[0]}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      alert(`✅ Data exported successfully!`);
    } catch (err) {
      alert(
        `❌ Failed to export: ${err.response?.data?.detail || err.message}`,
      );
    } finally {
      setLoading(false);
    }
  };

  const toggleDropdown = (drugId) =>
    setOpenDropdown(openDropdown === drugId ? null : drugId);
  const handleToggleRow = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleAll = (ids) => {
    setSelectedIds((prev) => {
      const allSelected = ids.every((id) => prev.has(id));
      if (allSelected) {
        const next = new Set(prev);
        ids.forEach((id) => next.delete(id));
        return next;
      }
      const next = new Set(prev);
      ids.forEach((id) => next.add(id));
      return next;
    });
  };

  const refreshStatsOnly = async () => {
    try {
      const dashboardData = await getDashboardStats(currentUser.username);
      setStats({
        totalProducts: dashboardData.total_manual_application_released || 0,
        activeProducts: dashboardData.active_products || 0,
        expiredProducts: dashboardData.expired_products || 0,
        uploadedToday: dashboardData.uploads_today || 0,
        uploadedYesterday: dashboardData.uploads_yesterday || 0,
        uploadedThisMonth: dashboardData.uploads_this_month || 0,
        duplicateProducts: dashboardData.duplicate_records || 0,
        canceledProducts: dashboardData.cancelled_records || 0,
      });
    } catch (err) {
      console.error("❌ Failed to refresh stats:", err);
    }
  };

  // Opens the confirmation modal for the current selection
  const handleBulkAction = () => {
    if (selectedIds.size === 0) return;
    setBulkConfirmModal({ open: true });
  };

  // Executes the bulk cancel/restore after the user confirms
  // (loops per row since there's no bulk endpoint on the backend yet)
  const executeBulkAction = async (info) => {
    setBulkConfirmModal({ open: false });

    const selectedRows = filteredData.filter((d) => selectedIds.has(d.id));
    const toCancel = selectedRows.filter((d) => d.is_canceled !== "Y");
    const toRestore = selectedRows.filter((d) => d.is_canceled === "Y");

    setLoading(true);
    let successCount = 0;
    let failCount = 0;

    for (const drug of toCancel) {
      try {
        await cancelDrug(drug.id, info);
        successCount++;
      } catch (err) {
        console.error(`Failed to cancel ${drug.id}:`, err);
        failCount++;
      }
    }
    for (const drug of toRestore) {
      try {
        await restoreDrug(drug.id, info);
        successCount++;
      } catch (err) {
        console.error(`Failed to restore ${drug.id}:`, err);
        failCount++;
      }
    }

    alert(
      `✅ ${successCount} record(s) updated successfully.${
        failCount ? `\n❌ ${failCount} record(s) failed.` : ""
      }`,
    );

    setSelectedIds(new Set());
    setLoading(false);
    await fetchDrugs();
    await refreshStatsOnly();
  };

  useEffect(() => {
    const handleClickOutside = () => {
      if (openDropdown) setOpenDropdown(null);
    };
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, [openDropdown]);

  // ✅ NEW — sort handler: asc -> desc -> none (cycles per column)
  const handleSort = (key) => {
    setSortConfig((prev) => {
      if (prev.key !== key) return { key, direction: "asc" };
      if (prev.direction === "asc") return { key, direction: "desc" };
      return { key: null, direction: "asc" };
    });
  };

  // ✅ NEW — per-column filter handler
  const handleColumnFilterChange = (key, value) => {
    setColumnFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleClearColumnFilters = () => setColumnFilters({});

  // ✅ Clear all filters
  const handleClearFilters = () => {
    setFilters({ uploadedBy: "", dateUploadFrom: "", dateUploadTo: "" });
    setSearchTerm("");
  };

  const hasActiveFilters =
    searchTerm ||
    filters.uploadedBy ||
    filters.dateUploadFrom ||
    filters.dateUploadTo;

  const hasActiveColumnFilters = Object.values(columnFilters).some(
    (v) => v && v.trim() !== "",
  );
  const filteredData = drugsData;
  const duplicateRegNums =
    activeTab === "duplicates"
      ? drugsData.map((d) => d.registration_number?.trim()).filter(Boolean)
      : [];

  // ✅ Bulk action breakdown — used by the confirmation modal
  const bulkSelectedRows = filteredData.filter((d) => selectedIds.has(d.id));
  const bulkToCancelCount = bulkSelectedRows.filter(
    (d) => d.is_canceled !== "Y",
  ).length;
  const bulkToRestoreCount = bulkSelectedRows.filter(
    (d) => d.is_canceled === "Y",
  ).length;

  if (userLoading) {
    return (
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: colors.pageBg,
          gap: "0.75rem",
        }}
      >
        <style>{`
          @keyframes fda-bar-slide {
            0%   { transform: translateX(-200%); width: 40%; }
            50%  { width: 60%; }
            100% { transform: translateX(350%); width: 40%; }
          }
        `}</style>
        <p
          style={{
            fontSize: "0.62rem",
            fontWeight: 600,
            color: colors.textTertiary,
            margin: 0,
            letterSpacing: "0.04em",
          }}
        >
          Loading FDA Verification data…
        </p>
        <div
          style={{
            width: 160,
            height: 2,
            background: darkMode
              ? "rgba(76,175,80,0.15)"
              : "rgba(76,175,80,0.12)",
            borderRadius: 2,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              height: "100%",
              width: "40%",
              background: "#4CAF50",
              borderRadius: 2,
              animation:
                "fda-bar-slide 1.6s cubic-bezier(0.4,0,0.2,1) infinite",
            }}
          />
        </div>
      </div>
    );
  }

  const sourceTabs = ["combined", "manual", "eservices"];

  const sourceCount = (key) =>
    (!switching.table && source === key && activeTab === "all"
      ? pagination.total
      : undefined) ??
    counts[key] ??
    "...";

  const statCount = (key, manualValue) => {
    if (isCombined) return combinedStats[key] ?? "...";
    if (isEservices) return esStats[key] ?? "...";
    return manualValue;
  };

  const viewTabs = [
    {
      key: "combined",
      icon: "🗂️",
      label: "All",
      count: sourceCount("combined"),
      color: "#8BC34A",
    },
    {
      key: "manual",
      icon: "📋",
      label: "Manual",
      count: sourceCount("manual"),
      color: "#4CAF50",
    },
    {
      key: "eservices",
      icon: "🌐",
      label: "EServices",
      count: sourceCount("eservices"),
      color: "#2196F3",
    },
    {
      key: "duplicates",
      icon: "🔄",
      label: "Duplicate Records",
      count: statCount("duplicates", stats.duplicateProducts),
      color: "#E91E63",
    },
    {
      key: "expired",
      icon: "⏰",
      label: "Expired",
      count: statCount("expired", stats.expiredProducts),
      color: "#FF9800",
    },
    {
      key: "canceled",
      icon: "🚫",
      label: "Canceled",
      count: statCount("canceled", stats.canceledProducts),
      color: "#f44336",
    },
  ];

  return (
    <div
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        background: colors.pageBg,
        overflow: "hidden",
        transition: "all 0.3s ease",
      }}
    >
      <style>{`
        @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
        @keyframes fda-bar-slide {
          0%   { transform: translateX(-200%); width: 40%; }
          50%  { width: 60%; }
          100% { transform: translateX(350%); width: 40%; }
        }
        .fda-input:focus { border-color: #4CAF50 !important; outline: none; }
        .fda-clear-btn:hover { background: rgba(239,68,68,0.12) !important; color: #ef4444 !important; border-color: #ef4444 !important; }
        .fda-view-tab:hover { filter: brightness(0.97); }

        /* ── Responsive: small screens ─────────────────── */
        @media (max-width: 640px) {
          .fda-header-row { flex-direction: column; align-items: flex-start !important; }
          .fda-header-actions { width: 100%; }
          .fda-header-actions button, .fda-header-actions label {
            flex: 1 1 auto;
            justify-content: center;
          }
          .fda-searchbar-row > div:first-child { flex: 1 1 100% !important; }
        }
      `}</style>

      {/* Loading bar — top of page */}
      {loading && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            zIndex: 9999,
            height: 2,
            background: darkMode
              ? "rgba(76,175,80,0.15)"
              : "rgba(76,175,80,0.12)",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              height: "100%",
              width: "40%",
              background: "#4CAF50",
              borderRadius: 2,
              animation:
                "fda-bar-slide 1.6s cubic-bezier(0.4,0,0.2,1) infinite",
            }}
          />
        </div>
      )}

      {isBlocked && (
        <div
          role="status"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 20000,
            background: "rgba(0,0,0,0.45)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "0.6rem",
            cursor: "wait",
            color: "#fff",
            fontSize: "0.75rem",
            fontWeight: 600,
          }}
        >
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: "50%",
              border: "3px solid rgba(255,255,255,0.25)",
              borderTopColor: "#4CAF50",
              animation: "spin 0.8s linear infinite",
            }}
          />
          Loading data...
        </div>
      )}

      {/* Main content area */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          overflowX: "hidden",
          padding: "0.7rem 1.1rem",
          boxSizing: "border-box",
          width: "100%",
        }}
      >
        {/* Header — title, view tabs, and action buttons all in one row */}
        <div
          className="fda-header-row"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "0.5rem",
            marginBottom: "0.6rem",
          }}
        >
          <div style={{ marginRight: "0.5rem", minWidth: 0 }}>
            <h1
              style={{
                fontSize: "0.85rem",
                fontWeight: "600",
                marginBottom: "0.1rem",
                color: colors.textPrimary,
                margin: 0,
              }}
            >
              FDA Verification Portal
            </h1>
            <p
              style={{
                color: colors.textTertiary,
                fontSize: "0.6rem",
                margin: "0.1rem 0 0",
              }}
            >
              Verify and manage FDA registered pharmaceutical products
            </p>
          </div>

          {/* action buttons */}
          <div
            className="fda-header-actions"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.35rem",
              flexWrap: "wrap",
            }}
          >
            <button
              onClick={handleExportToExcel}
              disabled={loading || filteredData.length === 0}
              style={{
                padding: "0.32rem 0.55rem",
                background: "transparent",
                border: `1px solid ${colors.cardBorder}`,
                borderRadius: "7px",
                color: colors.textPrimary,
                fontSize: "0.6rem",
                fontWeight: "500",
                cursor:
                  loading || filteredData.length === 0
                    ? "not-allowed"
                    : "pointer",
                display: "flex",
                alignItems: "center",
                gap: "0.3rem",
                whiteSpace: "nowrap",
                opacity: loading || filteredData.length === 0 ? 0.5 : 1,
              }}
            >
              <span>📊</span>
              <span>Export Data</span>
            </button>

            {source === "manual" && (
              <>
                <button
                  onClick={handleDownloadTemplate}
                  disabled={loading}
                  style={{
                    padding: "0.32rem 0.55rem",
                    background: "transparent",
                    border: `2px solid ${colors.cardBorder}`,
                    borderRadius: "7px",
                    color: colors.textPrimary,
                    fontSize: "0.6rem",
                    fontWeight: "500",
                    cursor: loading ? "not-allowed" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "0.3rem",
                    whiteSpace: "nowrap",
                    opacity: loading ? 0.5 : 1,
                  }}
                >
                  <span>📥</span>
                  <span>Download Template</span>
                </button>

                <label
                  style={{
                    padding: "0.32rem 0.55rem",
                    background: loading
                      ? "#999"
                      : "linear-gradient(135deg, #4CAF50 0%, #45a049 100%)",
                    border: "none",
                    borderRadius: "7px",
                    color: "#fff",
                    fontSize: "0.6rem",
                    fontWeight: "500",
                    cursor: loading ? "not-allowed" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "0.3rem",
                    whiteSpace: "nowrap",
                    boxShadow: "0 4px 12px rgba(76, 175, 80, 0.3)",
                  }}
                >
                  <span>📤</span>
                  <span>Upload New Data</span>
                  <input
                    type="file"
                    accept=".xlsx,.xls"
                    onChange={handleFileUpload}
                    disabled={loading}
                    style={{ display: "none" }}
                  />
                </label>
              </>
            )}
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div
            style={{
              background: "#ff4444",
              color: "#fff",
              padding: "0.58rem 0.78rem",
              borderRadius: "8px",
              marginBottom: "0.75rem",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: "0.7rem",
            }}
          >
            <span>❌ {error}</span>
            <button
              onClick={() => setError(null)}
              style={{
                background: "transparent",
                border: "none",
                color: "#fff",
                cursor: "pointer",
                fontSize: "0.94rem",
              }}
            >
              ×
            </button>
          </div>
        )}

        {/* Search and advanced filters bar */}
        <div
          style={{
            background: colors.cardBg,
            border: `1px solid ${colors.cardBorder}`,
            borderRadius: "8px",
            padding: "0.4rem 0.6rem",
            marginBottom: "0.5rem",
            boxShadow: darkMode
              ? "0 1px 3px rgba(0,0,0,0.3)"
              : "0 1px 3px rgba(0,0,0,0.04)",
          }}
        >
          <div
            className="fda-searchbar-row"
            style={{
              display: "flex",
              gap: "0.6rem",
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            {/* Search */}
            <div
              style={{
                position: "relative",
                flex: "1 1 200px",
                minWidth: "140px",
              }}
            >
              <span
                style={{
                  position: "absolute",
                  left: "0.6rem",
                  top: "50%",
                  transform: "translateY(-50%)",
                  fontSize: "0.72rem",
                  color: colors.textTertiary,
                  pointerEvents: "none",
                }}
              >
                🔍
              </span>
              <input
                className="fda-input"
                type="text"
                placeholder="Search DTN, Brand, Generic..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{
                  width: "100%",
                  padding: "0.38rem 1.8rem 0.38rem 1.6rem",
                  background: colors.inputBg,
                  border: `1px solid ${colors.inputBorder}`,
                  borderRadius: "6px",
                  color: colors.textPrimary,
                  fontSize: "0.68rem",
                  boxSizing: "border-box",
                  transition: "border-color 0.2s",
                }}
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm("")}
                  style={{
                    position: "absolute",
                    right: "0.5rem",
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "transparent",
                    border: "none",
                    color: colors.textTertiary,
                    cursor: "pointer",
                    fontSize: "0.72rem",
                    lineHeight: 1,
                    padding: 0,
                  }}
                >
                  ✕
                </button>
              )}
            </div>

            {/* View tabs */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.3rem",
                flexWrap: "wrap",
              }}
            >
              {viewTabs.map((tab) => {
                const isSourceTab = sourceTabs.includes(tab.key);
                const isActive = isSourceTab
                  ? source === tab.key && activeTab === "all"
                  : activeTab === tab.key;
                return (
                  <Fragment key={tab.key}>
                    <button
                      className="fda-view-tab"
                      onClick={() => {
                        if (isActive) return;
                        blockForTable();
                        if (isSourceTab) setSource(tab.key);
                        setActiveTab(isSourceTab ? "all" : tab.key);
                      }}
                      style={{
                        padding: "0.28rem 0.5rem",
                        background: isActive ? `${tab.color}18` : colors.cardBg,
                        border: `1px solid ${isActive ? tab.color + "60" : colors.cardBorder}`,
                        borderRadius: "16px",
                        color: isActive ? tab.color : colors.textSecondary,
                        fontSize: "0.6rem",
                        fontWeight: isActive ? "700" : "500",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "0.3rem",
                        whiteSpace: "nowrap",
                        boxShadow: isActive
                          ? `0 1px 4px ${tab.color}30`
                          : "none",
                        transition: "all 0.15s ease",
                      }}
                    >
                      <span style={{ fontSize: "0.68rem" }}>{tab.icon}</span>
                      <span>{tab.label}</span>
                      <span
                        style={{
                          fontSize: "0.58rem",
                          fontWeight: "700",
                          padding: "0.1rem 0.28rem",
                          borderRadius: "9px",
                          background: isActive ? tab.color : colors.inputBg,
                          color: isActive ? "#fff" : colors.textTertiary,
                          minWidth: "16px",
                          textAlign: "center",
                        }}
                      >
                        {tab.count}
                      </span>
                    </button>

                    {/* Toggles sit right after the All Manual tab */}
                    {tab.key === "eservices" &&
                      ["all", "eservices"].includes(activeTab) &&
                      [
                        {
                          label: "Hide Duplicates",
                          value: hideDuplicates,
                          setValue: setHideDuplicates,
                        },
                        {
                          label: "Hide Canceled",
                          value: hideCanceled,
                          setValue: setHideCanceled,
                        },
                        {
                          label: "Hide Expired",
                          value: hideExpired,
                          setValue: setHideExpired,
                        },
                      ].map(({ label, value, setValue }) => (
                        <button
                          key={label}
                          type="button"
                          role="switch"
                          aria-checked={value}
                          onClick={() => handleToggle(setValue)}
                          style={{
                            padding: "0.3rem 0.5rem",
                            background: "transparent",
                            border: `1px solid ${value ? "#4CAF5060" : colors.inputBorder}`,
                            borderRadius: "7px",
                            color: value ? "#4CAF50" : colors.textSecondary,
                            fontSize: "0.68rem",
                            fontWeight: "600",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            gap: "0.4rem",
                            whiteSpace: "nowrap",
                          }}
                        >
                          <span
                            style={{
                              width: 24,
                              height: 13,
                              borderRadius: 13,
                              background: value
                                ? "#4CAF50"
                                : colors.textTertiary,
                              position: "relative",
                            }}
                          >
                            <span
                              style={{
                                position: "absolute",
                                top: 2,
                                left: value ? 13 : 2,
                                width: 9,
                                height: 9,
                                borderRadius: "50%",
                                background: "#fff",
                                transition: "left 0.2s",
                              }}
                            />
                          </span>
                          {label}
                        </button>
                      ))}
                  </Fragment>
                );
              })}
            </div>

            {/* Advanced Filters toggle */}
            <button
              onClick={() => setAdvancedOpen(!advancedOpen)}
              style={{
                padding: "0.3rem 0.5rem",
                background: advancedOpen
                  ? "rgba(76,175,80,0.1)"
                  : "transparent",
                border: `1px solid ${advancedOpen ? "#4CAF5060" : colors.inputBorder}`,
                borderRadius: "7px",
                color: advancedOpen ? "#4CAF50" : colors.textSecondary,
                fontSize: "0.68rem",
                fontWeight: "600",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "0.4rem",
                whiteSpace: "nowrap",
                transition: "all 0.2s",
              }}
            >
              <span>⚙️ Advanced Filters</span>
              <span
                style={{
                  fontSize: "0.65rem",
                  transition: "transform 0.2s",
                  transform: advancedOpen ? "rotate(180deg)" : "rotate(0deg)",
                }}
              >
                ▼
              </span>
            </button>

            {hasActiveFilters && (
              <button
                className="fda-clear-btn"
                onClick={handleClearFilters}
                style={{
                  padding: "0.3rem 0.5rem",
                  background: "transparent",
                  border: `1px solid ${colors.inputBorder}`,
                  borderRadius: "7px",
                  color: colors.textTertiary,
                  fontSize: "0.66rem",
                  fontWeight: "600",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  transition: "all 0.2s",
                }}
              >
                ✕ Clear All Filters
              </button>
            )}
          </div>

          {/* Advanced filter fields */}
          {advancedOpen && (
            <div
              style={{
                marginTop: "0.75rem",
                paddingTop: "0.75rem",
                borderTop: `1px solid ${colors.cardBorder}`,
                display: "flex",
                flexDirection: "column",
                gap: "0.75rem",
              }}
            >
              {/* Uploaded By / Date range */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                  gap: "0.6rem",
                }}
              >
                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: "0.62rem",
                      fontWeight: "600",
                      color: colors.textTertiary,
                      marginBottom: "0.3rem",
                    }}
                  >
                    Uploaded By
                  </label>
                  <input
                    className="fda-input"
                    type="text"
                    placeholder="Username..."
                    value={filters.uploadedBy}
                    onChange={(e) =>
                      setFilters((p) => ({ ...p, uploadedBy: e.target.value }))
                    }
                    style={{
                      width: "100%",
                      padding: "0.39rem 0.51rem",
                      background: colors.inputBg,
                      border: `1px solid ${colors.inputBorder}`,
                      borderRadius: "6px",
                      color: colors.textPrimary,
                      fontSize: "0.68rem",
                      boxSizing: "border-box",
                      transition: "border-color 0.2s",
                    }}
                  />
                </div>

                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: "0.62rem",
                      fontWeight: "600",
                      color: colors.textTertiary,
                      marginBottom: "0.3rem",
                    }}
                  >
                    Upload Date From
                  </label>
                  <input
                    className="fda-input"
                    type="date"
                    value={filters.dateUploadFrom}
                    onChange={(e) =>
                      setFilters((p) => ({
                        ...p,
                        dateUploadFrom: e.target.value,
                      }))
                    }
                    style={{
                      width: "100%",
                      padding: "0.39rem 0.51rem",
                      background: colors.inputBg,
                      border: `1px solid ${colors.inputBorder}`,
                      borderRadius: "6px",
                      color: colors.textPrimary,
                      fontSize: "0.68rem",
                      boxSizing: "border-box",
                      colorScheme: darkMode ? "dark" : "light",
                      transition: "border-color 0.2s",
                    }}
                  />
                </div>

                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: "0.62rem",
                      fontWeight: "600",
                      color: colors.textTertiary,
                      marginBottom: "0.3rem",
                    }}
                  >
                    Upload Date To
                  </label>
                  <input
                    className="fda-input"
                    type="date"
                    value={filters.dateUploadTo}
                    onChange={(e) =>
                      setFilters((p) => ({
                        ...p,
                        dateUploadTo: e.target.value,
                      }))
                    }
                    style={{
                      width: "100%",
                      padding: "0.39rem 0.51rem",
                      background: colors.inputBg,
                      border: `1px solid ${colors.inputBorder}`,
                      borderRadius: "6px",
                      color: colors.textPrimary,
                      fontSize: "0.68rem",
                      boxSizing: "border-box",
                      colorScheme: darkMode ? "dark" : "light",
                      transition: "border-color 0.2s",
                    }}
                  />
                </div>

                {/* Issuance Date range */}
                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: "0.62rem",
                      fontWeight: "600",
                      color: colors.textTertiary,
                      marginBottom: "0.3rem",
                    }}
                  >
                    Issuance Date (From / To)
                  </label>
                  <div style={{ display: "flex", gap: "0.4rem" }}>
                    <input
                      className="fda-input"
                      type="date"
                      value={columnFilters.issuance_date_from || ""}
                      onChange={(e) =>
                        handleColumnFilterChange(
                          "issuance_date_from",
                          e.target.value,
                        )
                      }
                      style={{
                        width: "50%",
                        padding: "0.39rem 0.39rem",
                        background: colors.inputBg,
                        border: `1px solid ${colors.inputBorder}`,
                        borderRadius: "6px",
                        color: colors.textPrimary,
                        fontSize: "0.65rem",
                        boxSizing: "border-box",
                        colorScheme: darkMode ? "dark" : "light",
                        transition: "border-color 0.2s",
                      }}
                    />
                    <input
                      className="fda-input"
                      type="date"
                      value={columnFilters.issuance_date_to || ""}
                      onChange={(e) =>
                        handleColumnFilterChange(
                          "issuance_date_to",
                          e.target.value,
                        )
                      }
                      style={{
                        width: "50%",
                        padding: "0.39rem 0.39rem",
                        background: colors.inputBg,
                        border: `1px solid ${colors.inputBorder}`,
                        borderRadius: "6px",
                        color: colors.textPrimary,
                        fontSize: "0.65rem",
                        boxSizing: "border-box",
                        colorScheme: darkMode ? "dark" : "light",
                        transition: "border-color 0.2s",
                      }}
                    />
                  </div>
                </div>

                {/* Expiry Date range */}
                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: "0.62rem",
                      fontWeight: "600",
                      color: colors.textTertiary,
                      marginBottom: "0.3rem",
                    }}
                  >
                    Expiry Date (From / To)
                  </label>
                  <div style={{ display: "flex", gap: "0.4rem" }}>
                    <input
                      className="fda-input"
                      type="date"
                      value={columnFilters.expiry_date_from || ""}
                      onChange={(e) =>
                        handleColumnFilterChange(
                          "expiry_date_from",
                          e.target.value,
                        )
                      }
                      style={{
                        width: "50%",
                        padding: "0.39rem 0.39rem",
                        background: colors.inputBg,
                        border: `1px solid ${colors.inputBorder}`,
                        borderRadius: "6px",
                        color: colors.textPrimary,
                        fontSize: "0.65rem",
                        boxSizing: "border-box",
                        colorScheme: darkMode ? "dark" : "light",
                        transition: "border-color 0.2s",
                      }}
                    />
                    <input
                      className="fda-input"
                      type="date"
                      value={columnFilters.expiry_date_to || ""}
                      onChange={(e) =>
                        handleColumnFilterChange(
                          "expiry_date_to",
                          e.target.value,
                        )
                      }
                      style={{
                        width: "50%",
                        padding: "0.39rem 0.39rem",
                        background: colors.inputBg,
                        border: `1px solid ${colors.inputBorder}`,
                        borderRadius: "6px",
                        color: colors.textPrimary,
                        fontSize: "0.65rem",
                        boxSizing: "border-box",
                        colorScheme: darkMode ? "dark" : "light",
                        transition: "border-color 0.2s",
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Column Filters */}
              <div
                style={{
                  borderTop: `1px solid ${colors.cardBorder}`,
                  paddingTop: "0.65rem",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "0.5rem",
                  }}
                >
                  <label
                    style={{
                      fontSize: "0.62rem",
                      fontWeight: "600",
                      color: colors.textTertiary,
                    }}
                  >
                    Column Filters
                  </label>
                  {hasActiveColumnFilters && (
                    <button
                      onClick={handleClearColumnFilters}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: "#ef4444",
                        cursor: "pointer",
                        fontSize: "0.68rem",
                        fontWeight: "600",
                        padding: 0,
                      }}
                    >
                      ✕ Clear
                    </button>
                  )}
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                    gap: "0.5rem",
                  }}
                >
                  {FILTERABLE_COLUMNS.map((col) => (
                    <div key={col.key}>
                      <label
                        style={{
                          display: "block",
                          fontSize: "0.68rem",
                          color: colors.textTertiary,
                          marginBottom: "0.2rem",
                        }}
                      >
                        {col.label}
                      </label>
                      <input
                        className="fda-input"
                        type="text"
                        placeholder={`Filter ${col.label}...`}
                        value={columnFilters[col.key] || ""}
                        onChange={(e) =>
                          handleColumnFilterChange(col.key, e.target.value)
                        }
                        style={{
                          width: "100%",
                          padding: "0.31rem 0.43rem",
                          background: colors.inputBg,
                          border: `1px solid ${colors.inputBorder}`,
                          borderRadius: "6px",
                          color: colors.textPrimary,
                          fontSize: "0.65rem",
                          boxSizing: "border-box",
                          transition: "border-color 0.2s",
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Active filter chips */}
        {hasActiveFilters && (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "0.4rem",
              marginBottom: "0.6rem",
            }}
          >
            {searchTerm && (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.35rem",
                  padding: "0.22rem 0.43rem",
                  background: "rgba(76,175,80,0.12)",
                  border: "1px solid #4CAF5040",
                  borderRadius: "20px",
                  fontSize: "0.64rem",
                  color: "#4CAF50",
                  fontWeight: "600",
                }}
              >
                🔍 "{searchTerm}"
                <button
                  onClick={() => setSearchTerm("")}
                  style={{
                    background: "none",
                    border: "none",
                    color: "#4CAF50",
                    cursor: "pointer",
                    padding: 0,
                    lineHeight: 1,
                    fontSize: "0.62rem",
                  }}
                >
                  ✕
                </button>
              </span>
            )}
            {filters.uploadedBy && (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.35rem",
                  padding: "0.22rem 0.43rem",
                  background: "rgba(33,150,243,0.12)",
                  border: "1px solid #2196F340",
                  borderRadius: "20px",
                  fontSize: "0.64rem",
                  color: "#2196F3",
                  fontWeight: "600",
                }}
              >
                👤 {filters.uploadedBy}
                <button
                  onClick={() => setFilters((p) => ({ ...p, uploadedBy: "" }))}
                  style={{
                    background: "none",
                    border: "none",
                    color: "#2196F3",
                    cursor: "pointer",
                    padding: 0,
                    lineHeight: 1,
                    fontSize: "0.62rem",
                  }}
                >
                  ✕
                </button>
              </span>
            )}
            {filters.dateUploadFrom && (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.35rem",
                  padding: "0.22rem 0.43rem",
                  background: "rgba(156,39,176,0.12)",
                  border: "1px solid #9C27B040",
                  borderRadius: "20px",
                  fontSize: "0.64rem",
                  color: "#9C27B0",
                  fontWeight: "600",
                }}
              >
                📅 From: {filters.dateUploadFrom}
                <button
                  onClick={() =>
                    setFilters((p) => ({ ...p, dateUploadFrom: "" }))
                  }
                  style={{
                    background: "none",
                    border: "none",
                    color: "#9C27B0",
                    cursor: "pointer",
                    padding: 0,
                    lineHeight: 1,
                    fontSize: "0.62rem",
                  }}
                >
                  ✕
                </button>
              </span>
            )}
            {filters.dateUploadTo && (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.35rem",
                  padding: "0.22rem 0.43rem",
                  background: "rgba(156,39,176,0.12)",
                  border: "1px solid #9C27B040",
                  borderRadius: "20px",
                  fontSize: "0.64rem",
                  color: "#9C27B0",
                  fontWeight: "600",
                }}
              >
                📅 To: {filters.dateUploadTo}
                <button
                  onClick={() =>
                    setFilters((p) => ({ ...p, dateUploadTo: "" }))
                  }
                  style={{
                    background: "none",
                    border: "none",
                    color: "#9C27B0",
                    cursor: "pointer",
                    padding: 0,
                    lineHeight: 1,
                    fontSize: "0.62rem",
                  }}
                >
                  ✕
                </button>
              </span>
            )}
          </div>
        )}

        {/* Data Table */}
        <div
          style={{
            background: colors.cardBg,
            border: `1px solid ${colors.cardBorder}`,
            borderRadius: "12px",
            overflow: "hidden",
            boxShadow: darkMode
              ? "0 1px 3px rgba(0,0,0,0.3)"
              : "0 1px 3px rgba(0,0,0,0.04)",
          }}
        >
          <div
            style={{
              padding: "0.35rem 0.7rem",
              borderBottom: `1px solid ${colors.tableBorder}`,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.6rem",
              }}
            >
              <h3
                style={{
                  fontSize: "0.77rem",
                  fontWeight: "600",
                  color: colors.textPrimary,
                  margin: 0,
                }}
              >
                {activeTab === "all"
                  ? {
                      combined: "All Drug Products",
                      manual: "All Manual Application",
                      eservices: "EServices Drug Products",
                    }[source]
                  : activeTab === "duplicates"
                    ? "Duplicate Registration Numbers"
                    : activeTab === "expired"
                      ? "All Expired Products"
                      : "All Canceled Products"}
              </h3>
              {(() => {
                const tab = viewTabs.find(
                  (t) => t.key === (activeTab === "all" ? source : activeTab),
                );
                return tab ? (
                  <span
                    style={{
                      padding: "0.22rem 0.39rem",
                      background: `${tab.color}18`,
                      border: `1px solid ${tab.color}40`,
                      borderRadius: "12px",
                      fontSize: "0.62rem",
                      fontWeight: "700",
                      color: tab.color,
                    }}
                  >
                    {tab.icon} {tab.label}
                  </span>
                ) : null;
              })()}
              <button
                type="button"
                onClick={() => setAnalyticsOpen(true)}
                style={{
                  padding: "0.22rem 0.55rem",
                  background: "transparent",
                  border: `1px solid ${colors.inputBorder}`,
                  borderRadius: "12px",
                  color: colors.textPrimary,
                  fontSize: "0.62rem",
                  fontWeight: "700",
                  cursor: "pointer",
                }}
              >
                📈 Analytics
              </button>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.6rem",
              }}
            >
              {(isEservices || isCombined) && activeTab === "duplicates" && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={ignoreFormat}
                  onClick={() => handleToggle(setIgnoreFormat)}
                  style={{
                    padding: "0.25rem 0.5rem",
                    background: "transparent",
                    border: `1px solid ${ignoreFormat ? "#4CAF5060" : colors.inputBorder}`,
                    borderRadius: "7px",
                    color: ignoreFormat ? "#4CAF50" : colors.textSecondary,
                    fontSize: "0.65rem",
                    fontWeight: "600",
                    cursor: "pointer",
                  }}
                >
                  Ignore Spaces/Dashes: {ignoreFormat ? "ON" : "OFF"}
                </button>
              )}
              {selectedIds.size > 0 && (
                <button
                  onClick={handleBulkAction}
                  disabled={loading}
                  style={{
                    padding: "0.28rem 0.6rem",
                    background:
                      "linear-gradient(135deg, #f44336 0%, #d32f2f 100%)",
                    border: "none",
                    borderRadius: "6px",
                    color: "#fff",
                    fontSize: "0.65rem",
                    fontWeight: "700",
                    cursor: loading ? "not-allowed" : "pointer",
                    opacity: loading ? 0.6 : 1,
                    display: "flex",
                    alignItems: "center",
                    gap: "0.3rem",
                    whiteSpace: "nowrap",
                  }}
                >
                  🚫 Bulk Cancel/Restore ({selectedIds.size})
                </button>
              )}
              <span
                style={{ fontSize: "0.66rem", color: colors.textSecondary }}
              >
                Showing {filteredData.length} record
                {filteredData.length !== 1 ? "s" : ""}
              </span>
            </div>
          </div>
          <FDADataTable
            filteredData={filteredData}
            columns={
              source === "manual"
                ? columns
                : [
                    ...(isCombined
                      ? [{ key: "source", label: "Source", width: "110px" }]
                      : []),
                    ...columns
                      .filter((c) => isCombined || c.key !== "reference_number")
                      .map((c) => {
                        if (isCombined) return c;
                        if (c.key === "uploaded_by")
                          return { ...c, label: "Published By" };
                        if (c.key === "date_uploaded")
                          return { ...c, label: "Published Date" };
                        return c;
                      }),
                    { key: "prod_info", label: "Product Info", width: "250px" },
                  ]
            }
            readOnly={source !== "manual"}
            handleViewRow={(row) => setViewModal({ open: true, data: row })}
            colors={colors}
            currentPage={currentPage}
            pageSize={pageSize}
            loading={loading}
            isBlocked={isBlocked}
            openDropdown={openDropdown}
            buttonRefs={buttonRefs}
            activeTab={activeTab}
            darkMode={darkMode}
            currentUser={currentUser}
            canEditDrug={canEditDrug}
            toggleDropdown={toggleDropdown}
            handleViewDetails={handleViewDetails}
            handleEdit={handleEdit}
            handleCancelClick={handleCancelClick}
            handleViewHistory={setHistoryDrug}
            isExpired={isExpired}
            duplicateRegNums={duplicateRegNums}
            sortConfig={sortConfig}
            onSort={handleSort}
            hasActiveColumnFilters={hasActiveColumnFilters}
            onClearColumnFilters={handleClearColumnFilters}
            // ✅ NEW
            selectedIds={selectedIds}
            onToggleRow={handleToggleRow}
            onToggleAll={handleToggleAll}
          />

          <FDATablePagination
            currentPage={currentPage}
            pageSize={pageSize}
            pagination={pagination}
            colors={colors}
            loading={loading}
            handlePageChange={handlePageChange}
            setPageSize={handlePageSizeChange}
          />
        </div>
      </div>
      {/* end main content */}

      {/* Bulk Cancel/Restore Confirmation Modal */}
      {bulkConfirmModal.open && (
        <div
          onClick={() => setBulkConfirmModal({ open: false })}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.55)",
            zIndex: 10000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: colors.cardBg,
              border: `1px solid ${colors.cardBorder}`,
              borderRadius: "14px",
              padding: "1.5rem",
              maxWidth: "380px",
              width: "100%",
              boxShadow: "0 20px 60px rgba(0,0,0,0.35)",
            }}
          >
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "50%",
                background: "rgba(244,67,54,0.12)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "1.3rem",
                marginBottom: "0.85rem",
              }}
            >
              🚫
            </div>

            <h3
              style={{
                margin: "0 0 0.5rem",
                fontSize: "0.95rem",
                fontWeight: "700",
                color: colors.textPrimary,
              }}
            >
              Confirm Bulk Action
            </h3>

            <p
              style={{
                margin: "0 0 0.4rem",
                fontSize: "0.75rem",
                color: colors.textSecondary,
                lineHeight: 1.5,
              }}
            >
              You are about to update{" "}
              <strong style={{ color: colors.textPrimary }}>
                {selectedIds.size} record{selectedIds.size !== 1 ? "s" : ""}
              </strong>
              :
            </p>

            <ul
              style={{
                margin: "0 0 1.1rem",
                paddingLeft: "1.1rem",
                fontSize: "0.72rem",
                color: colors.textSecondary,
                lineHeight: 1.6,
              }}
            >
              {bulkToCancelCount > 0 && (
                <li>
                  <strong style={{ color: "#f44336" }}>
                    {bulkToCancelCount}
                  </strong>{" "}
                  record{bulkToCancelCount !== 1 ? "s" : ""} will be canceled
                </li>
              )}
              {bulkToRestoreCount > 0 && (
                <li>
                  <strong style={{ color: "#4CAF50" }}>
                    {bulkToRestoreCount}
                  </strong>{" "}
                  record{bulkToRestoreCount !== 1 ? "s" : ""} will be restored
                </li>
              )}
            </ul>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: "0.5rem",
              }}
            >
              <button
                onClick={() => setBulkConfirmModal({ open: false })}
                style={{
                  padding: "0.5rem 1rem",
                  background: "transparent",
                  border: `1px solid ${colors.cardBorder}`,
                  borderRadius: "8px",
                  color: colors.textPrimary,
                  fontSize: "0.75rem",
                  fontWeight: "600",
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setBulkConfirmModal({ open: false });
                  setReasonPrompt({
                    title: "Reason for Bulk Action",
                    required: bulkToCancelCount > 0,
                    onSubmit: executeBulkAction,
                  });
                }}
                style={{
                  padding: "0.5rem 1.1rem",
                  background:
                    "linear-gradient(135deg, #f44336 0%, #d32f2f 100%)",
                  border: "none",
                  borderRadius: "8px",
                  color: "#fff",
                  fontSize: "0.75rem",
                  fontWeight: "700",
                  cursor: "pointer",
                  boxShadow: "0 4px 12px rgba(244,67,54,0.3)",
                }}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Modals */}
      {reasonPrompt && (
        <FDAReasonModal
          title={reasonPrompt.title}
          required={reasonPrompt.required}
          darkMode={darkMode}
          onClose={() => setReasonPrompt(null)}
          onSubmit={(info) => {
            setReasonPrompt(null);
            reasonPrompt.onSubmit(info);
          }}
        />
      )}
      <FDAAnalyticsModal
        isOpen={analyticsOpen}
        onClose={() => setAnalyticsOpen(false)}
        source={source}
        hideDuplicates={hideDuplicates}
        hideCanceled={hideCanceled}
        hideExpired={hideExpired}
        darkMode={darkMode}
      />
      <FDAAuditLogModal
        drug={historyDrug}
        onClose={() => setHistoryDrug(null)}
        darkMode={darkMode}
      />
      <FDAViewModal
        isOpen={viewModal.open}
        onClose={() => setViewModal({ open: false, data: null })}
        data={viewModal.data}
        darkMode={darkMode}
      />
      <FDAEditModal
        isOpen={editModal.open}
        onClose={() => {
          setEditResult(null);
          setEditModal({ open: false, data: null });
        }}
        result={editResult}
        onDismissResult={() => setEditResult(null)}
        data={editModal.data}
        onSave={handleSaveEdit}
        darkMode={darkMode}
        loading={loading}
      />
      <FDACancelConfirmModal
        isOpen={cancelModal.open}
        onClose={closeCancelModal}
        result={cancelResult}
        onConfirm={handleCancelConfirm}
        drugName={cancelModal.drugName}
        isCanceled={cancelModal.isCanceled}
        darkMode={darkMode}
        loading={loading}
      />
    </div>
  );
}

export default FDAVerificationPortalPage;
