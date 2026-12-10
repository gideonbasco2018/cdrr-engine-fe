import * as XLSX from "xlsx";
import { getPriorityMedsRecords } from "../../../api/priority-meds";

const EXPORT_PAGE_SIZE = 500;

async function fetchAllRecords(params) {
  let all = [];
  let total = 0;
  let page = 1;
  do {
    const res = await getPriorityMedsRecords({
      ...params,
      page,
      page_size: EXPORT_PAGE_SIZE,
    });
    const data = res.data ?? [];
    if (!data.length) break;
    all = all.concat(data);
    total = res.total ?? 0;
    page += 1;
  } while (all.length < total);
  return all;
}

// Use the breakdown table when unfiltered, otherwise count the filtered records
function buildSummary(records, summary, filtered) {
  if (!filtered && summary?.items?.length) {
    return {
      header: [summary.groupLabel, "Generic Name", summary.valueLabel],
      rows: summary.items.map((row) => [
        row[summary.groupKey] ?? "",
        row.generic_name ?? "",
        Number(row[summary.valueKey]) || 0,
      ]),
      widths: [50, 60, 14],
    };
  }

  const counts = new Map();
  records.forEach((r) => {
    const name = r.generic_name?.trim() || "Unspecified";
    counts.set(name, (counts.get(name) ?? 0) + 1);
  });
  return {
    header: ["Generic Name", "Total Count"],
    rows: [...counts].sort((a, b) => b[1] - a[1]),
    widths: [60, 14],
  };
}

function makeSheet(data, widths) {
  const sheet = XLSX.utils.aoa_to_sheet(data);
  sheet["!cols"] = widths.map((wch) => ({ wch }));
  return sheet;
}

export async function exportPriorityMedsExcel({
  program,
  filename = "priority-meds",
  summary,
  search,
  genericNames,
  entryTypes,
}) {
  const records = await fetchAllRecords({
    program,
    entry_types: entryTypes,
    search: search || undefined,
    generic_names: genericNames?.length ? genericNames : undefined,
  });

  const filtered = !!search || !!genericNames?.length;
  const { header, rows, widths } = buildSummary(records, summary, filtered);

  const grandTotal = rows.reduce((sum, row) => sum + row[row.length - 1], 0);
  const totalRow = header.map((_, i) => {
    if (i === 0) return "TOTAL";
    return i === header.length - 1 ? grandTotal : "";
  });

  const details = [
    ["#", "DTN", "Generic Name", "Brand Name"],
    ...records.map((r, i) => [
      i + 1,
      r.dtn ?? "",
      r.generic_name ?? "",
      r.brand_name ?? "",
    ]),
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    makeSheet([header, ...rows, totalRow], widths),
    "Summary",
  );
  XLSX.utils.book_append_sheet(
    wb,
    makeSheet(details, [6, 18, 60, 40]),
    "Pending Details",
  );

  const today = new Date().toLocaleDateString("en-CA");
  XLSX.writeFile(wb, `${filename}-${today}.xlsx`);
}