import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { HOME } from "@/constants/testIds";
import { getLenis } from "@/lib/smoothScroll";

const EMAIL = "yahyaekananta@gmail.com";

// `hash` = section on the landing page; `to` = separate page
const LINKS = [
  { label: "Work", hash: "#companies", id: HOME.navWork, mid: HOME.mobileNavWork },
  { label: "Projects", hash: "#projects", id: HOME.navProjects, mid: HOME.mobileNavProjects },
  { label: "About", to: "/about", id: HOME.navAbout, mid: HOME.mobileNavAbout },
];

/** Renders a same-page anchor on the landing page, otherwise a router Link. */
const NavItem = ({ link, className, testId, onNavigate, tabIndex, style, children }) => {
  const { pathname } = useLocation();
  const onLanding = pathname === "/";

  if (link.hash && onLanding) {
    return (
      <a
        href={link.hash}
        className={className}
        style={style}
        tabIndex={tabIndex}
        data-testid={testId}
        onClick={(e) => onNavigate?.(e, link.hash)}
      >
        {children}
      </a>
    );
  }

  const to = link.hash ? { pathname: "/", hash: link.hash } : link.to;
  const current = link.to && pathname === link.to;
  return (
    <Link
      to={to}
      className={`${className} ${current ? "is-current" : ""}`}
      style={style}
      tabIndex={tabIndex}
      aria-current={current ? "page" : undefined}
      data-testid={testId}
      onClick={() => onNavigate?.()}
    >
      {children}
    </Link>
  );
};

const Header = () => {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const lenis = getLenis();
    if (lenis) open ? lenis.stop() : lenis.start();
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      getLenis()?.start();
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const close = () => mq.matches && setOpen(false);
    mq.addEventListener("change", close);
    return () => mq.removeEventListener("change", close);
  }, []);

  // mobile menu: close, then smooth-scroll for same-page anchors
  const onMobileNavigate = (e, hash) => {
    setOpen(false);
    const lenis = getLenis();
    if (hash && e && lenis) {
      e.preventDefault();
      lenis.start();
      lenis.scrollTo(hash, { duration: 1.2 });
    }
  };

  const onLogo = (e) => {
    setOpen(false);
    if (pathname === "/") {
      e.preventDefault();
      const lenis = getLenis();
      if (lenis) lenis.scrollTo(0, { duration: 1.2 });
      else window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <>
      <header className="site-header reveal" style={{ "--d": "0ms" }} data-testid={HOME.header}>
        <Link to="/" className="logo" data-testid={HOME.logo} aria-label="Yahya — home" onClick={onLogo}>
          Yahya
        </Link>

        <nav className="nav-desktop" aria-label="Main">
          {LINKS.map((l) => (
            <NavItem key={l.label} link={l} className="nav-link" testId={l.id}>
              {l.label}
            </NavItem>
          ))}
          <a href={`mailto:${EMAIL}`} className="nav-email" data-testid={HOME.navEmail}>
            Email
          </a>
        </nav>

        <button
          type="button"
          className={`menu-toggle ${open ? "is-open" : ""}`}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((v) => !v)}
          data-testid={HOME.menuToggle}
        >
          <span />
          <span />
          <span />
        </button>
      </header>

      <div
        id="mobile-menu"
        className={`mobile-menu ${open ? "is-open" : ""}`}
        aria-hidden={!open}
        data-testid={HOME.mobileMenu}
      >
        <nav aria-label="Mobile">
          {LINKS.map((l, i) => (
            <NavItem
              key={l.label}
              link={l}
              className="mobile-link"
              style={{ "--i": i }}
              tabIndex={open ? 0 : -1}
              testId={l.mid}
              onNavigate={onMobileNavigate}
            >
              {l.label}
            </NavItem>
          ))}
          <a
            href={`mailto:${EMAIL}`}
            className="mobile-email"
            style={{ "--i": 3 }}
            tabIndex={open ? 0 : -1}
            data-testid={HOME.mobileNavEmail}
          >
            {EMAIL}
          </a>
        </nav>
      </div>
    </>
  );
};

export default Header;
