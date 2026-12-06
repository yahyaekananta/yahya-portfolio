import "@/App.css";
import "@/components/companies/companies.css";
import "@/components/products/products.css";
import Hero from "@/components/hero/Hero";
import FigmaTrail from "@/components/hero/FigmaTrail";
import Companies from "@/components/companies/Companies";
import Products from "@/components/products/Products";

function App() {
  return (
    <div className="App">
      <FigmaTrail />
      <Hero />
      <Companies />
      <Products />
    </div>
  );
}

export default App;
