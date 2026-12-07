import { useEffect } from "react";
import Hero from "@/components/hero/Hero";
import Companies from "@/components/companies/Companies";
import Products from "@/components/products/Products";

const LandingPage = () => {
  useEffect(() => {
    document.title = "Yahya Ekananta — Senior Product Designer";
  }, []);

  return (
    <main>
      <Hero />
      <Companies />
      <Products />
    </main>
  );
};

export default LandingPage;
