import React, { useEffect, useMemo, useRef, useState } from "react";
import "./Career.css";
import { usePortfolioData } from "../context/PortfolioData";
import { useMedia } from "./AiRobot";
import type { CareerTree } from "./careerTree";

// The career path, oldest job first, so the tree beside it grows upwards while
// you scroll towards today. The text is complete without the tree: it is left
// out with reduced motion, without WebGL, or if the 3D code cannot load.
const Career: React.FC = () => {
  const { profile } = usePortfolioData();
  const steps = useMemo(() => [...(profile?.timeline || [])].reverse(), [profile]);
  const calm = useMedia("(prefers-reduced-motion: reduce)");
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<HTMLElement[][]>([]);
  const show3d = !calm && !failed && steps.length > 0;

  useEffect(() => {
    const box = root.current;
    if (!show3d || !box || !("IntersectionObserver" in window)) return;
    let tree: CareerTree | undefined;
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
      tree?.setProgress(p);
      setActive(Math.min(last, Math.max(0, Math.round(p))));
    };
    const onScroll = () => {
      if (near && !queued) queued = requestAnimationFrame(measure);
    };
    const onResize = () => {
      tree?.resize();
      onScroll();
    };
    const onTheme = () => tree?.recolor();

    // Load the 3D code only when the reader gets close to it.
    const observer = new IntersectionObserver(
      ([entry]) => {
        near = entry.isIntersecting;
        tree?.setActive(near);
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
      import("./careerTree")
        .then(({ createCareerTree }) => {
          if (gone || !canvas.current) return;
          tree = createCareerTree(
            canvas.current,
            labels.current,
            steps.map((s) => ({ systems: s.systems || [] })),
          );
          tree.setActive(near);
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
      tree?.dispose();
    };
  }, [show3d, steps]);

  if (!steps.length) return null;

  return (
    <section id="career" className="career" aria-labelledby="career-title">
      <div className="container">
        <header className="section-head">
          <h2 className="section-title" id="career-title">
            20+ years, one branch at a time
          </h2>
          <p className="section-subtitle">
            Every job added new systems. Scroll from my first one to today.
          </p>
        </header>

        <div ref={root} className={`career-body ${show3d ? "with-tree" : ""}`}>
          {show3d && (
            <div className="career-stage" aria-hidden="true">
              <div className="career-view">
                <canvas ref={canvas} />
                {steps.map((step, k) =>
                  (step.systems || []).map((name, j) => (
                    <span
                      key={`${step.period}-${name}`}
                      className="career-label"
                      ref={(el) => {
                        if (el) (labels.current[k] ??= [])[j] = el;
                      }}
                    >
                      {name}
                    </span>
                  )),
                )}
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
                      {step.systems.map((name) => (
                        <li key={name}>{name}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </li>
            ))}
          </ol>
          {show3d && <p className="career-tail">And still growing.</p>}
        </div>
      </div>
    </section>
  );
};

export default Career;
