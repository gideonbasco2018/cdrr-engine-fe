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
  buttonSlot,
  defaultOpen = true,
}) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [withBox, setWithBox] = useState(true);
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
    signatories: withBox,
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
    const openButton = (
      <button type="button" onClick={() => setOpen(true)} style={button}>
        📄 Show CPR Preview
      </button>
    );
    // Beside "Type Doc Released" in Step 1; in place everywhere else
    return buttonSlot ? createPortal(openButton, buttonSlot) : openButton;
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
        <strong style={{ flex: 1 }}>
          CPR Preview {loading && "· generating…"}
        </strong>

        <button
          type="button"
          role="switch"
          aria-checked={withBox}
          onClick={() => setWithBox((v) => !v)}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            flexShrink: 0,
            padding: 0,
            background: "transparent",
            border: "none",
            color: colors.textPrimary,
            fontSize: "0.72rem",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          <span
            style={{
              position: "relative",
              width: 30,
              height: 16,
              borderRadius: 16,
              background: withBox ? "#2196F3" : "#6b7280",
              transition: "background 0.2s",
            }}
          >
            <span
              style={{
                position: "absolute",
                top: 2,
                left: withBox ? 16 : 2,
                width: 12,
                height: 12,
                borderRadius: "50%",
                background: "#fff",
                transition: "left 0.2s",
              }}
            />
          </span>
          Signature box
        </button>
        {url && !error && !loading && (
          <a
            href={url}
            download={`CPR_${record.dtn}${withBox ? "" : "_no_box"}.pdf`}
            style={button}
          >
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
