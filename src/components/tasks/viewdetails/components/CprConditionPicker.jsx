// components/tasks/viewdetails/components/CprConditionPicker.jsx
import { useState } from "react";
import { createPortal } from "react-dom";

// Keep the wording the same as CPR_CONDITIONS in app/crud/main_db.py
const CPR_CONDITIONS = {
  A: "This is subject to batch notification.",
  B: "This is subject to lot release certification.",
  C: "This is subject to compliance with the requirements under FDA Circular No. 2013-004 for Monitored Release (MR) drug products.",
  D: "Subject to post-marketing surveillance of the marketing authorization holder’s strict compliance to the Generic Labeling Requirements following the applicable provisions of A.O No. 2016-0008 for drug products for human use and A.O. No. 105 s. 1991 for veterinary drug products.",
  E: "Submit a satisfactory Bioequivalence Study Report or Biowaiver (whichever is applicable) within the validity of this CPR in accordance with FDA Circular No. 2016-019.",
  F: "Dangerous Drug - To be prescribed by a PDEA S-2 licensed practitioner in a DOH (yellow) prescription form. It is a habit-forming drug.",
  G: "Dangerous Drug - To be prescribed by a PDEA S-2 licensed practitioner in a personalized ordinary prescription form. It is a habit-forming drug.",
  H: "Patient Information Leaflet - Appropriate information for the consumers shall be written in Filipino and/or local dialects, as appropriate.",
  I: "Submit a Certificate of Good Manufacturing Practice (GMP) Compliance of Foreign Drug Manufacturer(s) within the validity of this CPR in accordance with A. O. No. 2013-0022 and FDA Circular 2014-016.",
  J: "Review of the submitted Bioequivalence Study Report or Biowaiver, whichever is applicable, shall be completed by the FDA within the validity of this CPR; correspondingly, this CPR shall be revoked if product interchangeability has not been established.",
  K: "Subject to satisfactory compliance to the post-approval commitments detailed in the letter accompanying this CPR.",
};

// "SCEK", "ek", "E, K" -> ["E", "K"]. Ordinary text or N/A -> []
function toLetters(value) {
  const text = String(value ?? "")
    .replace(/[\s,;/&.]+/g, "")
    .toUpperCase()
    .replace(/^SC/, ""); // stored as SC + letters, e.g. SCADIK
  if (!/^[A-K]*$/.test(text)) return [];
  return Object.keys(CPR_CONDITIONS).filter((l) => text.includes(l));
}

export default function CprConditionPicker({
  value,
  onChange,
  colors,
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState([]);

  const current = String(value ?? "").trim();
  const isOtherText =
    current && current.toUpperCase() !== "N/A" && !toLetters(current).length;

  const openModal = () => {
    if (disabled) return;
    setPicked(toLetters(value));
    setOpen(true);
  };

  const toggle = (letter) =>
    setPicked((prev) =>
      prev.includes(letter)
        ? prev.filter((l) => l !== letter)
        : [...prev, letter],
    );

  const apply = () => {
    onChange(picked.length ? `SC${[...picked].sort().join("")}` : "");
    setOpen(false);
  };

  const button = {
    padding: "0.45rem 1rem",
    borderRadius: 7,
    border: `1px solid ${colors.cardBorder}`,
    background: colors.inputBg,
    color: colors.textPrimary,
    fontSize: "0.75rem",
    fontWeight: 700,
    cursor: "pointer",
  };

  return (
    <>
      <div style={{ display: "flex", gap: "0.4rem" }}>
        <input
          type="text"
          readOnly
          value={current}
          placeholder="Click to select..."
          disabled={disabled}
          onClick={openModal}
          onKeyDown={(e) => e.key === "Enter" && openModal()}
          style={{
            flex: 1,
            minWidth: 0,
            boxSizing: "border-box",
            padding: "0.55rem 0.75rem",
            background: colors.inputBg,
            border: `1px solid ${colors.inputBorder}`,
            borderRadius: 7,
            color: colors.textPrimary,
            fontSize: "0.82rem",
            cursor: disabled ? "default" : "pointer",
          }}
        />
        <button
          type="button"
          title="Set CPR Condition to N/A"
          disabled={disabled}
          onClick={() => onChange("N/A")}
          style={button}
        >
          N/A
        </button>
      </div>

      {open &&
        createPortal(
          <div
            onClick={() => setOpen(false)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 1200,
              background: "rgba(0,0,0,0.55)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: "min(640px, 94vw)",
                maxHeight: "85vh",
                display: "flex",
                flexDirection: "column",
                background: colors.cardBg,
                border: `1px solid ${colors.cardBorder}`,
                borderRadius: 12,
                color: colors.textPrimary,
              }}
            >
              <h3 style={{ margin: 0, padding: "1rem", fontSize: "0.9rem" }}>
                CPR Condition
              </h3>

              <div style={{ overflowY: "auto", padding: "0 1rem" }}>
                {isOtherText && (
                  <p style={{ color: "#f59e0b", fontSize: "0.72rem" }}>
                    Current text "{current}" will be replaced when you apply.
                  </p>
                )}
                {Object.entries(CPR_CONDITIONS).map(([letter, text]) => (
                  <label
                    key={letter}
                    style={{
                      display: "flex",
                      gap: "0.6rem",
                      padding: "0.45rem 0",
                      fontSize: "0.76rem",
                      lineHeight: 1.45,
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={picked.includes(letter)}
                      onChange={() => toggle(letter)}
                    />
                    <strong>{letter}</strong>
                    <span>{text}</span>
                  </label>
                ))}
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "0.5rem",
                  padding: "1rem",
                }}
              >
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  style={button}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={apply}
                  style={{ ...button, background: "#2196F3", color: "#fff" }}
                >
                  Apply
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
