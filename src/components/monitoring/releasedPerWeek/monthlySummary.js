// Builds the monthly "Applications Released" summary and writes it to Excel.
// The preview and the Excel file both use the same model, so they always match.

const NO_LEAD = "No team lead";
export const BLANK_GROUP = "BLANK";

const DAY_MS = 864e5;

const pad = (n) => String(n).padStart(2, "0");
const isoOf = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const mondayOf = (d) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));

// Number of weeks to request from the API to reach the first day of the month
export const weeksNeeded = (year, month) =>
  Math.round(
    (mondayOf(new Date()) - mondayOf(new Date(year, month, 1))) / (7 * DAY_MS),
  ) + 1;

// Working weeks (Mon-Fri) of a month, clipped to the month.
// Weekend releases are counted in the week they belong to.
export function monthWeeks(year, month) {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const mon = first.toLocaleDateString("en-US", { month: "short" });
  const weeks = [];
  let carryFrom = null; // weekend days before the first working day

  for (let s = mondayOf(first); s <= last; s.setDate(s.getDate() + 7)) {
    const fri = new Date(s.getFullYear(), s.getMonth(), s.getDate() + 4);
    const sun = new Date(s.getFullYear(), s.getMonth(), s.getDate() + 6);
    const from = s < first ? first : new Date(s);
    const to = sun > last ? last : sun;
    if (fri < first) {
      carryFrom = from;
      continue;
    }
    const labelTo = fri > last ? last : fri;
    const range =
      from.getDate() === labelTo.getDate()
        ? `${from.getDate()}`
        : `${from.getDate()}-${labelTo.getDate()}`;
    weeks.push({
      label: `Week ${weeks.length + 1}`,
      range: `(${mon} ${range})`,
      from: isoOf(carryFrom || from),
      to: isoOf(to),
      future: from > new Date(),
    });
    carryFrom = null;
  }
  return weeks;
}

// Evaluators are listed even with zero releases. Supervisors, statisticians
// and the Safety & Efficacy unit appear only when they have releases.
const isListedEvaluator = (m) =>
  !/supervisor|statistician/i.test(m.lead_role || "") &&
  !/safety\s*&\s*efficacy/i.test(m.unit_name || "");

// One entry per user. A user can have several active assignments:
// the evaluator assignment wins, then the latest one.
function assignmentByUser(members) {
  const score = (m) =>
    `${isListedEvaluator(m) ? 1 : 0}|${String(m.assigned_at || "")}`;
  const map = new Map();
  for (const m of members) {
    const prev = map.get(m.member_user_id);
    if (!prev || score(m) > score(prev)) map.set(m.member_user_id, m);
  }
  return map;
}

