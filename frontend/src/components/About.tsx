import React, { useMemo } from "react";
import "./About.css";
import HowIWork from "./HowIWork";
import { Skill } from "../services/api";
import { usePortfolioData } from "../context/PortfolioData";

const CATEGORY_LABELS: Record<string, string> = {
  architecture: "Architecture",
  backend: "Languages & Platforms",
  leadership: "Leadership",
  security: "Security",
  ai: "AI Engineering",
  cloud: "DevOps",
  database: "Data & Databases",
  integration: "Integration & Messaging",
  frontend: "Frontend",
  quality: "Testing",
  general: "Core Skills",
};
// Display order of skill groups: architecture and leadership first.
const CATEGORY_ORDER = Object.keys(CATEGORY_LABELS);

const About: React.FC = () => {
  const { profile, skills } = usePortfolioData();
  const skillGroups = useMemo(() => {
    const groups = new Map<string, Skill[]>();
    skills.forEach((skill) => {
      const key = skill.category || "general";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(skill);
    });
    const rank = (c: string) =>
      CATEGORY_ORDER.includes(c) ? CATEGORY_ORDER.indexOf(c) : CATEGORY_ORDER.length;
    return Array.from(groups.entries())
      .map(([category, items]) => ({
        category,
        label: CATEGORY_LABELS[category] || category,
        items: [...items].sort((a, b) => b.level - a.level),
      }))
      .sort((a, b) => rank(a.category) - rank(b.category));
  }, [skills]);

  const highlights = profile?.careerHighlights || [];
  // Older data may not have the about paragraphs yet: fall back to the summary.
  const paragraphs = profile?.about?.length ? profile.about : profile?.summary ? [profile.summary] : [];
  const timeline = profile?.timeline || [];
  const advisory = profile?.advisory || [];
  const credentials = profile?.credentials || [];

  return (
    <section id="about" className="about">
      <div className="container">
        <header className="section-head">
          <h2 className="section-title">About</h2>
          <p className="section-subtitle">
            Architecture, delivery, and the teams that make both work.
          </p>
        </header>

        <div className="about-intro">
          <div className="about-narrative">
            {paragraphs.map((paragraph) => (
              <p key={paragraph.slice(0, 32)}>{paragraph}</p>
            ))}

            {timeline.length > 0 && (
              <ol className="about-timeline" aria-label="Career path">
                {timeline.map((step) => (
                  <li key={step.period}>
                    <span className="about-timeline-period">{step.period}</span>
                    <span className="about-timeline-role">{step.role}</span>
                    <span className="about-timeline-org">{step.org}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <HowIWork />
        </div>

        {(advisory.length > 0 || credentials.length > 0) && (
          <div className="about-extras">
            {advisory.length > 0 && (
              <div className="about-credentials">
                <h3 className="about-block-title">Freelance & consulting</h3>
                <ul>
                  {advisory.map((item) => (
                    <li key={item.period}>
                      <span className="about-credential-title">{item.role}</span>
                      <span className="about-credential-issuer">
                        {item.org}, {item.period}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {credentials.length > 0 && (
              <div className="about-credentials">
                <h3 className="about-block-title">Education & certifications</h3>
                <ul>
                  {credentials.map((item) => (
                    <li key={item.title}>
                      <span className="about-credential-title">{item.title}</span>
                      <span className="about-credential-issuer">
                        {item.issuer}
                        {item.year ? `, ${item.year}` : ""}
                        {item.kind === "course" ? " (course)" : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {highlights.length > 0 && (
          <div className="about-block">
            <h3 className="about-block-title">By the numbers</h3>
            <ol className="highlights-grid">
              {highlights.map((highlight) => (
                <li className="highlight-card" key={highlight.title}>
                  <h4 className="highlight-figure">{highlight.title}</h4>
                  <p>{highlight.description}</p>
                </li>
              ))}
            </ol>
          </div>
        )}

        {skillGroups.length > 0 && (
          <div className="about-block">
            <h3 className="about-block-title">Toolbox</h3>
            <dl className="expertise-panel">
              {skillGroups.map((group) => (
                <div className="expertise-row" key={group.category}>
                  <dt className="expertise-label">{group.label}</dt>
                  <dd>
                    <ul>
                      {group.items.map((skill) => (
                        <li key={skill.name} title={skill.description || undefined}>
                          {skill.name}
                        </li>
                      ))}
                    </ul>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
    </section>
  );
};

export default About;
