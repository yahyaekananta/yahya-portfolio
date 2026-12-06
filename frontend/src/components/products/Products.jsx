import ContourRings from "@/components/companies/ContourRings";
import useInView from "@/hooks/useInView";
import { PRODUCTS } from "@/constants/products";
import { PRODUCTS_TID } from "@/constants/testIds";

const Arrow = () => (
  <svg width="14" height="12" viewBox="0 0 14 12" fill="none" aria-hidden="true">
    <path d="M1 6h11.5M8 1.5 12.5 6 8 10.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// Placeholder app icon — replace with the real logo later
const ProductIcon = ({ product }) => {
  if (product.iconSrc) {
    return (
      <img
        className="product-icon"
        src={product.iconSrc}
        alt=""
        width="64"
        height="64"
        loading="lazy"
        data-testid={`${PRODUCTS_TID.icon}-${product.key}`}
      />
    );
  }
  const { letter, bg, fg } = product.icon;
  return (
    <div
      className="product-icon product-icon--placeholder"
      style={{ background: bg, color: fg }}
      aria-hidden="true"
      data-testid={`${PRODUCTS_TID.icon}-${product.key}`}
    >
      {letter}
    </div>
  );
};

const ProductCard = ({ product, index }) => {
  const hasUrl = Boolean(product.url);
  return (
    <li className="product-card" style={{ "--i": index }} data-testid={`${PRODUCTS_TID.card}-${product.key}`}>
      <div className="product-top">
        <ProductIcon product={product} />
        <span
          className={`product-status status-${product.status.toLowerCase()}`}
          data-testid={`${PRODUCTS_TID.status}-${product.key}`}
        >
          {product.status}
        </span>
      </div>

      <h3 className="product-name">{product.name}</h3>
      <p className="product-desc">{product.description}</p>
      {product.note && <p className="product-note">{product.note}</p>}

      {hasUrl ? (
        <a
          href={product.url}
          target="_blank"
          rel="noopener noreferrer"
          className="product-link"
          data-testid={`${PRODUCTS_TID.link}-${product.key}`}
        >
          <span>Visit site</span>
          <Arrow />
          <span className="sr-only"> {product.name} (opens in a new tab)</span>
        </a>
      ) : (
        <span
          className="product-link is-disabled"
          aria-disabled="true"
          title="Link coming soon"
          data-testid={`${PRODUCTS_TID.link}-${product.key}`}
        >
          <span>Visit site</span>
          <Arrow />
        </span>
      )}
    </li>
  );
};

const Products = () => {
  const [ref, inView] = useInView({ threshold: 0.12 });

  return (
    <section
      id="projects"
      ref={ref}
      className={`products ${inView ? "in-view" : ""}`}
      aria-labelledby="products-title"
      data-testid={PRODUCTS_TID.section}
    >
      <ContourRings center={[0.66, 0.98]} mobileCenter={[0.7, 0.85]} testId="products-contour-rings" />

      <div className="products-inner">
        <header className="products-head">
          <h2 id="products-title" className="section-title" data-testid={PRODUCTS_TID.title}>
            Products I&apos;ve built
          </h2>
          <p className="products-text" data-testid={PRODUCTS_TID.text}>
            As a solo founder, I design and ship my own products end to end — from the first sketch to
            something people can actually use.
          </p>
        </header>

        <ul className="products-grid" data-testid={PRODUCTS_TID.grid}>
          {PRODUCTS.map((p, i) => (
            <ProductCard key={p.key} product={p} index={i} />
          ))}
        </ul>
      </div>
    </section>
  );
};

export default Products;