// members = response of getAllTeams(); the team lead is the supervisor
export function buildSummary(rows, members, year, month) {
  const weeks = monthWeeks(year, month);
  const emptyCounts = () => weeks.map((w) => (w.future ? null : 0));

  const groupMap = new Map();
  const byId = new Map();
  const addPerson = (id, name, lead) => {
    const supervisor = lead || NO_LEAD;
    if (!groupMap.has(supervisor))
      groupMap.set(supervisor, { supervisor, people: [] });
    const person = { id, name, counts: emptyCounts() };
    groupMap.get(supervisor).people.push(person);
    byId.set(id, person);
    return person;
  };

  const assignments = assignmentByUser(members);
  for (const m of assignments.values())
    if (isListedEvaluator(m))
      addPerson(m.member_user_id, m.member_name, m.lead_name);

  const blank = { id: "blank", name: "Unassigned", counts: emptyCounts() };
  const noLead = new Set();

  for (const t of rows) {
    const day = String(t.released_at || "").slice(0, 10);
    const w = weeks.findIndex((x) => day >= x.from && day <= x.to);
    if (w < 0) continue;

    let person = blank;
    if (t.evaluator_id != null) {
      const lead = assignments.get(t.evaluator_id)?.lead_name;
      if (!lead) noLead.add(t.evaluator_name);
      person =
        byId.get(t.evaluator_id) ||
        addPerson(t.evaluator_id, t.evaluator_name, lead);
    }
    person.counts[w] = (person.counts[w] || 0) + 1;
  }

  // Alphabetical by supervisor (no team lead last), then by evaluator
  const groups = [...groupMap.values()].sort(
    (a, b) =>
      (a.supervisor === NO_LEAD) - (b.supervisor === NO_LEAD) ||
      a.supervisor.localeCompare(b.supervisor),
  );
  for (const g of groups)
    g.people.sort((a, b) => a.name.localeCompare(b.name));

  groups.push({ supervisor: BLANK_GROUP, people: [blank] });

  const sum = (list) => list.reduce((s, n) => s + (n || 0), 0);
  for (const g of groups) {
    for (const p of g.people) p.total = sum(p.counts);
    g.total = sum(g.people.map((p) => p.total));
  }
  const weekTotals = weeks.map((_, i) =>
    sum(groups.flatMap((g) => g.people.map((p) => p.counts[i]))),
  );

  const monthName = new Date(year, month, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
  const asOf = new Date().toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return {
    title: `Weekly Manual CPR Applications Released (${monthName})`,
    note: `Note: Data extracted from the CDRR DBMS as of ${asOf}.`,
    fileName: `${monthName.replace(" ", "_")}_Summary.xlsx`,
    weeks,
    groups,
    weekTotals,
    total: sum(weekTotals),
    noLead: [...noLead],
  };
}

export async function downloadSummaryExcel(summary) {
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Summary", {
    pageSetup: {
      paperSize: 9, // A4
      orientation: "portrait",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: {
        left: 0.4,
        right: 0.4,
        top: 0.5,
        bottom: 0.5,
        header: 0.2,
        footer: 0.2,
      },
    },
  });

  const n = summary.weeks.length;
  const totalCol = 3 + n;
  const grandCol = totalCol + 1;
  const letter = (c) => ws.getColumn(c).letter;
  const lastWeek = letter(2 + n);

  ws.columns = [
    { width: 16 },
    { width: 27 },
    ...summary.weeks.map(() => ({ width: 11.85 })),
    { width: 7 },
    { width: 11 },
  ];

  const thin = { style: "thin" };
  const medium = { style: "medium" };

  const set = (row, col, value, opts = {}) => {
    const cell = ws.getCell(row, col);
    cell.value = value;
    cell.font = { name: "Arial", size: opts.size || 8, bold: !!opts.bold };
    cell.alignment = {
      horizontal: opts.align || "center",
      vertical: "middle",
      wrapText: true,
    };
  };

  // Title
  ws.mergeCells(1, 1, 1, grandCol);
  set(1, 1, summary.title, { bold: true });
  ws.getCell(1, 1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFFFFF00" },
  };
  ws.getRow(1).height = 34.5;

  // Two-row header
  [
    [1, "Supervisor"],
    [2, "Evaluator"],
    [totalCol, "Total"],
    [grandCol, "Grand Total"],
  ].forEach(([col, text]) => {
    ws.mergeCells(2, col, 3, col);
    set(2, col, text, { bold: true });
  });
  ws.mergeCells(2, 3, 2, 2 + n);
  set(2, 3, "Applications Released", { bold: true });
  summary.weeks.forEach((w, i) =>
    set(3, 3 + i, `${w.label}\n${w.range}`, { bold: true }),
  );
  ws.getRow(3).height = 47.25;

  // One block per supervisor
  let row = 4;
  const groupEnds = new Set([1, 3]);
  const firstDataRow = row;

  for (const g of summary.groups) {
    const start = row;
    const end = row + g.people.length - 1;

    for (const p of g.people) {
      set(row, 2, p.name, { align: "left" });
      p.counts.forEach((v, i) => set(row, 3 + i, v));
      set(row, totalCol, {
        formula: `SUM(C${row}:${lastWeek}${row})`,
        result: p.total,
      });
      row += 1;
    }

    if (end > start) {
      ws.mergeCells(start, 1, end, 1);
      ws.mergeCells(start, grandCol, end, grandCol);
    }
    set(start, 1, g.supervisor, {
      bold: true,
      align: g.supervisor === BLANK_GROUP ? "center" : "left",
    });
    set(
      start,
      grandCol,
      {
        formula: `SUM(${letter(totalCol)}${start}:${letter(totalCol)}${end})`,
        result: g.total,
      },
      { bold: true, size: 10 },
    );
    groupEnds.add(end);
  }

  // Grand total row
  const lastDataRow = row - 1;
  const columnSum = (col, result) => ({
    formula: `SUM(${letter(col)}${firstDataRow}:${letter(col)}${lastDataRow})`,
    result,
  });
  ws.mergeCells(row, 1, row, 2);
  set(row, 1, "TOTAL", { bold: true, size: 10 });
  summary.weekTotals.forEach((v, i) =>
    set(row, 3 + i, columnSum(3 + i, v), { bold: true, size: 10 }),
  );
  set(row, totalCol, columnSum(totalCol, summary.total), {
    bold: true,
    size: 10,
  });
  set(row, grandCol, columnSum(grandCol, summary.total), {
    bold: true,
    size: 10,
  });
  ws.getRow(row).height = 23.25;
  groupEnds.add(row);

  // Borders: medium between blocks and on the outer edges, thin inside
  for (let r = 1; r <= row; r += 1) {
    for (let c = 1; c <= grandCol; c += 1) {
      ws.getCell(r, c).border = {
        left: medium,
        right: medium,
        top: r === 1 || groupEnds.has(r - 1) ? medium : thin,
        bottom: groupEnds.has(r) ? medium : thin,
      };
    }
  }

  // Note below the table
  ws.mergeCells(row + 1, 1, row + 1, grandCol);
  set(row + 1, 1, summary.note);

  ws.pageSetup.printTitlesRow = "1:3";

  const buffer = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = summary.fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}