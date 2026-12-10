// src/components/monitoring/processingTrend/exportProcessingTrendPdf.js
// Application Processing Trend PDF report (A4 landscape, light theme for print).
// Charts are drawn with jsPDF primitives so they stay sharp when printed.
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

// ── Layout & palette ─────────────────────────────────────────
const W = 297;
const H = 210;
const M = 12;
const CW = W - M * 2;
const BOTTOM = H - 14;

const C = {
  brand: [24, 99, 220],
  ink: [28, 32, 38],
  muted: [110, 118, 130],
  line: [225, 229, 235],
  soft: [246, 248, 251],
  track: [232, 236, 241],
  white: [255, 255, 255],
  blue: [37, 99, 235],
  green: [16, 185, 129],
  purple: [139, 92, 246],
  amber: [245, 158, 11],
};
const PALETTE = [
  [37, 99, 235],
  [16, 185, 129],
  [245, 158, 11],
  [239, 68, 68],
  [139, 92, 246],
  [6, 182, 212],
  [236, 72, 153],
  [132, 204, 22],
];

// ── Helpers ──────────────────────────────────────────────────
// Built-in jsPDF fonts only cover Latin-1, so drop anything else.
const t = (s) =>
  String(s ?? "")
    .replace(/[^\x00-\xFF]/g, "")
    .trim();
const fmt = (n) => Number(n || 0).toLocaleString("en-US");
const pct = (v, total) => (total > 0 ? ((v / total) * 100).toFixed(1) : "0.0");

function niceMax(v) {
  if (v <= 0) return 10;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const m = v / p;
  const step = m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10;
  return step * p;
}

const text = (
  doc,
  s,
  x,
  y,
  { size = 9, bold = false, color = C.ink, align = "left" } = {},
) => {
  doc.setFont("helvetica", bold ? "bold" : "normal");
  doc.setFontSize(size);
  doc.setTextColor(...color);
  doc.text(t(s), x, y, { align });
};

const ensure = (doc, state, h) => {
  if (state.y + h > BOTTOM) {
    doc.addPage();
    state.y = M;
  }
};

// Closed filled polygon from absolute points
function polygon(doc, pts, style = "F") {
  if (pts.length < 3) return;
  const [x0, y0] = pts[0];
  const rel = pts.slice(1).map((p, i) => [p[0] - pts[i][0], p[1] - pts[i][1]]);
  doc.lines(rel, x0, y0, [1, 1], style, true);
}

function sectionTitle(doc, state, title, sub) {
  ensure(doc, state, 18);
  doc.setFillColor(...C.brand);
  doc.roundedRect(M, state.y, 1.4, sub ? 9 : 6, 0.7, 0.7, "F");
  text(doc, title, M + 4, state.y + 5, { size: 13, bold: true });
  if (sub) text(doc, sub, M + 4, state.y + 9.5, { size: 8, color: C.muted });
  state.y += sub ? 14 : 10;
}

// ── Header banner + filter strip ─────────────────────────────
function drawHeader(doc, state, { subtitle, dateText, filterText }) {
  doc.setFillColor(...C.brand);
  doc.rect(0, 0, W, 26, "F");
  text(doc, "CDRR Application Processing Trend", M, 12, {
    size: 20,
    bold: true,
    color: C.white,
  });
  text(doc, subtitle, M, 19, { size: 9, color: [214, 230, 255] });
  [`Generated ${new Date().toLocaleString()}`, dateText].forEach((line, i) =>
    text(doc, line, W - M, 10 + i * 5, {
      size: 8.5,
      color: [214, 230, 255],
      align: "right",
    }),
  );

  // Active filters strip
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  const lines = doc.splitTextToSize(
    t(`Filters: ${filterText || "None (all records)"}`),
    CW - 8,
  );
  const sh = lines.length * 3.8 + 4;
  doc.setFillColor(...C.soft);
  doc.setDrawColor(...C.line);
  doc.setLineWidth(0.2);
  doc.roundedRect(M, 30, CW, sh, 1.5, 1.5, "FD");
  text(doc, lines.join("\n"), M + 4, 35, { size: 8, color: C.muted });
  state.y = 30 + sh + 4;
}

