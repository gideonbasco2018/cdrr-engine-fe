// src/components/fda/actions/FDAModalShell.jsx
import { useEffect } from "react";

function FDAModalShell({
  darkMode,
  title,
  badge,
  onClose,
  footer,
  width = 1100,
  children,
}) {
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "unset";
    };
  }, []);

  const theme = darkMode
    ? {
        "--bg": "#1c1c1c",
        "--panel": "#272727",
        "--line": "#383838",
        "--text": "#fff",
        "--muted": "#a1a6b0",
      }
    : {
        "--bg": "#fff",
        "--panel": "#f5f7fa",
        "--line": "#e3e6eb",
        "--text": "#111827",
        "--muted": "#6b7280",
      };

  return (
    <div className="fdam-overlay" style={theme} onClick={onClose}>
      <div
        className="fdam-box"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{ maxWidth: width }}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="fdam-head">
          <span className="fdam-icon">📄</span>
          <h2>{title}</h2>
          {badge && <span className="fdam-badge">{badge}</span>}
          <button
            type="button"
            className="fdam-x"
            onClick={onClose}
            aria-label="Close"
          >
            ×
          </button>
        </header>
        <div className="fdam-body">{children}</div>
        {footer && <footer className="fdam-foot">{footer}</footer>}
      </div>

      <style>{`
        .fdam-overlay { position: fixed; inset: 0; z-index: 9999; background: rgba(0,0,0,.6); backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center; padding: 1rem; }
        .fdam-box { width: 100%; max-height: 90vh; display: flex; flex-direction: column; background: var(--bg); color: var(--text); border: 1px solid var(--line); border-radius: 16px; overflow: hidden; box-shadow: 0 24px 70px rgba(0,0,0,.45); }
        .fdam-head, .fdam-foot { display: flex; align-items: center; gap: .7rem; padding: .85rem 1.25rem; }
        .fdam-head { border-bottom: 1px solid var(--line); }
        .fdam-head h2 { margin: 0; font-size: .95rem; }
        .fdam-icon, .fdam-dot { display: inline-flex; align-items: center; justify-content: center; background: #dbe6ff; color: #2563eb; flex-shrink: 0; }
        .fdam-icon { width: 30px; height: 30px; border-radius: 8px; }
        .fdam-dot { width: 22px; height: 22px; border-radius: 50%; font-size: .7rem; }
        .fdam-badge { font-size: .75rem; color: var(--muted); }
        .fdam-x { margin-left: auto; background: none; border: none; color: var(--muted); font-size: 1.4rem; cursor: pointer; }
        .fdam-body { overflow-y: auto; padding: 1rem 1.25rem; }
        .fdam-foot { justify-content: flex-end; border-top: 1px solid var(--line); }
        .fdam-strip { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 1rem; background: var(--panel); border-radius: 10px; padding: .75rem 1rem; margin-bottom: .8rem; }
        .fdam-strip small { display: block; color: var(--muted); font-size: .65rem; margin-bottom: .3rem; }
        .fdam-strip strong { font-size: .75rem; }
        .fdam-pill { display: inline-block; padding: .15rem .6rem; border-radius: 20px; font-size: .65rem; font-weight: 700; }
        .fdam-cols { display: flex; flex-wrap: wrap; gap: .8rem; align-items: flex-start; }
        .fdam-col { display: flex; flex-direction: column; gap: .8rem; min-width: 0; }
        .fdam-section { border: 1px solid var(--line); border-radius: 10px; }
        section.fdam-section { margin-bottom: .8rem; }
        .fdam-section h3, .fdam-section summary { display: flex; align-items: center; gap: .6rem; margin: 0; padding: .65rem .9rem; border-bottom: 1px solid var(--line); color: #2f6bff; font-size: .78rem; font-weight: 700; }
        .fdam-section summary { cursor: pointer; }
        .fdam-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: .7rem 1.2rem; padding: .8rem .9rem; }
        .fdam-row { display: grid; grid-template-columns: 115px 8px 1fr; gap: .35rem; font-size: .7rem; align-items: center; }
        .fdam-row span { color: var(--muted); }
        .fdam-row strong { word-break: break-word; }
        .fdam-row .na { color: var(--muted); font-style: italic; font-weight: 400; }
        .fdam-field label { display: block; font-size: .68rem; color: var(--muted); margin-bottom: .25rem; }
        .fdam-field input { width: 100%; box-sizing: border-box; background: var(--panel); border: 1px solid var(--line); border-radius: 8px; padding: .5rem .65rem; font-size: .8rem; color: var(--text); }
        .fdam-field input:focus { outline: 2px solid #2f6bff; outline-offset: -1px; }
        .fdam-btn { padding: .5rem 1.2rem; border-radius: 8px; border: 1px solid var(--line); background: none; color: var(--text); font-size: .75rem; font-weight: 600; cursor: pointer; }
        .fdam-btn.primary { background: #2f6bff; border-color: #2f6bff; color: #fff; }
        .fdam-btn:disabled { opacity: .55; cursor: not-allowed; }
        .fdam-result { text-align: center; padding: 1rem 0; }
        .fdam-result div { font-size: 2.4rem; }
      `}</style>
    </div>
  );
}

export default FDAModalShell;
