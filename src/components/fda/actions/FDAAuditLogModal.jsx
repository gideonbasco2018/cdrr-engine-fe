// src/components/fda/actions/FDAAuditLogModal.jsx
import { useEffect, useState } from "react";
import { getDrugAuditLogs } from "../../../api/fdaverifportal";
import FDAModalShell from "./FDAModalShell";

const ACTION_COLORS = {
  UPDATE: ["#dbe6ff", "#1d4ed8"],
  CANCEL: ["#fee2e2", "#b91c1c"],
  RESTORE: ["#dcfce7", "#15803d"],
};

function FDAAuditLogModal({ drug, onClose, darkMode }) {
  const [logs, setLogs] = useState([]);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    if (!drug) return;
    let active = true;
    setStatus("loading");
    getDrugAuditLogs(drug.id)
      .then((data) => {
        if (!active) return;
        setLogs(data);
        setStatus("ready");
      })
      .catch(() => active && setStatus("error"));
    return () => {
      active = false;
    };
  }, [drug]);

  if (!drug) return null;

  const ready = status === "ready";

  return (
    <FDAModalShell
      darkMode={darkMode}
      title="Change History"
      badge={drug.registration_number || "N/A"}
      onClose={onClose}
      footer={
        <button type="button" className="fdam-btn" onClick={onClose}>
          Close
        </button>
      }
    >
      <div className="fdam-strip">
        {[
          ["Brand Name", drug.brand_name],
          ["Generic Name", drug.generic_name],
          ["Total Changes", ready ? String(logs.length) : "..."],
        ].map(([label, value]) => (
          <div key={label}>
            <small>{label}</small>
            <strong>{value || "N/A"}</strong>
          </div>
        ))}
      </div>

      <section className="fdam-section">
        <h3>
          <span className="fdam-dot">🕘</span>
          Activity Log
        </h3>

        {status === "loading" && <p className="fdam-note">Loading...</p>}
        {status === "error" && (
          <p className="fdam-note">
            Failed to load change history. Close this window and try again.
          </p>
        )}
        {ready && logs.length === 0 && (
          <p className="fdam-note">No changes recorded.</p>
        )}

        {ready && logs.length > 0 && (
          <div className="fdam-table">
            <table>
              <thead>
                <tr>
                  {[
                    "Date",
                    "User",
                    "Action",
                    "Field",
                    "Old Value",
                    "New Value",
                    "Reason",
                    "Remarks",
                  ].map((heading) => (
                    <th key={heading}>{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => {
                  const [background, color] =
                    ACTION_COLORS[log.action] || ACTION_COLORS.UPDATE;
                  return (
                    <tr key={log.id}>
                      <td>
                        {new Date(log.changed_at).toLocaleString("en-US")}
                      </td>
                      <td>{log.changed_by}</td>
                      <td>
                        <span
                          className="fdam-pill"
                          style={{ background, color }}
                        >
                          {log.action}
                        </span>
                      </td>
                      <td className="fdam-cap">
                        {log.field_name.replaceAll("_", " ")}
                      </td>
                      <td style={{ color: "#ef4444" }}>
                        {log.old_value || "(empty)"}
                      </td>
                      <td style={{ color: "#22c55e" }}>
                        {log.new_value || "(empty)"}
                      </td>
                      <td>{log.reason || "-"}</td>
                      <td>{log.remarks || "-"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <style>{`
        .fdam-note { margin: 0; padding: 1.2rem; text-align: center; font-size: .75rem; color: var(--muted); }
        .fdam-table { overflow-x: auto; }
           .fdam-table table { width: 100%; min-width: 900px; border-collapse: collapse; font-size: .72rem; }
        .fdam-table th, .fdam-table td { padding: .6rem .9rem; text-align: left; vertical-align: top; border-bottom: 1px solid var(--line); word-break: break-word; }
        .fdam-table th { color: var(--muted); font-weight: 600; }
        .fdam-table tbody tr:hover { background: var(--panel); }
        .fdam-table tbody tr:last-child td { border-bottom: none; }
        .fdam-cap { text-transform: capitalize; }
      `}</style>
    </FDAModalShell>
  );
}

export default FDAAuditLogModal;
