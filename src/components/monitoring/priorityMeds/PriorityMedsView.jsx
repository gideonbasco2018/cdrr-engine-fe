import { useState, useEffect, useMemo } from "react";
import BreakdownPanel from "./BreakdownPanel";
import PriorityMedsRecordsModal from "./PriorityMedsRecordsModal";
import { exportPriorityMedsExcel } from "./exportPriorityMedsExcel";
import {
  getCancerMedsBreakdown,
  getRareDiseaseBreakdown,
  getFluVaccineBreakdown,
  getPneumococcalBreakdown,
  getTbMedsBreakdown,
  getHivMedsBreakdown,
  getEntryTypeOptions,
} from "../../../api/priority-meds";

const FB = "#1877F2";
const font =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

// Records with no entry type are counted as ORIGINAL by the backend
const DEFAULT_ENTRY_TYPES = ["ORIGINAL"];

const byType = {
  groupKey: "type",
  groupLabel: "Pharmaceutical Category",
  valueKey: "total_pending",
  valueLabel: "Total Pending",
};
const byCategory = {
  groupKey: "pharma_category",
  groupLabel: "Pharmaceutical Category",
  valueKey: "total_count",
  valueLabel: "Total Count",
};

const TABS = [
  {
    key: "cancer",
    label: "Cancer Meds",
    fetcher: getCancerMedsBreakdown,
    exportFilename: "cancer-meds-breakdown",
    ...byType,
  },
  {
    key: "rare-disease",
    label: "Rare Disease Meds",
    fetcher: getRareDiseaseBreakdown,
    exportFilename: "rare-disease-meds-breakdown",
    ...byType,
  },
  {
    key: "flu-vaccines",
    label: "Flu Vaccines",
    fetcher: getFluVaccineBreakdown,
    exportFilename: "flu-vaccine-breakdown",
    ...byCategory,
  },
  {
    key: "pneumococcal",
    label: "Pneumococcal Vaccines",
    fetcher: getPneumococcalBreakdown,
    exportFilename: "pneumococcal-breakdown",
    ...byCategory,
  },
  {
    key: "tb-meds",
    label: "TB Meds",
    fetcher: getTbMedsBreakdown,
    exportFilename: "tb-meds-breakdown",
    ...byCategory,
  },
  {
    key: "hiv-meds",
    label: "HIV Meds",
    fetcher: getHivMedsBreakdown,
    exportFilename: "hiv-meds-breakdown",
    ...byCategory,
  },
];

const pill = (active, ui) => ({
  padding: "7px 16px",
  borderRadius: 99,
  border: `1px solid ${active ? FB : ui.cardBorder}`,
  background: active ? `${FB}15` : "transparent",
  color: active ? FB : ui.textMuted,
  fontSize: "0.82rem",
  fontWeight: active ? 700 : 500,
  cursor: "pointer",
  fontFamily: font,
  whiteSpace: "nowrap",
});

