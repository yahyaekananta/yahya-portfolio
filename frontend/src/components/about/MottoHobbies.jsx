import { CodeXml } from "lucide-react";
import Reveal from "./Reveal";
import { HOBBIES, MOTTO } from "@/constants/about";
import { ABOUT } from "@/constants/testIds";

const ChessIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M6.5 21h11M7.5 18h9" />
    <path d="M8.5 18c0-3 1.2-4.6 3.4-6.2-1.6.1-3 .7-4 1.7L6.6 12c.4-3.6 2.7-7 6.4-8l1-1.5.9 2c2.3 1.2 3.6 3.9 3.6 7.6V18" />
    <path d="M12.6 7.6h.01" />
  </svg>
);

const FootballIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8.3l3.5 2.5-1.3 4.1H9.8l-1.3-4.1z" />
    <path d="M12 8.3V3.3M15.5 10.8l4.6-1.5M14.2 14.9l2.8 3.9M9.8 14.9 7 18.8M8.5 10.8 3.9 9.3" />
  </svg>
);

const ICONS = {
  chess: ChessIcon,
  football: FootballIcon,
  vibe: (p) => <CodeXml strokeWidth={1.6} {...p} />,
};

export const Motto = () => (
  <Reveal className="about-section motto" data-testid={ABOUT.motto} aria-label="Life motto">
    <div className="about-wrap">
      <figure className="motto-figure">
        <p className="eyebrow">Life motto</p>
        <blockquote className="motto-quote">
          <span className="motto-mark" aria-hidden="true">“</span>
          {MOTTO}
        </blockquote>
      </figure>
    </div>
  </Reveal>
);

export const Hobbies = () => (
  <Reveal className="about-section" data-testid={ABOUT.hobbies} aria-labelledby="hobbies-title">
    <div className="about-wrap">
      <p className="eyebrow">Off the clock</p>
      <h2 id="hobbies-title" className="section-title about-h2">
        Hobbies
      </h2>
      <ul className="hobby-grid">
        {HOBBIES.map((h, i) => {
          const Icon = ICONS[h.key];
          return (
            <li key={h.key} className="hobby-card" style={{ "--i": i }} data-testid={`${ABOUT.hobby}-${h.key}`}>
              <span className="hobby-icon" aria-hidden="true">
                <Icon width={26} height={26} />
              </span>
              <h3 className="hobby-name">{h.name}</h3>
              <p className="hobby-text">{h.text}</p>
            </li>
          );
        })}
      </ul>
    </div>
  </Reveal>
);
