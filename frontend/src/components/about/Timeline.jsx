import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import Reveal from "./Reveal";
import { CAREER } from "@/constants/about";
import { ABOUT } from "@/constants/testIds";
import { ReactComponent as VidaLogo } from "@/assets/logos/vida.svg";
import { ReactComponent as SemaaiLogo } from "@/assets/logos/semaai.svg";
import { ReactComponent as KargoLogo } from "@/assets/logos/kargo.svg";
import { ReactComponent as WarungPintarLogo } from "@/assets/logos/warungpintar.svg";
import { ReactComponent as ItemkuLogo } from "@/assets/logos/itemku.svg";

const LOGOS = {
  vida: VidaLogo,
  semaai: SemaaiLogo,
  kargo: KargoLogo,
  warungpintar: WarungPintarLogo,
  itemku: ItemkuLogo,
};

const Timeline = () => {
  const [activeKey, setActiveKey] = useState(null); // tap-to-colour on touch

  return (
    <Reveal className="about-section" data-testid={ABOUT.career} aria-labelledby="career-title">
      <div className="about-wrap">
        <p className="eyebrow">Career</p>
        <h2 id="career-title" className="section-title about-h2">
          10 years of experience
        </h2>

        <ol className="timeline">
          {CAREER.map((job, i) => {
            const Logo = LOGOS[job.key];
            const isClickable = !!job.url;
            const CardWrapper = isClickable ? "a" : "div";
            const cardProps = isClickable
              ? { href: job.url, target: "_blank", rel: "noopener noreferrer" }
              : {};
            return (
              <li
                key={job.key}
                className={`tl-item logo-${job.key} ${activeKey === job.key ? "is-active" : ""} ${isClickable ? "tl-clickable" : ""}`}
                style={{ "--i": i }}
                onClick={() => setActiveKey((k) => (k === job.key ? null : job.key))}
                onPointerLeave={(e) => e.pointerType === "mouse" && setActiveKey(null)}
                data-testid={`${ABOUT.careerItem}-${job.key}`}
              >
                <div className="tl-years">{job.years}</div>
                <div className="tl-rail" aria-hidden="true">
                  <span className="tl-node" />
                </div>
                <CardWrapper className="tl-card" {...cardProps}>
                  <div className="tl-logo">
                    <Logo className="logo-svg" role="img" aria-label={job.company} focusable="false" />
                  </div>
                  <div className="tl-body">
                    <p className="tl-years-inline">{job.years}</p>
                    <h3 className="tl-role">{job.role}</h3>
                    <p className="tl-company">{job.company}</p>
                    <p className="tl-highlight">{job.highlight}</p>
                  </div>
                  {isClickable && (
                    <ArrowUpRight className="tl-link-arrow" size={18} strokeWidth={1.5} aria-hidden="true" />
                  )}
                </CardWrapper>
              </li>
            );
          })}
        </ol>
      </div>
    </Reveal>
  );
};

export default Timeline;
