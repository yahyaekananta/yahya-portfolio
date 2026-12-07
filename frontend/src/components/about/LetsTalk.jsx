import Reveal from "./Reveal";
import { CONTACTS } from "@/constants/about";
import { ABOUT } from "@/constants/testIds";

const LetsTalk = () => (
  <Reveal className="about-section lets-talk" data-testid={ABOUT.talk} aria-labelledby="talk-title">
    <div className="about-wrap">
      <div className="talk-card">
        <h2 id="talk-title" className="section-title talk-title">
          Let&apos;s talk
        </h2>
        <p className="talk-text">If you need any consultation or mentoring, feel free to reach out.</p>
        <div className="talk-actions">
          <a
            href={CONTACTS.linkedin}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-pill"
            data-testid={ABOUT.talkLinkedin}
          >
            Connect on LinkedIn
          </a>
          <a
            href={CONTACTS.whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-pill btn-pill--ghost"
            data-testid={ABOUT.talkWhatsapp}
          >
            Chat on WhatsApp
          </a>
        </div>
      </div>
    </div>
  </Reveal>
);

export default LetsTalk;