// ── KPI card ─────────────────────────────────────────────────
function kpiCard(doc, x, y, w, h, { label, value, sub, color }) {
  doc.setFillColor(...C.white);
  doc.setDrawColor(...C.line);
  doc.setLineWidth(0.3);
  doc.roundedRect(x, y, w, h, 2, 2, "FD");
  doc.setFillColor(...color);
  doc.roundedRect(x, y + 2, 1.6, h - 4, 0.8, 0.8, "F");
  text(doc, label.toUpperCase(), x + 6, y + 6.5, {
    size: 7,
    bold: true,
    color: C.muted,
  });
  text(doc, value, x + 6, y + 15.5, { size: 18, bold: true, color });
  if (sub) text(doc, sub, x + 6, y + h - 2.5, { size: 7, color: C.muted });
}

function kpiRow(doc, state, cards) {
  const gap = 5;
  const cw = (CW - gap * (cards.length - 1)) / cards.length;
  const ch = 24;
  ensure(doc, state, ch + 4);
  cards.forEach((c, i) => kpiCard(doc, M + i * (cw + gap), state.y, cw, ch, c));
  state.y += ch + 5;
}

function cardFrame(doc, x, y, w, h, title, sub) {
  doc.setFillColor(...C.white);
  doc.setDrawColor(...C.line);
  doc.setLineWidth(0.3);
  doc.roundedRect(x, y, w, h, 2, 2, "FD");
  text(doc, title, x + 5, y + 7, { size: 11, bold: true });
  if (sub) text(doc, sub, x + 5, y + 11.5, { size: 7.5, color: C.muted });
}

// ── Grouped bars or lines over periods ───────────────────────
// points: [{ label, <key>: number }]   series: [{ key, color, label }]
function drawChart(doc, { x, y, w, h, title, sub, points, series, type }) {
  cardFrame(doc, x, y, w, h, title, sub);

  // legend, right aligned
  let lx = x + w - 5;
  [...series].reverse().forEach((s) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    lx -= doc.getTextWidth(t(s.label)) + 1;
    text(doc, s.label, lx, y + 7, { size: 7.5, color: C.muted });
    lx -= 5.5;
    doc.setFillColor(...s.color);
    doc.roundedRect(lx, y + 5.6, 4, 1.6, 0.8, 0.8, "F");
    lx -= 4;
  });

  const n = points.length;
  if (!n) {
    text(doc, "No data for the selected filters.", x + w / 2, y + h / 2, {
      size: 9,
      color: C.muted,
      align: "center",
    });
    return;
  }

  const padL = 14;
  const padR = 5;
  const padT = 17;
  const padB = 11;
  const px = x + padL;
  const py = y + padT;
  const pw = w - padL - padR;
  const ph = h - padT - padB;
  const max = niceMax(
    Math.max(...points.flatMap((p) => series.map((s) => p[s.key] || 0)), 0),
  );
  const step = pw / n;
  const cx = (i) => px + step * i + step / 2;
  const yy = (v) => py + ph - (v / max) * ph;

  // grid + y labels
  doc.setLineWidth(0.15);
  for (let i = 0; i <= 4; i++) {
    const v = Math.round((max * i) / 4);
    const gy = yy(v);
    doc.setDrawColor(...(i === 0 ? C.muted : C.line));
    doc.line(px, gy, px + pw, gy);
    text(doc, fmt(v), px - 2, gy + 1, {
      size: 7,
      color: C.muted,
      align: "right",
    });
  }

  if (type === "bars") {
    const groupW = Math.min(step * 0.72, 9);
    const barW = groupW / series.length;
    points.forEach((p, i) =>
      series.forEach((s, k) => {
        const bh = ((p[s.key] || 0) / max) * ph;
        doc.setFillColor(...s.color);
        doc.rect(cx(i) - groupW / 2 + k * barW, py + ph - bh, barW, bh, "F");
      }),
    );
  } else {
    series.forEach((s) => {
      // soft area under the line
      doc.setGState(new doc.GState({ opacity: 0.12 }));
      doc.setFillColor(...s.color);
      polygon(doc, [
        [cx(0), yy(0)],
        ...points.map((p, i) => [cx(i), yy(p[s.key] || 0)]),
        [cx(n - 1), yy(0)],
      ]);
      doc.setGState(new doc.GState({ opacity: 1 }));

      doc.setDrawColor(...s.color);
      doc.setLineWidth(0.6);
      for (let i = 1; i < n; i++) {
        doc.line(
          cx(i - 1),
          yy(points[i - 1][s.key] || 0),
          cx(i),
          yy(points[i][s.key] || 0),
        );
      }
      if (n <= 40) {
        doc.setFillColor(...s.color);
        points.forEach((p, i) => doc.circle(cx(i), yy(p[s.key] || 0), 0.7, "F"));
      }
    });
  }

  // x labels (thinned out so they never overlap)
  const every = Math.max(1, Math.ceil(n / Math.max(Math.floor(pw / 14), 1)));
  points.forEach((p, i) => {
    if (i % every === 0)
      text(doc, p.label, cx(i), py + ph + 5, {
        size: 6.5,
        color: C.muted,
        align: "center",
      });
  });
}

