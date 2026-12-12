// Pieces of world chrome shared by the live 3D world and the still-image fallback:
// bottom bar, impact chips, case-study pill and the Role / Problem / Impact drawer.
import { useEffect, useRef, useState } from "react";
import { ExternalLink, Info, X } from "lucide-react";
import { SEMAAI_WORLD as T } from "@/constants/testIds";
import { semaaiWorldContent as content } from "../semaaiWorldContent";

// Dimmed and clearly marked until Yahya confirms them (draft: false in the content file).
export const ImpactChips = () => (
  <ul className="semaai-chips" data-testid={T.chips}>
    {content.chips.map((c) => (
      <li key={c.text} className={`semaai-chip ${c.draft ? "is-draft" : ""}`}>
        {c.draft && <span className="semaai-chip-tag">{content.draftTag}</span>}
        {c.text}
      </li>
    ))}
  </ul>
);

// Disabled pill until caseStudyUrl (or any caseStudies url) is set in the content file.
export const CaseStudyPill = () => {
  const [open, setOpen] = useState(false);
  const links = content.caseStudies.filter((c) => c.url);
  if (content.caseStudyUrl) {
    return (
      <a className="semaai-pill" href={content.caseStudyUrl} data-testid={T.caseStudy}>
        Case study
      </a>
    );
  }
  if (links.length) {
    return (
      <span className="semaai-pill-wrap">
        <button type="button" className="semaai-pill" aria-expanded={open} onClick={() => setOpen((v) => !v)} data-testid={T.caseStudy}>
          Case studies
        </button>
        {open && (
          <ul className="semaai-pill-list">
            {links.map((l) => (
              <li key={l.label}>
                <a href={l.url}>{l.label}</a>
              </li>
            ))}
          </ul>
        )}
      </span>
    );
  }
  return (
    <button type="button" className="semaai-pill is-disabled" aria-disabled="true" data-tip={content.caseStudyLabel} onClick={(e) => e.preventDefault()} data-testid={T.caseStudy}>
      {content.caseStudyLabel}
    </button>
  );
};

export const BottomBar = ({ onInfo, onReadText, readTextLabel = content.controls.readAsText, infoRef }) => (
  <footer className="semaai-bottom" data-testid={T.bottomBar}>
    <p className="semaai-role" data-testid={T.roleLine}>
      {content.roleLine}
    </p>
    <div className="semaai-bottom-actions">
      {onReadText && (
        <button type="button" className="semaai-link" onClick={onReadText} data-testid={T.readAsText}>
          {readTextLabel}
        </button>
      )}
      <button ref={infoRef} type="button" className="semaai-icon-btn" onClick={onInfo} aria-label={content.controls.info} data-testid={T.infoButton}>
        <Info size={16} aria-hidden="true" />
      </button>
      <CaseStudyPill />
    </div>
  </footer>
);

export const InfoDrawer = ({ open, onClose }) => {
  const close = useRef(null);
  const d = content.drawer;
  useEffect(() => {
    if (open && close.current) close.current.focus({ preventScroll: true });
  }, [open]);
  return (
    <aside className={`semaai-drawer ${open ? "is-open" : ""}`} aria-hidden={!open} aria-label={d.title} data-testid={T.drawer}>
      <div className="semaai-drawer-head">
        <h2 className="semaai-h">{d.title}</h2>
        <button ref={close} type="button" className="semaai-icon-btn" onClick={onClose} aria-label={content.tour.close} tabIndex={open ? 0 : -1} data-testid={T.drawerClose}>
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <h3 className="semaai-sub">{d.role}</h3>
      <p>{content.roleLine}</p>
      <h3 className="semaai-sub">{d.problem}</h3>
      <p className="is-placeholder">{d.problemText}</p>
      <h3 className="semaai-sub">{d.impact}</h3>
      <p className="is-placeholder">{d.impactText}</p>
      <ImpactChips />
      <a className="semaai-source" href={d.sourceUrl} target="_blank" rel="noopener noreferrer" tabIndex={open ? 0 : -1} data-testid={T.sourceLink}>
        {d.source}
        <ExternalLink size={12} aria-hidden="true" />
      </a>
    </aside>
  );
};
