import React, { useEffect, useMemo, useRef, useState } from "react";
import "./Career.css";
import { usePortfolioData } from "../context/PortfolioData";
import { useMedia } from "./AiRobot";
import type { CareerGraph } from "./careerGraph";

// The career path, oldest job first. The 3D network beside it flies from job to
// job while you scroll. The text is complete without it: it is left out with reduced motion, without WebGL, or if the 3D code cannot load.
const Career: React.FC = () => {
  const { profile } = usePortfolioData();
  const steps = useMemo(() => [...(profile?.timeline || [])].reverse(), [profile]);
  const calm = useMedia("(prefers-reduced-motion: reduce)");
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const show3d = !calm && !failed && steps.length > 0;

  useEffect(() => {
    const box = root.current;
    if (!show3d || !box || !("IntersectionObserver" in window)) return;
    let graph: CareerGraph | undefined;
    let gone = false;
    let near = false;
    let queued = 0;

    const measure = () => {
      queued = 0;
      const line = window.innerHeight * (window.innerWidth <= 900 ? 0.72 : 0.5);
      const mids = Array.from(box.querySelectorAll<HTMLElement>(".career-step"), (el) => {
        const r = el.getBoundingClientRect();
        return r.top + r.height / 2;
      });
      if (!mids.length) return;
      const gap = mids.length > 1 ? mids[1] - mids[0] : window.innerHeight;
      let p = (line - mids[0]) / gap;
      for (let i = 0; i < mids.length - 1; i++) {
        if (line >= mids[i]) p = i + (line - mids[i]) / (mids[i + 1] - mids[i]);
      }
      const last = mids.length - 1;
      if (line >= mids[last]) p = last + (line - mids[last]) / gap;
      p = Math.min(last + 0.7, Math.max(-1, p));
      graph?.setProgress(p);
      setActive(Math.min(last, Math.max(0, Math.round(p))));
    };
    const onScroll = () => {
      if (near && !queued) queued = requestAnimationFrame(measure);
    };
    const onResize = () => {
      graph?.resize();
      onScroll();
    };
    const onTheme = () => graph?.recolor();

    // Load the 3D code only when the reader gets close to it.
    const observer = new IntersectionObserver(
      ([entry]) => {
        near = entry.isIntersecting;
        graph?.setActive(near);
        if (!near) return;
        observerStart();
        onScroll();
      },
      { rootMargin: "300px 0px" },
    );
    let started = false;
    const observerStart = () => {
      if (started) return;
      started = true;
      import("./careerGraph")
        .then(({ createCareerGraph }) => {
          if (gone || !canvas.current || !labels.current) return;
          graph = createCareerGraph(
            canvas.current,
            labels.current,
            steps.map((s) => ({ label: s.short || s.org, systems: s.systems || [] })),
          );
          graph.setActive(near);
          measure();
        })
        .catch(() => !gone && setFailed(true));
    };
    observer.observe(box);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    window.addEventListener("themechange", onTheme);
    return () => {
      gone = true;
      cancelAnimationFrame(queued);
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("themechange", onTheme);
      graph?.dispose();
    };
  }, [show3d, steps]);

  if (!steps.length) return null;

  return (
    <section id="career" className="career" aria-labelledby="career-title">
      <div className="container">
        <header className="section-head">
          <h2 className="section-title" id="career-title">
            20+ years, connected
          </h2>
          <p className="section-subtitle">
            My jobs, the systems I built there, and the technologies that link them. Scroll from the first one to today.
          </p>
        </header>

        <div ref={root} className={`career-body ${show3d ? "with-graph" : ""}`}>
          {show3d && (
            <div className="career-stage" aria-hidden="true">
              <div className="career-view">
                <canvas ref={canvas} />
                <div ref={labels} />
                <ul className="career-legend">
                  <li className="job">Jobs</li>
                  <li className="system">Systems</li>
                  <li className="tech">Technologies</li>
                </ul>
              </div>
            </div>
          )}

          <ol className="career-steps">
            {steps.map((step, i) => (
              <li key={step.period} className={`career-step ${!show3d || i === active ? "active" : ""}`}>
                <div className="career-card">
                  <span className="career-period">{step.period}</span>
                  <h3 className="career-role">{step.role}</h3>
                  <span className="career-org">{step.org}</span>
                  {step.text && <p className="career-text">{step.text}</p>}
                  {!!step.systems?.length && (
                    <ul className="career-systems" aria-label="Systems">
                      {step.systems.map(({ name, tech }) => (
                        <li key={name}>
                          {name}
                          <span className="sr-only">: {tech.join(", ")}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </li>
            ))}
          </ol>
          {show3d && <p className="career-tail">Now explore it: drag the network, or pick a node to see what it connects.</p>}
        </div>
      </div>
    </section>
  );
};

export default Career;