// ── Donut with legend ────────────────────────────────────────
function drawDonut(doc, { x, y, w, h, title, sub, items, centerValue, centerLabel }) {
  cardFrame(doc, x, y, w, h, title, sub);
  const r = Math.min(h - 22, 34) / 2;
  const cx = x + 8 + r;
  const cy = y + 14 + (h - 14) / 2 - 1;
  const rIn = r * 0.66;
  const sum = items.reduce((s, i) => s + i.value, 0);

  if (sum > 0) {
    let a0 = -Math.PI / 2;
    items.forEach((it) => {
      if (it.value <= 0) return;
      const sweep = (it.value / sum) * Math.PI * 2;
      const steps = Math.max(3, Math.ceil(sweep / 0.06));
      const outer = [];
      const inner = [];
      for (let k = 0; k <= steps; k++) {
        const a = a0 + (sweep * k) / steps;
        outer.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
        inner.push([cx + rIn * Math.cos(a), cy + rIn * Math.sin(a)]);
      }
      doc.setFillColor(...it.color);
      doc.setDrawColor(...C.white);
      doc.setLineWidth(0.6);
      polygon(doc, [...outer, ...inner.reverse()], "FD");
      a0 += sweep;
    });
  }

  text(doc, centerValue, cx, cy + 1.5, {
    size: 13,
    bold: true,
    color: C.purple,
    align: "center",
  });
  text(doc, centerLabel, cx, cy + 6, {
    size: 6.5,
    color: C.muted,
    align: "center",
  });

  // legend on the right
  const lx = cx + r + 10;
  items.forEach((it, i) => {
    const ly = y + 18 + i * 10;
    doc.setFillColor(...it.color);
    doc.circle(lx, ly - 1, 1.3, "F");
    text(doc, it.label, lx + 4, ly, { size: 8, color: C.muted });
    text(doc, fmt(it.value), lx + 4, ly + 4.5, {
      size: 10,
      bold: true,
      color: it.color,
    });
    text(doc, `${pct(it.value, sum)}%`, x + w - 5, ly + 4.5, {
      size: 8,
      color: C.muted,
      align: "right",
    });
  });
}

