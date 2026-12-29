// components/tasks/ProcessFlowModal.jsx
import { useEffect } from "react";
import { createPortal } from "react-dom";
import ProcessFlowChart from "./ProcessFlowChart";

export default function ProcessFlowModal({ onClose, colors, darkMode }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1200,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(0,0,0,0.65)",
        backdropFilter: "blur(4px)",
      }}
    >
      <div
        role="dialog"
        aria-label="Process flow"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(1100px, 95vw)",
          height: "92vh",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          background: colors.cardBg,
          border: `1px solid ${colors.cardBorder}`,
          borderRadius: 14,
          boxShadow: "0 20px 60px rgba(0,0,0,0.45)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0.4rem 0.9rem",
            borderBottom: `1px solid ${colors.cardBorder}`,
            color: colors.textPrimary,
            fontSize: "0.85rem",
            fontWeight: 700,
          }}
        >
          📜 Process Flow
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{
              width: 28,
              height: 28,
              borderRadius: 6,
              border: `1px solid ${colors.cardBorder}`,
              background: "transparent",
              color: colors.textSecondary,
              cursor: "pointer",
            }}
          >
            ✕
          </button>
        </div>
        <ProcessFlowChart darkMode={darkMode} />
      </div>
    </div>,
    document.body,
  );
}
