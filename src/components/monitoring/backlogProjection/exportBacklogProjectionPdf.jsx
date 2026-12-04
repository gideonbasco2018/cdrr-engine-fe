// src/components/monitoring/backlogProjection/exportBacklogProjectionPdf.js
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { MAX_MONTHS, durationText, monthLabel } from "./projectionModel";

const BRAND = [24, 119, 242];
const MUTED = [110, 118, 130];
const M = 12;

const fmt = (n) => Math.round(n).toLocaleString("en-US");

export function exportBacklogProjectionPdf({
  baseline,
  params,
  scenarios,
  targets,
  hireMonth,
  excludedEntryTypes,
}) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();

  doc.setFillColor(...BRAND);
  doc.rect(0, 0, W, 24, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("CDRR Backlog Projection", M, 12);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Generated ${new Date().toLocaleString()}`, M, 19);

  const table = (startY, head, body) => {
    autoTable(doc, {
      startY,
      head: [head],
      body,
      theme: "striped",
      styles: { fontSize: 9 },
      headStyles: { fillColor: BRAND },
      margin: { left: M, right: M },
    });
    return doc.lastAutoTable.finalY + 6;
  };

  let y = table(
    30,
    ["Basis", "Value"],
    [
      ["Current In Progress (backlog)", fmt(baseline.backlog)],
      [
        `Average received per month (last ${baseline.months})`,
        fmt(baseline.received),
      ],
      [
        `Average released per month (last ${baseline.months})`,
        fmt(baseline.released),
      ],
      ["Excluded entry types", excludedEntryTypes.join(", ") || "None"],
      ["Current staff", fmt(params.currentStaff)],
      ["New staff start", monthLabel(hireMonth)],
      ["Training months", String(params.rampMonths)],
      [
        "New staff output vs current staff",
        `${Math.round(params.productivity * 100)}%`,
      ],
      ["Target backlog", fmt(params.target)],
    ],
  );

  y = table(
    y,
    [
      "Scenario",
      "Total staff",
      "Capacity / month",
      "Net reduction / month",
      "Time needed",
      "Target reached",
    ],
    scenarios.map((s) => [
      s.label,
      fmt(params.currentStaff + s.added),
      fmt(s.result.monthlyCapacity),
      fmt(s.result.netReduction),
      durationText(s.result.clearedIn),
      s.result.clearedMonth
        ? monthLabel(s.result.clearedMonth)
        : s.result.clearedIn === 0
          ? "Now"
          : `Not within ${MAX_MONTHS / 12} years`,
    ]),
  );

  y = table(
    y,
    ["Reach target within", "Added staff needed"],
    targets.map((t) => [
      `${t.months} months`,
      t.added === null ? "Not possible" : `+${fmt(t.added)}`,
    ]),
  );

  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  const note = doc.splitTextToSize(
    "Estimate only. Assumes incoming applications and output per current staff stay at the average above, new staff add output in proportion to their number, and no other bottleneck limits releases.",
    W - M * 2,
  );
  if (y + 10 > doc.internal.pageSize.getHeight()) {
    doc.addPage();
    y = M;
  }
  doc.text(note, M, y);

  doc.save(
    `CDRR-Backlog-Projection-${new Date().toISOString().slice(0, 10)}.pdf`,
  );
}
