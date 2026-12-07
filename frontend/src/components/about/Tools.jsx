import Reveal from "./Reveal";
import { TOOL_GROUPS } from "@/constants/about";
import { ABOUT } from "@/constants/testIds";

const Tools = () => (
  <Reveal className="about-section" data-testid={ABOUT.tools} aria-labelledby="tools-title">
    <div className="about-wrap">
      <p className="eyebrow">Toolbox</p>
      <h2 id="tools-title" className="section-title about-h2">
        Tools I use every day
      </h2>

      <div className="tool-groups">
        {TOOL_GROUPS.map((g, gi) => (
          <div
            key={g.key}
            className={`tool-group tool-group--${g.key}`}
            style={{ "--i": gi }}
            data-testid={`${ABOUT.toolGroup}-${g.key}`}
          >
            <p className="tool-group-label">{g.label}</p>
            <ul className="tool-list">
              {g.tools.map((t) => (
                <li key={t.key} className="tool-chip" tabIndex={0} data-testid={`${ABOUT.tool}-${t.key}`}>
                  <span className="tool-icon">
                    <img src={`/images/tools/${t.key}.svg`} alt="" width="22" height="22" loading="lazy" />
                  </span>
                  <span className="tool-name">{t.name}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  </Reveal>
);

export default Tools;
