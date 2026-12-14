// src/components/monitoring/processingTrend/buildComparisonPdf.js
// Year vs year comparison report (A4 landscape). Returns the jsPDF document
// so the caller can preview it and download it.
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

const W = 297;
const H = 210;
const M = 12;
const CW = W - M * 2;

const C = {
  brand: [24, 99, 220],
  ink: [28, 32, 38],
  muted: [110, 118, 130],
  line: [225, 229, 235],
  soft: [246, 248, 251],
  track: [232, 236, 241],
  white: [255, 255, 255],
  grey: [148, 163, 184],
  greyDark: [100, 116, 139],
  green: [5, 150, 105],
  blue: [37, 99, 235],
  red: [224, 32, 32],
  good: [22, 163, 74],
};

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

// Built-in jsPDF fonts only cover Latin-1, so drop anything else.
const t = (s) =>
  String(s ?? "")
    .replace(/[^\x00-\xFF]/g, "")
    .trim();
const fmt = (n) => Number(n || 0).toLocaleString("en-US");
const signed = (n) => (n > 0 ? "+" : "") + fmt(n);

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

// Axis with round tick steps: returns { max, step }
function niceAxis(v) {
  if (v <= 0) return { max: 10, step: 2 };
  const rough = v / 5;
  const mag = Math.pow(10, Math.floor(Math.log10(rough)));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * mag >= rough) * mag;
  return { max: Math.ceil((v * 1.08) / step) * step, step };
}

