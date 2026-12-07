import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Reveal from "./Reveal";
import ContourRings from "@/components/companies/ContourRings";
import { TESTIMONIALS } from "@/constants/about";
import { ABOUT } from "@/constants/testIds";

const QuoteText = ({ item, onToggle }) => {
  const ref = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [clampable, setClampable] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const check = () => {
      if (expanded) return;
      setClampable(el.scrollHeight - el.clientHeight > 4);
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [expanded]);

  return (
    <>
      <div ref={ref} className={`t-quote ${expanded ? "is-expanded" : ""}`}>
        {item.quote.map((p) => (
          <p key={p.slice(0, 20)}>{p}</p>
        ))}
      </div>
      {(clampable || expanded) && (
        <button
          type="button"
          className="t-readmore"
          aria-expanded={expanded}
          onClick={() => {
            setExpanded((v) => !v);
            onToggle?.();
          }}
          data-testid={`${ABOUT.testimonialReadMore}-${item.key}`}
        >
          {expanded ? "Show less" : "Read more"}
        </button>
      )}
    </>
  );
};

const Testimonials = () => {
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true, align: "center", duration: 28 });
  const [selected, setSelected] = useState(0);

  const onSelect = useCallback(() => {
    if (emblaApi) setSelected(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return undefined;
    onSelect();
    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onSelect);
    return () => {
      emblaApi.off("select", onSelect);
      emblaApi.off("reInit", onSelect);
    };
  }, [emblaApi, onSelect]);

  const onKeyDown = (e) => {
    if (!emblaApi) return;
    if (e.key === "ArrowLeft") emblaApi.scrollPrev();
    if (e.key === "ArrowRight") emblaApi.scrollNext();
  };

  return (
    <Reveal className="about-section testimonials" data-testid={ABOUT.testimonials} aria-labelledby="testimonials-title">
      <ContourRings center={[0.15, 0.6]} mobileCenter={[0.2, 0.5]} testId="testimonials-contour-rings" />
      <div className="about-wrap">
        <div className="t-head">
          <div>
            <p className="eyebrow">Kind words</p>
            <h2 id="testimonials-title" className="section-title about-h2">
              Peer testimonials
            </h2>
          </div>
          <div className="t-arrows">
            <button
              type="button"
              className="t-arrow"
              aria-label="Previous testimonial"
              onClick={() => emblaApi?.scrollPrev()}
              data-testid={ABOUT.testimonialPrev}
            >
              <ArrowLeft size={18} strokeWidth={1.6} />
            </button>
            <button
              type="button"
              className="t-arrow"
              aria-label="Next testimonial"
              onClick={() => emblaApi?.scrollNext()}
              data-testid={ABOUT.testimonialNext}
            >
              <ArrowRight size={18} strokeWidth={1.6} />
            </button>
          </div>
        </div>

        <div
          className="t-viewport"
          ref={emblaRef}
          tabIndex={0}
          onKeyDown={onKeyDown}
          role="region"
          aria-roledescription="carousel"
          aria-label="Peer testimonials"
        >
          <div className="t-track">
            {TESTIMONIALS.map((t, i) => (
              <article
                key={t.key}
                className={`t-slide ${i === selected ? "is-selected" : ""}`}
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${TESTIMONIALS.length}`}
                data-testid={`${ABOUT.testimonialSlide}-${t.key}`}
              >
                <div className="t-card">
                  <span className="t-mark" aria-hidden="true">“</span>
                  <QuoteText item={t} onToggle={() => setTimeout(() => emblaApi?.reInit(), 0)} />
                  <footer className="t-author">
                    <img src={t.photo} alt="" width="56" height="56" loading="lazy" className="t-photo" />
                    <div>
                      <p className="t-name">{t.name}</p>
                      <p className="t-role">{t.role}</p>
                      <p className="t-relation">{t.relation}</p>
                    </div>
                  </footer>
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className="t-dots" role="tablist" aria-label="Choose testimonial">
          {TESTIMONIALS.map((t, i) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={i === selected}
              aria-label={`Show testimonial from ${t.name}`}
              className={`t-dot ${i === selected ? "is-active" : ""}`}
              onClick={() => emblaApi?.scrollTo(i)}
              data-testid={`${ABOUT.testimonialDot}-${i}`}
            />
          ))}
        </div>
      </div>
    </Reveal>
  );
};

export default Testimonials;
