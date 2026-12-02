// src/components/gmp/shared/DocumentsFileButton.jsx
// The Documents button of the FGMP Tasks and FGMP Queue tables: a small file icon
// in a rounded box with the number of uploaded files as a round badge on its top
// corner. Same look as the Files button in the CPR Assignments / Queue table
// (components/reports/DataTable.jsx), so the two systems read alike.
// Click opens the Documents popup. With no files the icon is dimmed and there is
// no badge, but the button stays — it is how you open the popup to add one.
import React from "react";

const FilesIcon = ({ size = 16 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <polyline points="14 3 14 8 19 8" />
    <line x1="9" y1="13" x2="15" y2="13" />
    <line x1="9" y1="17" x2="13" y2="17" />
  </svg>
);

export default function DocumentsFileButton({ count = 0, onClick, colors, darkMode }) {
  const has = count > 0;
  return (
    <div style={{ display: "flex", justifyContent: "center" }}>
      <button
        type="button"
        // Filled soft gray box. Hover / press go a shade DARKER, never whiter —
        // the rules for .gq-doc live in shared/buttonAnim.js and read these vars.
        className="gq-doc"
        onClick={(e) => { e.stopPropagation(); onClick?.(); }}
        title={has ? `${count} document${count > 1 ? "s" : ""} — click to open` : "No documents yet — click to open / add"}
        aria-label={has ? `${count} document${count > 1 ? "s" : ""}. Click to open.` : "No documents yet. Click to open or add."}
        style={{
          "--gq-doc-bg":    darkMode ? "#34373c" : "#eceef1",
          "--gq-doc-hover": darkMode ? "#43464c" : "#dcdfe4",
          "--gq-doc-press": darkMode ? "#4d5057" : "#cfd3d9",
          position: "relative",
          width: 30,
          height: 30,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          background: "var(--gq-doc-bg)",
          border: "none",
          borderRadius: 8,
          boxShadow: darkMode ? "0 1px 2px rgba(0,0,0,0.35)" : "0 1px 3px rgba(15,23,42,0.10)",
          color: has ? (darkMode ? "#d1d5db" : "#4b5563") : colors.textTertiary,
          opacity: has ? 1 : 0.6,
          cursor: "pointer",
        }}
      >
        <FilesIcon size={16} />
        {has && (
          <span
            style={{
              position: "absolute",
              top: -6,
              right: -6,
              minWidth: 16,
              height: 16,
              padding: "0 4px",
              borderRadius: 999,
              background: "#6b7280",
              color: "#fff",
              fontSize: "0.55rem",
              fontWeight: 800,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              border: `1.5px solid ${colors.cardBg}`,
            }}
          >
            {count}
          </span>
        )}
      </button>
    </div>
  );
}
