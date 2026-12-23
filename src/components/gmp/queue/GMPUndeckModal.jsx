// src/components/gmp/queue/GMPUndeckModal.jsx
// FGMP "Undeck" — opened from the Queue row menu on an application that was
// returned / re-routed back to Decking. It sends the application back to
// "not yet decked". The reason is required; it is written to the Application
// Log ("Undecked by <you>: <reason>"). Nothing is deleted — when the Decker
// decks it again, the Decked date and "Decked to" start over from that deck.
import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { undeckGMPApplication } from "../../../api/gmp";
import { FONT } from "../shared/constants";

const AMBER = "#d97706";

export default function GMPUndeckModal({ record, onClose, onSuccess, colors }) {
  const [reason, setReason] = useState("");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape" && !running) onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [running, onClose]);

  const canConfirm = reason.trim().length > 0 && !running;

  const confirm = async () => {
    if (!canConfirm) return;
    setRunning(true);
    setError("");
    try {
      await undeckGMPApplication(record.id, reason.trim());
      await onSuccess?.();
    } catch (e) {
      setError(e?.response?.data?.detail ?? e?.message ?? "Undeck failed. Please try again.");
      setRunning(false);
    }
  };

  const input = {
    width: "100%", boxSizing: "border-box", padding: "8px 10px", borderRadius: 8, fontFamily: FONT,
    fontSize: "0.8rem", background: colors.inputBg, color: colors.textPrimary,
    border: `1px solid ${colors.inputBorder ?? colors.cardBorder}`, outline: "none", resize: "vertical",
  };

  return createPortal(
    <div
      className="gq-anim"
      onClick={() => { if (!running) onClose(); }}
      style={{ position: "fixed", inset: 0, zIndex: 10002, background: "rgba(0,0,0,0.65)", display: "flex", alignItems: "center", justifyContent: "center" }}
    >
      <div
        role="dialog" aria-modal="true" aria-label="Undeck Application"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(500px, 92vw)", maxHeight: "92vh", display: "flex", flexDirection: "column", overflow: "hidden",
          background: colors.cardBg, border: `2px solid ${AMBER}`, borderRadius: 16, fontFamily: FONT,
          boxShadow: "0 24px 80px rgba(217,119,6,0.25), 0 8px 32px rgba(0,0,0,0.4)",
        }}
      >
        {/* Header */}
        <div style={{ padding: "1.1rem 1.5rem", background: "linear-gradient(135deg,#f59e0b,#d97706)", display: "flex", alignItems: "center", gap: 12, flexShrink: 0 }}>
          <span style={{ fontSize: "1.5rem" }}>↩️</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 700, color: "#fff" }}>Undeck Application</h3>
            <p style={{ margin: 0, fontSize: "0.72rem", color: "rgba(255,255,255,0.85)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              DTN {record.dtn ?? "—"}{record.name_of_establishment ? ` · ${record.name_of_establishment}` : ""}
            </p>
          </div>
          {!running && (
            <button type="button" onClick={onClose} aria-label="Close"
              style={{ width: 30, height: 30, borderRadius: 6, border: "1px solid rgba(255,255,255,0.3)", background: "rgba(255,255,255,0.1)", color: "#fff", cursor: "pointer" }}>
              ✕
            </button>
          )}
        </div>

        {/* Body */}
        <div style={{ padding: "1.25rem 1.5rem", overflowY: "auto", flex: 1 }}>
          <div style={{ padding: "10px 12px", borderRadius: 10, fontSize: "0.74rem", lineHeight: 1.5, color: colors.textPrimary, background: "rgba(217,119,6,0.08)", border: "1px solid rgba(217,119,6,0.3)", marginBottom: 14 }}>
            This sends the application back to <b>Not yet decked</b>. The open Decking task is closed and
            written to the Application Log as <b>Undecked</b>. Nothing is deleted. When it is decked
            again, the Decked date and <b>Decked to</b> start over.
          </div>

          {error && (
            <div role="alert" style={{ padding: "10px 12px", borderRadius: 10, fontSize: "0.76rem", lineHeight: 1.5, color: colors.textPrimary, background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.4)", marginBottom: 14 }}>
              <b style={{ color: "#ef4444" }}>❌ Not undecked.</b> {error}
            </div>
          )}

          <label style={{ display: "block", fontSize: "0.7rem", fontWeight: 700, color: colors.textSecondary ?? colors.textTertiary, marginBottom: 5 }}>
            Reason for undecking <span style={{ color: "#ef4444" }}>*</span>
          </label>
          <textarea
            autoFocus value={reason} rows={4} disabled={running}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Why is this application going back to not yet decked?"
            style={input}
          />
        </div>

        {/* Footer */}
        <div style={{ padding: "12px 1.5rem", borderTop: `1px solid ${colors.cardBorder}`, display: "flex", justifyContent: "flex-end", gap: 8, flexShrink: 0 }}>
          <button type="button" onClick={onClose} disabled={running}
            style={{ padding: "8px 18px", borderRadius: 8, fontWeight: 600, fontSize: "0.8rem", fontFamily: FONT, background: "transparent", color: colors.textTertiary, border: `1px solid ${colors.cardBorder}`, cursor: running ? "not-allowed" : "pointer" }}>
            Cancel
          </button>
          <button type="button" onClick={confirm} disabled={!canConfirm}
            style={{ padding: "8px 18px", borderRadius: 8, border: "none", fontWeight: 700, fontSize: "0.8rem", fontFamily: FONT, color: "#fff",
              background: "linear-gradient(135deg,#f59e0b,#d97706)", opacity: canConfirm ? 1 : 0.45, cursor: canConfirm ? "pointer" : "not-allowed" }}>
            {running ? "Undecking…" : "↩️ Undeck"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
