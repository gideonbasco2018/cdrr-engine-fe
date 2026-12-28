import { useEffect, useState } from "react";

const TONES = {
  danger: { color: "#ef4444", icon: "🚫", button: "Confirm Cancellation" },
  restore: { color: "#22c55e", icon: "♻️", button: "Restore Record" },
  bulk: { color: "#f59e0b", icon: "📦", button: "Apply to Selected" },
  edit: { color: "#4CAF50", icon: "✏️", button: "Save Changes" },
};

const getTone = (title) => {
  if (/cancel/i.test(title)) return TONES.danger;
  if (/restore/i.test(title)) return TONES.restore;
  if (/bulk/i.test(title)) return TONES.bulk;
  return TONES.edit;
};

function FDAReasonModal({ title, required, onSubmit, onClose, darkMode }) {
  const [reason, setReason] = useState("");
  const [remarks, setRemarks] = useState("");
  const tone = getTone(title);
  const isDisabled = required && !reason.trim();

  useEffect(() => {
    const handleKeyDown = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const theme = {
    "--tone": tone.color,
    "--bg": darkMode ? "#161616" : "#ffffff",
    "--panel": darkMode ? "#1f1f1f" : "#f6f7f8",
    "--line": darkMode ? "#2e2e2e" : "#e3e5e8",
    "--text": darkMode ? "#f1f1f1" : "#1a1a1a",
    "--muted": darkMode ? "#9a9a9a" : "#6b7280",
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isDisabled) return;
    onSubmit({ reason: reason.trim(), remarks: remarks.trim() });
  };

  return (
    <div className="fdar-overlay" style={theme}>
      <form
        className="fdar-card"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onSubmit={handleSubmit}
      >
        <div className="fdar-header">
          <span className="fdar-icon">{tone.icon}</span>
          <div>
            <h3>{title}</h3>
            <p>This will be recorded in the change history.</p>
          </div>
          <button
            type="button"
            className="fdar-close"
            aria-label="Close"
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <div className="fdar-body">
          <label className="fdar-field">
            <span className="fdar-label">
              Reason
              {required ? <b> *</b> : <em> (Optional)</em>}
              <small>{reason.length}/255</small>
            </span>
            <input
              autoFocus
              maxLength={255}
              placeholder="State the reason for this action"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>

          <label className="fdar-field">
            <span className="fdar-label">
              Remarks<em> (Optional)</em>
            </span>
            <textarea
              rows={3}
              placeholder="Add any additional notes"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </label>
        </div>

        <div className="fdar-footer">
          <button type="button" className="fdar-btn" onClick={onClose}>
            Back
          </button>
          <button
            type="submit"
            className="fdar-btn fdar-primary"
            disabled={isDisabled}
          >
            {tone.button}
          </button>
        </div>
      </form>

      <style>{`
        .fdar-overlay { position: fixed; inset: 0; z-index: 15000; display: flex; align-items: center; justify-content: center; padding: 1rem; background: rgba(0,0,0,.65); backdrop-filter: blur(3px); }
        .fdar-card { width: 100%; max-width: 440px; overflow: hidden; border-radius: 14px; border: 1px solid var(--line); border-top: 3px solid var(--tone); background: var(--bg); color: var(--text); box-shadow: 0 24px 60px rgba(0,0,0,.45); animation: fdar-in .18s ease-out; }
        .fdar-header { display: flex; align-items: center; gap: .75rem; padding: 1rem 1.2rem; border-bottom: 1px solid var(--line); }
        .fdar-header h3 { margin: 0; font-size: .92rem; }
        .fdar-header p { margin: .15rem 0 0; font-size: .7rem; color: var(--muted); }
        .fdar-icon { display: grid; place-items: center; width: 38px; height: 38px; flex-shrink: 0; border-radius: 10px; background: color-mix(in srgb, var(--tone) 16%, transparent); font-size: 1.1rem; }
        .fdar-close { margin-left: auto; align-self: flex-start; background: none; border: none; color: var(--muted); cursor: pointer; font-size: .85rem; }
        .fdar-body { display: flex; flex-direction: column; gap: .9rem; padding: 1.1rem 1.2rem; }
        .fdar-field { display: flex; flex-direction: column; gap: .35rem; }
        .fdar-label { font-size: .72rem; font-weight: 600; }
        .fdar-label b { color: #ef4444; }
        .fdar-label em { font-style: normal; font-weight: 400; color: var(--muted); }
        .fdar-label small { float: right; font-weight: 400; color: var(--muted); }
        .fdar-field input, .fdar-field textarea { width: 100%; box-sizing: border-box; padding: .6rem .7rem; border-radius: 8px; border: 1px solid var(--line); background: var(--panel); color: var(--text); font: inherit; font-size: .76rem; resize: vertical; }
        .fdar-field input:focus, .fdar-field textarea:focus { outline: none; border-color: var(--tone); box-shadow: 0 0 0 3px color-mix(in srgb, var(--tone) 22%, transparent); }
        .fdar-footer { display: flex; justify-content: flex-end; gap: .6rem; padding: .8rem 1.2rem; border-top: 1px solid var(--line); background: var(--panel); }
        .fdar-btn { padding: .5rem 1rem; border-radius: 8px; border: 1px solid var(--line); background: transparent; color: var(--text); font-size: .74rem; font-weight: 600; cursor: pointer; transition: filter .15s, opacity .15s; }
        .fdar-btn:hover:not(:disabled) { filter: brightness(1.15); }
        .fdar-primary { border-color: var(--tone); background: var(--tone); color: #fff; }
        .fdar-btn:disabled { opacity: .4; cursor: not-allowed; }
        @keyframes fdar-in { from { opacity: 0; transform: translateY(8px) scale(.98); } }
      `}</style>
    </div>
  );
}

export default FDAReasonModal;