// ── Horizontal bars (breakdown / status) ─────────────────────
function drawHBars(doc, { x, y, w, h, title, sub, rows, total }) {
  cardFrame(doc, x, y, w, h, title, sub);
  if (!rows.length) {
    text(doc, "No data for the selected filters.", x + w / 2, y + h / 2, {
      size: 9,
      color: C.muted,
      align: "center",
    });
    return;
  }
  const labelW = 70;
  const valW = 36;
  const px = x + 6 + labelW;
  const pw = w - 12 - labelW - valW;
  const top = y + 16;
  const rowH = Math.min(8, (h - 20) / rows.length);
  const max = Math.max(...rows.map((r) => r.value), 1);

  rows.forEach((r, i) => {
    const ry = top + i * rowH;
    const color = PALETTE[i % PALETTE.length];
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    const label = doc.splitTextToSize(t(r.label), labelW - 3)[0] || "";
    text(doc, label, px - 3, ry + rowH / 2 + 1, {
      size: 7.5,
      align: "right",
    });
    doc.setFillColor(...C.track);
    doc.roundedRect(px, ry + 1.2, pw, rowH - 2.4, 1, 1, "F");
    const bw = Math.max((r.value / max) * pw, 0.8);
    doc.setFillColor(...color);
    doc.roundedRect(px, ry + 1.2, bw, rowH - 2.4, 1, 1, "F");
    text(doc, `${fmt(r.value)}  (${pct(r.value, total)}%)`, x + w - 5, ry + rowH / 2 + 1, {
      size: 7.5,
      bold: true,
      color: C.muted,
      align: "right",
    });
  });
}

// ── Table helper ─────────────────────────────────────────────
function drawTable(doc, state, { head, body, totalRow = true, colorCols = {}, leftCols = [0] }) {
  autoTable(doc, {
    startY: state.y,
    theme: "plain",
    head: [head],
    body,
    styles: {
      font: "helvetica",
      fontSize: 8,
      cellPadding: { top: 1.8, bottom: 1.8, left: 2.5, right: 2.5 },
      textColor: C.ink,
      lineColor: C.line,
      lineWidth: { bottom: 0.15 },
      halign: "right",
    },
    headStyles: {
      fillColor: C.brand,
      textColor: C.white,
      fontStyle: "bold",
      fontSize: 7.5,
      lineWidth: 0,
    },
    alternateRowStyles: { fillColor: C.soft },
    margin: { left: M, right: M, top: M, bottom: H - BOTTOM + 2 },
    didParseCell: (d) => {
      if (leftCols.includes(d.column.index)) d.cell.styles.halign = "left";
      if (d.section !== "body") return;
      if (d.column.index === 0) d.cell.styles.fontStyle = "bold";
      const col = colorCols[d.column.index];
      if (col) {
        d.cell.styles.textColor = col;
        d.cell.styles.fontStyle = "bold";
      }
      if (totalRow && d.row.index === body.length - 1) {
        d.cell.styles.fontStyle = "bold";
        d.cell.styles.fillColor = C.track;
      }
    },
  });
  state.y = doc.lastAutoTable.finalY + 6;
}

