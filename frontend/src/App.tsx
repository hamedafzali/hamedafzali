import React from "react";
import Navigation from "./components/Navigation";
import Hero from "./components/Hero";
import About from "./components/About";
import Portfolio from "./components/Portfolio";
import Career from "./components/Career";
import Contact from "./components/Contact";
import Footer from "./components/Footer";
import ChatWidget from "./components/ChatWidget";
import AppsTeaser from "./components/AppsTeaser";
import useHashScroll from "./hooks/useHashScroll";
import { PortfolioDataProvider } from "./context/PortfolioData";
import "./App.css";

const Home: React.FC = () => {
  useHashScroll();
  return (
    <>
      <Hero />
      <Portfolio />
      <AppsTeaser />
      <Career />
      <About />
      <Contact />
    </>
  );
};

// The shell shared by every public page. Without children it is the homepage.
function App({ children }: { children?: React.ReactNode }) {
  return (
    <PortfolioDataProvider>
      <div className="App">
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        <Navigation />
        <main id="main-content">{children ?? <Home />}</main>
        <Footer />
        <ChatWidget />
      </div>
    </PortfolioDataProvider>
  );
}

export default App;
