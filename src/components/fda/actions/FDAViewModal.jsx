// src/components/fda/actions/FDAViewModal.jsx
import FDAModalShell from "./FDAModalShell";

const LEFT = [
  [
    "💊",
    "Product Details",
    [
      ["brand_name", "Brand Name"],
      ["generic_name", "Generic Name"],
      ["dosage_strength", "Dosage Strength"],
      ["dosage_form", "Dosage Form"],
      ["classification", "Classification"],
      ["pharmacologic_category", "Pharma Category"],
      ["packaging", "Packaging"],
    ],
  ],
  [
    "ℹ",
    "Company Information",
    [
      ["manufacturer", "Manufacturer"],
      ["country_of_origin", "Country"],
      ["trader", "Trader"],
      ["importer", "Importer"],
      ["distributor", "Distributor"],
    ],
  ],
];

const RIGHT = [
  [
    "#",
    "Registration Information",
    [
      ["reference_number", "Reference No."],
      ["app_type", "Application Type"],
      ["issuance_date", "Issuance Date"],
      ["expiry_date", "Expiry Date"],
    ],
  ],
  [
    "✓",
    "Upload Information",
    [
      ["uploaded_by", "Uploaded By"],
      ["date_uploaded", "Date Uploaded"],
    ],
  ],
];

function FDAViewModal({ isOpen, onClose, data, darkMode }) {
  if (!isOpen || !data) return null;

  const expired = data.expiry_date && new Date(data.expiry_date) < new Date();

  let status = ["Active", "#dcfce7", "#15803d"];
  if (expired) status = ["Expired", "#ffedd5", "#c2410c"];
  if (data.is_canceled === "Y") status = ["Canceled", "#fee2e2", "#b91c1c"];

  const format = (key) => {
    if (!data[key]) return null;
    if (key === "date_uploaded")
      return new Date(data[key]).toLocaleString("en-US");
    return data[key];
  };

  const renderColumn = (cards, flex) => (
    <div className="fdam-col" style={{ flex }}>
      {cards.map(([icon, title, fields]) => (
        <details key={title} className="fdam-section" open>
          <summary>
            <span className="fdam-dot">{icon}</span>
            {title}
          </summary>
          <div className="fdam-grid">
            {fields.map(([key, label]) => (
              <div key={key} className="fdam-row">
                <span>{label}</span>
                <span>:</span>
                <strong className={format(key) ? undefined : "na"}>
                  {format(key) || "N/A"}
                </strong>
              </div>
            ))}
          </div>
        </details>
      ))}
    </div>
  );

  return (
    <FDAModalShell
      darkMode={darkMode}
      title="Drug Registration Details"
      onClose={onClose}
      footer={
        <button type="button" className="fdam-btn" onClick={onClose}>
          Close
        </button>
      }
    >
      <div className="fdam-strip">
        <div>
          <small>Status</small>
          <span
            className="fdam-pill"
            style={{ background: status[1], color: status[2] }}
          >
            {status[0]}
          </span>
        </div>
        {[
          ["Registration No.", "registration_number"],
          ["Reference No.", "reference_number"],
          ["Application Type", "app_type"],
          ["Expiry Date", "expiry_date"],
        ].map(([label, key]) => (
          <div key={key}>
            <small>{label}</small>
            <strong>{data[key] || "N/A"}</strong>
          </div>
        ))}
      </div>

      <div className="fdam-cols">
        {renderColumn(LEFT, "3 1 420px")}
        {renderColumn(RIGHT, "2 1 300px")}
      </div>
    </FDAModalShell>
  );
}

export default FDAViewModal;