// ═════════════════════════ TAB: Trend ═════════════════════════
function renderTrend(doc, state, { trend, groupBy }) {
  const data = trend.data;
  const first = data[0];
  const last = data[data.length - 1];
  const inProgress = last?.in_progress ?? 0;
  const unit = groupBy === "year" ? "year" : "month";

  kpiRow(doc, state, [
    {
      label: "Total Received",
      value: fmt(trend.totalReceived),
      sub: "All periods in range",
      color: C.blue,
    },
    {
      label: "Total Released",
      value: fmt(trend.totalReleased),
      sub: "All periods in range",
      color: C.green,
    },
    {
      label: "In Progress (end of range)",
      value: fmt(inProgress),
      sub: last ? `As of ${last.period}` : "",
      color: C.purple,
    },
    {
      label: "Periods",
      value: fmt(data.length),
      sub: first && last ? `${first.period} to ${last.period}` : "",
      color: C.amber,
    },
  ]);

  const points = data.map((d) => ({
    label: d.period,
    received: d.received_count,
    released: d.released_count,
    in_progress: d.in_progress ?? 0,
  }));

  // Main line chart
  const ch = 68;
  ensure(doc, state, ch + 4);
  drawChart(doc, {
    x: M,
    y: state.y,
    w: CW,
    h: ch,
    title: "Received vs Released",
    sub: `Applications per ${unit}`,
    points,
    series: [
      { key: "received", color: C.blue, label: "Received" },
      { key: "released", color: C.green, label: "Released" },
    ],
    type: "line",
  });
  state.y += ch + 4;

  // Donut + recent periods
  const rh = 50;
  ensure(doc, state, rh + 4);
  const dw = CW * 0.42;
  drawDonut(doc, {
    x: M,
    y: state.y,
    w: dw,
    h: rh,
    title: "Overall Split",
    sub: "In Progress is the balance at the end of the range",
    items: [
      { label: "Received", value: trend.totalReceived, color: C.blue },
      { label: "Released", value: trend.totalReleased, color: C.green },
      { label: "In Progress", value: inProgress, color: C.purple },
    ],
    centerValue: fmt(inProgress),
    centerLabel: "IN PROGRESS",
  });
  drawChart(doc, {
    x: M + dw + 5,
    y: state.y,
    w: CW - dw - 5,
    h: rh,
    title: `Last ${Math.min(12, points.length)} ${unit}s`,
    sub: "Received vs released",
    points: points.slice(-12),
    series: [
      { key: "received", color: C.blue, label: "Received" },
      { key: "released", color: C.green, label: "Released" },
    ],
    type: "bars",
  });
  state.y += rh + 8;

  // Period table (newest first)
  doc.addPage();
  state.y = M;
  sectionTitle(
    doc,
    state,
    "Period Breakdown",
    "Newest first. Carry over = still open at the start of the period.",
  );
  const body = [...data]
    .reverse()
    .map((d) => [
      d.period,
      fmt(d.carry_over ?? 0),
      fmt(d.received_count),
      fmt(d.released_count),
      fmt(d.in_progress ?? 0),
    ]);
  body.push([
    "Total",
    "-",
    fmt(trend.totalReceived),
    fmt(trend.totalReleased),
    fmt(inProgress),
  ]);
  drawTable(doc, state, {
    head: ["Period", "Carry Over", "Received", "Released", "In Progress"],
    body,
    colorCols: { 1: C.amber, 2: C.blue, 3: C.green, 4: C.purple },
  });
}

// ═════════════════════════ TAB: Breakdown ═════════════════════════
function renderBreakdown(doc, state, { breakdown }) {
  const rows = breakdown.data;
  const total = rows.reduce((s, r) => s + r.count, 0);

  kpiRow(doc, state, [
    {
      label: "Total Records",
      value: fmt(total),
      sub: `Based on ${breakdown.basisLabel}`,
      color: C.blue,
    },
    {
      label: "Categories",
      value: fmt(rows.length),
      sub: `Grouped by ${breakdown.dimLabel}`,
      color: C.purple,
    },
    {
      label: "Top Category",
      value: rows[0] ? fmt(rows[0].count) : "0",
      sub: rows[0] ? t(rows[0].label).slice(0, 40) : "",
      color: C.green,
    },
  ]);

  const shown = rows.slice(0, 12);
  const rowH = 7.5;
  const ch = 20 + Math.max(shown.length, 1) * rowH;
  ensure(doc, state, ch + 4);
  drawHBars(doc, {
    x: M,
    y: state.y,
    w: CW,
    h: ch,
    title: `By ${breakdown.dimLabel}`,
    sub: rows.length > 12 ? "Top 12 shown. Full list in the table below." : "",
    rows: shown.map((r) => ({ label: r.label, value: r.count })),
    total,
  });
  state.y += ch + 8;

  sectionTitle(doc, state, "All Categories", `Based on ${breakdown.basisLabel}`);
  const body = rows.map((r) => [r.label, fmt(r.count), `${pct(r.count, total)}%`]);
  body.push(["Total", fmt(total), "100%"]);
  drawTable(doc, state, {
    head: [breakdown.dimLabel, "Count", "% of Total"],
    body,
    colorCols: { 1: C.blue },
  });
}

