import { useEffect } from "react";

// Sections grow as their data arrives, so a link like /#contact would end up
// in the wrong place. Re-scroll while the page is still changing height, and
// stop as soon as the visitor does anything.
export default function useHashScroll() {
  useEffect(() => {
    const target = document.getElementById(window.location.hash.slice(1));
    const nav = performance.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined;
    // Reload and back/forward keep the position the browser restores.
    if (!target || !("ResizeObserver" in window) || (nav && nav.type !== "navigate")) return;

    const events = ["wheel", "touchstart", "pointerdown", "keydown", "hashchange"];
    const observer = new ResizeObserver(() => target.scrollIntoView());
    const stop = () => {
      observer.disconnect();
      window.clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, stop));
    };
    const timer = window.setTimeout(stop, 6000);
    events.forEach((e) => window.addEventListener(e, stop, { passive: true }));
    observer.observe(document.body);
    return stop;
  }, []);
}