function PriorityMedsView({ ui, darkMode }) {
  const [activeTab, setActiveTab] = useState("cancer");
  const [entryTypes, setEntryTypes] = useState(DEFAULT_ENTRY_TYPES);
  const [entryOptions, setEntryOptions] = useState(DEFAULT_ENTRY_TYPES);
  const [cache, setCache] = useState({});
  const [errors, setErrors] = useState({});
  const [recordsTarget, setRecordsTarget] = useState(null);
  const [exporting, setExporting] = useState(false);

  const activeTabConfig = TABS.find((t) => t.key === activeTab);
  const entryKey = [...entryTypes].sort().join(",");
  const dataKey = `${activeTab}|${entryKey}`;
  const activeData = cache[dataKey];

  useEffect(() => {
    getEntryTypeOptions()
      .then((res) =>
        setEntryOptions([
          ...new Set([...DEFAULT_ENTRY_TYPES, ...(res.entry_types ?? [])]),
        ]),
      )
      .catch((err) => console.error("Entry types fetch error:", err));
  }, []);

  useEffect(() => {
    if (cache[dataKey]) return;
    const load = async () => {
      setErrors((prev) => ({ ...prev, [dataKey]: null }));
      try {
        const data = await activeTabConfig.fetcher({
          entry_types: entryTypes,
        });
        setCache((prev) => ({ ...prev, [dataKey]: data }));
      } catch (err) {
        setErrors((prev) => ({ ...prev, [dataKey]: err.message }));
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataKey]);

  const toggleEntryType = (type) =>
    setEntryTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type],
    );

  const openRecords = () =>
    setRecordsTarget({
      title: `${activeTabConfig.label} — In-Progress Applications`,
      program: activeTab,
      exportFilename: activeTabConfig.exportFilename,
    });

  // Memoized so the inline table does not refetch on every parent render
  const inlineTarget = useMemo(
    () => ({
      title: `${activeTabConfig.label} — Pending Application Details`,
      program: activeTab,
      exportFilename: activeTabConfig.exportFilename,
    }),
    [activeTab, activeTabConfig],
  );

  // Counts used by the first sheet of the Excel export
  const exportSummary = {
    items: activeData?.items ?? [],
    groupKey: activeTabConfig.groupKey,
    groupLabel: activeTabConfig.groupLabel,
    valueKey: activeTabConfig.valueKey,
    valueLabel: activeTabConfig.valueLabel,
  };

  const handleExportExcel = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      await exportPriorityMedsExcel({
        program: activeTab,
        filename: activeTabConfig.exportFilename,
        summary: exportSummary,
        entryTypes,
      });
    } catch (err) {
      console.error("Export failed:", err);
      alert("Failed to export records.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 14,
        fontFamily: font,
      }}
    >
      {/* Tabs */}
      <div data-tour="pm-tabs" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key)}
            style={pill(activeTab === t.key, ui)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Entry type filter */}
      <div
        data-tour="pm-entry"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          flexWrap: "wrap",
        }}
      >
        <span
          style={{
            fontSize: "0.65rem",
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            color: ui.textMuted,
            marginRight: 4,
          }}
        >
          Entry Type
        </span>
        <button
          onClick={() => setEntryTypes([])}
          style={pill(entryTypes.length === 0, ui)}
        >
          All
        </button>
        {entryOptions.map((type) => (
          <button
            key={type}
            onClick={() => toggleEntryType(type)}
            title={
              type === "ORIGINAL"
                ? "Includes records with no entry type"
                : undefined
            }
            style={pill(entryTypes.includes(type), ui)}
          >
            {type}
          </button>
        ))}
      </div>

      <BreakdownPanel
        ui={ui}
        darkMode={darkMode}
        loading={!activeData && !errors[dataKey]}
        error={errors[dataKey]}
        items={activeData?.items}
        grandTotal={activeData?.grand_total ?? 0}
        groupKey={activeTabConfig.groupKey}
        groupLabel={activeTabConfig.groupLabel}
        valueKey={activeTabConfig.valueKey}
        valueLabel={activeTabConfig.valueLabel}
        onExportExcel={handleExportExcel}
        exporting={exporting}
        onTotalClick={openRecords}
      />

      {/* Record details below the chart */}
      {activeData?.grand_total > 0 && (
        <PriorityMedsRecordsModal
          key={dataKey}
          inline
          target={inlineTarget}
          summary={exportSummary}
          entryTypes={entryTypes}
          ui={ui}
          darkMode={darkMode}
        />
      )}

      {recordsTarget && (
        <PriorityMedsRecordsModal
          target={recordsTarget}
          summary={exportSummary}
          entryTypes={entryTypes}
          ui={ui}
          darkMode={darkMode}
          onClose={() => setRecordsTarget(null)}
        />
      )}
    </div>
  );
}

export default PriorityMedsView;
