// src/components/monitoring/backlogProjection/projectionModel.js
// Pure projection math (no React), shared by the view and the PDF export.

export const MAX_MONTHS = 240; // 20-year projection limit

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

export function addMonths(ym, k) {
  const [y, m] = ym.split("-").map(Number);
  const total = y * 12 + (m - 1) + k;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

export function monthDiff(fromYm, toYm) {
  const [y1, m1] = fromYm.split("-").map(Number);
  const [y2, m2] = toYm.split("-").map(Number);
  return (y2 - y1) * 12 + (m2 - m1);
}

export function monthLabel(ym) {
  const [y, m] = ym.split("-");
  return `${MONTHS[Number(m) - 1]} ${y}`;
}

// Averages over the last `windowSize` months of the series
export function getBaseline(series, windowSize) {
  const slice = series.slice(-windowSize);
  const avg = (key) =>
    slice.length ? slice.reduce((s, p) => s + p[key], 0) / slice.length : 0;
  return {
    months: slice.length,
    received: avg("received"),
    released: avg("released"),
    backlog: series.length ? series[series.length - 1].backlog : 0,
  };
}

// Simulates the backlog month by month for a given number of added staff.
// New staff start contributing at `hireOffset` and ramp up linearly over
// `rampMonths` until they reach `productivity` (1 = same as current staff).
export function project({
  backlog,
  received,
  released,
  currentStaff,
  addedStaff,
  startMonth,
  hireOffset,
  rampMonths,
  productivity,
  target,
}) {
  const perStaff = currentStaff > 0 ? released / currentStaff : 0;
  const fullCapacity = released + addedStaff * perStaff * productivity;
  const points = [];
  let current = backlog;
  let clearedIn = current <= target ? 0 : null;

  for (let i = 0; i < MAX_MONTHS && clearedIn === null; i++) {
    const k = i - hireOffset;
    const ramp = k < 0 ? 0 : Math.min(1, (k + 1) / (rampMonths + 1));
    const capacity = released + addedStaff * perStaff * productivity * ramp;
    current = Math.max(0, current + received - capacity);
    points.push({
      month: addMonths(startMonth, i),
      backlog: Math.round(current),
    });
    // Small tolerance to absorb floating point error
    if (current <= target + 1e-6) clearedIn = i + 1;
  }

  return {
    points,
    clearedIn,
    clearedMonth: clearedIn ? points[clearedIn - 1].month : null,
    monthlyCapacity: fullCapacity,
    netReduction: fullCapacity - received,
  };
}

// Smallest number of added staff that reaches the target within `months`.
// Returns null when it is not possible (for example hires arrive too late).
export function staffNeeded(params, months) {
  const fits = (added) => {
    const r = project({ ...params, addedStaff: added });
    return r.clearedIn !== null && r.clearedIn <= months;
  };
  if (fits(0)) return 0;
  let hi = 1;
  while (!fits(hi)) {
    hi *= 2;
    if (hi > 100000) return null;
  }
  let lo = Math.floor(hi / 2);
  while (lo + 1 < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (fits(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}

export function durationText(months) {
  if (months === null) return "Not reached";
  if (months === 0) return "Already reached";
  const y = Math.floor(months / 12);
  const m = months % 12;
  return [y ? `${y} yr` : "", m ? `${m} mo` : ""].filter(Boolean).join(" ");
}
