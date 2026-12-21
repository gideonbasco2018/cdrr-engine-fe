// PDF template for the Released / Completed popup (A4 landscape)

// Neutral palette with a single green accent
const INK = [31, 41, 55];
const GRAY = [107, 114, 128];
const LINE = [229, 231, 235];
const HEAD = [243, 244, 246];
const ACCENT = [46, 125, 80];
const WHITE = [255, 255, 255];
const MARGIN = 10;
const FOOTER_TEXT = "CDRR-DBMS https://cdrr-db.fda.gov.ph";

const LOGOS = {
  fda: "images/FDA.png",
  doh: "images/DOH.png",
  bagong: "images/bagong-pilipinas-logo.png",
};

// Loads an image from /public and downsizes it to keep the PDF small.
// Resolves to null if the file is missing, so the report still downloads.
const loadLogo = (path) =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 600 / img.naturalWidth);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve({
        data: canvas.toDataURL("image/png"),
        ratio: canvas.width / canvas.height,
      });
    };
    img.onerror = () => {
      console.warn(`Logo not found: ${path}`);
      resolve(null);
    };
    img.src = `${import.meta.env.BASE_URL}${path}`;
  });

// Size of a logo fitted inside a box without stretching it
const fit = (logo, maxW, maxH) => {
  if (!logo) return { w: 0, h: 0 };
  const w = Math.min(maxW, maxH * logo.ratio);
  return { w, h: w / logo.ratio };
};

// Official letterhead, centered at the top of the page
function drawLetterhead(doc, { fda, doh, bagong }) {
  const width = doc.internal.pageSize.getWidth();
  const centerY = 16;
  const lines = [
    ["normal", "Republic of the Philippines"],
    ["normal", "Department of Health"],
    ["bold", "FOOD AND DRUG ADMINISTRATION"],
  ];

  doc.setFontSize(13);
  const textW = Math.max(
    ...lines.map(([style, text]) => {
      doc.setFont("times", style);
      return doc.getTextWidth(text);
    }),
  );

  const a = fit(fda, 42, 18);
  const b = fit(doh, 20, 20);
  const c = fit(bagong, 26, 22);
  const total = a.w + 3 + b.w + 7 + 7 + textW + 22 + c.w;
  let x = (width - total) / 2;

  const place = (logo, size) => {
    if (logo)
      doc.addImage(logo.data, "PNG", x, centerY - size.h / 2, size.w, size.h);
  };

  place(fda, a);
  x += a.w + 3;
  place(doh, b);
  x += b.w + 7;

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.5);
  doc.line(x, centerY - 10, x, centerY + 10);
  x += 7;

  doc.setTextColor(0, 0, 0);
  lines.forEach(([style, text], i) => {
    doc.setFont("times", style);
    doc.text(text, x, centerY - 4 + i * 5.5);
  });
  x += textW + 22;

  place(bagong, c);
}

// The built-in PDF font does not handle every dash character
const clean = (v) =>
  String(v ?? "")
    .replace(/[\u2012-\u2015]/g, "-")
    .replace(/\s+/g, " ");

const countBy = (rows, getKey) => {
  const map = new Map();
  for (const r of rows) {
    const key = getKey(r) || "Unknown";
    map.set(key, (map.get(key) || 0) + 1);
  }
  return [...map];
};

// Right-aligns the given columns, including their header and total cells
const alignRight = (columns) => (data) => {
  if (columns.includes(data.column.index)) data.cell.styles.halign = "right";
};

// Thin horizontal bar drawn inside a table cell
const drawBar = (doc, cell, ratio) => {
  doc.setFillColor(...ACCENT);
  doc.rect(
    cell.x + 2,
    cell.y + cell.height / 2 - 1.2,
    Math.max(1, (cell.width - 4) * ratio),
    2.4,
    "F",
  );
};

const COLUMNS = {
  released: [
    "Released date",
    "DTN",
    "Brand Name",
    "Evaluator",
    "S&E",
    "Checker",
    "Supervisor",
    "App Type",
    "Entry Type",
    "Product Class",
    "Processing Type",
    "TAT (days)",
  ],
  completed: [
    "Completed date",
    "DTN",
    "Brand Name",
    "Person",
    "Step",
    "Action",
    "App Type",
    "Entry Type",
    "Processing Type",
    "Application Status",
    "Current Step",
  ],
};

