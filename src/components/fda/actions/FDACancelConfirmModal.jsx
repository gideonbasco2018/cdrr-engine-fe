// src/components/fda/actions/FDACancelConfirmModal.jsx
function FDACancelConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  drugName,
  isCanceled,
  darkMode,
  loading,
  result,
}) {
  if (!isOpen) return null;

  const colors = darkMode
    ? {
        cardBg: "#1c1c1c",
        cardBorder: "#383838",
        textPrimary: "#fff",
        textSecondary: "#aaa",
      }
    : {
        cardBg: "#ffffff",
        cardBorder: "#e5e5e5",
        textPrimary: "#000",
        textSecondary: "#666",
      };

  const actionText = isCanceled ? "Restore" : "Cancel";
  const progressText = isCanceled ? "Restoring..." : "Canceling...";
  const actionColor = isCanceled ? "#4CAF50" : "#f44336";
  const busy = loading && !result;

  let icon = isCanceled ? "♻️" : "🚫";
  let accent = actionColor;
  let title = `${actionText} Drug Registration?`;

  if (result) {
    icon = result.success ? "✅" : "❌";
    accent = result.success ? "#4CAF50" : "#f44336";
    title = result.success
      ? `${actionText} Successful`
      : `${actionText} Failed`;
  }

  const buttonStyle = {
    flex: 1,
    padding: "0.65rem 1rem",
    borderRadius: "8px",
    fontSize: "0.8rem",
    fontWeight: "600",
    cursor: busy ? "not-allowed" : "pointer",
    opacity: busy ? 0.6 : 1,
  };

  return (
    <div
      onClick={busy ? undefined : onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.55)",
        zIndex: 10000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: colors.cardBg,
          border: `1px solid ${colors.cardBorder}`,
          borderRadius: "14px",
          padding: "1.75rem",
          maxWidth: "400px",
          width: "100%",
          textAlign: "center",
          boxShadow: "0 20px 60px rgba(0,0,0,0.35)",
        }}
      >
        <div
          style={{
            width: "52px",
            height: "52px",
            borderRadius: "50%",
            background: `${accent}1f`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "1.6rem",
            margin: "0 auto 1rem",
          }}
        >
          {icon}
        </div>

        <h3
          style={{
            margin: "0 0 0.6rem",
            fontSize: "1.05rem",
            fontWeight: "700",
            color: colors.textPrimary,
          }}
        >
          {title}
        </h3>

        <p
          style={{
            margin: "0 0 1.4rem",
            fontSize: "0.8rem",
            lineHeight: 1.5,
            color: colors.textSecondary,
            wordBreak: "break-word",
          }}
        >
          {result ? (
            result.message
          ) : (
            <>
              Are you sure you want to {actionText.toLowerCase()}{" "}
              <strong style={{ color: colors.textPrimary }}>
                "{drugName}"
              </strong>
              ?{" "}
              {isCanceled
                ? "This will make the drug registration active again."
                : "This will mark the drug registration as canceled."}
            </>
          )}
        </p>

        <div style={{ display: "flex", gap: "0.6rem" }}>
          {result ? (
            <button
              type="button"
              onClick={onClose}
              style={{
                ...buttonStyle,
                background: accent,
                border: "none",
                color: "#fff",
              }}
            >
              OK
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                disabled={busy}
                style={{
                  ...buttonStyle,
                  background: "transparent",
                  border: `1px solid ${colors.cardBorder}`,
                  color: colors.textPrimary,
                }}
              >
                Close
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={busy}
                style={{
                  ...buttonStyle,
                  background: actionColor,
                  border: "none",
                  color: "#fff",
                }}
              >
                {busy ? progressText : actionText}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default FDACancelConfirmModal;
