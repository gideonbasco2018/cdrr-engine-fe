// components/tasks/viewdetails/components/CprPreviewPanel.jsx
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { previewCpr } from "../../../../api/reports";
import { FIELD_KEY_TO_DB } from "../config/fields";

// Read the backend message (error bodies arrive as a Blob)
async function readError(err) {
  const { response } = err;
  if (!response) return err.message;
  let detail = response.data instanceof Blob ? await response.data.text() : "";
  try {
    detail = JSON.stringify(JSON.parse(detail).detail);
  } catch {
    // Not JSON, keep the raw text
  }
  return `${response.status}: ${detail || err.message}`;
}

export default function CprPreviewPanel({
  record,
  editedFields = {},
  supervisor = "",
  approvalFields,
  colors,
  slot,
  onOpenChange,
  defaultOpen = true,
}) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(defaultOpen);

  // Unsaved edits from Full Details, keyed by DB column
  const fields = {};
  Object.entries(editedFields).forEach(([key, value]) => {
    const dbKey = FIELD_KEY_TO_DB[key];
    if (dbKey) fields[dbKey] = value;
  });

  const body = JSON.stringify({
    reg_no: approvalFields.regNo ?? "",
    valid_until: approvalFields.secpaExpDate ?? "",
    date_issued: approvalFields.secpaIssuedOn ?? "",
    fields,
    supervisor,
  });

  // Tell the modal to make room for the preview column
  useEffect(() => {
    onOpenChange?.(open);
    return () => onOpenChange?.(false);
  }, [open, onOpenChange]);

  // Regenerate after the user stops typing
  useEffect(() => {
    if (!open) return; // don't generate while hidden
    const controller = new AbortController();
    setLoading(true);
    setError("");
    const timer = setTimeout(async () => {
      try {
        const pdf = await previewCpr(
          record.mainDbId,
          JSON.parse(body),
          controller.signal,
        );
        setUrl(URL.createObjectURL(pdf));
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error("CPR preview failed:", err);
        setError(await readError(err));
      }
      setLoading(false);
    }, 800);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [body, record.mainDbId, open]);

  useEffect(() => () => url && URL.revokeObjectURL(url), [url]);

  const button = {
    background: "#2196F3",
    color: "#fff",
    border: "none",
    borderRadius: 6,
    padding: "0.35rem 0.7rem",
    fontSize: "0.72rem",
    fontWeight: 700,
    cursor: "pointer",
    textDecoration: "none",
  };

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} style={button}>
        📄 Show CPR Preview
      </button>
    );
  }

  if (!slot) return null;

  // Rendered into the right column provided by ViewDetailsModal
  return createPortal(
    <aside
      style={{
        flex: 1,
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
        background: colors.cardBg,
      }}
    >
      <header
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: 8,
          color: colors.textPrimary,
          fontSize: "0.8rem",
        }}
      >
        <strong style={{ flexShrink: 0 }}>
          CPR Preview {loading && "· generating…"}
        </strong>
        <span
          style={{
            flex: 1,
            minWidth: 0,
            padding: "0.25rem 0.6rem",
            border: "1px solid rgba(245,158,11,0.4)",
            borderRadius: 6,
            background: "rgba(245,158,11,0.1)",
            color: "#d97706",
            fontSize: "0.65rem",
            lineHeight: 1.35,
          }}
        >
          <strong>Note:</strong> This CPR preview is still under testing and
          checking. It is provided to give you an idea of the generated CPR. If
          you choose to use it or print it for signature, please verify all
          details first. The decision and responsibility remain with the
          evaluator/user.
        </span>
        {url && !error && (
          <a href={url} download={`CPR_${record.dtn}.pdf`} style={button}>
            Download
          </a>
        )}
        <button onClick={() => setOpen(false)} style={button}>
          Hide
        </button>
      </header>
      {error ? (
        <p style={{ color: "#ef4444", padding: 12, fontSize: "0.75rem" }}>
          Failed to generate. {error}
        </p>
      ) : (
        url && (
          <iframe
            title="CPR preview"
            src={`${url}#toolbar=0&navpanes=0&view=FitH`}
            style={{ flex: 1, border: "none" }}
          />
        )
      )}
    </aside>,
    slot,
  );
}
