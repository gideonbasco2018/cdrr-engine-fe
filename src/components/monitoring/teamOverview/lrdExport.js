// src/components/monitoring/teamOverview/lrdExport.js
//
// Client-side export of the LRD Accomplishment report (PDF or Excel).
// Uses the same response object the modal already loaded, so no extra
// API call is made. Libraries are loaded lazily (same as In Progress by Year).

const TYPE_COLORS = {
  CDR: "#3b82f6",
  Variation: "#f59e0b",
  "Cert - COPP": "#22c55e",
  GLE: "#a855f7",
  Others: "#9ca3af",
};
const RECEIVED_COLOR = "#f59e0b";
const ACCOMPLISHED_COLOR = "#22c55e";

// ── helpers ──
const hexToRgb = (hex) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

const fmtMonth = (m) => {
  const [y, mo] = m.split("-").map(Number);
  return new Date(y, mo - 1, 1).toLocaleDateString("en-US", { month: "short" });
};
const fmtShort = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
};
const fmtLong = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};
const periodLabel = (p) => `${fmtShort(p.from)} - ${fmtShort(p.to)}`;
const rateText = (acc, rec) =>
  rec ? `${Math.round((acc / rec) * 100)}%` : "-";
const slugDate = () => new Date().toISOString().slice(0, 10);
const supervisorText = (t) => (t.supervisors || []).join(", ") || "-";

// ══════════════════════════════════════════════════════════════════
// EXCEL
// ══════════════════════════════════════════════════════════════════
export async function exportLrdExcel(data) {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  const periods = data.periods || [];
  const types = data.types || [];

  const addSheet = (name, aoa, cols) => {
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = cols.map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, name);
  };

  // ── Sheet 1: Summary (all teams) ──
  const o = data.overall;
  const summary = [
    ["LRD Accomplishment vs Received"],
    [
      `Range: ${fmtLong(data.range.from)} - ${fmtLong(data.range.to)}  |  Generated ${new Date().toLocaleString()}`,
    ],
    ["Computed from the evaluators' output, all teams combined"],
    ...(data.unmapped_app_types?.length
      ? [[`Counted under "Others": ${data.unmapped_app_types.join(", ")}`]]
      : []),
    [],
    ["Type", "Received", "Accomplished", "Rate"],
    ...types.map((t) => [
      t,
      o.by_type[t].received,
      o.by_type[t].accomplished,
      rateText(o.by_type[t].accomplished, o.by_type[t].received),
    ]),
    [
      "Total (all authorizations)",
      o.total.received,
      o.total.accomplished,
      rateText(o.total.accomplished, o.total.received),
    ],
    [],
    ["Monthly (all teams)"],
    [
      "Month",
      "Received",
      "Accomplished",
      ...types.flatMap((t) => [`${t} received`, `${t} accomplished`]),
    ],
    ...o.monthly.map((m) => [
      fmtMonth(m.month) + " " + m.month.slice(0, 4),
      m.received,
      m.accomplished,
      ...types.flatMap((t) => [
        m.by_type[t].received,
        m.by_type[t].accomplished,
      ]),
    ]),
  ];
  addSheet("Summary", summary, [
    28,
    12,
    14,
    12,
    ...types.flatMap(() => [14, 16]),
  ]);

  // ── Sheet 2: Per team ──
  addSheet(
    "Per team",
    [
      ["Per team", `${fmtLong(data.range.from)} - ${fmtLong(data.range.to)}`],
      [],
      [
        "Team",
        "Supervisor",
        "Evaluators",
        "Received",
        "Accomplished",
        "Rate",
        ...types.flatMap((t) => [`${t} received`, `${t} accomplished`]),
      ],
      ...data.teams.map((t) => [
        t.unit_name,
        supervisorText(t),
        t.evaluator_count,
        t.total.received,
        t.total.accomplished,
        rateText(t.total.accomplished, t.total.received),
        ...types.flatMap((ty) => [
          t.by_type[ty].received,
          t.by_type[ty].accomplished,
        ]),
      ]),
      [
        "All teams",
        "",
        data.teams.reduce((s, t) => s + t.evaluator_count, 0),
        o.total.received,
        o.total.accomplished,
        rateText(o.total.accomplished, o.total.received),
        ...types.flatMap((ty) => [
          o.by_type[ty].received,
          o.by_type[ty].accomplished,
        ]),
      ],
    ],
    [50, 30, 11, 11, 14, 8, ...types.flatMap(() => [14, 16])],
  );

    // ── Sheet: By application type (all teams, then per team) ──
  const appRows = [["Team", "Application type", "Group", "Received", "Accomplished", "Rate"]];
  const pushApp = (teamName, list) =>
    (list || []).forEach((r) =>
      appRows.push([
        teamName,
        r.app_type,
        r.bucket,
        r.received,
        r.accomplished,
        rateText(r.accomplished, r.received),
      ]),
    );
  pushApp("All teams", o.by_app_type);
  data.teams.forEach((t) => pushApp(t.unit_name, t.by_app_type));
  addSheet("By app type", appRows, [50, 40, 14, 11, 14, 8]);

  // ── Sheet 3: Supervisor periods ──
  addSheet(
    "Supervisor periods",
    [
      ["Supervisor accomplishment vs received (sum of the team's evaluators)"],
      [],
      [
        "Team",
        "Supervisor",
        ...periods.flatMap((p) => [
          `${periodLabel(p)} received`,
          `${periodLabel(p)} accomplished`,
          `${periodLabel(p)} rate`,
        ]),
      ],
      ...data.teams.map((t) => [
        t.unit_name,
        supervisorText(t),
        ...t.periods.flatMap((p) => [
          p.received,
          p.accomplished,
          rateText(p.accomplished, p.received),
        ]),
      ]),
      [
        "All teams",
        "",
        ...o.periods.flatMap((p) => [
          p.received,
          p.accomplished,
          rateText(p.accomplished, p.received),
        ]),
      ],
    ],
    [50, 30, ...periods.flatMap(() => [26, 28, 22])],
  );

  // ── Sheet 4: Monthly by team (flat table, handy for building charts) ──
  const flat = [["Team", "Month", "Received", "Accomplished"]];
  data.teams.forEach((t) =>
    t.monthly.forEach((m) =>
      flat.push([
        t.unit_name,
        fmtMonth(m.month) + " " + m.month.slice(0, 4),
        m.received,
        m.accomplished,
      ]),
    ),
  );
  addSheet("Monthly by team", flat, [50, 12, 11, 14]);

  XLSX.writeFile(wb, `lrd_accomplishment_${slugDate()}.xlsx`);
}

