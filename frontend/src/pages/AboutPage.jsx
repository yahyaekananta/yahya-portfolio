import { useEffect } from "react";
import Header from "@/components/hero/Header";
import AboutIntro from "@/components/about/AboutIntro";
import Timeline from "@/components/about/Timeline";
import Tools from "@/components/about/Tools";
import { Motto, Hobbies } from "@/components/about/MottoHobbies";
import Testimonials from "@/components/about/Testimonials";
import LetsTalk from "@/components/about/LetsTalk";
import { ABOUT } from "@/constants/testIds";

const AboutPage = () => {
  useEffect(() => {
    document.title = "About — Yahya Ekananta";
  }, []);

  return (
    <main className="about-page" data-testid={ABOUT.page}>
      <Header />
      <AboutIntro />
      <Timeline />
      <Tools />
      <Motto />
      <Hobbies />
      <Testimonials />
      <LetsTalk />
    </main>
  );
};

export default AboutPage;
