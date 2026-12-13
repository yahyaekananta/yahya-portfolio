import { Mail, Linkedin, Dribbble, MessageCircle, ArrowUpRight, GraduationCap } from "lucide-react";
import ContourRings from "@/components/companies/ContourRings";
import { BIO, CONTACTS } from "@/constants/about";
import { ABOUT } from "@/constants/testIds";

const CONTACT_ROWS = [
  {
    key: "whatsapp",
    label: "WhatsApp",
    value: CONTACTS.phoneDisplay,
    href: CONTACTS.whatsapp,
    Icon: MessageCircle,
    external: true,
    tid: ABOUT.contactWhatsapp,
  },
  {
    key: "email",
    label: "Email",
    value: CONTACTS.email,
    href: `mailto:${CONTACTS.email}`,
    Icon: Mail,
    external: false,
    tid: ABOUT.contactEmail,
  },
  {
    key: "linkedin",
    label: "LinkedIn",
    value: "in/yahya-ekananta",
    href: CONTACTS.linkedin,
    Icon: Linkedin,
    external: true,
    tid: ABOUT.contactLinkedin,
  },
  {
    key: "dribbble",
    label: "Dribbble",
    value: "dribbble.com/yahyaeka",
    href: CONTACTS.dribbble,
    Icon: Dribbble,
    external: true,
    tid: ABOUT.contactDribbble,
  },
  {
    key: "adplist",
    label: "ADPList",
    value: "adplist.org/mentors/yahya-ekananta",
    href: CONTACTS.adplist,
    Icon: GraduationCap,
    external: true,
    tid: ABOUT.contactAdplist,
  },
];

const AboutIntro = () => (
  <section className="about-intro" data-testid={ABOUT.intro} aria-labelledby="about-title">
    <ContourRings center={[0.82, 0.42]} mobileCenter={[0.8, 0.18]} testId="about-contour-rings" />
    <div className="about-wrap about-intro-grid">
      <div className="about-intro-main">
        <div className="reveal" style={{ "--d": "60ms" }}>
          <div className="about-avatar">
            <img
              src="/images/yahya-avatar-320.webp"
              srcSet="/images/yahya-avatar-160.webp 160w, /images/yahya-avatar-320.webp 320w, /images/yahya-avatar-480.webp 480w"
              sizes="96px"
              width="96"
              height="96"
              alt="Yahya Ekananta"
              data-testid={ABOUT.avatar}
            />
          </div>
        </div>
        <h1 id="about-title" className="about-title reveal" style={{ "--d": "140ms" }} data-testid={ABOUT.title}>
          About Yahya
        </h1>
        <div className="about-bio reveal" style={{ "--d": "240ms" }} data-testid={ABOUT.bio}>
          {BIO.map((p) => (
            <p key={p.slice(0, 16)}>{p}</p>
          ))}
        </div>
      </div>

      <aside className="contact-card reveal" style={{ "--d": "340ms" }} aria-label="Contact">
        <p className="eyebrow">Get in touch</p>
        <ul className="contact-list">
          {CONTACT_ROWS.map(({ key, label, value, href, Icon, external, tid }) => (
            <li key={key}>
              <a
                href={href}
                className="contact-row"
                data-testid={tid}
                {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              >
                <span className="contact-icon" aria-hidden="true">
                  <Icon size={18} strokeWidth={1.6} />
                </span>
                <span className="contact-text">
                  <span className="contact-label">{label}</span>
                  <span className="contact-value">{value}</span>
                </span>
                <ArrowUpRight className="contact-arrow" size={18} strokeWidth={1.5} aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  </section>
);

export default AboutIntro;
