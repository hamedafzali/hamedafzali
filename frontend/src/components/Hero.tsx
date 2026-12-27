import React from "react";
import "./Hero.css";
import WindowControls from "./WindowControls";
import { openChat, usePortfolioData } from "../context/PortfolioData";
import { CV_URL } from "./Navigation";

// Shown until the profile API responds (or if it fails), so the first
// screen is never blank.
const FALLBACK = {
  name: "Hamed Afzali",
  headline: "Technical Team Lead & Software Architect",
  location: "Tübingen, Germany",
  languages: [
    { name: "English", level: "C1" },
    { name: "German", level: "B1" },
  ],
  summary:
    "I led engineering teams at a bank for 13 years: understanding what the business needed, designing the systems, and getting them built. Today I design and build features for professional printing software at GMG, mostly in .NET.",
  pillars: [
    {
      title: "Team leadership",
      text: "13 years of planning delivery, assigning work, reviewing code, and mentoring developers in banking.",
    },
    {
      title: "Software architecture",
      text: "From the first talk with the business to a design the team can build and run in production.",
    },
    {
      title: "System integration",
      text: "National payment networks, message queues, and printer hardware connected to the software that depends on them.",
    },
    {
      title: "AI-assisted engineering",
      text: "Tools that let AI assistants search and explain a large product codebase to developers.",
    },
  ],
};

const Hero: React.FC = () => {
  const { profile, chat } = usePortfolioData();
  const name = profile?.name || FALLBACK.name;
  const headline = profile?.headline || FALLBACK.headline;
  const summary = profile?.summary || FALLBACK.summary;
  const location = profile?.location || FALLBACK.location;
  // Only the first word of a level ("B1, working towards B2") fits here.
  const languages = (profile?.languages?.length ? profile.languages : FALLBACK.languages)
    .filter((l) => !/native/i.test(l.level))
    .map((l) => `${l.name} ${l.level.split(/[ ,]/)[0]}`);
  const pillars = profile?.pillars?.length ? profile.pillars : FALLBACK.pillars;

  return (
    <section className="hero" aria-labelledby="hero-name">
      <div className="container">
        <div className="hero-inner">
          <div className="hero-content">
            <div className="hero-intro">
              <picture className="hero-avatar">
                <source srcSet="/hamed-afzali.webp" type="image/webp" />
                <img
                  src="/hamed-afzali.jpg"
                  alt=""
                  width={88}
                  height={88}
                  decoding="async"
                />
              </picture>
            </div>

            <h1 className="hero-headline" id="hero-name">
              {name}
              <span className="hero-role">{headline}</span>
            </h1>
            <p className="hero-lede">{summary}</p>
            {!!profile?.proof?.length && (
              <ul className="hero-proof">
                {profile.proof.map((item) => (
                  <li key={item.label}>
                    <span className="hero-proof-figure">{item.figure}</span>
                    <span className="hero-proof-label">{item.label}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="hero-cta">
              <a href="#portfolio" className="action-btn primary">
                View selected work
              </a>
              {chat?.enabled && (
                <button type="button" className="action-btn secondary" onClick={openChat}>
                  Ask the AI about my work
                </button>
              )}
              <a href={CV_URL} className="action-btn secondary" download>
                Download CV
              </a>
            </div>
            <ul className="hero-facts">
              {profile?.currentRole && <li>{profile.currentRole}</li>}
              <li>{location}</li>
              {languages.map((language) => (
                <li key={language}>{language}</li>
              ))}
            </ul>
          </div>

          <figure className="hero-photo">
            <div className="hero-window" aria-hidden="true">
              <WindowControls />
              <span className="hero-window-title">hamed-afzali.jpg</span>
            </div>
            <picture>
              <source srcSet="/hamed-afzali.webp" type="image/webp" />
              <img
                src="/hamed-afzali.jpg"
                alt={`${name}, ${headline}`}
                width={640}
                height={640}
              />
            </picture>
          </figure>
        </div>

        <h2 className="sr-only">What I do</h2>
        <ul className="hero-pillars">
          {pillars.map((pillar, index) => (
            <li className="hero-pillar" key={pillar.title}>
              <span className="hero-pillar-index" aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="hero-pillar-title">{pillar.title}</h3>
              <p className="hero-pillar-text">{pillar.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default Hero;
