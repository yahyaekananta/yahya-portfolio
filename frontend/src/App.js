import { useEffect } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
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

function App() {
  useEffect(() => initSmoothScroll(), []);

  return (
    <div className="App">
      <BrowserRouter>
        <ScrollManager />
        <FigmaTrail />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="*" element={<LandingPage />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;
