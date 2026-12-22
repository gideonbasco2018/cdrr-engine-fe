// src/components/fda/actions/FDAEditModal.jsx
import { useEffect, useState } from "react";
import FDAModalShell from "./FDAModalShell";

// ISO 3166-1 country codes, converted to English names by the browser
const COUNTRY_CODES =
  "AD AE AF AG AI AL AM AO AR AS AT AU AW AZ BA BB BD BE BF BG BH BI BJ BM BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CK CL CM CN CO CR CU CV CW CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FO FR GA GB GD GE GH GI GL GM GN GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH PK PL PR PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WS YE ZA ZM ZW";

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });

const OPTIONS = {
  country: COUNTRY_CODES.split(" ")
    .map((code) => regionNames.of(code))
    .sort((a, b) => a.localeCompare(b)),
  classification: [
    "Prescription (Rx) Drug",
    "Over-the-Counter (OTC) Drug",
    "Household Remedy (HR)",
    "N/A",
  ],
};

const SECTIONS = [
  [
    "💊",
    "Product Details",
    [
      ["registration_number", "Registration Number"],
      ["generic_name", "Generic Name"],
      ["brand_name", "Brand Name"],
      ["dosage_strength", "Dosage Strength"],
      ["dosage_form", "Dosage Form"],
      ["classification", "Classification", "classification"],
      ["packaging", "Packaging"],
      ["pharmacologic_category", "Pharmacologic Category"],
    ],
  ],
  [
    "ℹ",
    "Company Information",
    [
      ["manufacturer", "Manufacturer"],
      ["trader", "Trader"],
      ["importer", "Importer"],
      ["distributor", "Distributor"],
      ["country_of_origin", "Country", "country"],
    ],
  ],
  [
    "#",
    "Registration Information",
    [
      ["app_type", "Application Type"],
      ["issuance_date", "Issuance Date", "date"],
      ["expiry_date", "Expiry Date", "date"],
    ],
  ],
];

function Dropdown({ id, value, options, searchable, onSelect }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const matches = options.filter((name) =>
    name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const close = () => {
    setOpen(false);
    setQuery("");
  };

  return (
    <div
      className="fdam-dd"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) close();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <button
        id={id}
        type="button"
        className="fdam-dd-trigger"
        aria-expanded={open}
        onClick={(e) => {
          e.currentTarget.focus();
          if (open) close();
          else setOpen(true);
        }}
      >
        <span>{value || "Select..."}</span>
        <span>▾</span>
      </button>

      {open && (
        <div
          className="fdam-dd-menu"
          ref={(el) => el?.scrollIntoView({ block: "nearest" })}
        >
          {searchable && (
            <input
              autoFocus
              placeholder="Search..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          )}
          <div className="fdam-dd-list" onMouseDown={(e) => e.preventDefault()}>
            {matches.map((name) => (
              <button
                key={name}
                type="button"
                className={name === value ? "active" : undefined}
                onClick={() => {
                  onSelect(name);
                  close();
                }}
              >
                {name}
              </button>
            ))}
            {matches.length === 0 && <p>No match found</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function FDAEditModal({
  isOpen,
  onClose,
  data,
  onSave,
  darkMode,
  loading,
  result,
  onDismissResult,
}) {
  const [formData, setFormData] = useState({});

  useEffect(() => {
    if (data) setFormData({ ...data });
  }, [data]);

  if (!isOpen || !data) return null;

  const busy = loading && !result;

  let title = "Edit Drug Registration";
  if (result) title = result.success ? "Changes Saved" : "Update Failed";

  const setField = (key, value) =>
    setFormData((prev) => ({ ...prev, [key]: value }));

  const renderInput = (key, type) => {
    const value = formData[key] || "";

    if (OPTIONS[type]) {
      return (
        <Dropdown
          id={`fda-${key}`}
          value={value}
          options={OPTIONS[type]}
          searchable={type === "country"}
          onSelect={(name) => setField(key, name)}
        />
      );
    }

    return (
      <input
        id={`fda-${key}`}
        type={type}
        value={value}
        onChange={(e) => setField(key, e.target.value)}
      />
    );
  };

  const footer = result ? (
    <button
      type="button"
      className="fdam-btn primary"
      onClick={result.success ? onClose : onDismissResult}
    >
      {result.success ? "OK" : "Back to form"}
    </button>
  ) : (
    <>
      <button
        type="button"
        className="fdam-btn"
        onClick={onClose}
        disabled={busy}
      >
        Cancel
      </button>
      <button
        type="button"
        className="fdam-btn primary"
        onClick={() => onSave(formData)}
        disabled={busy || !formData.registration_number?.trim()}
      >
        {busy ? "Saving..." : "Save changes"}
      </button>
    </>
  );

  return (
    <FDAModalShell
      darkMode={darkMode}
      title={title}
      badge={data.registration_number}
      onClose={busy ? undefined : onClose}
      footer={footer}
      width={result ? 420 : 960}
    >
      {result ? (
        <div className="fdam-result">
          <div>{result.success ? "✅" : "❌"}</div>
          <p>{result.message}</p>
        </div>
      ) : (
        SECTIONS.map(([icon, heading, fields]) => (
          <section key={heading} className="fdam-section">
            <h3>
              <span className="fdam-dot">{icon}</span>
              {heading}
            </h3>
            <div
              className={
                heading === "Company Information"
                  ? "fdam-grid fdam-company"
                  : "fdam-grid"
              }
            >
              {fields.map(([key, label, type = "text"]) => (
                <div key={key} className={`fdam-field fdam-${type}`}>
                  <label htmlFor={`fda-${key}`}>{label}</label>
                  {renderInput(key, type)}
                </div>
              ))}
            </div>
          </section>
        ))
      )}

      <style>{`
        .fdam-dd { position: relative; }
        .fdam-dd-trigger { width: 100%; display: flex; justify-content: space-between; gap: .5rem; text-align: left; background: var(--panel); border: 1px solid var(--line); border-radius: 8px; padding: .5rem .65rem; font-size: .8rem; color: var(--text); cursor: pointer; }
        .fdam-dd-trigger:focus { outline: 2px solid #2f6bff; outline-offset: -1px; }
        .fdam-dd-menu { position: absolute; top: calc(100% + 4px); left: 0; right: 0; z-index: 20; background: var(--panel); border: 1px solid var(--line); border-radius: 8px; padding: .3rem; box-shadow: 0 10px 25px rgba(0,0,0,.4); }
        .fdam-dd-list { max-height: 160px; overflow-y: auto; margin-top: .25rem; }
        .fdam-dd-list button { display: block; width: 100%; text-align: left; background: none; border: none; border-radius: 6px; padding: .35rem .5rem; font-size: .75rem; color: var(--text); cursor: pointer; }
        .fdam-dd-list button:hover, .fdam-dd-list button.active { background: #2f6bff; color: #fff; }
        .fdam-dd-list p { margin: .4rem .5rem; font-size: .75rem; color: var(--muted); }
        .fdam-company { grid-template-columns: 2fr 1fr; }
        .fdam-company .fdam-field { grid-column: 1; }
        .fdam-company .fdam-country { grid-column: 2; grid-row: 1; }
        @media (max-width: 640px) {
          .fdam-company { grid-template-columns: 1fr; }
          .fdam-company .fdam-country { grid-column: 1; grid-row: auto; }
        }
      `}</style>
    </FDAModalShell>
  );
}

export default FDAEditModal;
