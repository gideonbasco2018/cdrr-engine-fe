// src/components/fda/FDADataTable.jsx
import FDATableColumns from "./FDATableColumns";
import FDAActionDropdown from "./actions/FDAActionDropdown";

// ✅ MOVED OUTSIDE — stable component identity across re-renders
function SortIndicator({ colKey, sortConfig, colors }) {
  const isActive = sortConfig.key === colKey;
  return (
    <span
      style={{
        marginLeft: "0.3rem",
        fontSize: "0.6rem",
        color: isActive ? "#4CAF50" : colors.textTertiary,
        opacity: isActive ? 1 : 0.4,
      }}
    >
      {isActive ? (sortConfig.direction === "asc" ? "▲" : "▼") : "⇅"}
    </span>
  );
}

function FDADataTable({
  filteredData,
  columns,
  colors,
  currentPage,
  pageSize,
  loading,
  openDropdown,
  buttonRefs,
  activeTab,
  darkMode,
  currentUser,
  canEditDrug,
  toggleDropdown,
  handleViewDetails,
  handleEdit,
  handleCancelClick,
  handleViewHistory,
  isExpired,
  duplicateRegNums,
  sortConfig = { key: null, direction: "asc" },
  onSort = () => {},
  hasActiveColumnFilters = false,
  onClearColumnFilters = () => {},
  selectedIds = new Set(),
  onToggleRow = () => {},
  onToggleAll = () => {},
  readOnly = false,
  handleViewRow = () => {},
  isBlocked = false,
}) {
  const isDuplicateRecord = (drug) => {
    return (
      activeTab === "duplicates" &&
      duplicateRegNums &&
      duplicateRegNums.includes(drug.registration_number?.trim())
    );
  };

  if (filteredData.length === 0) {
    // The page overlay already shows a spinner
    if (isBlocked) return <div style={{ height: 160 }} />;

    return (
      <div
        style={{
          padding: "2.34rem 1.56rem",
          textAlign: "center",
          color: colors.textTertiary,
        }}
      >
        <div style={{ fontSize: "2.12rem", marginBottom: "0.75rem" }}>📋</div>
        <p style={{ fontSize: "0.81rem", marginBottom: "0.4rem" }}>
          {loading ? "Loading..." : "No data found"}
        </p>
        {!loading && (
          <p style={{ fontSize: "0.68rem", opacity: 0.7 }}>
            Try adjusting your filters or search terms
          </p>
        )}
      </div>
    );
  }

  return (
    <div
      style={{
        overflowX: "auto",
        overflowY: "auto",
        maxHeight: "calc(100vh - 270px)",
      }}
    >
      <table
        style={{
          width: "100%",
          borderCollapse: "separate",
          borderSpacing: 0,
          minWidth: "2400px",
        }}
      >
        <thead
          style={{
            position: "sticky",
            top: 0,
            zIndex: 20,
          }}
        >
          {/* ── Row 1: labels + sort ─────────────────────────── */}
          <tr>
            {/* ✅ NEW — select all checkbox */}
            <th
              style={{
                position: "sticky",
                left: 0,
                zIndex: 21,
                padding: "0.25rem 0.3rem",
                textAlign: "center",
                borderBottom: `1px solid ${colors.tableBorder}`,
                background: colors.tableBg,
                width: "36px",
                minWidth: "36px",
                maxWidth: "36px",
                boxShadow: "2px 0 5px rgba(0,0,0,0.1)",
              }}
            >
              <input
                type="checkbox"
                checked={
                  filteredData.length > 0 &&
                  filteredData.every((row) => selectedIds.has(row.id))
                }
                onChange={() => onToggleAll(filteredData.map((row) => row.id))}
                style={{
                  cursor: "pointer",
                  width: "13px",
                  height: "13px",
                  display: readOnly ? "none" : "inline-block",
                }}
              />
            </th>

            <th
              style={{
                position: "sticky",
                left: "36px",
                zIndex: 21,
                padding: "0.25rem 0.4rem",
                textAlign: "center",
                fontSize: "0.68rem",
                fontWeight: "600",
                color: colors.textTertiary,
                textTransform: "uppercase",
                letterSpacing: "0.04em",
                borderBottom: `1px solid ${colors.tableBorder}`,
                background: colors.tableBg,
                width: "48px",
                boxShadow: "2px 0 5px rgba(0,0,0,0.1)",
                minWidth: "48px",
                maxWidth: "48px",
              }}
            >
              #
            </th>

            <th
              onClick={() => onSort("registration_number")}
              style={{
                position: "sticky",
                left: "84px",
                zIndex: 21,
                padding: "0.25rem 0.4rem",
                textAlign: "left",
                fontSize: "0.68rem",
                fontWeight: "600",
                color: colors.textTertiary,
                textTransform: "uppercase",
                letterSpacing: "0.04em",
                borderBottom: `1px solid ${colors.tableBorder}`,
                background: colors.tableBg,
                boxShadow: "2px 0 5px rgba(0,0,0,0.1)",
                width: "150px",
                minWidth: "150px",
                maxWidth: "150px",
                cursor: "pointer",
                userSelect: "none",
              }}
            >
              Registration No.
              <SortIndicator
                colKey="registration_number"
                sortConfig={sortConfig}
                colors={colors}
              />
            </th>

            {columns.map((col) => (
              <th
                key={col.key}
                onClick={() => onSort(col.key)}
                style={{
                  padding: "0.25rem 0.4rem",
                  textAlign: "left",
                  fontSize: "0.68rem",
                  fontWeight: "600",
                  color: colors.textTertiary,
                  textTransform: "uppercase",
                  letterSpacing: "0.04em",
                  borderBottom: `1px solid ${colors.tableBorder}`,
                  background: colors.tableBg,
                  minWidth: col.width,
                  whiteSpace: "nowrap",
                  cursor: "pointer",
                  userSelect: "none",
                }}
              >
                {col.label}
                <SortIndicator
                  colKey={col.key}
                  sortConfig={sortConfig}
                  colors={colors}
                />
              </th>
            ))}

            <th
              style={{
                position: "sticky",
                right: 0,
                zIndex: 21,
                padding: "0.25rem 0.4rem",
                textAlign: "center",
                fontSize: "0.68rem",
                fontWeight: "600",
                color: colors.textTertiary,
                textTransform: "uppercase",
                letterSpacing: "0.04em",
                borderBottom: `1px solid ${colors.tableBorder}`,
                background: colors.tableBg,
                width: "80px",
                boxShadow: "-2px 0 5px rgba(0,0,0,0.1)",
              }}
            >
              Actions
            </th>
          </tr>
        </thead>
        <tbody>
          {filteredData.map((row, index) => {
            const isDuplicate = isDuplicateRecord(row);
            const isExpiredRow = isExpired(row.expiry_date);
            const isCanceled = row.is_canceled === "Y";

            let rowBg;
            if (isCanceled) {
              rowBg = darkMode
                ? "rgba(244, 67, 54, 0.15)"
                : "rgba(244, 67, 54, 0.08)";
            } else if (isDuplicate) {
              rowBg = darkMode
                ? "rgba(233, 30, 99, 0.15)"
                : "rgba(233, 30, 99, 0.08)";
            } else if (isExpiredRow && activeTab === "expired") {
              rowBg = darkMode
                ? "rgba(255, 152, 0, 0.1)"
                : "rgba(255, 152, 0, 0.05)";
            } else {
              rowBg =
                index % 2 === 0 ? colors.tableRowEven : colors.tableRowOdd;
            }

            return (
              <tr
                key={row.id}
                style={{
                  background: rowBg,
                  transition: "background 0.2s",
                  borderLeft: isCanceled
                    ? "3px solid #f44336"
                    : isDuplicate
                      ? "3px solid #E91E63"
                      : "3px solid transparent",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = colors.tableRowHover;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = rowBg;
                }}
              >
                {/* ✅ NEW — row checkbox */}
                <td
                  style={{
                    position: "sticky",
                    left: 0,
                    zIndex: 10,
                    padding: "0.2rem 0.3rem",
                    borderBottom: `1px solid ${colors.tableBorder}`,
                    textAlign: "center",
                    background: rowBg,
                    boxShadow: "2px 0 5px rgba(0,0,0,0.05)",
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.has(row.id)}
                    onChange={() => onToggleRow(row.id)}
                    style={{
                      cursor: "pointer",
                      width: "13px",
                      height: "13px",
                      display: readOnly ? "none" : "inline-block",
                    }}
                  />
                </td>

                {/* Frozen: # */}
                <td
                  style={{
                    position: "sticky",
                    left: "36px",
                    zIndex: 10,
                    padding: "0.2rem 0.4rem",
                    fontSize: "0.64rem",
                    fontWeight: "700",
                    color: colors.textTertiary,
                    borderBottom: `1px solid ${colors.tableBorder}`,
                    textAlign: "center",
                    background: rowBg,
                    boxShadow: "2px 0 5px rgba(0,0,0,0.05)",
                  }}
                >
                  {(currentPage - 1) * pageSize + index + 1}
                </td>

                {/* Frozen: Registration Number */}
                <td
                  style={{
                    position: "sticky",
                    left: "84px",
                    zIndex: 10,
                    padding: "0.2rem 0.4rem",
                    fontSize: "0.65rem",
                    fontWeight: isDuplicate || isCanceled ? "700" : "600",
                    color: isCanceled
                      ? "#f44336"
                      : isDuplicate
                        ? "#E91E63"
                        : colors.textPrimary,
                    borderBottom: `1px solid ${colors.tableBorder}`,
                    background: rowBg,
                    boxShadow: "2px 0 5px rgba(0,0,0,0.05)",
                  }}
                >
                  {row.registration_number || "N/A"}
                  {isCanceled && (
                    <span
                      style={{
                        marginLeft: "0.4rem",
                        background: "#f44336",
                        color: "#fff",
                        padding: "0.2rem 0.31rem",
                        borderRadius: "3px",
                        fontSize: "0.62rem",
                        fontWeight: "600",
                        textTransform: "uppercase",
                      }}
                    >
                      Canceled
                    </span>
                  )}
                  {isDuplicate && !isCanceled && (
                    <span
                      style={{
                        marginLeft: "0.4rem",
                        background: "#E91E63",
                        color: "#fff",
                        padding: "0.2rem 0.31rem",
                        borderRadius: "3px",
                        fontSize: "0.62rem",
                        fontWeight: "600",
                        textTransform: "uppercase",
                      }}
                    >
                      Duplicate
                    </span>
                  )}
                </td>

                {/* Regular Columns */}
                <FDATableColumns
                  row={row}
                  columns={columns}
                  colors={colors}
                  isExpired={isExpired}
                />

                {/* Frozen: Actions */}
                <td
                  style={{
                    position: "sticky",
                    right: 0,
                    zIndex: 10,
                    padding: "0.2rem 0.4rem",
                    borderBottom: `1px solid ${colors.tableBorder}`,
                    textAlign: "center",
                    background: rowBg,
                    boxShadow: "-2px 0 5px rgba(0,0,0,0.05)",
                  }}
                >
                  {readOnly && (
                    <button
                      type="button"
                      title="View details"
                      onClick={() => handleViewRow(row)}
                      style={{
                        background: "transparent",
                        border: "none",
                        cursor: "pointer",
                      }}
                    >
                      👁️
                    </button>
                  )}
                  <div
                    style={{
                      position: "relative",
                      display: readOnly ? "none" : "inline-block",
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      ref={(el) => {
                        if (el) buttonRefs.current[row.id] = el;
                      }}
                      onClick={() => toggleDropdown(row.id)}
                      disabled={loading}
                      style={{
                        padding: "0.23rem 0.39rem",
                        background: "transparent",
                        border: "none",
                        cursor: loading ? "not-allowed" : "pointer",
                        fontSize: "0.94rem",
                        color: colors.textPrimary,
                        opacity: loading ? 0.5 : 1,
                      }}
                    >
                      ⋮
                    </button>

                    <FDAActionDropdown
                      isOpen={openDropdown === row.id}
                      onClose={() => toggleDropdown(null)}
                      onViewDetails={() => handleViewDetails(row.id)}
                      onViewHistory={() => handleViewHistory(row)}
                      onEdit={() => handleEdit(row.id)}
                      onCancel={() =>
                        handleCancelClick(
                          row.id,
                          row.brand_name || row.generic_name,
                          isCanceled,
                        )
                      }
                      drugName={row.brand_name || row.generic_name}
                      isCanceled={isCanceled}
                      activeTab={activeTab}
                      darkMode={darkMode}
                      buttonRef={buttonRefs.current[row.id]}
                      currentUser={currentUser}
                      uploadedBy={row.uploaded_by}
                      canEdit={canEditDrug(row)}
                    />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default FDADataTable;