// ═════════════════════════ TAB: Summary ═════════════════════════
function renderSummary(doc, state, { summary, status }) {
  const { rows, totals, showCarryOver, cutoff } = summary;
  const pending = (carry, rec, proc) =>
    (showCarryOver ? carry : 0) + rec - proc;

  kpiRow(doc, state, [
    ...(showCarryOver
      ? [
          {
            label: "Carry Over",
            value: fmt(totals.carryOver),
            sub: `Until ${cutoff || "-"}`,
            color: C.amber,
          },
        ]
      : []),
    { label: "Received", value: fmt(totals.received), sub: "In range", color: C.blue },
    { label: "Processed", value: fmt(totals.processed), sub: "In range", color: C.green },
    {
      label: "Total Pending",
      value: fmt(pending(totals.carryOver, totals.received, totals.processed)),
      sub: showCarryOver ? "Carry over + received - processed" : "Received - processed",
      color: C.purple,
    },
  ]);

  sectionTitle(doc, state, "Application Summary", "Per application type");
  const body1 = rows.map((r) => [
    r.appType,
    ...(showCarryOver ? [fmt(r.carryOver ?? 0)] : []),
    fmt(r.received ?? 0),
    fmt(r.processed ?? 0),
    fmt(pending(r.carryOver ?? 0, r.received ?? 0, r.processed ?? 0)),
  ]);
  body1.push([
    "Total",
    ...(showCarryOver ? [fmt(totals.carryOver)] : []),
    fmt(totals.received),
    fmt(totals.processed),
    fmt(pending(totals.carryOver, totals.received, totals.processed)),
  ]);
  const colors = showCarryOver
    ? { 1: C.amber, 2: C.blue, 3: C.green, 4: C.purple }
    : { 1: C.blue, 2: C.green, 3: C.purple };
  drawTable(doc, state, {
    head: [
      "Application Type",
      ...(showCarryOver ? ["Carry Over"] : []),
      "Received",
      "Processed",
      "Total Pending",
    ],
    body: body1,
    colorCols: colors,
  });

  // Status of in-progress applications
  const shown = status.data.slice(0, 12);
  const ch = 20 + Math.max(shown.length, 1) * 7.5;
  ensure(doc, state, 18 + ch);
  sectionTitle(
    doc,
    state,
    "Overall Status of Applications",
    `${fmt(status.total)} in progress, grouped by step / stage`,
  );
  ensure(doc, state, ch + 4);
  drawHBars(doc, {
    x: M,
    y: state.y,
    w: CW,
    h: ch,
    title: "In Progress by Step",
    sub: status.data.length > 12 ? "Top 12 shown. Full list in the table below." : "",
    rows: shown.map((r) => ({ label: r.step, value: r.count })),
    total: status.total,
  });
  state.y += ch + 8;

  if (status.data.length) {
    const body2 = status.data.map((r, i) => [
      String(i + 1),
      r.step,
      fmt(r.count),
      `${pct(r.count, status.total)}%`,
    ]);
    body2.push(["", "Total", fmt(status.total), "100%"]);
    drawTable(doc, state, {
      head: ["#", "Step / Stage", "Count", "% of Total"],
      body: body2,
      leftCols: [0, 1],
      colorCols: { 2: C.amber },
    });
  }
}

// ═════════════════════════ MAIN ═════════════════════════
export function exportProcessingTrendPdf({
  tab,
  groupBy,
  filterText,
  dateText,
  trend,
  breakdown,
  summary,
  status,
}) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const state = { y: M };

  const subtitles = {
    trend: "Received vs released over time",
    breakdown: `Record counts by ${breakdown.dimLabel}`,
    weekly: "Application summary and overall status",
  };

  drawHeader(doc, state, {
    subtitle: subtitles[tab] || subtitles.trend,
    dateText,
    filterText,
  });

  if (tab === "breakdown") renderBreakdown(doc, state, { breakdown });
  else if (tab === "weekly") renderSummary(doc, state, { summary, status });
  else renderTrend(doc, state, { trend, groupBy });

  // Footer on every page
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...C.line);
    doc.setLineWidth(0.2);
    doc.line(M, H - 10, W - M, H - 10);
    text(doc, "CDRR Engine | Application Processing Trend", M, H - 5.5, {
      size: 7.5,
      color: C.muted,
    });
    text(doc, `Page ${p} of ${pages}`, W - M, H - 5.5, {
      size: 7.5,
      color: C.muted,
      align: "right",
    });
  }

  const day = new Date().toISOString().slice(0, 10);
  doc.save(`CDRR-Processing-${tab}-${day}.pdf`);
}