// src/components/dashboard/GMPPostEvalStatusCard.jsx
// "Post-Evaluation Status" — FGMP Dashboard only, no CPR counterpart.
// Applications the current user finished their own part on (a COMPLETED
// step they were the assignee of) that aren't released yet. Mirrors
// RecentApplicationsCard's structure exactly (Card/CardHeader primitives,
// same row anatomy) so it reads as native to this Dashboard, not bolted on.
import { Card } from "./CardPrimitives";
import {
  FB,
  POST_EVAL_ANIM_CSS,
  POST_EVAL_GROUP_RETURNED,
  postEvalChipTone,
} from "./constants";
import { GMP_STEP_MAP } from "../gmp/shared/constants";

// How many rows the card shows, and therefore how many skeleton rows it
// reserves while loading. Exported so the dashboard's fetch asks for exactly
// this many — the two used to be separate 4s and could drift apart, which
// would make the card jump in height as the real rows replaced the
// placeholders.
export const POST_EVAL_CARD_ROWS = 8;

const CHIP_BASE = {
  display: "inline-flex",
  alignItems: "center",
  gap: 5,
  fontSize: "0.72rem",
  fontWeight: 700,
  padding: "3px 10px",
  borderRadius: 99,
  whiteSpace: "nowrap",
};

// One labelled chip row. The header is what makes the card answer "what came
// back to me" at a glance; the chips inside it stay one-per-label so an
// evaluator can still see WHICH step each application is sitting at.
function ChipGroup({ ui, label, items, delay = 0 }) {
  return (
    <div className="pe-row" style={{ animationDelay: `${delay}ms` }}>
      <p
        style={{
          margin: "0 0 4px",
          fontSize: "0.66rem",
          fontWeight: 700,
          letterSpacing: "0.06em",
          textTransform: "uppercase",
          color: ui.textSub,
        }}
      >
        {label}
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {items.map((b) => {
          const tone = postEvalChipTone(b.step, b.group === POST_EVAL_GROUP_RETURNED);
          return (
            <span
              key={b.step}
              style={{
                ...CHIP_BASE,
                background: tone.background ?? ui.progressBg,
                color: tone.color ?? ui.textMuted,
              }}
            >
              {tone.icon} {b.step}{" "}
              <b style={{ fontVariantNumeric: "tabular-nums", fontWeight: 800 }}>{b.count}</b>
            </span>
          );
        })}
      </div>
    </div>
  );
}

// "Released" — how many released applications this user worked on (each counted
// once). A button: it opens the See-all popup on that list.
function ReleasedGroup({ ui, count, onOpen, delay = 0 }) {
  return (
    <div data-tour="db-released" className="pe-row" style={{ animationDelay: `${delay}ms` }}>
      <p
        style={{
          margin: "0 0 4px",
          fontSize: "0.66rem",
          fontWeight: 700,
          letterSpacing: "0.06em",
          textTransform: "uppercase",
          color: ui.textSub,
        }}
      >
        Released
      </p>
      <button
        type="button"
        className="pe-chip"
        onClick={onOpen}
        title="Released applications you worked on (each counted once). Click to see the list."
        style={{
          ...CHIP_BASE,
          border: "1px solid transparent",
          fontFamily: "inherit",
          cursor: "pointer",
          background: "rgba(16,185,129,0.16)",
          color: "#0d9a6b",
        }}
      >
        ✔ Released <b style={{ fontVariantNumeric: "tabular-nums", fontWeight: 800 }}>{count}</b>
      </button>
    </div>
  );
}

