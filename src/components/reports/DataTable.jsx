// src/components/reports/DataTable.jsx
import {
  useState,
  useMemo,
  useEffect,
  useCallback,
  useRef,
  Fragment,
} from "react";
import { tableColumns } from "./tableColumns";
import TablePagination from "./TablePagination";
import DeckModal from "./actions/DeckModal";
import EvaluatorModal from "./actions/EvaluatorModal";
import ViewDetailsModal from "./actions/ViewDetailsModal";
import BulkDeckModal from "./actions/BulkDeckModal";
import DoctrackModal from "./actions/DoctrackModal";
import ApplicationLogsModal from "../tasks/ApplicationLogsModal";
import ChangeLogModal from "../tasks/ChangeLogModal";
import UpdateCPRModal from "./actions/UpdateCPRModal";
import FilesPreviewModal from "./actions/FilesPreviewModal";
import { BulkCompleteModal } from "../tasks/DataTable/BulkCompleteModal";
import { BulkCancelModal } from "../tasks/DataTable/BulkCancelModal";
import { closeTasksBulk, getCurrentUser } from "../../api/closed-tasks";
import { getDuplicateRecords } from "../../api/duplicate-records";
import { getHoverSummary } from "../../api/application-logs";
import { getApplicationDocumentsByDtn } from "../../api/application-documents";

