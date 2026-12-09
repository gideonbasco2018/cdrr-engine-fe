// src/components/gmp/dashboard/GMPMonitoringTab.jsx
// "Monitoring" — the live/operational half of FGMP Monitoring & Analytics:
// current snapshot, per-record live status, who's carrying open work, and
// what needs attention right now. Trends and composition breakdowns live in
// the sibling Analytics tab instead.
import { useState } from "react";
import { FadeSlideIn } from "../../monitoring/analytics/KpiCard";
import { GMPSectionCard } from "./GMPSectionCard";
import { GMPKpiTile } from "./GMPKpiCard";
import GMPTrendOverview from "./GMPTrendOverview";
import ApplicationMonitoringTable from "./ApplicationMonitoringTable";
import GMPStepRecordsModal from "./GMPStepRecordsModal";
import { SectionHeading, SkeletonBox } from "./gmpAnalyticsShared";
import { GMPPipeline, GMPReleaseGauge, GMPAgingBar, GMPWorkloadList } from "./GMPMonitoringWidgets";

export default function GMPMonitoringTab({
  ui, darkMode, loading,
  kpiView, kpis, dtnKpis,
  workload, byStep, aging, nodKpis, summary, stepTiming,
  year = "All", month = "All", years = ["All"],
}) {
  // The step whose applications are listed in the popup (null = closed).
  const [openStep, setOpenStep] = useState(null);

  return (
    <div>
      {/* ── Right now: the KPI tiles ── */}
      {(kpiView === "both" || kpiView === "reference") && (
        <>
          <div style={{ fontSize: "0.74rem", fontWeight: 600, color: ui.textMuted, marginBottom: 8 }}>
            By reference record — each issuance counted separately
          </div>
          {/* Tiles stacked on the left, the trend chart beside them (same layout as CPR Analytics). */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "stretch", marginBottom: 16 }}>
            <div data-tour="fgmp-kpis" style={{ flex: "0 0 190px", display: "flex", flexDirection: "column", gap: 10 }}>
              {loading || !kpis.length
                ? Array.from({ length: 5 }).map((_, i) => <SkeletonBox key={i} height={84} borderRadius={12} ui={ui} />)
                : kpis.map((k, i) => (
                    <GMPKpiTile key={k.label} icon={k.icon} label={k.label} value={k.value} sub={k.sub} color={k.color} ui={ui} animDelay={i * 60} />
                  ))}
            </div>
            <div data-tour="fgmp-trend" style={{ flex: "1 1 420px", minWidth: 0 }}>
              <GMPTrendOverview ui={ui} darkMode={darkMode} years={years} pageYear={year} pageMonth={month} />
            </div>
          </div>
        </>
      )}

      {(kpiView === "both" || kpiView === "dtn") && (
        <>
          <div style={{ fontSize: "0.74rem", fontWeight: 600, color: ui.textMuted, marginBottom: 8 }}>
            By DTN — "Completed" only once every issuance under it is terminal
          </div>
          <div data-tour="fgmp-dtn-kpis" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10, marginBottom: 16 }}>
            {loading || !dtnKpis.length
              ? Array.from({ length: 5 }).map((_, i) => <SkeletonBox key={i} height={84} borderRadius={12} ui={ui} />)
              : dtnKpis.map((k, i) => (
                  <GMPKpiTile key={k.label} icon={k.icon} label={k.label} value={k.value} sub={k.sub} color={k.color} ui={ui} animDelay={i * 60} />
                ))}
          </div>
        </>
      )}

      {/* ── Where every open application sits right now ── */}
      <div style={{ marginTop: 28 }}>
        <SectionHeading index={2} icon="🧭" title="Applications by step" subtitle="How many open applications are sitting at each workflow step, right now" ui={ui} />
      </div>
      <FadeSlideIn delay={90} style={{ marginBottom: 16 }}>
        <GMPSectionCard tourId="fgmp-pipeline" title="Where every open application sits" subtitle="Decking → OD Releasing — hover a step to see its average hand-over time, click it to list its applications" ui={ui}>
          <GMPPipeline items={byStep} timing={stepTiming} ui={ui} loading={loading} onSelect={setOpenStep} />
        </GMPSectionCard>
      </FadeSlideIn>
      {openStep && (
        <GMPStepRecordsModal step={openStep} year={year} month={month} ui={ui} onClose={() => setOpenStep(null)} />
      )}

      {/* ── Live application status ── */}
      <div style={{ marginTop: 28 }}>
        <SectionHeading index={3} icon="🔎" title="Live application status" subtitle="Search any DTN or establishment for its exact current state" ui={ui} />
      </div>
      <FadeSlideIn delay={100} style={{ marginBottom: 16 }}>
        <GMPSectionCard tourId="fgmp-app-table" title="Application monitoring" subtitle="Live status of individual applications" ui={ui}>
          <ApplicationMonitoringTable ui={ui} darkMode={darkMode} />
        </GMPSectionCard>
      </FadeSlideIn>

      {/* ── Who's carrying the work ── */}
      <div style={{ marginTop: 28 }}>
        <SectionHeading index={4} icon="👷" title="Workload & backlog" subtitle="Who's carrying open work, and how long it's aged" ui={ui} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16, marginBottom: 16 }}>
        <FadeSlideIn delay={120}>
          <GMPSectionCard tourId="fgmp-release-rate" title="Release rate" subtitle="Share of all records that reached final release" ui={ui}>
            <GMPReleaseGauge summary={summary} ui={ui} loading={loading} />
          </GMPSectionCard>
        </FadeSlideIn>
        <FadeSlideIn delay={140}>
          <GMPSectionCard tourId="fgmp-workload" title="Evaluator workload" subtitle="Open tasks per evaluator — hover a bar for avg TAT" ui={ui}>
            <GMPWorkloadList items={workload} ui={ui} loading={loading} />
          </GMPSectionCard>
        </FadeSlideIn>
        <FadeSlideIn delay={180}>
          <GMPSectionCard tourId="fgmp-aging" title="Backlog aging" subtitle="On Process records by days since received" ui={ui}>
            <GMPAgingBar items={aging} ui={ui} loading={loading} />
          </GMPSectionCard>
        </FadeSlideIn>
      </div>

      {/* ── What needs attention ── */}
      <div style={{ marginTop: 28 }}>
        <SectionHeading index={5} icon="📋" title="Compliance status" subtitle="Notice of Deficiency load, right now" ui={ui} />
      </div>
      <div data-tour="fgmp-nod" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
        {loading || !nodKpis.length
          ? Array.from({ length: 4 }).map((_, i) => <SkeletonBox key={i} height={84} borderRadius={12} ui={ui} />)
          : nodKpis.map((k, i) => (
              <GMPKpiTile key={k.label} icon={k.icon} label={k.label} value={k.value} sub={k.sub} color={k.color} ui={ui} animDelay={i * 60} />
            ))}
      </div>
    </div>
  );
}