export async function exportReleasedPdf({
  rows,
  isCompleted,
  title,
  subtitle,
  filename,
}) {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const [fda, doh, bagong] = await Promise.all(
    [LOGOS.fda, LOGOS.doh, LOGOS.bagong].map(loadLogo),
  );

  const doc = new jsPDF({ orientation: "landscape", format: "a4" });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const inner = width - MARGIN * 2;

  const baseTable = {
    theme: "plain",
    margin: { left: MARGIN, right: MARGIN, top: 14, bottom: 14 },
    styles: {
      fontSize: 8,
      cellPadding: 2,
      textColor: INK,
      valign: "middle",
      lineColor: LINE,
      lineWidth: { bottom: 0.2 },
    },
    headStyles: { fillColor: HEAD, textColor: INK, fontStyle: "bold" },
    footStyles: { fillColor: WHITE, textColor: INK, fontStyle: "bold" },
    showFoot: "lastPage",
  };

  const heading = (text, y) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...INK);
    doc.text(text, MARGIN, y);
  };

  // Letterhead
  drawLetterhead(doc, { fda, doh, bagong });
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.3);
  doc.line(MARGIN, 30, width - MARGIN, 30);

  // Title block
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(...INK);
  doc.text(clean(title), MARGIN, 39);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...GRAY);
  const subLines = doc.splitTextToSize(clean(subtitle), inner - 80);
  doc.text(subLines, MARGIN, 45);
  doc.text(
    `Generated ${new Date().toLocaleString("en-US")}`,
    width - MARGIN,
    39,
    { align: "right" },
  );

  // Summary cards
  const personKey = isCompleted ? "Person" : "Evaluator";
  const people = countBy(rows, (r) => r[personKey]).sort((a, b) => b[1] - a[1]);
  const cards = [
    [isCompleted ? "Completed logs" : "Released applications", rows.length],
    ["Unique DTNs", new Set(rows.map((r) => r.DTN)).size],
    [
      isCompleted ? "Persons" : "Evaluators",
      people.filter(([name]) => name !== "Unassigned").length,
    ],
  ];
  const cardY = 46 + subLines.length * 3.8;
  const cardW = (inner - 8) / 3;
  cards.forEach(([label, value], i) => {
    const x = MARGIN + i * (cardW + 4);
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, cardY, cardW, 18, 1.5, 1.5, "S");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...GRAY);
    doc.text(label, x + 4, cardY + 6);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(...INK);
    doc.text(value.toLocaleString("en-US"), x + 4, cardY + 14);
  });

  let y = cardY + 28;

  // Year received summary with bars
  if (!isCompleted) {
    const years = countBy(
      rows,
      (r) => String(r["Date Received Central"]).slice(0, 4) || "No date",
    ).sort((a, b) => a[0].localeCompare(b[0]));
    const max = Math.max(1, ...years.map(([, n]) => n));

    heading("Released by year received", y);
    autoTable(doc, {
      ...baseTable,
      startY: y + 3,
      head: [["Year", "Graph", "Released", "%"]],
      body: years.map(([year, n]) => [
        year,
        "",
        n,
        `${Math.round((n / rows.length) * 100)}%`,
      ]),
      foot: [["Total", "", rows.length, "100%"]],
      columnStyles: {
        0: { cellWidth: 30 },
        2: { cellWidth: 25 },
        3: { cellWidth: 20 },
      },
      didParseCell: alignRight([2, 3]),
      didDrawCell: (data) => {
        if (data.section !== "body" || data.column.index !== 1) return;
        drawBar(doc, data.cell, years[data.row.index][1] / max);
      },
    });
    y = doc.lastAutoTable.finalY + 11;
  }

  // Summary per user
  if (y > height - 45) {
    doc.addPage();
    y = 18;
  }
  const topCount = people[0]?.[1] || 1;
  const alignUser = alignRight([3, 4]);
  heading("Summary per user", y);
  autoTable(doc, {
    ...baseTable,
    startY: y + 3,
    head: [["#", "User", "Graph", isCompleted ? "Logs" : "Released", "%"]],
    body: people.map(([name, n], i) => [
      i + 1,
      clean(name),
      "",
      n,
      `${((n / rows.length) * 100).toFixed(1)}%`,
    ]),
    foot: [["", "Total", "", rows.length, "100%"]],
    columnStyles: {
      0: { cellWidth: 14 },
      1: { cellWidth: 80 },
      3: { cellWidth: 25 },
      4: { cellWidth: 20 },
    },
    didParseCell: alignUser,
    didDrawCell: (data) => {
      if (data.section !== "body" || data.column.index !== 2) return;
      drawBar(doc, data.cell, people[data.row.index][1] / topCount);
    },
  });

  // Detailed list
  const columns = COLUMNS[isCompleted ? "completed" : "released"];
  doc.addPage();
  heading("Detailed list", 16);
  autoTable(doc, {
    ...baseTable,
    startY: 19,
    head: [["#", ...columns]],
    body: rows.map((r, i) => [i + 1, ...columns.map((c) => clean(r[c]) || "-")]),
    styles: { ...baseTable.styles, fontSize: 6.5, cellPadding: 1.5 },
  });

  // Page footer
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p += 1) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...GRAY);
    doc.text(FOOTER_TEXT, MARGIN, height - 6);
    doc.text(`Page ${p} of ${pages}`, width - MARGIN, height - 6, {
      align: "right",
    });
  }

  doc.save(filename);
}