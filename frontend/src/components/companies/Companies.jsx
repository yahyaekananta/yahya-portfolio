import { useState } from "react";
import { Link } from "react-router-dom";
import ContourRings from "./ContourRings";
import useInView from "@/hooks/useInView";
import { COMPANIES } from "@/constants/testIds";
import { ReactComponent as VidaLogo } from "@/assets/logos/vida.svg";
import { ReactComponent as SemaaiLogo } from "@/assets/logos/semaai.svg";
import { ReactComponent as KargoLogo } from "@/assets/logos/kargo.svg";
import { ReactComponent as WarungPintarLogo } from "@/assets/logos/warungpintar.svg";
import { ReactComponent as ItemkuLogo } from "@/assets/logos/itemku.svg";

const LOGOS = [
  { key: "vida", name: "VIDA", Logo: VidaLogo, world: "/world/vida" },
  { key: "semaai", name: "Semaai", Logo: SemaaiLogo, world: "/world/semaai" },
  { key: "kargo", name: "Kargo", Logo: KargoLogo, world: "/world/kargo" },
  { key: "warungpintar", name: "Warung Pintar", Logo: WarungPintarLogo, world: "/world/warungpintar" },
  { key: "itemku", name: "itemku", Logo: ItemkuLogo },
];

const LogoCard = ({ item, index, active, onToggle, onLeave }) => {
  const { Logo } = item;
  return (
    <li
      className={`logo-card logo-${item.key} ${active ? "is-active" : ""}`}
      style={{ "--i": index }}
      onClick={onToggle}
      onPointerLeave={(e) => e.pointerType === "mouse" && onLeave()}
      data-testid={`${COMPANIES.card}-${item.key}`}
    >
      {item.world ? (
        <Link
          to={item.world}
          onClick={(e) => { if (item.key === 'warungpintar' && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) { const r=e.currentTarget.getBoundingClientRect(); try { sessionStorage.setItem('warungEntry', JSON.stringify({x:r.x,y:r.y,width:r.width,height:r.height,at:Date.now()})); } catch {} } }}
          className="logo-world-link"
          aria-label={`Enter the ${item.name} 3D world`}
          data-testid={`${COMPANIES.worldLink}-${item.key}`}
        >
          <Logo className="logo-svg" role="img" aria-label={item.name} focusable="false" />
        </Link>
      ) : (
        <Logo className="logo-svg" role="img" aria-label={item.name} focusable="false" />
      )}
    </li>
  );
};

const Companies = () => {
  const [ref, inView] = useInView({ threshold: 0.18 });
  const [activeKey, setActiveKey] = useState(null); // tap-to-colour on touch, one at a time

  return (
    <section
      id="companies"
      ref={ref}
      className={`companies ${inView ? "in-view" : ""}`}
      aria-labelledby="companies-title"
      data-testid={COMPANIES.section}
    >
      <ContourRings />

      <div className="companies-inner">
        <ul className="logo-grid" data-testid={COMPANIES.grid}>
          {LOGOS.map((item, i) => (
            <LogoCard
              key={item.key}
              item={item}
              index={i}
              active={activeKey === item.key}
              onToggle={() => setActiveKey((k) => (k === item.key ? null : item.key))}
              onLeave={() => setActiveKey((k) => (k === item.key ? null : k))}
            />
          ))}
          <li className="logo-card logo-card--cta" style={{ "--i": LOGOS.length }}>
            <a href="#projects" className="cta-link" data-testid={COMPANIES.productsLink}>
              <span>Products I&apos;ve built</span>
              <svg width="12" height="16" viewBox="0 0 12 16" fill="none" aria-hidden="true">
                <path d="M6 1v13M1.5 9.5 6 14l4.5-4.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </a>
          </li>
        </ul>

        <div className="companies-copy">
          <h2 id="companies-title" className="companies-title" data-testid={COMPANIES.title}>
            Companies I&apos;ve <br className="br-desktop" />
            helped shape
          </h2>
          <p className="companies-text" data-testid={COMPANIES.text}>
            From identity verification at VIDA to the systems behind marketplaces, logistics, and
            agri-commerce, I design trust-critical products and stay with them until they ship.
          </p>
          <Link to="/about" className="btn-pill" data-testid={COMPANIES.aboutButton}>
            About me
          </Link>
        </div>
      </div>
    </section>
  );
};

export default Companies;