// ══════════════════════════════════════════════════════════════════
// PDF
// ══════════════════════════════════════════════════════════════════

// Draws a simple line chart with jsPDF primitives (no chart library).
// (x, y) = top-left of the block, w x h = size of the chart area.
function drawLineChart(doc, { x, y, w, h, title, labels, series }) {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(17);
  doc.text(title, x, y);

  const padL = 34;
  const px = x + padL;
  const pw = w - padL - 8;
  const plotTop = y + 12;
  const plotBottom = y + h - 14;
  const plotH = plotBottom - plotTop;

  const rawMax = Math.max(1, ...series.flatMap((s) => s.values));
  const mag = 10 ** Math.floor(Math.log10(rawMax));
  let top = (Math.ceil((rawMax / mag) * 2) / 2) * mag;
  top = Math.max(4, Math.ceil(top / 4) * 4);

  const xAt = (i) => px + ((i + 0.5) * pw) / labels.length;
  const yAt = (v) => plotBottom - (v / top) * plotH;

  // grid + y labels
  doc.setLineWidth(0.4);
  doc.setFontSize(7);
  doc.setFont("helvetica", "normal");
  for (let i = 0; i <= 4; i += 1) {
    const v = (top * i) / 4;
    doc.setDrawColor(225);
    doc.line(px, yAt(v), px + pw, yAt(v));
    doc.setTextColor(110);
    doc.text(Math.round(v).toLocaleString(), px - 4, yAt(v) + 2.5, {
      align: "right",
    });
  }

  // x labels
  doc.setTextColor(80);
  labels.forEach((l, i) => {
    doc.text(String(l), xAt(i), plotBottom + 10, { align: "center" });
  });

  // lines + points
  series.forEach((s) => {
    const [r, g, b] = hexToRgb(s.color);
    doc.setDrawColor(r, g, b);
    doc.setFillColor(r, g, b);
    doc.setLineWidth(1.2);
    if (s.dashed) doc.setLineDashPattern([3, 2], 0);
    for (let i = 1; i < s.values.length; i += 1) {
      doc.line(xAt(i - 1), yAt(s.values[i - 1]), xAt(i), yAt(s.values[i]));
    }
    doc.setLineDashPattern([], 0);
    s.values.forEach((v, i) => {
      doc.circle(xAt(i), yAt(v), 1.8, "F");
      // few points (e.g. 2 periods): print the value above the dot
      if (labels.length <= 3) {
        doc.setTextColor(r, g, b);
        doc.setFont("helvetica", "bold");
        doc.text(v.toLocaleString(), xAt(i), yAt(v) - 5, { align: "center" });
        doc.setFont("helvetica", "normal");
      }
    });
  });

  // legend
  let lx = px;
  const ly = y + h + 8;
  doc.setFontSize(7);
  series.forEach((s) => {
    const [r, g, b] = hexToRgb(s.color);
    doc.setDrawColor(r, g, b);
    doc.setLineWidth(1.2);
    if (s.dashed) doc.setLineDashPattern([3, 2], 0);
    doc.line(lx, ly - 2, lx + 14, ly - 2);
    doc.setLineDashPattern([], 0);
    doc.setTextColor(60);
    doc.text(s.name, lx + 18, ly);
    lx += 18 + doc.getTextWidth(s.name) + 14;
  });
  doc.setLineWidth(0.5);
  doc.setDrawColor(0);
}

