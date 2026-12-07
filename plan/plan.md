# About Me Page — Yahya Ekananta Portfolio

A separate About page in the same dark, Figma-flavoured style as the landing page.
It covers who Yahya is, his 10-year career, life motto, hobbies, contacts you can click, and peer testimonials.

## Who it's for
- Recruiters and hiring managers checking Yahya's background, seniority and how to reach him.
- Founders and teams looking for a product designer, consultant or mentor.
- Peers who want to connect.

## Core features and experience
1. **Own page at `/about`**
   - Clicking **About** in the header (desktop and mobile menu) or the **About me** button on the landing page opens this page.
   - The page starts at the top.
2. **Intro / biography**
   - Large gradient heading "About Yahya" with the circular profile photo.
   - A short bio covering the points below.

   | Bio point | Content |
   |---|---|
   | Experience | 10 years in product design |
   | Current role | Senior Product Designer at VIDA |
   | Focus | eKYC (identity verification), e-commerce and SaaS |
   | Industries | identity, gaming, logistics, warehousing, agriculture |
   | Impact | design that moves business metrics |

3. **Contacts (all clickable)**

   | Contact | What happens when clicked |
   |---|---|
   | +62 899 7941 041 | Opens a WhatsApp chat with Yahya |
   | yahyaekananta@gmail.com | Opens a new email draft to Yahya |
   | LinkedIn | Opens his LinkedIn profile in a new tab |
   | Dribbble | Opens his Dribbble profile in a new tab |

4. **Career timeline** (simplified from LinkedIn, newest first, one-line highlight each)

   | Company | Role | Years | Highlight |
   |---|---|---|---|
   | VIDA | Senior Product Designer | 2025 – now | Identity verification & authentication products |
   | Semaai | Senior UX Designer (led the design team) | 2023 – 2024 | Built Design System 2.0, components now 2× faster to use |
   | Kargo Technologies | Associate Product Designer → Product Designer | 2021 – 2023 | Automated truck-sourcing in the internal transport management system: potential +10% margin, 50% less ops workload |
   | Warung Pintar | Interaction Designer | 2020 – 2021 | Warehouse stock app and auto-routing for distribution, routing admin works 3× faster |
   | itemku | Junior → Senior UX Designer | 2017 – 2020 | Itemku's first mobile app; a scarcity feature lifted add-to-cart by about 15% |

   - The company logos already on the landing page appear next to each entry. They are white by default and show brand colours on hover.
   - Earlier roles (graphic designer, teaching) are left out.
5. **Life motto**
   - A standout quote block: "Live by your passion. If you haven't found it yet, you just need to start something."
6. **Hobbies**
   - Three small cards, each with a simple line icon and a one-line description.
   - The three hobbies: Chess, Football, Vibe Coding.
7. **Peer Testimonials**
   - The 5 testimonials from the old About page, with their real photos taken from that page and made small so they load fast.
   - Each card shows the photo, name, role and relationship (e.g. "Direct report to Yahya @Semaai").

   | Person | Relationship |
   |---|---|
   | Gede Surya Darmawan | Direct report @Semaai |
   | Stephen Thio | Mentor @Kargo |
   | Arief Naufal Pramudito | Same team @Warung Pintar |
   | Realino Marpaung | Direct report @Semaai |
   | Indira Kusumanagari | Direct report @Semaai |

   - Shown as a carousel, one testimonial at a time. Visitors move through it with arrows, dots, or a swipe on phones.
   - Long quotes show a short preview with "Read more" to expand.
8. **Let's talk closing block**
   - "If you need any consultation or mentoring, feel free to reach out."
   - Two buttons: **Connect on LinkedIn** and **Chat on WhatsApp**.
9. **Not included**
   - No "Companies I helped shape" section, since it is already on the landing page.

## User flow
1. A visitor on the landing page clicks **About** in the header, or the **About me** button. The About page opens at the top.
2. They read the bio, scroll through the career timeline, motto and hobbies, then the testimonials.
3. They tap the phone number to open WhatsApp, the email to open a draft, or LinkedIn/Dribbble to open the profiles.
4. **Work** or **Projects** in the header take them back to the matching section on the landing page. The **Yahya** logo takes them to the top of the landing page.

## UI/UX feel
- Same look as the landing page:
  - **Background and text:** black background, white-to-grey gradient headings, grey body text.
  - **Cards:** dark rounded cards.
  - **Motion:** the Figma-style cursor, the grey cursor trail, smooth scrolling, and the faint moving contour lines in the background.
- Everything stays grey/monochrome. The only colour is the brand colour that appears when a company logo is hovered.
- Sections fade in gently as they scroll into view.
- **Mobile:**
  - Everything stacks into one column and the timeline becomes a simple vertical list.
  - Contacts become large tap targets.
  - Testimonials are swipeable.

## Implementation phases
- **Phase 1 — MVP (built now)**
  - The `/about` page with all sections above.
  - The About menu and the About me button link to it.
  - The header works on both pages.
  - Testimonial photos are saved and compressed.
  - The page has its own browser tab title.
- **Phase 2**
  - Smooth fade between the landing and About pages.
  - Link previews when the page is shared on WhatsApp/LinkedIn.
  - The header highlights the page or section currently being viewed.
- **Phase 3**
  - Ways to keep the content fresh, e.g. adding new testimonials or roles without code, and a downloadable CV button.

## Assumptions
- About is a separate page (`/about`), not a section on the landing page.
- **Language:** page text is in English to match the rest of the site.
  - The motto is shown in English: "Live by your passion. If you haven't found it yet, you just need to start something."
- **Email:** yahyaekananta@gmail.com, the address already used on the site.
  - The old page used yahya.ekananta@gmail.com. Gmail ignores dots, so both go to the same inbox.
- **WhatsApp:** the link uses +62 899 7941 041 from the old page.
- **Testimonials:** the quotes are used word for word from the old page, including the long ones.
- **Bio:** says "10 years" and is a fresh, short rewrite based on LinkedIn and the old page.
- **Career entries:** years only, no months.
- **Photo:** the profile photo is the same one used in the hero.
- **Mobile tap colours:** on phones, logo colours appear on tap, the same as on the landing page.