function drawHeader(doc, { subtitle, dateText, filterText }) {
  doc.setFillColor(...C.brand);
  doc.rect(0, 0, W, 26, "F");
  text(doc, "CDRR Year Comparison Report", M, 12, {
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
  return 30 + sh + 4;
}

function sectionTitle(doc, y, title, sub) {
  doc.setFillColor(...C.brand);
  doc.roundedRect(M, y, 1.4, sub ? 9 : 6, 0.7, 0.7, "F");
  text(doc, title, M + 4, y + 5, { size: 13, bold: true });
  if (sub) text(doc, sub, M + 4, y + 9.5, { size: 8, color: C.muted });
  return y + (sub ? 14 : 10);
}

// Grouped bars (year A vs year B) with value labels and a line over the bars
function drawCompareChart(
  doc,
  {
    x,
    y,
    w,
    h,
    title,
    sub,
    A,
    B,
    key,
    colorA,
    colorB,
    lineA,
    lineB,
    labelA,
    labelB,
  },
) {
  doc.setFillColor(...C.white);
  doc.setDrawColor(...C.line);
  doc.setLineWidth(0.3);
  doc.roundedRect(x, y, w, h, 2, 2, "FD");
  text(doc, title, x + 5, y + 7, { size: 11, bold: true });
  if (sub) text(doc, sub, x + 5, y + 11.5, { size: 7.5, color: C.muted });

  // legend, right aligned
  let lx = x + w - 5;
  [
    [labelB, colorB],
    [labelA, colorA],
  ].forEach(([lbl, col]) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    lx -= doc.getTextWidth(t(lbl));
    text(doc, lbl, lx, y + 7, { size: 8, color: C.muted });
    lx -= 5;
    doc.setFillColor(...col);
    doc.roundedRect(lx, y + 5.4, 3.6, 2.4, 0.6, 0.6, "F");
    lx -= 5;
  });

  const padL = 14;
  const padR = 5;
  const padT = 19;
  const padB = 9;
  const px = x + padL;
  const py = y + padT;
  const pw = w - padL - padR;
  const ph = h - padT - padB;

  const all = [...A, ...B].filter((r) => r.has).map((r) => r[key]);
  const { max, step } = niceAxis(Math.max(...all, 0));
  const yy = (v) => py + ph - (v / max) * ph;
  const slot = pw / 12;
  const cx = (i) => px + slot * i + slot / 2;

  // grid + y labels
  doc.setLineWidth(0.15);
  for (let v = 0; v <= max + 0.001; v += step) {
    doc.setDrawColor(...(v === 0 ? C.muted : C.line));
    doc.line(px, yy(v), px + pw, yy(v));
    text(doc, fmt(Math.round(v)), px - 2, yy(v) + 1, {
      size: 7,
      color: C.muted,
      align: "right",
    });
  }

  const bw = Math.min(slot * 0.36, 8);
  const series = [
    { rows: A, color: colorA, line: lineA, dx: -bw / 2 },
    { rows: B, color: colorB, line: lineB, dx: bw / 2 },
  ];

  series.forEach((s) => {
    s.rows.forEach((r, i) => {
      if (!r.has) return;
      const bh = (r[key] / max) * ph;
      doc.setFillColor(...s.color);
      doc.rect(cx(i) + s.dx - bw / 2, py + ph - bh, bw, bh, "F");
      text(doc, fmt(r[key]), cx(i) + s.dx, yy(r[key]) - 1, {
        size: 5.5,
        color: C.muted,
        align: "center",
      });
    });
  });

  // line over the bar tops
  series.forEach((s) => {
    doc.setDrawColor(...s.line);
    doc.setFillColor(...s.line);
    doc.setLineWidth(0.4);
    for (let i = 0; i < 12; i++) {
      if (!s.rows[i].has) continue;
      const px1 = cx(i) + s.dx;
      const py1 = yy(s.rows[i][key]);
      doc.circle(px1, py1, 0.55, "F");
      if (i > 0 && s.rows[i - 1].has) {
        doc.line(cx(i - 1) + s.dx, yy(s.rows[i - 1][key]), px1, py1);
      }
    }
  });

  MONTHS.forEach((m, i) =>
    text(doc, m, cx(i), py + ph + 5, {
      size: 7,
      color: C.muted,
      align: "center",
    }),
  );
}

function monthTable(
  doc,
  { startY, left, right, head, body, diffs, diffColor },
) {
  autoTable(doc, {
    startY,
    theme: "plain",
    head: [head],
    body,
    margin: { left, right, top: M, bottom: 14 },
    styles: {
      font: "helvetica",
      fontSize: 8,
      cellPadding: { top: 1.7, bottom: 1.7, left: 2.5, right: 2.5 },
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
    didParseCell: (d) => {
      if (d.column.index === 0) d.cell.styles.halign = "left";
      if (d.section !== "body") return;
      if (d.column.index === 0) d.cell.styles.fontStyle = "bold";
      if (d.row.index >= body.length - 2) {
        d.cell.styles.fontStyle = "bold";
        d.cell.styles.fillColor = C.track;
      }
      if (d.column.index === 3) {
        d.cell.styles.fontStyle = "bold";
        const col = diffColor(diffs[d.row.index]);
        if (col) d.cell.styles.textColor = col;
      }
    },
  });
  return doc.lastAutoTable.finalY;
}

// rowsA / rowsB: 12 items of { received, released } (index 0 = January)
export function buildComparisonPdf({
  yearA,
  yearB,
  rowsA,
  rowsB,
  sameMonths = false,
  filterText = "",
}) {
  const now = new Date();
  const nowY = now.getFullYear();
  const nowM = now.getMonth() + 1;
  // How many months of a year already have data (current year is partial)
  const avail = (y) => (y < nowY ? 12 : y === nowY ? nowM : 0);
  const limit = sameMonths ? Math.min(avail(yearA), avail(yearB)) : 12;
  const prep = (y, rows) =>
    rows.map((r, i) => ({ ...r, has: i < avail(y) && i < limit }));
  const A = prep(yearA, rowsA);
  const B = prep(yearB, rowsB);

  const stat = (rows, key) => {
    const used = rows.filter((r) => r.has);
    const total = used.reduce((s, r) => s + r[key], 0);
    return { total, avg: used.length ? Math.round(total / used.length) : 0 };
  };

  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

  const partial = [yearA, yearB].includes(nowY) && !sameMonths;
  const subtitle = sameMonths
    ? `Monthly received and released: ${yearA} vs ${yearB} (Jan to ${MONTHS[limit - 1] || "-"} only)`
    : `Monthly received and released: ${yearA} vs ${yearB}`;
  let y = drawHeader(doc, {
    subtitle,
    dateText: `Comparing ${yearA} vs ${yearB}`,
    filterText,
  });

  // ── Page 1: charts ──
  const sRecA = stat(A, "received");
  const sRecB = stat(B, "received");
  const sRelA = stat(A, "released");
  const sRelB = stat(B, "released");
  const ch = 66;

  drawCompareChart(doc, {
    x: M,
    y,
    w: CW,
    h: ch,
    title: "Received",
    sub: `${yearA}: ${fmt(sRecA.total)}   |   ${yearB}: ${fmt(sRecB.total)}   |   Difference: ${signed(sRecB.total - sRecA.total)}`,
    A,
    B,
    key: "received",
    colorA: C.grey,
    colorB: C.green,
    lineA: C.greyDark,
    lineB: C.green,
    labelA: String(yearA),
    labelB: String(yearB),
  });
  y += ch + 5;
  drawCompareChart(doc, {
    x: M,
    y,
    w: CW,
    h: ch,
    title: "Released",
    sub: `${yearA}: ${fmt(sRelA.total)}   |   ${yearB}: ${fmt(sRelB.total)}   |   Difference: ${signed(sRelB.total - sRelA.total)}`,
    A,
    B,
    key: "released",
    colorA: C.grey,
    colorB: C.blue,
    lineA: C.greyDark,
    lineB: C.blue,
    labelA: String(yearA),
    labelB: String(yearB),
  });
  y += ch + 4;
  if (partial) {
    text(
      doc,
      `* ${MONTHS_LONG[nowM - 1]} ${nowY} is a partial month (data as of ${now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}).`,
      M,
      y + 2,
      { size: 7.5, color: C.muted },
    );
  }

  // ── Page 2: tables ──
  doc.addPage();
  y = sectionTitle(doc, M, "Monthly Tables", `${yearA} vs ${yearB}, per month`);

  const gap = 8;
  const tw = (CW - gap) / 2;
  const build = (key) => {
    const diffs = [];
    const body = MONTHS.map((m, i) => {
      const a = A[i];
      const b = B[i];
      const d = a.has && b.has ? b[key] - a[key] : null;
      diffs.push(d);
      return [
        m,
        a.has ? fmt(a[key]) : "-",
        b.has ? fmt(b[key]) : "-",
        d == null ? "-" : signed(d),
      ];
    });
    const sa = stat(A, key);
    const sb = stat(B, key);
    diffs.push(sb.total - sa.total, sb.avg - sa.avg);
    body.push(
      ["Total", fmt(sa.total), fmt(sb.total), signed(sb.total - sa.total)],
      ["Monthly Average", fmt(sa.avg), fmt(sb.avg), signed(sb.avg - sa.avg)],
    );
    return { body, diffs };
  };
  const head = [
    "Month",
    String(yearA),
    String(yearB),
    `Difference (${yearB} - ${yearA})`,
  ];

  text(doc, "Received", M, y + 1, { size: 11, bold: true });
  text(doc, "Released", M + tw + gap, y + 1, { size: 11, bold: true });
  const rec = build("received");
  const rel = build("released");
  const f1 = monthTable(doc, {
    startY: y + 4,
    left: M,
    right: W - M - tw,
    head,
    body: rec.body,
    diffs: rec.diffs,
    diffColor: () => null, // more incoming is not good or bad by itself
  });
  const f2 = monthTable(doc, {
    startY: y + 4,
    left: M + tw + gap,
    right: M,
    head,
    body: rel.body,
    diffs: rel.diffs,
    diffColor: (v) => (v > 0 ? C.good : v < 0 ? C.red : null),
  });

  // Summary
  y = Math.max(f1, f2) + 8;
  if (y > H - 50) {
    doc.addPage();
    y = M;
  }
  y = sectionTitle(doc, y, "Received vs Released Summary");
  const net = (r, e) => r - e;
  autoTable(doc, {
    startY: y,
    theme: "plain",
    head: [["Year", "Total Received", "Total Released", "Received - Released"]],
    body: [
      [
        String(yearA),
        fmt(sRecA.total),
        fmt(sRelA.total),
        fmt(net(sRecA.total, sRelA.total)),
      ],
      [
        String(yearB),
        fmt(sRecB.total),
        fmt(sRelB.total),
        fmt(net(sRecB.total, sRelB.total)),
      ],
      [
        "Total",
        fmt(sRecA.total + sRecB.total),
        fmt(sRelA.total + sRelB.total),
        fmt(net(sRecA.total + sRecB.total, sRelA.total + sRelB.total)),
      ],
    ],
    margin: { left: M, right: M, bottom: 14 },
    styles: {
      font: "helvetica",
      fontSize: 8.5,
      cellPadding: { top: 2, bottom: 2, left: 3, right: 3 },
      textColor: C.ink,
      lineColor: C.line,
      lineWidth: { bottom: 0.15 },
      halign: "right",
    },
    headStyles: {
      fillColor: C.brand,
      textColor: C.white,
      fontStyle: "bold",
      fontSize: 8,
      lineWidth: 0,
    },
    alternateRowStyles: { fillColor: C.soft },
    didParseCell: (d) => {
      if (d.column.index === 0) d.cell.styles.halign = "left";
      if (d.section === "body" && (d.column.index === 0 || d.row.index === 2))
        d.cell.styles.fontStyle = "bold";
      if (d.section === "body" && d.row.index === 2)
        d.cell.styles.fillColor = C.track;
    },
  });

  // Footer on every page
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...C.line);
    doc.setLineWidth(0.2);
    doc.line(M, H - 10, W - M, H - 10);
    text(doc, "CDRR Engine | Year Comparison Report", M, H - 5.5, {
      size: 7.5,
      color: C.muted,
    });
    text(doc, `Page ${p} of ${pages}`, W - M, H - 5.5, {
      size: 7.5,
      color: C.muted,
      align: "right",
    });
  }
  return doc;
}
