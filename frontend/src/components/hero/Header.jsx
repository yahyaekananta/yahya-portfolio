import { useEffect, useState } from "react";
import { HOME } from "@/constants/testIds";
import { getLenis } from "@/lib/smoothScroll";

const EMAIL = "yahyaekananta@gmail.com";

const LINKS = [
  { label: "Work", href: "#companies", id: HOME.navWork, mid: HOME.mobileNavWork },
  { label: "Projects", href: "#projects", id: HOME.navProjects, mid: HOME.mobileNavProjects },
  { label: "About", href: "#about", id: HOME.navAbout, mid: HOME.mobileNavAbout },
];

const Header = () => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const lenis = getLenis();
    if (lenis) open ? lenis.stop() : lenis.start();
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const close = () => mq.matches && setOpen(false);
    mq.addEventListener("change", close);
    return () => mq.removeEventListener("change", close);
  }, []);

  return (
    <>
      <header className="site-header reveal" style={{ "--d": "0ms" }} data-testid={HOME.header}>
        <a href="/" className="logo" data-testid={HOME.logo} aria-label="Yahya — home">
          Yahya
        </a>

        <nav className="nav-desktop" aria-label="Main">
          {LINKS.map((l) => (
            <a key={l.label} href={l.href} className="nav-link" data-testid={l.id}>
              {l.label}
            </a>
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
            <a
              key={l.label}
              href={l.href}
              className="mobile-link"
              style={{ "--i": i }}
              tabIndex={open ? 0 : -1}
              onClick={(e) => {
                setOpen(false);
                const lenis = getLenis();
                if (lenis) {
                  e.preventDefault();
                  lenis.start();
                  lenis.scrollTo(l.href, { duration: 1.2 });
                }
              }}
              data-testid={l.mid}
            >
              {l.label}
            </a>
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
