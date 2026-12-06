import Header from "./Header";
import FlowField from "./FlowField";
import FigmaTrail from "./FigmaTrail";
import { HOME } from "@/constants/testIds";

const Hero = () => {
  return (
    <section className="hero" data-testid={HOME.hero} aria-label="Intro">
      <FlowField />
      <FigmaTrail />
      <Header />

      <div className="hero-content">
        <div className="reveal" style={{ "--d": "80ms" }}>
         <div className="hero-avatar">
          <img
            data-testid={HOME.avatar}
            src="/images/yahya-avatar-320.webp"
            srcSet="/images/yahya-avatar-160.webp 160w, /images/yahya-avatar-320.webp 320w, /images/yahya-avatar-480.webp 480w"
            sizes="(max-width: 640px) 76px, 116px"
            width="116"
            height="116"
            alt="Yahya Ekananta"
            fetchPriority="high"
            decoding="async"
          />
         </div>
        </div>

        <h1 className="hero-name reveal" style={{ "--d": "200ms" }} data-testid={HOME.name}>
          <span>Yahya</span> <span>Ekananta</span>
        </h1>

        <p className="hero-tagline reveal" style={{ "--d": "340ms" }} data-testid={HOME.tagline}>
          <span>Senior Product Designer</span>
          <span className="dot" aria-hidden="true">·</span>
          <span>Jakarta</span>
          <span className="dot" aria-hidden="true">·</span>
          <span>Open to remote</span>
        </p>
      </div>

      <a href="#companies" className="hero-scroll reveal" style={{ "--d": "600ms" }} data-testid={HOME.scroll} aria-label="Scroll down">
        <span>Scroll</span>
        <svg width="14" height="18" viewBox="0 0 14 18" fill="none" aria-hidden="true">
          <path d="M7 1v15M1.5 10.5 7 16l5.5-5.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </a>
    </section>
  );
};

export default Hero;
