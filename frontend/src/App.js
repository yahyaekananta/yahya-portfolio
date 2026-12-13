import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import "lenis/dist/lenis.css";
import "@/App.css";
import "@/components/companies/companies.css";
import "@/components/products/products.css";
import "@/components/about/about.css";
import FigmaTrail from "@/components/hero/FigmaTrail";
import ScrollManager from "@/components/ScrollManager";
import LandingPage from "@/pages/LandingPage";
import AboutPage from "@/pages/AboutPage";
import { initSmoothScroll } from "@/lib/smoothScroll";

// 3D worlds are lazy: three.js never ships in the homepage bundle
const VidaWorldPage = lazy(() => import("@/pages/VidaWorldPage"));
const SemaaiWorldPage = lazy(() => import("@/pages/SemaaiWorldPage"));
const KargoWorldPage = lazy(() => import("@/pages/KargoWorldPage"));
const WarungPintarWorldPage = lazy(() => import("@/pages/WarungPintarWorldPage"));

// The Figma cursor trail belongs to the 2D pages only
const CursorTrail = () => {
  const { pathname } = useLocation();
  return pathname.startsWith("/world") ? null : <FigmaTrail />;
};

function App() {
  useEffect(() => initSmoothScroll(), []);

  return (
    <div className="App">
      <BrowserRouter>
        <ScrollManager />
        <CursorTrail />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route
            path="/world/vida"
            element={
              <Suspense fallback={<div className="world-fallback" />}>
                <VidaWorldPage />
              </Suspense>
            }
          />
          <Route
            path="/world/semaai"
            element={
              <Suspense fallback={<div className="world-fallback" />}>
                <SemaaiWorldPage />
              </Suspense>
            }
          />
          <Route
            path="/world/kargo"
            element={
              <Suspense fallback={<div className="world-fallback" />}>
                <KargoWorldPage />
              </Suspense>
            }
          />
          <Route path="/world/warungpintar" element={<Suspense fallback={<div className="world-fallback" />}><WarungPintarWorldPage /></Suspense>} />
          <Route path="*" element={<LandingPage />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;
