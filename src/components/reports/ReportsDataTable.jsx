// FILE: src/components/reports/ReportsDataTable.jsx
import { useState, useEffect, useRef } from "react";
import { tableColumns } from "./tableColumns";
import TablePagination from "./TablePagination";
import ViewDetailsModal from "./actions/ViewDetailsModal";
import DoctrackModal from "./actions/DoctrackModal";
import ApplicationLogsModal from "../tasks/ApplicationLogsModal";
import ChangeLogModal from "../tasks/ChangeLogModal";
import { getHoverSummary } from "../../api/application-logs";

const COLUMN_DB_KEY_MAP = {
  dtn: "DB_DTN",
  estCat: "DB_EST_CAT",
  ltoCompany: "DB_EST_LTO_COMP",
  ltoAddress: "DB_EST_LTO_ADD",
  email: "DB_EST_EADD",
  tin: "DB_EST_TIN",
  contactNo: "DB_EST_CONTACT_NO",
  ltoNo: "DB_EST_LTO_NO",
  validity: "DB_EST_VALIDITY",
  prodBrName: "DB_PROD_BR_NAME",
  prodGenName: "DB_PROD_GEN_NAME",
  dosageStrength: "DB_PROD_DOS_STR",
  dosageForm: "DB_PROD_DOS_FORM",
  prescription: "DB_PROD_CLASS_PRESCRIP",
  essentialDrug: "DB_PROD_ESS_DRUG_LIST",
  pharmaCategory: "DB_PROD_PHARMA_CAT",
  manufacturer: "DB_PROD_MANU",
  manufacturerAddress: "DB_PROD_MANU_ADD",
  manufacturerCountry: "DB_PROD_MANU_COUNTRY",
  trader: "DB_PROD_TRADER",
  traderCountry: "DB_PROD_TRADER_COUNTRY",
  importer: "DB_PROD_IMPORTER",
  importerCountry: "DB_PROD_IMPORTER_COUNTRY",
  distributor: "DB_PROD_DISTRI",
  distributorCountry: "DB_PROD_DISTRI_COUNTRY",
  shelfLife: "DB_PROD_DISTRI_SHELF_LIFE",
  packaging: "DB_PACKAGING",
  expiryDate: "DB_EXPIRY_DATE",
  regNo: "DB_REG_NO",
  appType: "DB_APP_TYPE",
  motherAppType: "DB_MOTHER_APP_TYPE",
  oldRsn: "DB_OLD_RSN",
  productCategory: "DB_PROD_CAT",
  fee: "DB_FEE",
  total: "DB_TOTAL",
  orNo: "DB_OR_NO",
  dateIssued: "DB_DATE_ISSUED",
  dateReceivedFdac: "DB_DATE_RECEIVED_FDAC",
  dateReceivedCent: "DB_DATE_RECEIVED_CENT",
  mo: "DB_MO",
  deckingSched: "DB_DECKING_SCHED",
  eval: "DB_EVAL",
  dateDeck: "DB_DATE_DECK",
  remarks1: "DB_REMARKS_1",
  dateRemarks: "DB_DATE_REMARKS",
  class: "DB_CLASS",
  dateReleased: "DB_DATE_RELEASED",
  typeDocReleased: "DB_TYPE_DOC_RELEASED",
  appStatus: "DB_APP_STATUS",
  uploadedBy: "DB_USER_UPLOADER",
  uploadedAt: "DB_DATE_EXCEL_UPLOAD",
  dbTimelineCitizenCharter: "DB_TIMELINE_CITIZEN_CHARTER",
  processingType: "DB_PROCESSING_TYPE",
};