export async function exportLrdPdf(data) {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);

  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const M = 40;
  const types = data.types || [];
  const periods = data.periods || [];
  const o = data.overall;
  const monthLabels = data.months.map(fmtMonth);

  const tableStyles = {
    theme: "grid",
    styles: { fontSize: 8.5, cellPadding: 4, lineColor: [150, 150, 150] },
    headStyles: {
      fillColor: [255, 255, 255],
      textColor: [17, 17, 17],
      fontStyle: "bold",
      lineWidth: 0.5,
      lineColor: [150, 150, 150],
    },
    footStyles: {
      fillColor: [243, 244, 246],
      textColor: [17, 17, 17],
      fontStyle: "bold",
    },
    margin: { left: M, right: M },
  };

  // ── Page 1: title + overall charts ──
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(17);
  doc.text("LRD Accomplishment vs Received", M, 42);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(110);
  const sub = doc.splitTextToSize(
    [
      `Range: ${fmtLong(data.range.from)} - ${fmtLong(data.range.to)}`,
      "Computed from the evaluators' output (all teams)",
      `Generated ${new Date().toLocaleString()}`,
    ].join("   |   "),
    pageW - M * 2,
  );
  doc.text(sub, M, 58);
  let cursorY = 58 + sub.length * 11;

  if (data.unmapped_app_types?.length) {
    const note = doc.splitTextToSize(
      `Counted under "Others": ${data.unmapped_app_types.join(", ")}`,
      pageW - M * 2,
    );
    doc.setFontSize(7.5);
    doc.text(note, M, cursorY + 4);
    cursorY += note.length * 9 + 6;
  }

  const chartW = (pageW - M * 2 - 24) / 2;
  const chartY = cursorY + 22;
  drawLineChart(doc, {
    x: M,
    y: chartY,
    w: chartW,
    h: 175,
    title: "All authorizations - received vs accomplished",
    labels: monthLabels,
    series: [
      {
        name: "Received",
        color: RECEIVED_COLOR,
        dashed: true,
        values: o.monthly.map((m) => m.received),
      },
      {
        name: "Accomplished",
        color: ACCOMPLISHED_COLOR,
        values: o.monthly.map((m) => m.accomplished),
      },
    ],
  });
  drawLineChart(doc, {
    x: M + chartW + 24,
    y: chartY,
    w: chartW,
    h: 175,
    title: "Accomplished per accomplishment type",
    labels: monthLabels,
    series: types
      .filter(
        (t) =>
          t !== "Others" ||
          o.by_type.Others.received + o.by_type.Others.accomplished > 0,
      )
      .map((t) => ({
        name: t,
        color: TYPE_COLORS[t],
        values: o.monthly.map((m) => m.by_type[t].accomplished),
      })),
  });

  // Totals per type
  autoTable(doc, {
    ...tableStyles,
    startY: chartY + 175 + 28,
    head: [["Type", "Received", "Accomplished", "Rate"]],
    body: types.map((t) => [
      t,
      o.by_type[t].received.toLocaleString(),
      o.by_type[t].accomplished.toLocaleString(),
      rateText(o.by_type[t].accomplished, o.by_type[t].received),
    ]),
    foot: [
      [
        "Total (all authorizations)",
        o.total.received.toLocaleString(),
        o.total.accomplished.toLocaleString(),
        rateText(o.total.accomplished, o.total.received),
      ],
    ],
    showFoot: "lastPage",
    columnStyles: {
      1: { halign: "right" },
      2: { halign: "right" },
      3: { halign: "right" },
    },
  });

  // ── Page 2: per team table ──
  doc.addPage();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(17);
  doc.text(
    `Per team - ${fmtLong(data.range.from)} to ${fmtLong(data.range.to)}`,
    M,
    40,
  );
  autoTable(doc, {
    ...tableStyles,
    startY: 50,
    head: [
      [
        "Team",
        "Supervisor",
        "Evaluators",
        "Received",
        "Accomplished",
        "Rate",
        ...types.map((t) => t),
      ],
    ],
    body: data.teams.map((t) => [
      t.unit_name,
      supervisorText(t),
      t.evaluator_count,
      t.total.received.toLocaleString(),
      t.total.accomplished.toLocaleString(),
      rateText(t.total.accomplished, t.total.received),
      // per type: accomplished / received
      ...types.map(
        (ty) => `${t.by_type[ty].accomplished} / ${t.by_type[ty].received}`,
      ),
    ]),
    foot: [
      [
        "All teams",
        "",
        data.teams.reduce((s, t) => s + t.evaluator_count, 0),
        o.total.received.toLocaleString(),
        o.total.accomplished.toLocaleString(),
        rateText(o.total.accomplished, o.total.received),
        ...types.map(
          (ty) => `${o.by_type[ty].accomplished} / ${o.by_type[ty].received}`,
        ),
      ],
    ],
    showFoot: "lastPage",
    columnStyles: {
      2: { halign: "right" },
      3: { halign: "right" },
      4: { halign: "right" },
      5: { halign: "right" },
    },
  });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(110);
  doc.text(
    "Type columns show accomplished / received.",
    M,
    doc.lastAutoTable.finalY + 12,
  );

  // ── Supervisor periods: table ──
  doc.addPage();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(17);
  doc.text("Supervisor accomplishment vs received", M, 40);
  autoTable(doc, {
    ...tableStyles,
    startY: 50,
    head: [
      [
        { content: "Team", rowSpan: 2 },
        { content: "Supervisor", rowSpan: 2 },
        ...periods.map((p) => ({
          content: periodLabel(p),
          colSpan: 3,
          styles: { halign: "center" },
        })),
      ],
      periods.flatMap(() => ["Received", "Accomplished", "Rate"]),
    ],
    body: data.teams.map((t) => [
      t.unit_name,
      supervisorText(t),
      ...t.periods.flatMap((p) => [
        p.received.toLocaleString(),
        p.accomplished.toLocaleString(),
        rateText(p.accomplished, p.received),
      ]),
    ]),
    foot: [
      [
        "All teams",
        "",
        ...o.periods.flatMap((p) => [
          p.received.toLocaleString(),
          p.accomplished.toLocaleString(),
          rateText(p.accomplished, p.received),
        ]),
      ],
    ],
    showFoot: "lastPage",
    columnStyles: Object.fromEntries(
      Array.from({ length: periods.length * 3 }, (_, i) => [
        i + 2,
        { halign: "right" },
      ]),
    ),
  });

  // ── Supervisor periods: one line chart per team (2 columns) ──
  const cellW = (pageW - M * 2 - 24) / 2;
  const cellH = 165;
  const chartH = 105;
  let col = 0;
  let rowY = M + 20;
  doc.addPage();
  data.teams.forEach((t) => {
    if (rowY + cellH > pageH - M && col === 0) {
      doc.addPage();
      rowY = M + 20;
    }
    const cx = M + col * (cellW + 24);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(17);
    const head = doc.splitTextToSize(supervisorText(t), cellW)[0];
    doc.text(head, cx, rowY - 12);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(110);
    doc.text(doc.splitTextToSize(t.unit_name, cellW)[0], cx, rowY - 2);

    drawLineChart(doc, {
      x: cx,
      y: rowY + 8,
      w: cellW,
      h: chartH,
      title: "",
      labels: periods.map(periodLabel),
      series: [
        {
          name: "Received",
          color: RECEIVED_COLOR,
          dashed: true,
          values: t.periods.map((p) => p.received),
        },
        {
          name: "Accomplished",
          color: ACCOMPLISHED_COLOR,
          values: t.periods.map((p) => p.accomplished),
        },
      ],
    });

    col += 1;
    if (col === 2) {
      col = 0;
      rowY += cellH;
      if (rowY + cellH > pageH - M) {
        doc.addPage();
        rowY = M + 20;
      }
    }
  });

  doc.save(`lrd_accomplishment_${slugDate()}.pdf`);
}