const FilesIcon = ({ size = 16 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <polyline points="14 3 14 8 19 8" />
    <line x1="9" y1="13" x2="15" y2="13" />
    <line x1="9" y1="17" x2="13" y2="17" />
  </svg>
);

const COLUMN_DB_KEY_MAP = {
  processingType: "DB_PROCESSING_TYPE",
  dtn: "DB_DTN",
  estCat: "DB_EST_CAT",
  ltoComp: "DB_EST_LTO_COMP",
  ltoAdd: "DB_EST_LTO_ADD",
  eadd: "DB_EST_EADD",
  tin: "DB_EST_TIN",
  contactNo: "DB_EST_CONTACT_NO",
  ltoNo: "DB_EST_LTO_NO",
  validity: "DB_EST_VALIDITY",
  prodBrName: "DB_PROD_BR_NAME",
  prodGenName: "DB_PROD_GEN_NAME",
  prodDosStr: "DB_PROD_DOS_STR",
  prodDosForm: "DB_PROD_DOS_FORM",
  prodClassPrescript: "DB_PROD_CLASS_PRESCRIP",
  prodEssDrugList: "DB_PROD_ESS_DRUG_LIST",
  prodPharmaCat: "DB_PROD_PHARMA_CAT",
  prodManu: "DB_PROD_MANU",
  prodManuAdd: "DB_PROD_MANU_ADD",
  prodManuTin: "DB_PROD_MANU_TIN",
  prodManuLtoNo: "DB_PROD_MANU_LTO_NO",
  prodManuCountry: "DB_PROD_MANU_COUNTRY",
  prodTrader: "DB_PROD_TRADER",
  prodTraderAdd: "DB_PROD_TRADER_ADD",
  prodTraderTin: "DB_PROD_TRADER_TIN",
  prodTraderLtoNo: "DB_PROD_TRADER_LTO_NO",
  prodTraderCountry: "DB_PROD_TRADER_COUNTRY",
  prodRepacker: "DB_PROD_REPACKER",
  prodRepackerAdd: "DB_PROD_REPACKER_ADD",
  prodRepackerTin: "DB_PROD_REPACKER_TIN",
  prodRepackerLtoNo: "DB_PROD_REPACKER_LTO_NO",
  prodRepackerCountry: "DB_PROD_REPACKER_COUNTRY",
  prodImporter: "DB_PROD_IMPORTER",
  prodImporterAdd: "DB_PROD_IMPORTER_ADD",
  prodImporterTin: "DB_PROD_IMPORTER_TIN",
  prodImporterLtoNo: "DB_PROD_IMPORTER_LTO_NO",
  prodImporterCountry: "DB_PROD_IMPORTER_COUNTRY",
  prodDistri: "DB_PROD_DISTRI",
  prodDistriAdd: "DB_PROD_DISTRI_ADD",
  prodDistriTin: "DB_PROD_DISTRI_TIN",
  prodDistriLtoNo: "DB_PROD_DISTRI_LTO_NO",
  prodDistriCountry: "DB_PROD_DISTRI_COUNTRY",
  prodDistriShelfLife: "DB_PROD_DISTRI_SHELF_LIFE",
  storageCond: "DB_STORAGE_COND",
  packaging: "DB_PACKAGING",
  suggRp: "DB_SUGG_RP",
  noSample: "DB_NO_SAMPLE",
  expiryDate: "DB_EXPIRY_DATE",
  cprValidity: "DB_CPR_VALIDITY",
  regNo: "DB_REG_NO",
  appType: "DB_APP_TYPE",
  motherAppType: "DB_MOTHER_APP_TYPE",
  oldRsn: "DB_OLD_RSN",
  ammend1: "DB_AMMEND_1",
  ammend2: "DB_AMMEND_2",
  ammend3: "DB_AMMEND_3",
  prodCat: "DB_PROD_CAT",
  certification: "DB_CERTIFICATION",
  fee: "DB_FEE",
  lrf: "DB_LRF",
  surc: "DB_SURC",
  total: "DB_TOTAL",
  orNo: "DB_OR_NO",
  dateIssued: "DB_DATE_ISSUED",
  dateReceivedFdac: "DB_DATE_RECEIVED_FDAC",
  dateReceivedCent: "DB_DATE_RECEIVED_CENT",
  mo: "DB_MO",
  file: "DB_FILE",
  secpa: "DB_SECPA",
  secpaExpDate: "DB_SECPA_EXP_DATE",
  secpaIssuedOn: "DB_SECPA_ISSUED_ON",
  deckingSched: "DB_DECKING_SCHED",
  eval: "DB_EVAL",
  dateDeck: "DB_DATE_DECK",
  remarks1: "DB_REMARKS_1",
  dateRemarks: "DB_DATE_REMARKS",
  class: "DB_CLASS",
  dateReleased: "DB_DATE_RELEASED",
  typeDocReleased: "DB_TYPE_DOC_RELEASED",
  attaReleased: "DB_ATTA_RELEASED",
  cprCond: "DB_CPR_COND",
  cprCondRemarks: "DB_CPR_COND_REMARKS",
  cprCondAddRemarks: "DB_CPR_COND_ADD_REMARKS",
  appStatus: "DB_APP_STATUS",
  appRemarks: "DB_APP_REMARKS",
  dbTimelineCitizenCharter: "DB_TIMELINE_CITIZEN_CHARTER",
  userUploader: "DB_USER_UPLOADER",
  dateExcelUpload: "DB_DATE_EXCEL_UPLOAD",
  entryType: "DB_ENTRY_TYPE",
};

export const TAB_ORDER = [
  { key: "not-decked", label: "Not Yet Decked" },
  { key: "decked", label: "Decked" },
  { key: "all", label: "All Reports" },
];

function DataTable({
  data,
  selectedRows,
  selectedRecords = [],
  onSelectRow,
  onSelectAll,
  currentPage,
  rowsPerPage,
  totalRecords,
  totalPages,
  onPageChange,
  onRowsPerPageChange,
  colors,
  activeTab,
  onRefresh,
  onClearSelections,
  indexOfFirstRow,
  indexOfLastRow,
  onEdit,
  darkMode,
  onSort,
  sortBy,
  sortOrder,
  processingTypeTab,
  onProcessingTypeTabChange,
  availableProcessingTypes = [],
  updateUploadReport,
}) {
  const [openMenuId, setOpenMenuId] = useState(null);
  const [selectedRowDetails, setSelectedRowDetails] = useState(null);
  const [deckModalRecord, setDeckModalRecord] = useState(null);
  const [evaluatorModalRecord, setEvaluatorModalRecord] = useState(null);
  const [bulkDeckModalRecords, setBulkDeckModalRecords] = useState(null);
  const [doctrackModalRecord, setDoctrackModalRecord] = useState(null);
  const [appLogsRecord, setAppLogsRecord] = useState(null);
  const [changeLogRecord, setChangeLogRecord] = useState(null);
  const [cprUpdateRecord, setCprUpdateRecord] = useState(null);
  const [filesRecord, setFilesRecord] = useState(null);
  const [menuPosition, setMenuPosition] = useState({ top: 0, right: 20 });

  const [bulkCompleteModalRecords, setBulkCompleteModalRecords] =
    useState(null);
  const [bulkCancelModalRecords, setBulkCancelModalRecords] = useState(null);
  const [dblClickAction, setDblClickAction] = useState(
    () => localStorage.getItem("dblClickAction") || "viewDetails",
  );
  const [showDblClickConfig, setShowDblClickConfig] = useState(false);

  const [dupeMode, setDupeMode] = useState(null);
  const [showDupesOnly, setShowDupesOnly] = useState(false);
  const [dupeLoading, setDupeLoading] = useState(false);
  const [dupeError, setDupeError] = useState(null);
  const [dupeData, setDupeData] = useState(null);
  const [dupePage, setDupePage] = useState(1);

  // ── Hover popover (application history summary) ──
  const [hoverCard, setHoverCard] = useState(null); // { id, x, y, loading, data }
  const hoverCache = useRef({});
  const hoverTimer = useRef(null);
  const hoverRowId = useRef(null);

  const handleRowHoverStart = (e, row) => {
    const id = row.mainDbId ?? row.id;
    const x = e.clientX;
    const y = e.clientY;
    hoverRowId.current = id;
    clearTimeout(hoverTimer.current);
    clearTimeout(hoverHideTimer.current);
    hoverTimer.current = setTimeout(async () => {
      if (hoverCache.current[id]) {
        setHoverCard({
          id,
          x,
          y,
          loading: false,
          data: hoverCache.current[id],
        });
        return;
      }
      setHoverCard({ id, x, y, loading: true, data: null });
      try {
        const data = await getHoverSummary(id);
        hoverCache.current[id] = data;
        // Ignore the response if the user already moved to another row
        setHoverCard((c) =>
          c && c.id === id ? { ...c, loading: false, data } : c,
        );
      } catch {
        setHoverCard((c) => (c && c.id === id ? null : c));
      }
    }, 400);
  };

  const hoverHideTimer = useRef(null);

  // Delay hiding so the cursor can travel from the row into the popover
  const handleRowHoverEnd = () => {
    clearTimeout(hoverTimer.current);
    hoverRowId.current = null;
    clearTimeout(hoverHideTimer.current);
    hoverHideTimer.current = setTimeout(() => setHoverCard(null), 150);
  };

  const cancelHoverHide = () => clearTimeout(hoverHideTimer.current);

  // Hide over the checkbox / Actions cell, and (re)start when back on a normal cell
  const handleRowMouseMove = (e, row) => {
    const id = row.mainDbId ?? row.id;
    if (e.target.closest("[data-no-hover]")) {
      clearTimeout(hoverTimer.current);
      hoverRowId.current = null;
      setHoverCard((c) => (c ? null : c));
      return;
    }
    if (hoverRowId.current !== id) handleRowHoverStart(e, row);
  };

  // Clear the timer on unmount
  useEffect(() => () => clearTimeout(hoverTimer.current), []);

  // Clear the cache whenever the table data changes (after deck, reassign, refresh, etc.)
  useEffect(() => {
    hoverCache.current = {};
  }, [data]);

  const formatHoverDate = (value) =>
    value
      ? new Date(value).toLocaleDateString("en-PH", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : "—";

  const formatHoverDays = (days) => {
    if (days === null || days === undefined) return "—";
    if (days === 0) return "Same day";
    return `${days} day${days > 1 ? "s" : ""}`;
  };

  // ── Backend-powered duplicate detection
  const fetchDuplicates = useCallback(async (mode, page = 1) => {
    if (!mode) return;
    setDupeLoading(true);
    setDupeError(null);
    try {
      const by = mode === "dtn" ? "dtn" : "reg_no";
      const result = await getDuplicateRecords({ by, page, page_size: 50 });
      setDupeData(result);
      setDupePage(page);
    } catch (err) {
      setDupeError(err.message || "Failed to fetch duplicates");
      setDupeData(null);
    } finally {
      setDupeLoading(false);
    }
  }, []);

  useEffect(() => {
    if (dupeMode) {
      fetchDuplicates(dupeMode, 1);
    } else {
      setDupeData(null);
      setDupeError(null);
    }
  }, [dupeMode, fetchDuplicates]);

  const duplicateIds = useMemo(() => {
    if (!dupeData?.records) return new Set();
    return new Set(dupeData.records.map((r) => r.DB_ID));
  }, [dupeData]);

  const dupeCount = dupeData?.duplicate_count ?? 0;

  const displayData = useMemo(() => {
    if (showDupesOnly && dupeData?.records) {
      return dupeData.records.map((r) => ({
        id: r.DB_ID,
        mainDbId: r.DB_ID,

        // Processing / Status / DTN
        processingType: r.DB_PROCESSING_TYPE,
        appStatus: r.DB_APP_STATUS,
        dtn: r.DB_DTN,
        oldRsn: r.DB_OLD_RSN,
        entryType: r.DB_ENTRY_TYPE,

        // Registration
        regNo: r.DB_REG_NO,

        // Establishment Info
        estCat: r.DB_EST_CAT,
        ltoComp: r.DB_EST_LTO_COMP,
        ltoAdd: r.DB_EST_LTO_ADD,
        eadd: r.DB_EST_EADD,
        tin: r.DB_EST_TIN,
        contactNo: r.DB_EST_CONTACT_NO,
        ltoNo: r.DB_EST_LTO_NO,
        validity: r.DB_EST_VALIDITY,

        // Product Info
        prodBrName: r.DB_PROD_BR_NAME,
        prodGenName: r.DB_PROD_GEN_NAME,
        prodDosStr: r.DB_PROD_DOS_STR,
        prodDosForm: r.DB_PROD_DOS_FORM,
        prodClassPrescript: r.DB_PROD_CLASS_PRESCRIP,
        prodEssDrugList: r.DB_PROD_ESS_DRUG_LIST,
        prodPharmaCat: r.DB_PROD_PHARMA_CAT,

        // Manufacturer
        prodManu: r.DB_PROD_MANU,
        prodManuAdd: r.DB_PROD_MANU_ADD,
        prodManuTin: r.DB_PROD_MANU_TIN,
        prodManuLtoNo: r.DB_PROD_MANU_LTO_NO,
        prodManuCountry: r.DB_PROD_MANU_COUNTRY,

        // Trader
        prodTrader: r.DB_PROD_TRADER,
        prodTraderAdd: r.DB_PROD_TRADER_ADD,
        prodTraderTin: r.DB_PROD_TRADER_TIN,
        prodTraderLtoNo: r.DB_PROD_TRADER_LTO_NO,
        prodTraderCountry: r.DB_PROD_TRADER_COUNTRY,

        // Repacker
        prodRepacker: r.DB_PROD_REPACKER,
        prodRepackerAdd: r.DB_PROD_REPACKER_ADD,
        prodRepackerTin: r.DB_PROD_REPACKER_TIN,
        prodRepackerLtoNo: r.DB_PROD_REPACKER_LTO_NO,
        prodRepackerCountry: r.DB_PROD_REPACKER_COUNTRY,

        // Importer
        prodImporter: r.DB_PROD_IMPORTER,
        prodImporterAdd: r.DB_PROD_IMPORTER_ADD,
        prodImporterTin: r.DB_PROD_IMPORTER_TIN,
        prodImporterLtoNo: r.DB_PROD_IMPORTER_LTO_NO,
        prodImporterCountry: r.DB_PROD_IMPORTER_COUNTRY,

        // Distributor
        prodDistri: r.DB_PROD_DISTRI,
        prodDistriAdd: r.DB_PROD_DISTRI_ADD,
        prodDistriTin: r.DB_PROD_DISTRI_TIN,
        prodDistriLtoNo: r.DB_PROD_DISTRI_LTO_NO,
        prodDistriCountry: r.DB_PROD_DISTRI_COUNTRY,
        prodDistriShelfLife: r.DB_PROD_DISTRI_SHELF_LIFE,

        // Storage & Packaging
        storageCond: r.DB_STORAGE_COND,
        packaging: r.DB_PACKAGING,
        suggRp: r.DB_SUGG_RP,

        // Application Type
        appType: r.DB_APP_TYPE,
        motherAppType: r.DB_MOTHER_APP_TYPE,

        // Amendments
        ammend1: r.DB_AMMEND1,
        ammend2: r.DB_AMMEND2,
        ammend3: r.DB_AMMEND3,

        // Category / Certification
        prodCat: r.DB_PROD_CAT,
        certification: r.DB_CERTIFICATION,

        // Financial
        fee: r.DB_FEE,
        lrf: r.DB_LRF,
        surc: r.DB_SURC,
        total: r.DB_TOTAL,
        orNo: r.DB_OR_NO,
        dateIssued: r.DB_DATE_ISSUED,

        // Dates Received
        dateReceivedFdac: r.DB_DATE_RECEIVED_FDAC,
        dateReceivedCent: r.DB_DATE_RECEIVED_CENT,
        mo: r.DB_MO,

        // File
        file: r.DB_FILE,

        // SECPA
        secpa: r.DB_SECPA,
        secpaExpDate: r.DB_SECPA_EXP_DATE,
        secpaIssuedOn: r.DB_SECPA_ISSUED_ON,

        // Remarks
        remarks1: r.DB_REMARKS_1,
        dateRemarks: r.DB_DATE_REMARKS,

        // Classification / Release
        class: r.DB_CLASS,
        dateReleased: r.DB_DATE_RELEASED,
        typeDocReleased: r.DB_TYPE_DOC_RELEASED,
        attaReleased: r.DB_ATTA_RELEASED,

        // CPR Conditions
        cprCond: r.DB_CPR_COND,
        cprCondRemarks: r.DB_CPR_COND_REMARKS,
        cprCondAddRemarks: r.DB_CPR_COND_ADD_REMARKS,

        // Status / Tracking
        appRemarks: r.DB_APP_REMARKS,
        dbTimelineCitizenCharter: r.DB_TIMELINE_CITIZEN_CHARTER,
      }));
    }
    return data;
  }, [showDupesOnly, dupeData, data]);

  // ── Files check: ilang files ang naka-upload bawat DTN ──
  const [fileCounts, setFileCounts] = useState({});
  const requestedDtns = useRef(new Set());

  useEffect(() => {
    const pending = [
      ...new Set(
        displayData
          .map((r) => String(r.dtn ?? "").trim())
          .filter((d) => d && d !== "N/A"),
      ),
    ].filter((d) => !requestedDtns.current.has(d));

    if (pending.length === 0) return;
    pending.forEach((d) => requestedDtns.current.add(d));

    let i = 0;
    const worker = async () => {
      while (i < pending.length) {
        const dtn = pending[i++];
        try {
          const res = await getApplicationDocumentsByDtn(dtn);
          const n = res?.total ?? res?.data?.length ?? 0;
          setFileCounts((p) => ({ ...p, [dtn]: n }));
        } catch {
          setFileCounts((p) => ({ ...p, [dtn]: 0 }));
        }
      }
    };
    // 5 requests nang sabay
    for (let k = 0; k < 5; k++) worker();
  }, [displayData]);

  const isNotYetDeckedTab = activeTab === "not-decked";
  const showAppLogs = activeTab === "decked" || activeTab === "all";
  console.log(
    "activeTab:",
    activeTab,
    "showAppLogs:",
    showAppLogs,
    "selectedRows:",
    selectedRows.length,
  );

  const handleOpenChangeLog = (row) => {
    setOpenMenuId(null);

    setChangeLogRecord({
      ...row,
      mainDbId: row.mainDbId ?? row.id,
    });
  };
  const getDbKey = (colKey) => COLUMN_DB_KEY_MAP[colKey] || colKey;

  const handleSort = (colKey) => {
    if (!onSort) return;
    if (colKey === "statusTimeline") return;
    const dbKey = getDbKey(colKey);
    if (sortBy === dbKey) {
      onSort(dbKey, sortOrder === "asc" ? "desc" : "asc");
    } else {
      onSort(dbKey, "asc");
    }
  };

  const SortIcon = ({ colKey }) => {
    if (colKey === "statusTimeline") return null;
    const dbKey = getDbKey(colKey);
    const isActive = sortBy === dbKey;
    return (
      <span
        style={{
          display: "inline-flex",
          flexDirection: "column",
          marginLeft: "4px",
          lineHeight: 1,
          verticalAlign: "middle",
          gap: "1px",
        }}
      >
        <span
          style={{
            fontSize: "0.48rem",
            lineHeight: 1,
            color:
              isActive && sortOrder === "asc" ? "#4CAF50" : colors.textTertiary,
            opacity: isActive && sortOrder === "asc" ? 1 : 0.3,
          }}
        >
          ▲
        </span>
        <span
          style={{
            fontSize: "0.48rem",
            lineHeight: 1,
            color:
              isActive && sortOrder === "desc"
                ? "#4CAF50"
                : colors.textTertiary,
            opacity: isActive && sortOrder === "desc" ? 1 : 0.3,
          }}
        >
          ▼
        </span>
      </span>
    );
  };

  const activeSortLabel = (() => {
    const entry = Object.entries(COLUMN_DB_KEY_MAP).find(
      ([, dbKey]) => dbKey === sortBy,
    );
    if (!entry) return sortBy;
    const col = tableColumns.find((c) => c.key === entry[0]);
    return col?.label || sortBy;
  })();

  const calculateStatusTimeline = (row) => {
    const {
      dateReceivedCent,
      dateReleased,
      dbTimelineCitizenCharter: timeline,
    } = row;
    if (
      !dateReceivedCent ||
      !timeline ||
      dateReceivedCent === "N/A" ||
      timeline === null
    )
      return { status: "", days: 0 };
    const receivedDate = new Date(dateReceivedCent);
    const endDate =
      dateReleased && dateReleased !== "N/A"
        ? new Date(dateReleased)
        : new Date();
    if (isNaN(receivedDate.getTime()) || isNaN(endDate.getTime()))
      return { status: "", days: 0 };
    const diffDays = Math.ceil(
      Math.abs(endDate - receivedDate) / (1000 * 60 * 60 * 24),
    );
    return diffDays <= parseInt(timeline, 10)
      ? { status: "WITHIN", days: diffDays }
      : { status: "BEYOND", days: diffDays };
  };

  const renderStatusTimelineBadge = (row) => {
    const { status, days } = calculateStatusTimeline(row);
    if (!status)
      return (
        <span style={{ color: colors.textTertiary, fontSize: "0.55rem" }}>
          N/A
        </span>
      );
    const isWithin = status === "WITHIN";
    return (
      <span
        style={{
          padding: "0.3rem 0.7rem",
          background: isWithin
            ? "linear-gradient(135deg,#10b981,#059669)"
            : "linear-gradient(135deg,#ef4444,#dc2626)",
          color: "#fff",
          borderRadius: "8px",
          fontSize: "0.55rem",
          fontWeight: "700",
          letterSpacing: "0.5px",
          textTransform: "uppercase",
          boxShadow: isWithin
            ? "0 2px 8px rgba(16,185,129,0.3)"
            : "0 2px 8px rgba(239,68,68,0.3)",
          display: "inline-flex",
          alignItems: "center",
          gap: "0.4rem",
        }}
      >
        <span>{isWithin ? "✓" : "⚠"}</span>
        {isWithin ? `Within (${days}d)` : `Beyond (${days}d)`}
      </span>
    );
  };

  const renderProcessingTypeBadge = (value) => {
    if (!value || value === "N/A")
      return (
        <span style={{ color: colors.textTertiary, fontSize: "0.55rem" }}>
          N/A
        </span>
      );
    return (
      <span
        style={{
          padding: "0.25rem 0.6rem",
          background: "linear-gradient(135deg,#2196F3,#1976D2)",
          color: "#fff",
          borderRadius: "6px",
          fontSize: "0.55rem",
          fontWeight: "600",
          display: "inline-flex",
          alignItems: "center",
          whiteSpace: "nowrap",
          boxShadow: "0 2px 6px rgba(33,150,243,0.3)",
        }}
      >
        {value}
      </span>
    );
  };

  const handleMenuToggle = (e, rowId) => {
    e.stopPropagation();
    if (openMenuId === rowId) {
      setOpenMenuId(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const dropdownHeight = 240;
    const spaceBelow = window.innerHeight - rect.bottom;

    // ✅ FIX: when flipping up, anchor to rect.bottom - dropdownHeight
    // so the BOTTOM of the dropdown aligns with the button
    const top =
      spaceBelow < dropdownHeight
        ? rect.bottom - dropdownHeight // ✅ was: rect.top - dropdownHeight
        : rect.bottom + 4;

    const right = window.innerWidth - rect.right;
    setMenuPosition({ top, right });
    setOpenMenuId(rowId);
  };

  const handleRowDoubleClick = (row) => {
    clearTimeout(hoverTimer.current);
    setHoverCard(null);
    switch (dblClickAction) {
      case "viewDetails":
        handleViewDetails(row);
        break;
      case "editRecord":
        handleEditClick(row);
        break;
      case "appLogs":
        handleOpenAppLogs(row);
        break;
      case "doctrack":
        handleOpenDoctrackModal(row);
        break;
      default:
        break;
    }
  };

  const DBL_CLICK_OPTIONS = [
    { value: "viewDetails", label: "Application Information", icon: "👁️" },
    { value: "editRecord", label: "Update Application Info", icon: "✏️" },
    { value: "appLogs", label: "Application Log", icon: "📦" },
    { value: "doctrack", label: "Doctrack Details", icon: "📋" },
  ];

  const handleViewDetails = (row) => {
    setOpenMenuId(null);
    setSelectedRowDetails(row);
  };
  const handleOpenDeckModal = (row) => {
    setOpenMenuId(null);
    setDeckModalRecord(row);
  };
  const handleOpenEvaluatorModal = (row) => {
    setOpenMenuId(null);
    setEvaluatorModalRecord(row);
  };
  const handleOpenDoctrackModal = (row) => {
    setOpenMenuId(null);
    setDoctrackModalRecord(row);
  };
  const handleOpenAppLogs = (row) => {
    setOpenMenuId(null);
    setAppLogsRecord(row);
  };
  const handleEditClick = (row) => {
    setOpenMenuId(null);
    if (onEdit) onEdit(row);
  };
  const handleCloseDeckModal = () => setDeckModalRecord(null);
  const handleCloseEvaluatorModal = () => setEvaluatorModalRecord(null);
  const handleCloseDoctrackModal = () => setDoctrackModalRecord(null);
  const handleDeckSuccess = async () => {
    if (onRefresh) await onRefresh();
  };
  const handleEvaluationSuccess = async () => {
    if (onRefresh) await onRefresh();
  };

  const renderDTN = (dtn) => (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "0.3rem 0.7rem",
        background: "linear-gradient(135deg,#8b5cf6,#7c3aed)",
        color: "#fff",
        borderRadius: "8px",
        fontSize: "0.55rem",
        fontWeight: "700",
        letterSpacing: "0.5px",
        boxShadow: "0 2px 8px rgba(8, 8, 8, 0.3)",
        whiteSpace: "nowrap",
      }}
    >
      {dtn || "N/A"}
    </span>
  );

  const renderGenericName = (genName) => (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.4rem",
        padding: "0.3rem 0.7rem",
        background: "linear-gradient(135deg,#06b6d4,#0891b2)",
        color: "#fff",
        borderRadius: "8px",
        fontSize: "0.55rem",
        fontWeight: "700",
        boxShadow: "0 2px 8px rgba(6,182,212,0.3)",
      }}
    >
      <span>💊</span>
      <span>{genName || "N/A"}</span>
    </span>
  );

  const renderBrandName = (brandName) => (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.4rem",
        padding: "0.3rem 0.7rem",
        background: "linear-gradient(135deg,#f59e0b,#d97706)",
        color: "#fff",
        borderRadius: "8px",
        fontSize: "0.55rem",
        fontWeight: "700",
        boxShadow: "0 2px 8px rgba(245,158,11,0.3)",
      }}
    >
      <span>🏷️</span>
      <span>{brandName || "N/A"}</span>
    </span>
  );

  const renderTypeDocReleased = (typeDoc) => {
    const u = typeDoc?.toUpperCase();
    const pill = (bg, sh, icon) => (
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "0.4rem",
          padding: "0.3rem 0.7rem",
          background: bg,
          color: "#fff",
          borderRadius: "8px",
          fontSize: "0.55rem",
          fontWeight: "700",
          boxShadow: `0 2px 8px ${sh}`,
        }}
      >
        <span>{icon}</span>
        <span>{typeDoc}</span>
      </span>
    );
    if (u?.includes("CPR"))
      return pill(
        "linear-gradient(135deg,#10b981,#059669)",
        "rgba(16,185,129,0.3)",
        "📜",
      );
    if (u?.includes("LOD"))
      return pill(
        "linear-gradient(135deg,#ef4444,#dc2626)",
        "rgba(239,68,68,0.3)",
        "📋",
      );
    if (u?.includes("CERT"))
      return pill(
        "linear-gradient(135deg,#3b82f6,#2563eb)",
        "rgba(59,130,246,0.3)",
        "🏆",
      );
    return (
      <span style={{ fontSize: "0.78rem", color: colors.tableText }}>
        {typeDoc || "N/A"}
      </span>
    );
  };

  const renderAppStatusBadge = (status) => {
    const u = status?.toUpperCase();
    const map = {
      COMPLETED: {
        bg: "linear-gradient(135deg,#10b981,#059669)",
        sh: "rgba(16,185,129,0.3)",
        icon: "✓",
        label: "Completed",
      },
      TO_DO: {
        bg: "linear-gradient(135deg,#f59e0b,#d97706)",
        sh: "rgba(245,158,11,0.3)",
        icon: "⏳",
        label: "To Do",
      },
      APPROVED: {
        bg: "linear-gradient(135deg,#3b82f6,#2563eb)",
        sh: "rgba(59,130,246,0.3)",
        icon: "✅",
        label: "Approved",
      },
      PENDING: {
        bg: "linear-gradient(135deg,#eab308,#ca8a04)",
        sh: "rgba(234,179,8,0.3)",
        icon: "⏸",
        label: "Pending",
      },
      REJECTED: {
        bg: "linear-gradient(135deg,#ef4444,#dc2626)",
        sh: "rgba(239,68,68,0.3)",
        icon: "✗",
        label: "Rejected",
      },
      CANCELLED: {
        bg: "linear-gradient(135deg,#6b7280,#4b5563)",
        sh: "rgba(107,114,128,0.3)",
        icon: "🚫",
        label: "Cancelled",
      },
    };
    const c = map[u] || {
      bg: "linear-gradient(135deg,#6b7280,#4b5563)",
      sh: "rgba(107,114,128,0.3)",
      icon: "•",
      label: status || "N/A",
    };
    return (
      <span
        style={{
          padding: "0.3rem 0.7rem",
          background: c.bg,
          color: "#fff",
          borderRadius: "8px",
          fontSize: "0.55rem",
          fontWeight: "700",
          letterSpacing: "0.5px",
          textTransform: "uppercase",
          boxShadow: `0 2px 8px ${c.sh}`,
          display: "inline-flex",
          alignItems: "center",
          gap: "0.4rem",
        }}
      >
        <span>{c.icon}</span>
        {c.label}
      </span>
    );
  };

  const renderCell = (col, row) => {
    switch (col.key) {
      case "dtn":
        return renderDTN(row[col.key]);
      case "processingType":
        return renderProcessingTypeBadge(row[col.key]);
      case "prodGenName":
        return renderGenericName(row[col.key]);
      case "prodBrName":
        return renderBrandName(row[col.key]);
      case "appStatus":
        return renderAppStatusBadge(row[col.key]);
      case "statusTimeline":
        return renderStatusTimelineBadge(row);
      case "dbTimelineCitizenCharter":
        return row.dbTimelineCitizenCharter || "N/A";
      case "typeDocReleased":
        return renderTypeDocReleased(row[col.key]);
      default:
        return (
          <span style={{ fontSize: "0.78rem", color: colors.tableText }}>
            {row[col.key] ?? ""}
          </span>
        );
    }
  };

  const getFrozenThStyle = (col) => {
    if (!col.frozen) return {};
    return {
      position: "sticky",
      left: col.frozenLeft,
      background: col.headerBg || colors.tableBg,
      zIndex: 21,
      boxShadow: "2px 0 4px rgba(0,0,0,0.15)",
    };
  };

  const getFrozenTdStyle = (col, rowBg) => {
    if (!col.frozen) return {};
    return {
      position: "sticky",
      left: col.frozenLeft,
      background: rowBg,
      zIndex: 9,
      fontWeight: "600",
      boxShadow: "2px 0 4px rgba(0,0,0,0.15)",
    };
  };

  const subTabStyle = (isActive) => ({
    padding: "0.3rem 0.75rem",
    fontSize: "0.55rem",
    background: "transparent",
    border: "none",
    borderBottom: isActive ? "2px solid #2196F3" : "2px solid transparent",
    color: isActive ? colors.textPrimary : colors.textTertiary,
    fontWeight: isActive ? "600" : "400",
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    gap: "0.4rem",
    whiteSpace: "nowrap",
    transition: "all 0.2s ease",
  });

  const subTabBadgeStyle = (isActive) => ({
    padding: "0.1rem 0.4rem",
    background: isActive ? "#2196F3" : darkMode ? "#1f1f1f" : "#e5e5e5",
    color: isActive ? "#fff" : colors.textTertiary,
    borderRadius: "10px",
    fontSize: "0.65rem",
    fontWeight: "600",
  });

  const showSubTabs =
    availableProcessingTypes.length > 0 && onProcessingTypeTabChange;

  /* ── Generate Transmittal PDF ─────────────────────────────────────── */
  const handleGenerateTransmittal = async () => {
    if (!selectedRows.length) return;
    const loadScript = (src) =>
      new Promise((res, rej) => {
        if (document.querySelector(`script[src="${src}"]`)) return res();
        const s = document.createElement("script");
        s.src = src;
        s.onload = res;
        s.onerror = rej;
        document.head.appendChild(s);
      });
    await loadScript(
      "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js",
    );
    await loadScript(
      "https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js",
    );
    await loadScript(
      "https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js",
    );
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });
    const selectedData = selectedRecords;
    const now = new Date();
    const dateStr = now.toLocaleDateString("en-PH", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    const timeStr = now.toLocaleTimeString("en-PH", {
      hour: "2-digit",
      minute: "2-digit",
    });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const generateBarcodeDataURL = (value) => {
      try {
        const canvas = document.createElement("canvas");
        window.JsBarcode(canvas, String(value), {
          format: "CODE128",
          width: 1.4,
          height: 14,
          displayValue: false,
          margin: 1,
          background: "#ffffff",
          lineColor: "#000000",
        });
        return canvas.toDataURL("image/png");
      } catch {
        return null;
      }
    };
    const barcodeImages = selectedData.map((r) =>
      generateBarcodeDataURL(r.dtn && r.dtn !== "N/A" ? r.dtn : "N/A"),
    );
    doc.setFillColor(25, 118, 210);
    doc.rect(0, 0, pageW, 16, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text("TRANSMITTAL SLIP", 10, 7);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.text("FDA Center for Drug Regulation and Research (CDRR)", 10, 13);
    doc.text(`Generated: ${dateStr}  ${timeStr}`, pageW - 10, 7, {
      align: "right",
    });
    doc.text(`Total records: ${selectedData.length}`, pageW - 10, 13, {
      align: "right",
    });
    const cols = [
      { header: "#", dataKey: "_no" },
      { header: "Barcode", dataKey: "_barcode" },
      { header: "Doctrack Number", dataKey: "dtn" },
      { header: "Category", dataKey: "estCat" },
      { header: "Applicant Company", dataKey: "ltoCompany" },
      { header: "Product Information", dataKey: "_productInfo" },
      { header: "Dosage Strength and Form", dataKey: "_dosage" },
      { header: "Registration No.", dataKey: "regNo" },
      { header: "App Type", dataKey: "_appTypeFull" },
      { header: "Date Received from FDAC", dataKey: "dateReceivedFdac" },
    ];
    const rows = selectedData.map((r, i) => {
      const brand =
        r.prodBrName && r.prodBrName !== "N/A" ? `Brand: ${r.prodBrName}` : "";
      const generic =
        r.prodGenName && r.prodGenName !== "N/A"
          ? `Generic: ${r.prodGenName}`
          : "";
      const productInfo = [brand, generic].filter(Boolean).join("\n") || "—";
      const strength =
        r.prodDosStr && r.prodDosStr !== "N/A" ? r.prodDosStr : "";
      const form =
        r.prodDosForm && r.prodDosForm !== "N/A" ? r.prodDosForm : "";
      const dosage = [strength, form].filter(Boolean).join(" / ") || "—";
      const amendments = [r.ammend1, r.ammend2, r.ammend3]
        .filter((a) => a && a !== "N/A" && a.trim() !== "")
        .join(" / ");
      const appTypeFull = [r.appType ?? "—", amendments]
        .filter(Boolean)
        .join("\n");
      return {
        _no: i + 1,
        _barcode: "",
        dtn: r.dtn ?? "—",
        estCat: r.estCat ?? "—",
        ltoCompany: r.ltoComp ?? "—",
        _productInfo: productInfo,
        _dosage: dosage,
        regNo: r.regNo ?? "—",
        _appTypeFull: appTypeFull,
        dateReceivedFdac: r.dateReceivedFdac ?? "—",
      };
    });
    const BARCODE_ROW_H = 10,
      BARCODE_IMG_W = 24,
      BARCODE_IMG_H = 5;
    doc.autoTable({
      startY: 18,
      columns: cols,
      body: rows,
      theme: "grid",
      styles: {
        fontSize: 6.5,
        cellPadding: 1.2,
        overflow: "linebreak",
        textColor: [30, 30, 30],
        minCellHeight: BARCODE_ROW_H,
        valign: "middle",
        lineWidth: 0.1,
      },
      headStyles: {
        fillColor: [21, 101, 192],
        textColor: 255,
        fontStyle: "bold",
        fontSize: 6.5,
        halign: "center",
        minCellHeight: 7,
        valign: "middle",
        cellPadding: 1,
      },
      alternateRowStyles: { fillColor: [240, 247, 255] },
      margin: { left: 6, right: 6 },
      columnStyles: {
        _no: { halign: "center", cellWidth: 7, valign: "middle" },
        _barcode: { cellWidth: 28, halign: "center", valign: "middle" },
        dtn: {
          cellWidth: 28,
          halign: "center",
          valign: "middle",
          fontStyle: "bold",
        },
        estCat: { cellWidth: 14, valign: "middle" },
        ltoCompany: { cellWidth: 42, valign: "middle" },
        _productInfo: { cellWidth: 48, valign: "middle" },
        _dosage: { cellWidth: 30, valign: "middle" },
        regNo: { cellWidth: 22, halign: "center", valign: "middle" },
        _appTypeFull: { cellWidth: 34, valign: "middle" },
        dateReceivedFdac: { cellWidth: 22, halign: "center", valign: "middle" },
      },
      didDrawCell: (hookData) => {
        if (
          hookData.section === "body" &&
          hookData.column.dataKey === "_barcode"
        ) {
          const imgData = barcodeImages[hookData.row.index];
          if (imgData) {
            const cell = hookData.cell;
            doc.addImage(
              imgData,
              "PNG",
              cell.x + (cell.width - BARCODE_IMG_W) / 2,
              cell.y + (cell.height - BARCODE_IMG_H) / 2,
              BARCODE_IMG_W,
              BARCODE_IMG_H,
            );
          }
        }
      },
    });
    const totalPagesCount = doc.internal.getNumberOfPages();
    for (let pg = 1; pg <= totalPagesCount; pg++) {
      doc.setPage(pg);
      doc.setFillColor(255, 255, 255);
      doc.rect(0, pageH - 8, pageW, 8, "F");
      doc.setFontSize(7);
      doc.setTextColor(120);
      doc.text(
        `Page ${pg} of ${totalPagesCount}  |  FDA CDRR Engine — Transmittal Slip`,
        pageW / 2,
        pageH - 3,
        { align: "center" },
      );
      doc.setTextColor(30, 30, 30);
    }
    doc.setPage(totalPagesCount);
    const finalY = doc.lastAutoTable.finalY + 6;
    if (finalY < pageH - 26) {
      let preparedBy = "";
      try {
        const raw =
          localStorage.getItem("user") || sessionStorage.getItem("user");
        if (raw) {
          const u = JSON.parse(raw);
          preparedBy = `${u.first_name || ""} ${u.surname || ""}`.trim();
        }
      } catch (_) {}
      if (!preparedBy) preparedBy = "___________________";
      doc.setDrawColor(160);
      doc.setLineWidth(0.25);
      const col1X = 14,
        col2X = pageW / 2 - 28,
        col3X = pageW - 70,
        baseY = finalY + 4;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(30, 30, 30);
      doc.text("Prepared by/Date: ", col1X, baseY);
      doc.setFont("helvetica", "normal");
      doc.text(
        `${preparedBy} / ${dateStr}`,
        col1X + doc.getTextWidth("Prepared by/Date: "),
        baseY,
      );
      doc.setFont("helvetica", "bold");
      doc.text("Received by Evaluator/Date:", col1X, baseY + 12);
      doc.setDrawColor(120);
      doc.line(col1X, baseY + 17, col1X + 65, baseY + 17);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(30, 30, 30);
      doc.text("MELODY M. ZAMUDIO, RPh, MGM-ESP", col2X, baseY + 5, {
        align: "center",
      });
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(60);
      doc.text("FDRO V/Chief, LRD", col2X, baseY + 10, { align: "center" });
      doc.text("Center for Drug Regulation and Research", col2X, baseY + 15, {
        align: "center",
      });
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(30, 30, 30);
      doc.text("NON-ACCEPTANCE AND SWITCHING", col3X, baseY + 10, {
        align: "center",
      });
      doc.text("REQUIRES PRIOR APPROVAL BY CHIEF LRD", col3X, baseY + 15, {
        align: "center",
      });
    }
    doc.save(`transmittal_reports_${now.toISOString().slice(0, 10)}.pdf`);
  };

  const thStyle = {
    padding: "0.45rem 0.6rem",
    textAlign: "left",
    fontSize: "0.55rem",
    fontWeight: "600",
    color: colors.textTertiary,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    borderBottom: `1px solid ${colors.tableBorder}`,
    whiteSpace: "nowrap",
    background: colors.tableBg,
    cursor: "pointer",
    userSelect: "none",
    transition: "background 0.15s",
  };

  const tdStyle = {
    padding: "0.4rem 0.6rem",
    fontSize: "0.55rem",
    color: colors.tableText,
    borderBottom: `1px solid ${colors.tableBorder}`,
    whiteSpace: "normal",
    wordBreak: "break-word",
  };

  return (
    <>
      <div
        style={{
          background: colors.cardBg,
          border: `1px solid ${colors.cardBorder}`,
          borderRadius: "12px",
          overflow: "hidden",
          transition: "all 0.3s ease",
          display: "flex",
          flexDirection: "column",
          height: "85%",
          minHeight: "150px",
        }}
      >
        {/* Header */}
        <div
          data-tour="aq-head"
          style={{
            padding: "0.75rem 1.25rem",
            borderBottom: `1px solid ${colors.tableBorder}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexShrink: 0,
          }}
        >
          <div
            style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}
          >
            <h3
              style={{
                fontSize: "0.8rem",
                fontWeight: "600",
                color: colors.textPrimary,
                margin: 0,
              }}
            >
              Data
            </h3>
            <span
              style={{
                padding: "0.2rem 0.6rem",
                background: colors.badgeBg,
                borderRadius: "12px",
                fontSize: "0.68rem",
                color: colors.textTertiary,
                fontWeight: "600",
              }}
            >
              {totalRecords} total records
            </span>
          </div>

          <div
            style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}
          >
            {sortBy && (
              <span
                style={{
                  fontSize: "0.68rem",
                  color: colors.textTertiary,
                  padding: "0.2rem 0.6rem",
                  background: colors.badgeBg,
                  borderRadius: "6px",
                  display: "flex",
                  alignItems: "center",
                  gap: "0.3rem",
                }}
              >
                Sorted by{" "}
                <strong style={{ color: "#4CAF50" }}>{activeSortLabel}</strong>
                <span>{sortOrder === "asc" ? "▲" : "▼"}</span>
              </span>
            )}

            <div data-tour="aq-dupes" style={{ position: "relative" }}>
              <button
                onClick={() => {
                  // cycle: null → dtn → regNo → null
                  setDupeMode((prev) =>
                    prev === null ? "dtn" : prev === "dtn" ? "regNo" : null,
                  );
                  setShowDupesOnly(false);
                }}
                title="Find duplicate records (entire dataset, not just the current page)"
                style={{
                  padding: "0.2rem 0.55rem",
                  background: dupeMode
                    ? "linear-gradient(135deg,#f59e0b,#d97706)"
                    : colors.inputBg || colors.badgeBg,
                  border: `1px solid ${dupeMode ? "#d97706" : colors.cardBorder}`,
                  borderRadius: "6px",
                  color: dupeMode ? "#fff" : colors.textTertiary,
                  fontSize: "0.65rem",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "0.35rem",
                  transition: "all 0.2s",
                }}
              >
                <span>{dupeLoading ? "⏳" : "🔍"}</span>
                <span style={{ fontSize: "0.6rem" }}>
                  {dupeMode === null && "Find Duplicates"}
                  {dupeMode === "dtn" && (
                    <>
                      Dupes by <strong>DTN</strong>
                    </>
                  )}
                  {dupeMode === "regNo" && (
                    <>
                      Dupes by <strong>Reg No.</strong>
                    </>
                  )}
                </span>
                {dupeMode && !dupeLoading && dupeCount > 0 && (
                  <span
                    style={{
                      padding: "0.1rem 0.4rem",
                      background: "rgba(255,255,255,0.25)",
                      borderRadius: 999,
                      fontSize: "0.6rem",
                      fontWeight: 800,
                    }}
                  >
                    {dupeCount}
                  </span>
                )}
              </button>

              {/* Sub-menu: show only dupes toggle + close */}
              {dupeMode && (
                <div
                  style={{
                    position: "absolute",
                    top: "calc(100% + 6px)",
                    right: 0,
                    background: colors.cardBg,
                    border: `1px solid ${colors.cardBorder}`,
                    borderRadius: "10px",
                    boxShadow: "0 8px 24px rgba(0,0,0,0.25)",
                    minWidth: "220px",
                    zIndex: 9998,
                    overflow: "hidden",
                    padding: "0.5rem",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.4rem",
                  }}
                >
                  <span
                    style={{
                      fontSize: "0.58rem",
                      fontWeight: 700,
                      color: dupeError ? "#ef4444" : colors.textTertiary,
                      textTransform: "uppercase",
                      letterSpacing: "0.08em",
                    }}
                  >
                    {dupeLoading
                      ? "Loading duplicates..."
                      : dupeError
                        ? `Error: ${dupeError}`
                        : `${dupeCount} duplicate records found (entire dataset)`}
                  </span>

                  {/* Toggle: DTN / Reg No */}
                  <div style={{ display: "flex", gap: "0.3rem" }}>
                    {[
                      { value: "dtn", label: "By DTN" },
                      { value: "regNo", label: "By Reg No." },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => {
                          setDupeMode(opt.value);
                          setShowDupesOnly(false);
                        }}
                        style={{
                          flex: 1,
                          padding: "0.3rem",
                          fontSize: "0.65rem",
                          fontWeight: dupeMode === opt.value ? 700 : 400,
                          background:
                            dupeMode === opt.value
                              ? "linear-gradient(135deg,#f59e0b,#d97706)"
                              : colors.badgeBg,
                          color:
                            dupeMode === opt.value
                              ? "#fff"
                              : colors.textPrimary,
                          border: "none",
                          borderRadius: "6px",
                          cursor: "pointer",
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.4rem",
                      fontSize: "0.68rem",
                      color: colors.textPrimary,
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={showDupesOnly}
                      onChange={(e) => setShowDupesOnly(e.target.checked)}
                      style={{ accentColor: "#f59e0b", width: 14, height: 14 }}
                    />
                    Show duplicates only
                  </label>

                  {dupeData && dupeData.total_pages > 1 && (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        fontSize: "0.6rem",
                        color: colors.textTertiary,
                      }}
                    >
                      <button
                        onClick={() =>
                          fetchDuplicates(dupeMode, Math.max(1, dupePage - 1))
                        }
                        disabled={dupePage <= 1 || dupeLoading}
                        style={{
                          padding: "0.15rem 0.4rem",
                          background: "transparent",
                          border: `1px solid ${colors.cardBorder}`,
                          borderRadius: "4px",
                          cursor: dupePage <= 1 ? "not-allowed" : "pointer",
                          color: colors.textTertiary,
                        }}
                      >
                        ‹
                      </button>
                      <span>
                        Page {dupePage} / {dupeData.total_pages}
                      </span>
                      <button
                        onClick={() =>
                          fetchDuplicates(
                            dupeMode,
                            Math.min(dupeData.total_pages, dupePage + 1),
                          )
                        }
                        disabled={
                          dupePage >= dupeData.total_pages || dupeLoading
                        }
                        style={{
                          padding: "0.15rem 0.4rem",
                          background: "transparent",
                          border: `1px solid ${colors.cardBorder}`,
                          borderRadius: "4px",
                          cursor:
                            dupePage >= dupeData.total_pages
                              ? "not-allowed"
                              : "pointer",
                          color: colors.textTertiary,
                        }}
                      >
                        ›
                      </button>
                    </div>
                  )}

                  {/* Clear */}
                  <button
                    onClick={() => {
                      setDupeMode(null);
                      setShowDupesOnly(false);
                      setDupeData(null);
                      setDupeError(null);
                      setDupePage(1);
                    }}
                    style={{
                      padding: "0.3rem",
                      fontSize: "0.65rem",
                      background: "transparent",
                      border: `1px solid ${colors.cardBorder}`,
                      borderRadius: "6px",
                      color: colors.textTertiary,
                      cursor: "pointer",
                    }}
                  >
                    ✕ Clear
                  </button>
                </div>
              )}
            </div>

            {/* ── Double-click config button ── */}
            <div data-tour="aq-dblclick" style={{ position: "relative" }}>
              <button
                onClick={() => setShowDblClickConfig((v) => !v)}
                title="Configure double-click action"
                style={{
                  padding: "0.2rem 0.55rem",
                  background: showDblClickConfig
                    ? "#4CAF50"
                    : colors.inputBg || colors.badgeBg,
                  border: `1px solid ${showDblClickConfig ? "#4CAF50" : colors.cardBorder}`,
                  borderRadius: "6px",
                  color: showDblClickConfig ? "#fff" : colors.textTertiary,
                  fontSize: "0.65rem",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "0.35rem",
                  transition: "all 0.2s",
                }}
              >
                <span>⚙️</span>
                <span style={{ fontSize: "0.6rem" }}>
                  Double-click:{" "}
                  <strong>
                    {
                      DBL_CLICK_OPTIONS.find((o) => o.value === dblClickAction)
                        ?.icon
                    }
                  </strong>
                </span>
              </button>

              {showDblClickConfig && (
                <>
                  <div
                    onClick={() => setShowDblClickConfig(false)}
                    style={{ position: "fixed", inset: 0, zIndex: 9997 }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      top: "calc(100% + 6px)",
                      right: 0,
                      background: colors.cardBg,
                      border: `1px solid ${colors.cardBorder}`,
                      borderRadius: "10px",
                      boxShadow: "0 8px 24px rgba(0,0,0,0.25)",
                      minWidth: "210px",
                      zIndex: 9998,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        padding: "0.5rem 0.75rem",
                        fontSize: "0.58rem",
                        fontWeight: 700,
                        color: colors.textTertiary,
                        textTransform: "uppercase",
                        letterSpacing: "0.08em",
                        borderBottom: `1px solid ${colors.cardBorder}`,
                      }}
                    >
                      Double-click opens...
                    </div>
                    {DBL_CLICK_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => {
                          setDblClickAction(opt.value);
                          localStorage.setItem("dblClickAction", opt.value);
                          setShowDblClickConfig(false);
                        }}
                        style={{
                          width: "100%",
                          padding: "0.55rem 0.85rem",
                          background:
                            dblClickAction === opt.value
                              ? "#4CAF5018"
                              : "transparent",
                          border: "none",
                          borderTop: `1px solid ${colors.cardBorder}`,
                          color:
                            dblClickAction === opt.value
                              ? "#4CAF50"
                              : colors.textPrimary,
                          fontSize: "0.78rem",
                          textAlign: "left",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: "0.6rem",
                          fontWeight: dblClickAction === opt.value ? 700 : 400,
                          transition: "background 0.15s",
                        }}
                        onMouseEnter={(e) => {
                          if (dblClickAction !== opt.value)
                            e.currentTarget.style.background =
                              colors.tableRowHover;
                        }}
                        onMouseLeave={(e) => {
                          if (dblClickAction !== opt.value)
                            e.currentTarget.style.background = "transparent";
                        }}
                      >
                        <span>{opt.icon}</span>
                        <span>{opt.label}</span>
                        {dblClickAction === opt.value && (
                          <span
                            style={{ marginLeft: "auto", fontSize: "0.65rem" }}
                          >
                            ✓
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {showAppLogs && selectedRows.length > 0 && (
              <button
                onClick={() => setBulkCompleteModalRecords(selectedRecords)}
                style={{
                  padding: "0.35rem 0.7rem",
                  background: "linear-gradient(135deg,#dc2626,#b91c1c)",
                  border: "1px solid #991b1b",
                  borderRadius: "8px",
                  color: "#fff",
                  fontSize: "0.75rem",
                  fontWeight: "700",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "0.4rem",
                  boxShadow: "0 2px 8px rgba(220,38,38,0.40)",
                }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.boxShadow =
                    "0 4px 14px rgba(220,38,38,0.55)")
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.boxShadow =
                    "0 2px 8px rgba(220,38,38,0.40)")
                }
              >
                <span>🔒</span> Close Task (Final)
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    minWidth: "1.1rem",
                    height: "1.1rem",
                    padding: "0 0.25rem",
                    background: "rgba(255,255,255,0.20)",
                    borderRadius: 999,
                    fontSize: "0.65rem",
                    fontWeight: 800,
                  }}
                >
                  {selectedRows.length}
                </span>
              </button>
            )}

            {showAppLogs && selectedRows.length > 0 && (
              <button
                onClick={() => setBulkCancelModalRecords(selectedRecords)}
                style={{
                  padding: "0.35rem 0.7rem",
                  background: "linear-gradient(135deg,#f59e0b,#d97706)",
                  border: "1px solid #b45309",
                  borderRadius: "8px",
                  color: "#fff",
                  fontSize: "0.75rem",
                  fontWeight: "700",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "0.4rem",
                  boxShadow: "0 2px 8px rgba(217,119,6,0.40)",
                }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.boxShadow =
                    "0 4px 14px rgba(217,119,6,0.55)")
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.boxShadow =
                    "0 2px 8px rgba(217,119,6,0.40)")
                }
              >
                <span>🚫</span> Cancel Application
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    minWidth: "1.1rem",
                    height: "1.1rem",
                    padding: "0 0.25rem",
                    background: "rgba(255,255,255,0.20)",
                    borderRadius: 999,
                    fontSize: "0.65rem",
                    fontWeight: 800,
                  }}
                >
                  {selectedRows.length}
                </span>
              </button>
            )}

            {selectedRows.length > 0 && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.5rem",
                  padding: "0.4rem 0.85rem",
                  background: colors.badgeBg,
                  borderRadius: "8px",
                }}
              >
                <span
                  style={{
                    color: "#4CAF50",
                    fontSize: "0.75rem",
                    fontWeight: "600",
                  }}
                >
                  {selectedRows.length} selected
                </span>

                {isNotYetDeckedTab && (
                  <button
                    onClick={() => setBulkDeckModalRecords(selectedRecords)}
                    style={{
                      padding: "0.35rem 0.7rem",
                      background: "#4CAF50",
                      border: "none",
                      borderRadius: "6px",
                      color: "#fff",
                      fontSize: "0.75rem",
                      fontWeight: "600",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "0.4rem",
                      transition: "background 0.2s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#45a049")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "#4CAF50")
                    }
                  >
                    <span>🎯</span> Deck Applications
                  </button>
                )}

                <button
                  onClick={handleGenerateTransmittal}
                  style={{
                    padding: "0.35rem 0.7rem",
                    background: "linear-gradient(135deg,#1976d2,#1565c0)",
                    border: "none",
                    borderRadius: "6px",
                    color: "#fff",
                    fontSize: "0.75rem",
                    fontWeight: "600",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "0.4rem",
                    boxShadow: "0 2px 8px rgba(25,118,210,0.35)",
                    transition: "box-shadow 0.2s",
                  }}
                  onMouseEnter={(e) =>
                    (e.currentTarget.style.boxShadow =
                      "0 4px 14px rgba(25,118,210,0.5)")
                  }
                  onMouseLeave={(e) =>
                    (e.currentTarget.style.boxShadow =
                      "0 2px 8px rgba(25,118,210,0.35)")
                  }
                >
                  <span>📄</span>
                  Generate Transmittal
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      minWidth: "1.1rem",
                      height: "1.1rem",
                      padding: "0 0.25rem",
                      background: "rgba(255,255,255,0.25)",
                      borderRadius: 999,
                      fontSize: "0.65rem",
                      fontWeight: 800,
                    }}
                  >
                    {selectedRows.length}
                  </span>
                </button>

                <button
                  onClick={() => {
                    if (
                      confirm(`Delete ${selectedRows.length} selected records?`)
                    )
                      alert("Delete functionality not yet implemented");
                  }}
                  style={{
                    padding: "0.35rem 0.7rem",
                    background: "#ef4444",
                    border: "none",
                    borderRadius: "6px",
                    color: "#fff",
                    fontSize: "0.75rem",
                    fontWeight: "600",
                    cursor: "pointer",
                    transition: "background 0.2s",
                  }}
                  onMouseEnter={(e) =>
                    (e.currentTarget.style.background = "#dc2626")
                  }
                  onMouseLeave={(e) =>
                    (e.currentTarget.style.background = "#ef4444")
                  }
                >
                  Delete
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Processing Type Sub-Tabs */}
        {showSubTabs && (
          <div
            style={{
              display: "flex",
              borderBottom: `1px solid ${colors.cardBorder}`,
              paddingLeft: "0.75rem",
              overflowX: "auto",
              flexShrink: 120,
              background: colors.cardBg,
            }}
          >
            <button
              onClick={() => onProcessingTypeTabChange(null)}
              style={subTabStyle(processingTypeTab === null)}
            >
              <span>All</span>
              <span style={subTabBadgeStyle(processingTypeTab === null)}>
                {totalRecords}
              </span>
            </button>
            {availableProcessingTypes.map((pt) => (
              <button
                key={pt.value}
                onClick={() => onProcessingTypeTabChange(pt.value)}
                style={subTabStyle(processingTypeTab === pt.value)}
              >
                <span>{pt.value}</span>
                <span style={subTabBadgeStyle(processingTypeTab === pt.value)}>
                  {pt.count}
                </span>
              </button>
            ))}
          </div>
        )}

        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowX: "auto",
            overflowY: "auto",
            position: "relative",
          }}
        >
          {showDupesOnly && dupeLoading && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: darkMode
                  ? "rgba(0,0,0,0.55)"
                  : "rgba(255,255,255,0.75)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: "0.6rem",
                zIndex: 50,
              }}
            >
              <div
                style={{
                  width: 28,
                  height: 28,
                  border: `3px solid ${colors.cardBorder}`,
                  borderTopColor: "#f59e0b",
                  borderRadius: "50%",
                  animation: "dupe-spin 0.8s linear infinite",
                }}
              />
              <span
                style={{
                  fontSize: "0.7rem",
                  fontWeight: 600,
                  color: colors.textTertiary,
                }}
              >
                Loading duplicate records...
              </span>
              <style>
                {`@keyframes dupe-spin { to { transform: rotate(360deg); } }`}
              </style>
            </div>
          )}

          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              minWidth: "2000px",
            }}
          >
            <thead
              data-tour="aq-columns"
              style={{
                position: "sticky",
                top: 0,
                background: colors.tableBg,
                zIndex: 20,
              }}
            >
              <tr>
                <th
                  style={{
                    ...thStyle,
                    cursor: "default",
                    width: "60px",
                    position: "sticky",
                    left: 0,
                    background: colors.tableBg,
                    zIndex: 22,
                    boxShadow: "2px 0 4px rgba(0,0,0,0.15)",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={
                      data.length > 0 &&
                      data.every((r) => selectedRows.includes(r.id))
                    }
                    onChange={onSelectAll}
                    style={{
                      width: "16px",
                      height: "16px",
                      cursor: "pointer",
                      accentColor: "#4CAF50",
                    }}
                  />
                </th>
                <th
                  style={{
                    ...thStyle,
                    cursor: "default",
                    textAlign: "center",
                    width: "60px",
                    position: "sticky",
                    left: "50px",
                    background: colors.tableBg,
                    zIndex: 22,
                    boxShadow: "2px 0 4px rgba(0,0,0,0.15)",
                  }}
                >
                  #
                </th>
                {tableColumns.map((col) => (
                  <Fragment key={col.key}>
                    <th
                      onClick={() => handleSort(col.key)}
                      style={{
                        ...thStyle,
                        minWidth: col.width,
                        background: col.headerBg || colors.tableBg,
                        cursor:
                          col.key !== "statusTimeline" ? "pointer" : "default",
                        ...getFrozenThStyle(col),
                      }}
                      onMouseEnter={(e) => {
                        if (col.key !== "statusTimeline")
                          e.currentTarget.style.background = darkMode
                            ? "#1e1e1e"
                            : "#ebebeb";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background =
                          col.headerBg || colors.tableBg;
                      }}
                    >
                      <span
                        style={{ display: "inline-flex", alignItems: "center" }}
                      >
                        {col.label}
                        <SortIcon colKey={col.key} />
                      </span>
                    </th>
                    {col.key === "oldRsn" && (
                      <th
                        style={{
                          ...thStyle,
                          cursor: "default",
                          textAlign: "center",
                          width: "70px",
                          minWidth: "70px",
                        }}
                      >
                        Files
                      </th>
                    )}
                  </Fragment>
                ))}

                <th
                  style={{
                    ...thStyle,
                    cursor: "default",
                    textAlign: "center",
                    width: "80px",
                    position: "sticky",
                    right: 0,
                    background: colors.tableBg,
                    zIndex: 21,
                    boxShadow: "-4px 0 8px rgba(0,0,0,0.15)",
                  }}
                >
                  Actions
                </th>
              </tr>
            </thead>
            <tbody data-tour="aq-rows">
              {showDupesOnly && dupeLoading ? null : displayData.length ===
                0 ? (
                <tr>
                  <td
                    colSpan={tableColumns.length + 4}
                    style={{
                      padding: "2rem",
                      textAlign: "center",
                      color: colors.textTertiary,
                      fontSize: "0.75rem",
                    }}
                  >
                    {showDupesOnly
                      ? "No duplicate records found."
                      : "No records found."}
                  </td>
                </tr>
              ) : (
                displayData.map((row, index) => {
                  const isSelected = selectedRows.includes(row.id);

                  const isDupe = duplicateIds.has(row.mainDbId ?? row.id);

                  const rowBg = isSelected
                    ? "#4CAF5015"
                    : isDupe
                      ? darkMode
                        ? "#2d1a00"
                        : "#fff8e1"
                      : index % 2 === 0
                        ? colors.tableRowEven
                        : colors.tableRowOdd;

                  return (
                    <tr
                      key={row.id}
                      onDoubleClick={() => handleRowDoubleClick(row)}
                      onMouseMove={(e) => handleRowMouseMove(e, row)}
                      style={{
                        cursor: "pointer",
                        background: rowBg,
                        transition: "background 0.2s",
                        borderLeft: isSelected
                          ? "3px solid #4CAF50"
                          : isDupe
                            ? "3px solid #f59e0b"
                            : "3px solid transparent",
                      }}
                      onMouseEnter={(e) => {
                        if (!isSelected)
                          e.currentTarget.style.background =
                            colors.tableRowHover;
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = rowBg;
                        handleRowHoverEnd();
                      }}
                    >
                      <td
                        data-no-hover
                        style={{
                          padding: "0.65rem 0.85rem",
                          borderBottom: `1px solid ${colors.tableBorder}`,
                          position: "sticky",
                          left: 0,
                          background: rowBg,
                          zIndex: 10,
                          boxShadow: "2px 0 4px rgba(0,0,0,0.15)",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => onSelectRow(row.id)}
                          style={{
                            width: "16px",
                            height: "16px",
                            cursor: "pointer",
                            accentColor: "#4CAF50",
                          }}
                        />
                      </td>
                      <td
                        style={{
                          padding: "0.4rem 0.6rem",
                          fontSize: "0.65rem",
                          fontWeight: "700",
                          color: colors.textTertiary,
                          borderBottom: `1px solid ${colors.tableBorder}`,
                          textAlign: "center",
                          position: "sticky",
                          left: "50px",
                          background: rowBg,
                          zIndex: 10,
                          boxShadow: "2px 0 4px rgba(0,0,0,0.15)",
                        }}
                      >
                        {indexOfFirstRow + index}
                      </td>
                      {tableColumns.map((col) => (
                        <Fragment key={col.key}>
                          <td
                            style={{
                              ...tdStyle,
                              minWidth: col.width,
                              ...getFrozenTdStyle(col, rowBg),
                            }}
                          >
                            {renderCell(col, row)}
                          </td>
                          {col.key === "oldRsn" && (
                            <td
                              data-no-hover
                              style={{
                                ...tdStyle,
                                textAlign: "center",
                                minWidth: "70px",
                              }}
                            >
                              {fileCounts[String(row.dtn ?? "").trim()] > 0 && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setFilesRecord(row);
                                  }}
                                  title={`View ${fileCounts[String(row.dtn ?? "").trim()]} uploaded file(s)`}
                                  style={{
                                    position: "relative",
                                    width: 30,
                                    height: 30,
                                    display: "inline-flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    background: "transparent",
                                    border: `1px solid ${colors.cardBorder}`,
                                    borderRadius: 8,
                                    color: colors.textTertiary,
                                    cursor: "pointer",
                                    transition: "all 0.15s",
                                  }}
                                  onMouseEnter={(e) => {
                                    e.currentTarget.style.background =
                                      colors.tableRowHover;
                                    e.currentTarget.style.color =
                                      colors.textPrimary;
                                  }}
                                  onMouseLeave={(e) => {
                                    e.currentTarget.style.background =
                                      "transparent";
                                    e.currentTarget.style.color =
                                      colors.textTertiary;
                                  }}
                                >
                                  <FilesIcon size={16} />
                                  <span
                                    style={{
                                      position: "absolute",
                                      top: -6,
                                      right: -6,
                                      minWidth: 16,
                                      height: 16,
                                      padding: "0 4px",
                                      borderRadius: 999,
                                      background: "#6b7280",
                                      color: "#fff",
                                      fontSize: "0.55rem",
                                      fontWeight: 800,
                                      display: "flex",
                                      alignItems: "center",
                                      justifyContent: "center",
                                      border: `1.5px solid ${colors.cardBg}`,
                                    }}
                                  >
                                    {fileCounts[String(row.dtn ?? "").trim()]}
                                  </span>
                                </button>
                              )}
                            </td>
                          )}
                        </Fragment>
                      ))}

                      <td
                        data-no-hover
                        style={{
                          padding: "0.65rem 0.85rem",
                          borderBottom: `1px solid ${colors.tableBorder}`,
                          textAlign: "center",
                          position: "sticky",
                          right: 0,
                          background: rowBg,
                          zIndex: openMenuId === row.id ? 9999 : 9,
                          boxShadow: "-4px 0 8px rgba(0,0,0,0.15)",
                        }}
                      >
                        <div
                          style={{
                            position: "relative",
                            display: "inline-block",
                          }}
                        >
                          <button
                            data-tour="aq-row-actions"
                            onClick={(e) => handleMenuToggle(e, row.id)}
                            style={{
                              padding: "0.4rem",
                              background: "transparent",
                              border: `1px solid ${colors.cardBorder}`,
                              borderRadius: "6px",
                              color: colors.textPrimary,
                              cursor: "pointer",
                              width: "28px",
                              height: "28px",
                              transition: "all 0.2s ease",
                            }}
                          >
                            ⋮
                          </button>

                          {openMenuId === row.id && (
                            <>
                              <div
                                onClick={() => setOpenMenuId(null)}
                                style={{
                                  position: "fixed",
                                  top: 0,
                                  left: 0,
                                  right: 0,
                                  bottom: 0,
                                  zIndex: 9998,
                                }}
                              />
                              <div
                                style={{
                                  position: "fixed",
                                  top: `${menuPosition.top}px`,
                                  right: `${menuPosition.right}px`,
                                  left: "auto",
                                  background: colors.cardBg,
                                  border: `1px solid ${colors.cardBorder}`,
                                  borderRadius: "8px",
                                  boxShadow: "0 8px 24px rgba(0,0,0,0.3)",
                                  minWidth: "190px",
                                  zIndex: 9999,
                                  overflow: "visible",
                                }}
                              >
                                {isNotYetDeckedTab && (
                                  <button
                                    data-tour="aq-act-deck"
                                    onClick={() => handleOpenDeckModal(row)}
                                    style={{
                                      width: "100%",
                                      padding: "0.6rem 0.85rem",
                                      background: "transparent",
                                      border: "none",
                                      color: colors.textPrimary,
                                      fontSize: "0.78rem",
                                      textAlign: "left",
                                      cursor: "pointer",
                                      display: "flex",
                                      alignItems: "center",
                                      gap: "0.5rem",
                                      transition: "background 0.2s",
                                    }}
                                    onMouseEnter={(e) =>
                                      (e.currentTarget.style.background =
                                        colors.tableRowHover)
                                    }
                                    onMouseLeave={(e) =>
                                      (e.currentTarget.style.background =
                                        "transparent")
                                    }
                                  >
                                    <span>🎯</span>
                                    <span>Deck Application</span>
                                  </button>
                                )}
                                {showAppLogs && (
                                  <button
                                    data-tour="aq-act-applog"
                                    onClick={() => handleOpenAppLogs(row)}
                                    style={{
                                      width: "100%",
                                      padding: "0.6rem 0.85rem",
                                      background: "transparent",
                                      border: "none",
                                      color: colors.textPrimary,
                                      fontSize: "0.78rem",
                                      textAlign: "left",
                                      cursor: "pointer",
                                      display: "flex",
                                      alignItems: "center",
                                      gap: "0.5rem",
                                      transition: "background 0.2s",
                                    }}
                                    onMouseEnter={(e) =>
                                      (e.currentTarget.style.background =
                                        colors.tableRowHover)
                                    }
                                    onMouseLeave={(e) =>
                                      (e.currentTarget.style.background =
                                        "transparent")
                                    }
                                  >
                                    <span>📦</span>
                                    <span>Application Log</span>
                                  </button>
                                )}
                                {[
                                  {
                                    label: "Change Log",
                                    icon: "🕓",
                                    handler: () => handleOpenChangeLog(row),
                                    color: colors.textPrimary,
                                    hoverBg: colors.tableRowHover,
                                  },
                                  {
                                    label: "Application Information",
                                    icon: "👁️",
                                    handler: () => handleViewDetails(row),
                                    color: colors.textPrimary,
                                    hoverBg: colors.tableRowHover,
                                  },
                                  {
                                    label: "Doctrack Details",
                                    icon: "📋",
                                    handler: () => handleOpenDoctrackModal(row),
                                    color: colors.textPrimary,
                                    hoverBg: colors.tableRowHover,
                                  },

                                  {
                                    label: "Update Application Info",
                                    icon: "✏️",
                                    handler: () => handleEditClick(row),
                                    color: "#2196F3",
                                    hoverBg: "rgba(33,150,243,0.1)",
                                  },
                                  {
                                    label: "Update based on CPR",
                                    icon: "📜",
                                    handler: () => {
                                      setOpenMenuId(null);
                                      setCprUpdateRecord(row);
                                    },
                                    color: "#1976d2",
                                    hoverBg: "rgba(25,118,210,0.1)",
                                  },

                                  // {
                                  //   label: "Delete",
                                  //   icon: "🗑️",
                                  //   handler: () => {
                                  //     setOpenMenuId(null);
                                  //     if (
                                  //       confirm(
                                  //         `Delete record for DTN: ${row.dtn}?`,
                                  //       )
                                  //     )
                                  //       alert(
                                  //         "Delete functionality not yet implemented",
                                  //       );
                                  //   },
                                  //   color: "#ef4444",
                                  //   hoverBg: "#ef444410",
                                  // },
                                ].map((item, i) => (
                                  <button
                                    key={item.label}
                                    data-tour={`aq-act-${i}`}
                                    onClick={item.handler}
                                    style={{
                                      width: "100%",
                                      padding: "0.6rem 0.85rem",
                                      background: "transparent",
                                      border: "none",
                                      borderTop: `1px solid ${colors.tableBorder}`,
                                      color: item.color,
                                      fontSize: "0.78rem",
                                      textAlign: "left",
                                      cursor: "pointer",
                                      display: "flex",
                                      alignItems: "center",
                                      gap: "0.5rem",
                                      transition: "background 0.2s",
                                    }}
                                    onMouseEnter={(e) =>
                                      (e.currentTarget.style.background =
                                        item.hoverBg)
                                    }
                                    onMouseLeave={(e) =>
                                      (e.currentTarget.style.background =
                                        "transparent")
                                    }
                                  >
                                    <span>{item.icon}</span>
                                    <span>{item.label}</span>
                                  </button>
                                ))}
                              </div>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div
          data-tour="aq-pages"
          style={{
            flexShrink: 0,
            borderTop: `1px solid ${colors.tableBorder}`,
            background: colors.cardBg,
          }}
        >
          <TablePagination
            currentPage={currentPage}
            rowsPerPage={rowsPerPage}
            totalRecords={totalRecords}
            totalPages={totalPages}
            indexOfFirstRow={indexOfFirstRow}
            indexOfLastRow={indexOfLastRow}
            onPageChange={onPageChange}
            onRowsPerPageChange={onRowsPerPageChange}
            colors={colors}
          />
        </div>
      </div>

      {hoverCard && (
        <div
          style={{
            position: "fixed",
            top: Math.max(
              8,
              Math.min(hoverCard.y + 20, window.innerHeight - 420),
            ),
            // On the right half of the screen, open to the left of the cursor
            // so the popover never covers the Actions column
            left: Math.max(
              8,
              hoverCard.x > window.innerWidth / 2
                ? hoverCard.x - 340
                : Math.min(hoverCard.x + 20, window.innerWidth - 340),
            ),
            width: 320,
            background: colors.cardBg,
            border: `1px solid ${colors.cardBorder}`,
            borderRadius: 10,
            boxShadow: "0 8px 24px rgba(0,0,0,0.35)",
            padding: "0.65rem 0.8rem",
            zIndex: 10000,
            fontSize: "0.7rem",
            color: colors.textPrimary,
            maxHeight: 420,
            overflowY: "auto",
          }}
          onMouseEnter={cancelHoverHide}
          onMouseLeave={() => setHoverCard(null)}
        >
          {hoverCard.loading ? (
            <span style={{ color: colors.textTertiary }}>Loading…</span>
          ) : !hoverCard.data?.found ? (
            <span style={{ color: colors.textTertiary }}>
              No application logs yet
            </span>
          ) : (
            (() => {
              const visibleSteps = hoverCard.data.steps || [];
              const hiddenCount = 0;

              return (
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 8 }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: "0.58rem",
                      fontWeight: 700,
                      letterSpacing: "0.08em",
                      textTransform: "uppercase",
                      color: colors.textTertiary,
                    }}
                  >
                    <span>Application History</span>
                    <span style={{ color: "#10B981" }}>
                      Total: {formatHoverDays(hoverCard.data.total_days)}
                    </span>
                  </div>

                  {hiddenCount > 0 && (
                    <div style={{ color: colors.textTertiary }}>
                      + {hiddenCount} earlier step{hiddenCount > 1 ? "s" : ""}
                    </div>
                  )}

                  {visibleSteps.map((s, i) => (
                    <div
                      key={i}
                      style={{
                        borderTop:
                          i === 0 ? "none" : `1px solid ${colors.cardBorder}`,
                        paddingTop: i === 0 ? 0 : 6,
                        display: "flex",
                        flexDirection: "column",
                        gap: 2,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 6,
                        }}
                      >
                        <span style={{ fontWeight: 700, fontSize: "0.78rem" }}>
                          {s.step ?? "—"}
                        </span>
                        {s.is_current && (
                          <span
                            style={{
                              fontSize: "0.55rem",
                              fontWeight: 700,
                              padding: "1px 6px",
                              borderRadius: 99,
                              background: "rgba(245,158,11,0.15)",
                              color: "#f59e0b",
                            }}
                          >
                            CURRENT
                          </span>
                        )}
                      </div>

                      <div>
                        👤 <strong>{s.user ?? "—"}</strong>
                        {s.user_full_name && (
                          <span style={{ color: colors.textTertiary }}>
                            {" "}
                            ({s.user_full_name})
                          </span>
                        )}
                      </div>

                      <div
                        style={{
                          color: s.is_current ? "#f59e0b" : "#10B981",
                          fontWeight: 600,
                        }}
                      >
                        {s.is_current
                          ? `⏳ Started ${formatHoverDate(s.start_date)} · ${formatHoverDays(s.days_taken)} so far`
                          : `✓ Accomplished ${formatHoverDate(s.accomplished_date)} · ${formatHoverDays(s.days_taken)}`}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()
          )}
        </div>
      )}

      {deckModalRecord && (
        <DeckModal
          record={deckModalRecord}
          onClose={handleCloseDeckModal}
          onSuccess={handleDeckSuccess}
          colors={colors}
        />
      )}
      {evaluatorModalRecord && (
        <EvaluatorModal
          record={evaluatorModalRecord}
          onClose={handleCloseEvaluatorModal}
          onSuccess={handleEvaluationSuccess}
          colors={colors}
        />
      )}
      {doctrackModalRecord && (
        <DoctrackModal
          record={doctrackModalRecord}
          onClose={handleCloseDoctrackModal}
          colors={colors}
        />
      )}
      {selectedRowDetails && (
        <ViewDetailsModal
          record={selectedRowDetails}
          onClose={() => setSelectedRowDetails(null)}
          colors={colors}
          darkMode={darkMode}
        />
      )}
      {appLogsRecord && (
        <ApplicationLogsModal
          record={appLogsRecord}
          onClose={() => setAppLogsRecord(null)}
          colors={colors}
          darkMode={darkMode}
        />
      )}

      {changeLogRecord && (
        <ChangeLogModal
          record={changeLogRecord}
          onClose={() => setChangeLogRecord(null)}
          colors={colors}
          darkMode={darkMode}
        />
      )}
      {bulkDeckModalRecords && (
        <BulkDeckModal
          records={bulkDeckModalRecords}
          onClose={() => setBulkDeckModalRecords(null)}
          onSuccess={async () => {
            setBulkDeckModalRecords(null);
            if (onClearSelections) onClearSelections();
            if (onRefresh) await onRefresh();
          }}
          colors={colors}
        />
      )}

      {filesRecord && (
        <FilesPreviewModal
          record={filesRecord}
          onClose={() => setFilesRecord(null)}
          colors={colors}
        />
      )}

      {cprUpdateRecord && (
        <UpdateCPRModal
          record={cprUpdateRecord}
          onClose={() => setCprUpdateRecord(null)}
          onSuccess={async () => {
            setCprUpdateRecord(null);
            if (onRefresh) await onRefresh();
          }}
          colors={colors}
          darkMode={darkMode}
          updateUploadReport={updateUploadReport}
        />
      )}
      {bulkCompleteModalRecords && (
        <BulkCompleteModal
          selectedCount={bulkCompleteModalRecords.length}
          selectedDtns={bulkCompleteModalRecords.map((r) => r.dtn || r.id)}
          colors={colors}
          darkMode={darkMode}
          onClose={() => setBulkCompleteModalRecords(null)}
          onConfirm={async ({
            remarks,
            reason,
            dateReleased,
            typeDocReleased,
            cprApiEnabled,
            cprInsertSuccess,
            cprInsertError,
            cprSkippedByUser,
          }) => {
            const me = getCurrentUser();
            if (!me?.id) throw new Error("No logged-in user found.");

            const closedAt = new Date(
              Date.now() + 8 * 60 * 60 * 1000,
            ).toISOString();

            const mainDbIds = bulkCompleteModalRecords.map(
              (r) => r.mainDbId ?? r.id,
            );

            await closeTasksBulk({
              main_db_ids: mainDbIds,
              reason_for_closing: reason,
              remarks: remarks || null,
              date_released: dateReleased || null,
              type_doc_released: typeDocReleased || null,
              closed_by_user_id: me.id,
              closed_by_user_name: me.username,
              closed_at: closedAt,
              // ── CPR audit fields ──
              cpr_api_enabled: cprApiEnabled ?? null,
              cpr_insert_success: cprInsertSuccess ?? null,
              cpr_insert_error: cprInsertError ?? null,
              cpr_skipped_by_user: cprSkippedByUser ?? false,
            });

            const { updateUploadReport: updateReport } =
              await import("../../api/reports");

            let success = 0;
            let failed = 0;

            await Promise.allSettled(
              bulkCompleteModalRecords.map(async (row) => {
                try {
                  await updateReport(row.mainDbId ?? row.id, {
                    DB_APP_STATUS: "COMPLETED",
                    ...(dateReleased ? { DB_DATE_RELEASED: dateReleased } : {}),
                    ...(typeDocReleased
                      ? { DB_TYPE_DOC_RELEASED: typeDocReleased }
                      : {}),
                  });
                  success++;
                } catch (e) {
                  console.error(`updateReport failed for id ${row.id}:`, e);
                  failed++;
                }
              }),
            );

            return { success, failed };
          }}
          onDone={async () => {
            setBulkCompleteModalRecords(null);
            if (onClearSelections) onClearSelections();
            if (onRefresh) await onRefresh();
          }}
          currentUser={getCurrentUser()}
        />
      )}

      {bulkCancelModalRecords && (
        <BulkCancelModal
          selectedCount={bulkCancelModalRecords.length}
          selectedDtns={bulkCancelModalRecords.map((r) => r.dtn || r.id)}
          colors={colors}
          darkMode={darkMode}
          onClose={() => setBulkCancelModalRecords(null)}
          onConfirm={async ({ remarks, reason }) => {
            const me = getCurrentUser();
            if (!me?.id) throw new Error("No logged-in user found.");

            const closedAt = new Date(
              Date.now() + 8 * 60 * 60 * 1000,
            ).toISOString();

            const mainDbIds = bulkCancelModalRecords.map(
              (r) => r.mainDbId ?? r.id,
            );

            await closeTasksBulk({
              main_db_ids: mainDbIds,
              reason_for_closing: reason,
              remarks: remarks || null,
              closed_by_user_id: me.id,
              closed_by_user_name: me.username,
              closed_at: closedAt,
              cpr_api_enabled: null,
              cpr_insert_success: null,
              cpr_insert_error: null,
              cpr_skipped_by_user: false,
            });

            const { updateUploadReport: updateReport } =
              await import("../../api/reports");

            let success = 0;
            let failed = 0;

            await Promise.allSettled(
              bulkCancelModalRecords.map(async (row) => {
                try {
                  await updateReport(row.mainDbId ?? row.id, {
                    DB_APP_STATUS: "CANCELLED",
                  });
                  success++;
                } catch (e) {
                  console.error(`updateReport failed for id ${row.id}:`, e);
                  failed++;
                }
              }),
            );

            return { success, failed };
          }}
          onDone={async () => {
            setBulkCancelModalRecords(null);
            if (onClearSelections) onClearSelections();
            if (onRefresh) await onRefresh();
          }}
        />
      )}
    </>
  );
}

export default DataTable;