function ReportsDataTable({
  data,
  selectedRows,
  onSelectRow,
  onSelectAll,
  currentPage,
  rowsPerPage,
  totalRecords,
  totalPages,
  onPageChange,
  onRowsPerPageChange,
  colors,
  indexOfFirstRow,
  indexOfLastRow,
  onSort,
  sortBy,
  sortOrder,
  darkMode,
}) {
  const [openMenuId, setOpenMenuId] = useState(null);
  const [selectedRowDetails, setSelectedRowDetails] = useState(null);
  const [doctrackModalRecord, setDoctrackModalRecord] = useState(null);
  const [appLogsModalRecord, setAppLogsModalRecord] = useState(null);
  const [menuPosition, setMenuPosition] = useState({ top: 0, right: 20 });
  const [changeLogRecord, setChangeLogRecord] = useState(null);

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

  // Hide over the Actions cell, and (re)start when back on a normal cell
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

  // Clear the cache whenever the table data changes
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

  const getDbKey = (colKey) => COLUMN_DB_KEY_MAP[colKey] || colKey;

  const handleSort = (colKey) => {
    if (!onSort) return;
    const dbKey = getDbKey(colKey);
    if (colKey === "statusTimeline") return;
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
            fontSize: "0.42rem",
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
        <span style={{ color: colors.textTertiary, fontSize: "0.72rem" }}>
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
          fontSize: "0.72rem",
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
    if (!value || value === "N/A") {
      return (
        <span
          style={{
            padding: "0.25rem 0.6rem",
            background: darkMode
              ? "rgba(255,255,255,0.06)"
              : "rgba(0,0,0,0.06)",
            color: colors.textTertiary,
            borderRadius: "6px",
            fontSize: "0.72rem",
            fontWeight: "500",
            display: "inline-flex",
            alignItems: "center",
            whiteSpace: "nowrap",
          }}
        >
          Regular
        </span>
      );
    }
    return (
      <span
        style={{
          padding: "0.25rem 0.6rem",
          background: "linear-gradient(135deg,#2196F3,#1976D2)",
          color: "#fff",
          borderRadius: "6px",
          fontSize: "0.72rem",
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
    clearTimeout(hoverTimer.current);
    hoverRowId.current = null;
    setHoverCard(null);
    if (openMenuId === rowId) {
      setOpenMenuId(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const dropdownHeight = 170; // smaller here, only 4 items
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow < dropdownHeight
        ? rect.bottom - dropdownHeight
        : rect.bottom + 4;
    const right = window.innerWidth - rect.right;
    setMenuPosition({ top, right });
    setOpenMenuId(rowId);
  };

  const handleViewDetails = (row) => {
    setOpenMenuId(null);
    setSelectedRowDetails(row);
  };
  const handleOpenDoctrackModal = (row) => {
    setOpenMenuId(null);
    setDoctrackModalRecord(row);
  };
  const handleOpenAppLogsModal = (row) => {
    setOpenMenuId(null);
    setAppLogsModalRecord(row);
  };

  const handleOpenChangeLog = (row) => {
    setOpenMenuId(null);
    setChangeLogRecord({ ...row, mainDbId: row.mainDbId ?? row.id });
  };

  const handleCloseDetailsModal = () => setSelectedRowDetails(null);
  const handleCloseDoctrackModal = () => setDoctrackModalRecord(null);

  const renderDTN = (dtn) => (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "0.3rem 0.7rem",
        background: "linear-gradient(135deg,#8b5cf6,#7c3aed)",
        color: "#fff",
        borderRadius: "8px",
        fontSize: "0.72rem",
        fontWeight: "700",
        letterSpacing: "0.5px",
        boxShadow: "0 2px 8px rgba(139,92,246,0.3)",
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
        fontSize: "0.72rem",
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
        fontSize: "0.72rem",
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
          fontSize: "0.72rem",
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
          fontSize: "0.50rem",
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

  const activeSortLabel = (() => {
    const entry = Object.entries(COLUMN_DB_KEY_MAP).find(
      ([, dbKey]) => dbKey === sortBy,
    );
    if (!entry) return sortBy;
    const col = tableColumns.find((c) => c.key === entry[0]);
    return col?.label || sortBy;
  })();

  const renderCell = (col, row) => {
    switch (col.key) {
      case "dtn":
        return (
          <span
            style={{
              fontSize: "0.65rem",
              color: colors.tableText,
              fontWeight: 600,
            }}
          >
            {row[col.key] || "N/A"}
          </span>
        );
      case "processingType":
        return (
          <span style={{ fontSize: "0.65rem", color: colors.tableText }}>
            {row[col.key] || "Regular"}
          </span>
        );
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

  const thBase = {
    padding: "0.45rem 0.6rem",
    fontSize: "0.55rem",
    fontWeight: "600",
    color: colors.textTertiary,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    borderBottom: `1px solid ${colors.tableBorder}`,
    whiteSpace: "nowrap",
    background: colors.tableBg,
    userSelect: "none",
    transition: "background 0.15s",
  };

  const tdBase = {
    padding: "0.4rem 0.6rem",
    fontSize: "0.68rem",
    color: colors.tableText,
    borderBottom: `1px solid ${colors.tableBorder}`,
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
          height: "100%",
          minHeight: 0,
        }}
      >
        {/* Header */}
        <div
          data-tour="rp-head"
          style={{
            padding: "0.45rem 0.85rem",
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
                fontSize: "0.7rem",
                fontWeight: "600",
                color: colors.textPrimary,
                margin: 0,
              }}
            >
              Reports Data
            </h3>
            <span
              style={{
                padding: "0.2rem 0.6rem",
                background: colors.badgeBg,
                borderRadius: "12px",
                fontSize: "0.55rem",
                color: colors.textTertiary,
                fontWeight: "600",
              }}
            >
              {totalRecords} total records
            </span>
          </div>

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
        </div>

        {/* Scrollable Table */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowX: "auto",
            overflowY: "auto",
          }}
        >
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              minWidth: "2000px",
            }}
          >
            <thead
              data-tour="rp-columns"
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
                    ...thBase,
                    cursor: "default",
                    textAlign: "center",
                    width: "40px",
                    minWidth: "40px",
                    position: "sticky",
                    left: 0,
                    background: colors.tableBg,
                    zIndex: 22,
                    boxShadow: "2px 0 4px rgba(0,0,0,0.15)",
                  }}
                >
                  #
                </th>
                {tableColumns.map((col) => (
                  <th
                    key={col.key}
                    onClick={() => handleSort(col.key)}
                    style={{
                      ...thBase,
                      textAlign: "left",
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
                ))}
                <th
                  style={{
                    ...thBase,
                    cursor: "default",
                    textAlign: "center",
                    width: "60px",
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

            <tbody data-tour="rp-rows">
              {data.map((row, index) => {
                const rowBg =
                  index % 2 === 0 ? colors.tableRowEven : colors.tableRowOdd;
                return (
                  <tr
                    key={row.id}
                    style={{ background: rowBg, transition: "background 0.2s" }}
                    onMouseMove={(e) => handleRowMouseMove(e, row)}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = colors.tableRowHover)
                    }
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = rowBg;
                      handleRowHoverEnd();
                    }}
                  >
                    <td
                      style={{
                        ...tdBase,
                        fontWeight: "700",
                        color: colors.textTertiary,
                        textAlign: "center",
                        whiteSpace: "nowrap",
                        width: "40px",
                        minWidth: "40px",
                        position: "sticky",
                        left: 0,
                        background: rowBg,
                        zIndex: 10,
                        boxShadow: "2px 0 4px rgba(0,0,0,0.15)",
                      }}
                    >
                      {indexOfFirstRow + index}
                    </td>

                    {tableColumns.map((col) => (
                      <td
                        key={col.key}
                        style={{
                          ...tdBase,
                          whiteSpace: "normal",
                          wordBreak: "break-word",
                          minWidth: col.width,
                          ...getFrozenTdStyle(col, rowBg),
                        }}
                      >
                        {renderCell(col, row)}
                      </td>
                    ))}

                    <td
                      data-no-hover
                      style={{
                        ...tdBase,
                        textAlign: "center",
                        whiteSpace: "nowrap",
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
                          data-tour="rp-row-actions"
                          onClick={(e) => handleMenuToggle(e, row.id)}
                          style={{
                            padding: "0.4rem",
                            background: "transparent",
                            border: `1px solid ${colors.cardBorder}`,
                            borderRadius: "6px",
                            color: colors.textPrimary,
                            cursor: "pointer",
                            width: "24px",
                            height: "24px",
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
                                top: `${menuPosition.top}px`, // ✅
                                right: `${menuPosition.right}px`, // ✅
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
                              {[
                                {
                                  label: "Application Logs",
                                  icon: "📦",
                                  handler: () => handleOpenAppLogsModal(row),
                                },
                                {
                                  label: "Application Information",
                                  icon: "👁️",
                                  handler: () => handleViewDetails(row),
                                },
                                {
                                  label: "Change Log", // ✅ DAGDAG
                                  icon: "🕓",
                                  handler: () => handleOpenChangeLog(row),
                                },
                                {
                                  label: "View Doctrack Details",
                                  icon: "📋",
                                  handler: () => handleOpenDoctrackModal(row),
                                },
                              ].map((item, i) => (
                                <button
                                  key={item.label}
                                  data-tour={`rp-act-${i}`}
                                  onClick={item.handler}
                                  style={{
                                    width: "100%",
                                    padding: "0.6rem 0.85rem",
                                    background: "transparent",
                                    border: "none",
                                    borderTop:
                                      i > 0
                                        ? `1px solid ${colors.tableBorder}`
                                        : "none",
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
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div
          data-tour="rp-pages"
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

      {/* Modals */}
      {appLogsModalRecord && (
        <ApplicationLogsModal
          record={appLogsModalRecord}
          onClose={() => setAppLogsModalRecord(null)}
          colors={colors}
          darkMode={darkMode}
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
          onClose={handleCloseDetailsModal}
          colors={colors}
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
    </>
  );
}

export default ReportsDataTable;
