import { flushSync } from "react-dom";

type Transition = { ready: Promise<void>; finished: Promise<void> };
type Doc = Document & {
  startViewTransition?: (update: () => void) => Transition;
};

/**
 * Runs `update` inside a view transition, with `className` on <html> while it
 * lasts. Returns null, after updating at once, without support or with reduced
 * motion.
 */
export const withViewTransition = (
  className: string,
  update: () => void,
): Transition | null => {
  const doc = document as Doc;
  if (
    !doc.startViewTransition ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    update();
    return null;
  }
  const root = document.documentElement;
  root.classList.add(className);
  const transition = doc.startViewTransition(() => flushSync(update));
  // A skipped transition (hidden tab, a second click) still applied the update.
  transition.ready.catch(() => {});
  transition.finished.catch(() => {}).then(() => root.classList.remove(className));
  return transition;
};
