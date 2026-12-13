// Pieces of Kargo world chrome shared by the live 3D world and the still-image fallback:
// draft / placeholder markers, bottom bar, impact chip, case-study pill and the info drawer.
import { useEffect, useRef } from "react";
import { ArrowRight, ExternalLink, Info, X } from "lucide-react";
import { KARGO_WORLD as T } from "@/constants/testIds";
import { kargoWorldContent as content } from "../kargoWorldContent";

export const DEBUG = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("debug") === "1";

const MARK = /(\[(?:DRAFT|PLACEHOLDER)[^\]]*\])/;

// What a visitor sees: DRAFT markers are removed (the text stays), PLACEHOLDER items vanish.
// Returns null when nothing is left.
export function visitorText(text) {
  const s = text
    .split(MARK)
    .filter((_, i) => i % 2 === 0)
    .join("")
    .replace(/\s+,/g, ",")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s,]+|[\s,]+$/g, "");
  return s || null;
}

// Renders a content string. Visitors get the clean text (or nothing); with ?debug=1 every
// marker shows as a yellow badge so Yahya can see what is still to confirm.
export const Draft = ({ text, as: Tag = "span", ...rest }) => {
  if (!DEBUG) {
    const s = visitorText(text);
    return s ? <Tag {...rest}>{s}</Tag> : null;
  }
  return (
    <Tag {...rest}>
      {text.split(MARK).map((part, i) =>
        i % 2 ? (
          <mark key={i} className="kargo-badge" data-testid={T.draftBadge}>
            {part.slice(1, -1)}
          </mark>
        ) : (
          part
        )
      )}
    </Tag>
  );
};

// One small chip from the CV draft: dimmed and dashed until Yahya confirms it.
export const ImpactChip = () => <Draft as="p" className="kargo-chip is-draft" text={content.chip} data-testid={T.chip} />;

// Disabled pill until caseStudyUrl is set in the content file.
export const CaseStudyPill = () =>
  content.caseStudyUrl ? (
    <a className="kargo-pill" href={content.caseStudyUrl} data-testid={T.caseStudy}>
      {content.caseStudyLink}
      <ArrowRight size={13} aria-hidden="true" />
    </a>
  ) : (
    <button type="button" className="kargo-pill is-disabled" aria-disabled="true" title={content.caseStudyLabel} data-tip={content.caseStudyLabel} onClick={(e) => e.preventDefault()} data-testid={T.caseStudy}>
      {content.caseStudyLabel}
    </button>
  );

export const BottomBar = ({ onInfo, onReadText, infoRef }) => (
  <footer className="kargo-bottom" data-testid={T.bottomBar}>
    <Draft as="p" className="kargo-role" text={content.roleLine} data-testid={T.roleLine} />
    <div className="kargo-bottom-actions">
      {onReadText && (
        <button type="button" className="kargo-link" onClick={onReadText} data-testid={T.readAsText}>
          {content.controls.readAsText}
        </button>
      )}
      <button ref={infoRef} type="button" className="kargo-icon-btn" onClick={onInfo} aria-label={content.controls.info} data-testid={T.infoButton}>
        <Info size={16} aria-hidden="true" />
      </button>
      <CaseStudyPill />
    </div>
  </footer>
);

// A heading with its text; hidden as a pair when the text is only a placeholder.
const Section = ({ title, text }) => {
  if (!DEBUG && !visitorText(text)) return null;
  return (
    <>
      <h3 className="kargo-sub">{title}</h3>
      <Draft as="p" text={text} />
    </>
  );
};

export const InfoDrawer = ({ open, onClose }) => {
  const close = useRef(null);
  const d = content.drawer;
  useEffect(() => {
    if (open && close.current) close.current.focus({ preventScroll: true });
  }, [open]);
  return (
    <aside className={`kargo-drawer ${open ? "is-open" : ""}`} aria-hidden={!open} aria-label={d.title} data-testid={T.drawer}>
      <div className="kargo-drawer-head">
        <h2 className="kargo-h">{d.title}</h2>
        <button ref={close} type="button" className="kargo-icon-btn" onClick={onClose} aria-label={content.tour.close} tabIndex={open ? 0 : -1} data-testid={T.drawerClose}>
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <Section title={d.role} text={content.roleLine} />
      <p>{d.business}</p>
      <a className="kargo-source" href={d.sourceUrl} target="_blank" rel="noopener noreferrer" tabIndex={open ? 0 : -1} data-testid={T.sourceLink}>
        {d.source}
        <ExternalLink size={12} aria-hidden="true" />
      </a>
      <Section title={d.problem} text={d.problemText} />
      <Section title={d.impact} text={d.impactText} />
      <ImpactChip />
    </aside>
  );
};

// The extra block on the last tour stop: my part, the dimmed chip and the case-study pill.
export const MyPart = ({ stop }) =>
  stop.showImpact ? (
    <div className="kargo-impact">
      <hr className="kargo-divider" />
      <Draft as="p" className="kargo-mypart" text={stop.myPart} data-testid={T.myPart} />
      <ImpactChip />
      <CaseStudyPill />
    </div>
  ) : null;
