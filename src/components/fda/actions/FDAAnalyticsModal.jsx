import { useEffect, useState } from "react";
import { getDrugAnalytics } from "../../../api/fdaverifportal";

const SECTIONS = [
  ["by_source", "By Source"],
  ["by_classification", "Top Classifications"],
  ["by_dosage_form", "Top Dosage Forms"],
  ["by_country", "Top Countries of Origin"],
  ["uploads_per_year", "Uploads per Year"],
  ["expiring_soon", "Expiring in the Next 12 Months"],
];

function FDAAnalyticsModal({
  isOpen,
  onClose,
  source,
  hideDuplicates,
  hideCanceled,
  hideExpired,
  darkMode,
}) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setData(null);
    setFailed(false);
    getDrugAnalytics({
      source,
      hide_duplicates: hideDuplicates,
      hide_canceled: hideCanceled,
      hide_expired: hideExpired,
    })
      .then((result) => active && setData(result))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [isOpen, source, hideDuplicates, hideCanceled, hideExpired]);

  if (!isOpen) return null;

  const border = `1px solid ${darkMode ? "#2a2a2a" : "#e5e5e5"}`;
  const card = { border, borderRadius: 8, padding: "0.7rem" };

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10000,
        background: "rgba(0,0,0,0.6)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 1000,
          maxHeight: "85vh",
          overflowY: "auto",
          padding: "1.2rem",
          borderRadius: 12,
          border,
          background: darkMode ? "#121212" : "#fff",
          color: darkMode ? "#ddd" : "#222",
          fontSize: "0.72rem",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <strong style={{ fontSize: "0.9rem" }}>Analytics</strong>
          <button onClick={onClose}>Close</button>
        </div>

        {!data && !failed && <p>Loading analytics...</p>}
        {failed && <p>Failed to load analytics.</p>}

        {data && (
          <>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                gap: "0.6rem",
                margin: "0.9rem 0",
              }}
            >
              {Object.entries(data.summary).map(([key, value]) => (
                <div key={key} style={card}>
                  <div style={{ opacity: 0.6, textTransform: "capitalize" }}>
                    {key.replaceAll("_", " ")}
                  </div>
                  <div style={{ fontSize: "1.2rem", fontWeight: 700 }}>
                    {value.toLocaleString()}
                  </div>
                </div>
              ))}
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
                gap: "0.6rem",
              }}
            >
              {SECTIONS.map(([key, title]) => {
                const items = data[key];
                const max = Math.max(1, ...items.map((i) => i.count));
                return (
                  <div key={key} style={card}>
                    <strong>{title}</strong>
                    {items.length === 0 && <p>No data.</p>}
                    {items.map((item) => (
                      <div key={item.label} style={{ marginTop: "0.45rem" }}>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            gap: "0.5rem",
                          }}
                        >
                          <span>{item.label}</span>
                          <span>{item.count.toLocaleString()}</span>
                        </div>
                        <div
                          style={{
                            height: 5,
                            borderRadius: 3,
                            width: `${(item.count / max) * 100}%`,
                            background: "#4CAF50",
                          }}
                        />
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default FDAAnalyticsModal;