function fmtDay(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-PH", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

export default function GMPPostEvalStatusCard({
  ui,
  breakdown, // [{ step, count, group }]
  data, // rows: { gmp_id, dtn, lto_company, your_step, completed_date, current_step, return_reason }
  loading,
  error,
  onRetry,
  released = 0, // released applications the user worked on (summary.released)
  onOpenReleased,
  onSeeAll,
  onRowClick,
}) {
  const returnedChips = breakdown.filter((b) => b.group === POST_EVAL_GROUP_RETURNED);
  const forwardChips = breakdown.filter((b) => b.group !== POST_EVAL_GROUP_RETURNED);

  return (
    <Card ui={ui} data-tour="db-posteval">
      <style>{POST_EVAL_ANIM_CSS}</style>
      <div style={{ borderBottom: `1px solid ${ui.divider}` }}>
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            padding: "14px 16px 10px",
            gap: 10,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <h2 style={{ fontSize: "1.05rem", fontWeight: 700, color: ui.textPrimary, margin: 0 }}>
              Post-Evaluation Status
            </h2>
            {!loading && !error && (
              <div style={{ display: "flex", flexDirection: "column", gap: 9, marginTop: 8 }}>
                {breakdown.length === 0 && released === 0 ? (
                  <span style={{ fontSize: "0.8rem", color: ui.textSub }}>
                    Nothing waiting on another step right now.
                  </span>
                ) : (
                  <>
                    {forwardChips.length > 0 && (
                      <ChipGroup ui={ui} label="Moved forward" items={forwardChips} />
                    )}
                    {returnedChips.length > 0 && (
                      <ChipGroup
                        ui={ui}
                        label="Returned to me"
                        items={returnedChips}
                        delay={60}
                      />
                    )}
                    {released > 0 && (
                      <ReleasedGroup
                        ui={ui}
                        count={released}
                        onOpen={onOpenReleased}
                        delay={120}
                      />
                    )}
                  </>
                )}
              </div>
            )}
          </div>
          <button
            onClick={onSeeAll}
            style={{
              background: "none",
              border: "none",
              color: FB,
              fontSize: "0.84rem",
              fontWeight: 600,
              cursor: "pointer",
              padding: 0,
              whiteSpace: "nowrap",
              flexShrink: 0,
              marginTop: 2,
            }}
          >
            See all
          </button>
        </div>
      </div>

      {loading &&
        Array.from({ length: POST_EVAL_CARD_ROWS }).map((_, i) => (
          <div
            key={i}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              padding: "11px 16px",
              borderBottom:
                i < POST_EVAL_CARD_ROWS - 1 ? `1px solid ${ui.divider}` : "none",
            }}
          >
            <div
              className="pe-skel"
              style={{
                width: 40,
                height: 40,
                borderRadius: 8,
                flexShrink: 0,
                backgroundColor: ui.progressBg,
                animationDelay: `${i * 90}ms`,
              }}
            />
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
              <div
                className="pe-skel"
                style={{
                  width: 150,
                  height: 10,
                  borderRadius: 4,
                  backgroundColor: ui.progressBg,
                  animationDelay: `${i * 90 + 60}ms`,
                }}
              />
              <div
                className="pe-skel"
                style={{
                  width: 100,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: ui.progressBg,
                  animationDelay: `${i * 90 + 120}ms`,
                }}
              />
            </div>
            <div
              className="pe-skel"
              style={{
                width: 90,
                height: 22,
                borderRadius: 99,
                flexShrink: 0,
                backgroundColor: ui.progressBg,
                animationDelay: `${i * 90 + 40}ms`,
              }}
            />
          </div>
        ))}

      {!loading && error && (
        <div style={{ padding: "1.5rem", textAlign: "center", color: "#e02020", fontSize: "0.82rem" }}>
          ⚠️ {error}{" "}
          <button
            onClick={onRetry}
            style={{
              background: "none",
              border: "none",
              color: FB,
              cursor: "pointer",
              fontSize: "0.82rem",
              fontWeight: 600,
              fontFamily: "inherit",
            }}
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && data.length === 0 && (
        <div style={{ padding: "2rem", textAlign: "center", color: ui.textMuted, fontSize: "0.82rem" }}>
          Nothing here — everything you've finished has already moved to release, or nothing's been completed yet.
        </div>
      )}

      {!loading &&
        !error &&
        data.map((row, i, arr) => {
          const yourStep = GMP_STEP_MAP[row.your_step];
          const isReturn = Boolean(row.return_reason);
          const currentStepLabel = row.return_reason || row.current_step;
          const tone = postEvalChipTone(currentStepLabel, isReturn);
          return (
            <div
              key={row.gmp_id}
              className="pe-row"
              style={{
                animationDelay: `${Math.min(i, 8) * 45}ms`,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "11px 16px",
                borderBottom: i < arr.length - 1 ? `1px solid ${ui.divider}` : "none",
                // Edge marker on anything back on this user's desk, so the
                // rows that need action are findable without reading chips.
                borderLeft: isReturn ? `3px solid ${tone.background}` : "none",
                cursor: onRowClick ? "pointer" : "default",
              }}
              onClick={() => onRowClick && onRowClick(row)}
              onMouseEnter={(e) => (e.currentTarget.style.background = ui.hoverBg)}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 8,
                    background: yourStep ? `${yourStep.color}26` : ui.progressBg,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "1.1rem",
                    flexShrink: 0,
                  }}
                >
                  {yourStep?.icon ?? "📄"}
                </div>
                <div style={{ minWidth: 0 }}>
                  <p
                    style={{
                      margin: 0,
                      fontSize: "0.86rem",
                      fontWeight: 600,
                      color: ui.textPrimary,
                      fontFamily: "ui-monospace,monospace",
                    }}
                  >
                    {row.dtn || "—"}
                  </p>
                  <p
                    style={{
                      margin: 0,
                      fontSize: "0.78rem",
                      color: ui.textSub,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      maxWidth: 220,
                    }}
                  >
                    {row.lto_company || "—"}
                  </p>
                  <p
                    style={{
                      margin: "2px 0 0",
                      fontSize: "0.72rem",
                      color: ui.textMuted,
                    }}
                  >
                    📌 Completed as {row.your_step || "—"} · {fmtDay(row.completed_date)}
                  </p>
                </div>
              </div>
              <div style={{ flexShrink: 0, marginLeft: 10 }}>
                <span
                  style={{
                    ...CHIP_BASE,
                    background: tone.background ?? ui.progressBg,
                    color: tone.color ?? ui.textMuted,
                  }}
                >
                  {tone.icon} {currentStepLabel || "—"}
                </span>
              </div>
            </div>
          );
        })}
    </Card>
  );
}
